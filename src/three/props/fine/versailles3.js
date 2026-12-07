// The Bois side of the sixth piece of Paris: Longchamp and the Jardin d'Acclimatation (prefix vc).
//
// Every export is a prop builder (docs/modelling.md). Two of them are whole places with their
// little scene built in: `vcRacecourse` (the oval of Longchamp, the field, the horse that bolts)
// and `vcLittleTrain` (the loop of narrow track, the train and the goat). Both stand at the centre
// of their face; what moves in them is a plain function of env.since and env.t.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, P, group, mat, glow, geo, frustum, ridgeRoof, pierced, turned, bar, slab, roundedRect, getStyle } from '../../kit.js';
import { clamp01, smooth, easeOut, hump, sinceOf, dice, lerp, live, ghost, SKIN, STILL, span, flight, burst, burstPose, WATER_DROPS, duckParts } from '../act.js';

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
/** A ball of radius 1 pulled to rx, ry, rz. */
const egg = (c, x, y, z, rx, ry, rz, o, w = 8, h = 6) => P(G.sph(1, w, h), c, x, y, z, { ...o, s: [rx, ry, rz] });

const K = {
  white: '#fffaf0', cream: '#f8ead0', creamShade: '#e9d6b0', stone: '#ece1cb', stoneShade: '#d5c7ab', stoneDark: '#b9a888',
  sand: '#ecc98a', sandDark: '#d9b06c', sandPale: '#f6dfae',
  turf: '#6fcf5c', turfDark: '#3fae4a', hedge: '#1f8a4c', hedgeDark: '#176f3f', leaf: '#33c653', leafLight: '#86e04f',
  red: '#e4483c', redDark: '#b93a34', blue: '#3a6fd4', navy: '#27376b', yellow: '#ffcb47', pink: '#ff8fb0', teal: '#2fb8a8',
  orange: '#ff9a3c', violet: '#b594ff', sky: '#7fc4ee', green: '#3fae4a', mint: '#9fe0c0', rose: '#ffc4d8',
  slate: '#5b7fb5', slateDark: '#40608f', zinc: '#8fa3bd',
  iron: '#4b3f52', dark: '#3d2b35', wood: '#dba15f', woodMid: '#bd7b45', woodDark: '#8e5632', straw: '#f2c96b', wicker: '#d9a45c',
  gold: '#ffcb47', brass: '#f0b63c', glass: '#a6e4f0', window: '#3d5b8a', door: '#8a4a34', water: '#5cc8f0',
  brick: '#d98a6a', brickDark: '#b96c52',
};
const gilt = () => glow(K.gold, '#ffab00', 0.4);
const SHIRTS = [K.red, K.blue, K.yellow, K.pink, K.teal, K.violet, K.orange, K.white, K.navy, K.mint, K.rose, K.green];

function rng(seed) {
  let a = (Math.imul(Math.floor(Number(seed) || 0) | 0, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (q, list) => list[Math.min(list.length - 1, Math.floor(q() * list.length))];

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
const spinQ = new THREE.Quaternion();
const turnBy = new THREE.Euler();

/** A square bar from a to b ([x, y, z] each), `w` thick: legs, arms, poles, rails. */
function stick(c, a, b, w = 0.008, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.box(mm(w), mm(len), mm(w)), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(len));
  return m;
}

/** A round limb from a to b, `r0` thick at a and `r1` at b. */
function limb(c, a, b, r0, r1 = r0, seg = 5, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.cyl(mm(r1), mm(r0), mm(len), seg), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(len));
  return m;
}

/**
 * Moves finished parts as one thing: rolled by rz, tipped by rx, turned by ry, scaled by s and
 * set down at x, y, z. Figures are built about their own origin and then put where they belong.
 */
function put(parts, x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
  spinQ.setFromEuler(turnBy.set(rx, ry, rz, 'YXZ'));
  for (const m of parts) {
    m.position.multiplyScalar(s).applyQuaternion(spinQ);
    m.position.x += x;
    m.position.y += y;
    m.position.z += z;
    m.quaternion.premultiply(spinQ);
    m.scale.multiplyScalar(s);
  }
  return parts;
}

const painted = new Map();
/**
 * A moving figure as ONE mesh, its colours carried on the corners: `make` returns the parts laid
 * out in the figure's own coordinates. A horse in four strides is four of these, shown in turn.
 */
function paint(key, make) {
  const id = `${getStyle()}|${key}`;
  let geometry = painted.get(id);
  if (!geometry) {
    const parts = [];
    for (const mesh of make()) {
      mesh.updateMatrix();
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      g.applyMatrix4(mesh.matrix);
      const n = g.attributes.position.count;
      const c = mesh.material.color;
      const colours = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        colours[i * 3] = c.r;
        colours[i * 3 + 1] = c.g;
        colours[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      parts.push(g);
    }
    geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    painted.set(id, geometry);
  }
  const mesh = new THREE.Mesh(geometry, mat('#ffffff', { vertexColors: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return live(mesh);
}

/** True where something at x, z (in the prop's own frame) can show on the tile this copy is built for. */
const nearOf = (rect) => (x, z, m = 0.3) => !rect || (x > rect.x0 - m && x < rect.x1 + m && z > rect.z0 - m && z < rect.z1 + m);

// ---------------------------------------------------------------- people

/**
 * A small person facing +z, feet on the origin, 0.15 tall before the hat. `skirt` gives a bell of
 * a dress; `hat` is 'top', 'boater', 'wide', 'bowler', 'cap', 'beret', 'bonnet' or 'kepi';
 * `hands` are where the right and the left hand are ([x, y, z] each, or null for an arm kept in).
 */
function folk({ body = K.navy, legs = null, head = SKIN[0], hat = null, tint = K.dark, band = K.red, skirt = false, hands = null, sleeve = null } = {}) {
  const p = [];
  if (skirt) {
    p.push(cyl(0.016, 0.04, 0.064, 6, legs || body, 0, 0, 0), cyl(0.021, 0.016, 0.034, 5, body, 0, 0.062, 0));
  } else {
    p.push(cyl(0.022, 0.024, 0.046, 5, legs || body, 0, 0, 0), cyl(0.02, 0.026, 0.05, 5, body, 0, 0.046, 0));
  }
  p.push(ball(0.029, head, 0, 0.121, 0));
  const top = 0.146;
  if (hat === 'top') p.push(cyl(0.037, 0.037, 0.005, 7, tint, 0, top - 0.004, 0, FLAT), cyl(0.024, 0.022, 0.04, 6, tint, 0, top, 0), cyl(0.0235, 0.0235, 0.008, 6, band, 0, top + 0.002, 0, FLAT));
  else if (hat === 'boater') p.push(cyl(0.042, 0.042, 0.005, 8, tint, 0, top - 0.005, 0, FLAT), cyl(0.025, 0.025, 0.016, 7, tint, 0, top, 0), cyl(0.026, 0.026, 0.006, 7, band, 0, top + 0.001, 0, FLAT));
  else if (hat === 'wide') p.push(cyl(0.056, 0.056, 0.005, 9, tint, 0, top - 0.006, 0, { r: [0.14, 0, 0.1], noCast: true }), P(G.dome(0.025, 6, 3), tint, 0, top - 0.004, 0), ball(0.013, band, 0.022, top + 0.008, 0.012));
  else if (hat === 'bowler') p.push(cyl(0.036, 0.036, 0.005, 7, tint, 0, top - 0.006, 0, FLAT), P(G.dome(0.026, 6, 3), tint, 0, top - 0.004, 0));
  else if (hat === 'cap') p.push(cyl(0.03, 0.031, 0.012, 6, tint, 0, top - 0.006, 0, FLAT), box(0.034, 0.004, 0.022, tint, 0, top - 0.004, 0.03, FLAT));
  else if (hat === 'beret') p.push(cyl(0.036, 0.03, 0.01, 7, tint, 0.006, top - 0.006, 0, { r: [0, 0, -0.2], noCast: true }), ball(0.005, tint, 0.006, top + 0.008, 0));
  else if (hat === 'bonnet') p.push(P(G.dome(0.033, 6, 3), tint, 0, top - 0.024, -0.004), cyl(0.036, 0.036, 0.004, 7, band, 0, top - 0.026, 0.004, { r: [0.5, 0, 0], noCast: true }));
  else if (hat === 'kepi') p.push(cyl(0.027, 0.03, 0.022, 6, tint, 0, top - 0.006, 0), box(0.03, 0.004, 0.018, K.dark, 0, top - 0.004, 0.03, FLAT), cyl(0.0275, 0.0305, 0.006, 6, band, 0, top - 0.005, 0, FLAT));
  if (hands) {
    hands.forEach((to, i) => {
      if (to) p.push(stick(sleeve || body, [(i ? -1 : 1) * 0.022, 0.088, 0], to, 0.011));
    });
  }
  return p;
}

/** A parasol whose stick starts in a hand at `at`: a shallow cone with a frill of another colour. */
function parasol(c, at, lean = 0.2, trim = K.white) {
  const tip = [at[0] + Math.sin(lean) * 0.1, at[1] + 0.1, at[2] - 0.02];
  return [
    stick(K.woodDark, at, tip, 0.004, FLAT),
    P(G.cone(0.062, 0.03, 8), c, tip[0], tip[1] - 0.004, tip[2], { r: [-0.1, 0, -lean] }),
    P(G.cyl(0.064, 0.064, 0.004, 8), trim, tip[0] + Math.sin(lean) * 0.016, tip[1] - 0.02, tip[2] + 0.002, { r: [-0.1, 0, -lean], noCast: true }),
    ball(0.005, K.gold, tip[0] - Math.sin(lean) * 0.014, tip[1] + 0.014, tip[2] - 0.002),
  ];
}

const HATS = ['top', 'boater', 'wide', 'bowler', 'cap', 'beret', 'bonnet', null];
const HAT_TINTS = [K.dark, K.straw, K.white, K.navy, K.red, K.violet, K.cream, K.teal];

/** Somebody dealt by chance: a lady in a dress and a wide hat, a gentleman in a topper, a child in a beret. */
function anyone(q, more = {}) {
  const lady = q() < 0.45;
  const hat = lady ? pick(q, ['wide', 'wide', 'bonnet', 'boater', 'beret']) : pick(q, ['top', 'top', 'boater', 'bowler', 'cap', null]);
  const tint = hat === 'top' || hat === 'bowler' ? pick(q, [K.dark, K.dark, '#8a8fa3', K.navy]) : hat === 'boater' ? K.straw : pick(q, HAT_TINTS);
  const body = lady ? pick(q, [K.pink, K.white, K.sky, K.yellow, K.violet, K.mint, K.rose, K.red]) : pick(q, [K.navy, K.dark, '#8a8fa3', K.blue, K.cream, '#7a5838', K.teal]);
  return folk({ body, legs: lady ? null : pick(q, [K.cream, '#8a8fa3', K.dark, body]), head: pick(q, SKIN), hat, tint, band: pick(q, [K.red, K.pink, K.yellow, K.white, K.blue]), skirt: lady, ...more });
}

// ---------------------------------------------------------------- horses

const HS = 1.2; // how much bigger than drawn a horse stands on the course
const FORE = [0.052, 0.1];
const HIND = [-0.056, 0.104];
// Each stride: [fore near, fore off, hind near, hind off] as [knee x, knee y, foot x, foot y].
const LEGS = {
  stand: [[0.056, 0.05, 0.053, 0], [0.05, 0.05, 0.049, 0], [-0.07, 0.054, -0.06, 0], [-0.064, 0.054, -0.054, 0]],
  push: [[0.094, 0.086, 0.072, 0.046], [0.1, 0.072, 0.094, 0.03], [-0.074, 0.056, -0.09, 0.004], [-0.054, 0.052, -0.052, 0]],
  fly: [[0.1, 0.088, 0.152, 0.074], [0.096, 0.076, 0.14, 0.052], [-0.102, 0.084, -0.152, 0.068], [-0.096, 0.072, -0.138, 0.048]],
  land: [[0.07, 0.05, 0.08, 0], [0.098, 0.068, 0.124, 0.026], [-0.094, 0.088, -0.13, 0.08], [-0.086, 0.08, -0.116, 0.062]],
  gather: [[0.05, 0.052, 0.016, 0.024], [0.066, 0.05, 0.036, 0.012], [-0.034, 0.056, -0.002, 0.008], [-0.044, 0.052, -0.018, 0]],
  walkA: [[0.068, 0.052, 0.082, 0], [0.042, 0.056, 0.03, 0.014], [-0.072, 0.056, -0.084, 0.01], [-0.05, 0.054, -0.036, 0]],
  walkB: [[0.042, 0.056, 0.03, 0.014], [0.068, 0.052, 0.082, 0], [-0.05, 0.054, -0.036, 0], [-0.072, 0.056, -0.084, 0.01]],
  skid: [[0.088, 0.062, 0.124, 0], [0.082, 0.06, 0.11, 0], [-0.04, 0.046, -0.02, 0], [-0.046, 0.046, -0.03, 0]],
  hoof: [[0.056, 0.05, 0.053, 0], [0.07, 0.066, 0.05, 0.034], [-0.07, 0.054, -0.06, 0], [-0.064, 0.054, -0.054, 0]],
};
// Each carriage of the head: [poll x, poll y, nose x, nose y].
const NECKS = {
  race: [0.134, 0.172, 0.186, 0.15],
  up: [0.106, 0.2, 0.152, 0.176],
  back: [0.088, 0.212, 0.134, 0.2],
  over: [0.13, 0.166, 0.178, 0.132],
  graze: [0.122, 0.07, 0.142, 0.022],
  nibble: [0.126, 0.086, 0.152, 0.044],
  low: [0.128, 0.14, 0.172, 0.104],
};

/**
 * A horse, nose toward +X, standing on y = 0, about 0.19 long as drawn. `legs` and `neck` name
 * a stride and a carriage of the head from the tables above; `fly` streams the tail out behind.
 * `look`: coat, mane, socks (white stockings), blaze, cloth (the saddle cloth, or null for none).
 */
function horseParts(look, legs = 'stand', neck = 'up', fly = false) {
  const { coat, mane = K.dark, socks = false, blaze = false, cloth = null, rug = null } = look;
  const p = [
    egg(coat, 0, 0.116, 0, 0.074, 0.038, 0.034),
    egg(coat, 0.05, 0.119, 0, 0.04, 0.041, 0.034),
    egg(coat, -0.052, 0.121, 0, 0.042, 0.042, 0.036),
  ];
  const [px, py, nx, ny] = NECKS[neck];
  p.push(limb(coat, [0.064, 0.126, 0], [px, py, 0], 0.025, 0.016, 6));
  p.push(limb(coat, [px - 0.006, py + 0.004, 0], [nx, ny, 0], 0.018, 0.011, 6));
  // The mane along the crest, the forelock, the ears.
  const lift = neck === 'graze' || neck === 'nibble' ? -0.004 : 0.016;
  p.push(stick(mane, [0.062, 0.142 + lift, 0], [px - 0.012, py + lift + 0.004, 0], 0.009, FLAT));
  for (const s of [-1, 1]) p.push(P(G.cone(0.006, 0.018, 4), coat, px - 0.004, py + 0.02, s * 0.009, { r: [0, 0, 0.3], noCast: true }));
  if (blaze) p.push(stick(K.white, [px + 0.012, py + 0.008, 0], [nx - 0.004, ny + 0.011, 0], 0.008, FLAT));
  p.push(ball(0.0045, K.dark, nx - 0.004, ny + 0.002, 0.009, FLAT, 4, 3), ball(0.0045, K.dark, nx - 0.004, ny + 0.002, -0.009, FLAT, 4, 3));
  p.push(fly
    ? limb(mane, [-0.088, 0.128, 0], [-0.158, 0.138, 0], 0.01, 0.004, 4)
    : limb(mane, [-0.09, 0.126, 0], [-0.108, 0.05, 0], 0.01, 0.005, 4));
  LEGS[legs].forEach(([kx, ky, fx, fy], i) => {
    const hip = i < 2 ? FORE : HIND;
    const z = (i % 2 ? -1 : 1) * 0.02;
    p.push(limb(coat, [hip[0], hip[1], z], [kx, ky, z], 0.015, 0.009, 5));
    p.push(limb(socks ? K.white : coat, [kx, ky, z], [fx, fy + 0.012, z], 0.008, 0.007, 4));
    p.push(box(0.016, 0.012, 0.014, K.dark, fx + 0.002, fy + 0.006, z, FLAT));
  });
  if (cloth) {
    p.push(box(0.054, 0.006, 0.074, K.white, -0.004, 0.152, 0, FLAT), box(0.058, 0.004, 0.02, cloth, -0.004, 0.156, 0, FLAT));
    p.push(box(0.03, 0.014, 0.03, K.woodDark, -0.008, 0.161, 0));
  }
  if (rug) p.push(egg(rug, -0.004, 0.124, 0, 0.066, 0.036, 0.038, FLAT));
  return p;
}

/**
 * A jockey for the horse above, in the horse's own frame. `pose`: 'race' (crouched over the
 * withers), 'up' (sitting tall), 'cheer' (an arm in the air). Silks: body, sleeves, cap.
 */
function jockeyParts({ silk, sleeve = silk, cap = silk, head = SKIN[0] }, pose = 'race') {
  const p = [];
  const race = pose === 'race';
  const hip = [-0.014, 0.166, 0];
  const neck = race ? [0.042, 0.202, 0] : [-0.004, 0.226, 0];
  p.push(limb(silk, hip, neck, 0.02, 0.021, 6));
  if (silk !== sleeve) p.push(limb(sleeve, [lerp(hip[0], neck[0], 0.42), lerp(hip[1], neck[1], 0.42), 0], [lerp(hip[0], neck[0], 0.62), lerp(hip[1], neck[1], 0.62), 0], 0.0215, 0.0215, 6, FLAT));
  const hx = race ? 0.06 : 0.002;
  const hy = race ? 0.218 : 0.25;
  p.push(ball(0.02, head, hx, hy, 0), P(G.dome(0.022, 6, 3), cap, hx, hy + 0.002, 0), box(0.018, 0.004, 0.024, cap, hx + 0.024, hy + 0.003, 0, FLAT));
  for (const s of [-1, 1]) {
    p.push(stick(K.white, [-0.016, 0.164, s * 0.026], [0.014, 0.14, s * 0.04], 0.014));
    p.push(stick(K.dark, [0.014, 0.142, s * 0.04], [0.002, 0.11, s * 0.042], 0.011));
    const sh = [lerp(hip[0], neck[0], 0.85), lerp(hip[1], neck[1], 0.85), s * 0.02];
    if (pose === 'cheer' && s > 0) p.push(stick(sleeve, sh, [0.01, 0.288, 0.034], 0.01));
    else p.push(stick(sleeve, sh, race ? [0.088, 0.176, s * 0.014] : [0.05, 0.176, s * 0.014], 0.01));
  }
  return p;
}

/** A jockey without his horse, as a figure of his own. 'fly': flat out through the air, head toward +X; 'sit': up to his chest in water; 'stand': on his feet, fists in the air. */
function looseJockey({ silk, sleeve = silk, cap = silk, head = SKIN[0] }, pose) {
  if (pose === 'fly') {
    return [
      limb(silk, [-0.03, 0, 0], [0.03, 0.004, 0], 0.02, 0.021, 6),
      ball(0.02, head, 0.05, 0.008, 0), P(G.dome(0.022, 6, 3), cap, 0.05, 0.01, 0),
      ...[-1, 1].flatMap((s) => [
        stick(sleeve, [0.026, 0.004, s * 0.018], [0.075, 0.014, s * 0.045], 0.01),
        stick(K.white, [-0.03, 0, s * 0.014], [-0.07, 0.012, s * 0.03], 0.013),
        stick(K.dark, [-0.07, 0.012, s * 0.03], [-0.1, 0.03, s * 0.034], 0.011),
      ]),
    ];
  }
  if (pose === 'sit') {
    return [
      limb(silk, [0, 0, 0], [0, 0.05, 0], 0.022, 0.02, 6),
      ball(0.02, head, 0, 0.07, 0.002), P(G.dome(0.022, 6, 3), cap, 0, 0.072, 0.002),
      // a lily pad he came up under, and what he thinks of it all
      cyl(0.028, 0.028, 0.004, 7, '#4cc27c', 0.004, 0.092, 0, { r: [0.12, 0, 0.2], noCast: true }),
      ball(0.007, '#ff9fc4', 0.012, 0.099, 0.004),
      ...[-1, 1].map((s) => stick(sleeve, [s * 0.02, 0.042, 0], [s * 0.05, 0.03, 0.016], 0.01)),
    ];
  }
  return [
    ...[-1, 1].flatMap((s) => [stick(K.dark, [s * 0.011, 0, 0], [s * 0.011, 0.03, 0], 0.011), stick(K.white, [s * 0.011, 0.03, 0], [s * 0.009, 0.056, 0], 0.014)]),
    limb(silk, [0, 0.052, 0], [0, 0.1, 0], 0.021, 0.019, 6),
    ball(0.02, head, 0, 0.12, 0), P(G.dome(0.022, 6, 3), cap, 0, 0.122, 0), box(0.024, 0.004, 0.018, cap, 0, 0.123, 0.024, FLAT),
    ...[-1, 1].map((s) => stick(sleeve, [s * 0.02, 0.094, 0], [s * 0.044, 0.14, 0.006], 0.01)),
  ];
}

const STABLE = [
  { coat: '#c2733f', mane: '#7a4526', blaze: true, socks: true, cloth: K.red, silk: K.red, sleeve: K.white, cap: K.red },
  { coat: '#4a3a3a', mane: '#2a2026', cloth: K.blue, silk: K.blue, sleeve: K.yellow, cap: K.yellow, head: SKIN[1] },
  { coat: '#8a5a3c', mane: K.dark, socks: true, cloth: K.yellow, silk: K.yellow, sleeve: K.green, cap: K.green },
  { coat: '#6b4630', mane: '#3a2620', blaze: true, cloth: K.green, silk: K.green, sleeve: K.white, cap: K.white, head: SKIN[2] },
  { coat: '#e9e2d4', mane: '#b9b1a4', cloth: K.pink, silk: K.pink, sleeve: K.violet, cap: K.violet },
];

// ---------------------------------------------------------------- Longchamp: the course

// The course is two straights joined by two half circles, run the way Longchamp is: clockwise.
const CZ = 0.1; // the middle of the course, south of the face's middle: the stand has the north side
const TR = 0.45; // radius of the turns, to the middle of the track
const TL = 1.02; // half a straight
const HW = 0.14; // half the width of the track
const LAP = 4 * TL + TAU * TR;
const RAIL_H = 0.05;
const FINISH = 0.45; // x of the winning post, on the north straight
const D_FINISH = TL + FINISH;
const GATE = [1.76, 2.0]; // the gap in the outer rail, as distances round the course
const POND_AT = [0.24, CZ]; // where the grey's jockey comes down, in the infield pond

/** The point `d` round the course from the west end of the north straight, `off` out from the middle of the track. */
function onTrack(d, off, out) {
  const u = ((d % LAP) + LAP) % LAP;
  const r = TR + off;
  if (u < 2 * TL) {
    out.x = -TL + u;
    out.z = CZ - r;
    out.dx = 1;
    out.dz = 0;
  } else if (u < 2 * TL + Math.PI * TR) {
    const a = (u - 2 * TL) / TR;
    out.x = TL + Math.sin(a) * r;
    out.z = CZ - Math.cos(a) * r;
    out.dx = Math.cos(a);
    out.dz = Math.sin(a);
  } else if (u < 4 * TL + Math.PI * TR) {
    out.x = TL - (u - 2 * TL - Math.PI * TR);
    out.z = CZ + r;
    out.dx = -1;
    out.dz = 0;
  } else {
    const a = (u - 4 * TL - Math.PI * TR) / TR;
    out.x = -TL - Math.sin(a) * r;
    out.z = CZ + Math.cos(a) * r;
    out.dx = -Math.cos(a);
    out.dz = -Math.sin(a);
  }
  return out;
}

const at = { x: 0, z: 0, dx: 1, dz: 0 };
const loopPoints = (off, step, from = 0, to = LAP) => {
  const n = Math.ceil((to - from) / step);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    onTrack(from + ((to - from) * i) / n, off, at);
    pts.push([mm(at.x), mm(at.z)]);
  }
  return pts;
};

/** The track, or a lane of it, as a flat band right round the course: from `inner` to `outer` of its middle, y0 up to y1. */
function ribbon(inner, outer, y0, y1) {
  return geo(`vc|ribbon|${inner}|${outer}|${y0}|${y1}`, () => {
    const a = loopPoints(inner, 0.07).slice(0, -1);
    const b = loopPoints(outer, 0.07).slice(0, -1);
    const v = [];
    const quad = (p, q, r, s) => v.push(...p, ...q, ...r, ...p, ...r, ...s);
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      quad([a[i][0], y1, a[i][1]], [a[j][0], y1, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]]);
      quad([b[i][0], y1, b[i][1]], [b[j][0], y1, b[j][1]], [b[j][0], y0, b[j][1]], [b[i][0], y0, b[i][1]]);
      quad([a[j][0], y1, a[j][1]], [a[i][0], y1, a[i][1]], [a[i][0], y0, a[i][1]], [a[j][0], y0, a[j][1]]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** A point on a curve from a to e bent by the handles b and c (all [x, z]), and the way it heads there. */
function bezier(a, b, c, e, k, out) {
  const j = 1 - k;
  out.x = j * j * j * a[0] + 3 * j * j * k * b[0] + 3 * j * k * k * c[0] + k * k * k * e[0];
  out.z = j * j * j * a[1] + 3 * j * j * k * b[1] + 3 * j * k * k * c[1] + k * k * k * e[1];
  out.dx = 3 * (j * j * (b[0] - a[0]) + 2 * j * k * (c[0] - b[0]) + k * k * (e[0] - c[0]));
  out.dz = 3 * (j * j * (b[1] - a[1]) + 2 * j * k * (c[1] - b[1]) + k * k * (e[1] - c[1]));
  return out;
}

/** A length of white rail on posts from a to b ([x, z]): the pens and the wings of the fences. */
function railRun(a, b, { h = RAIL_H, c = K.white, pitch = 0.1 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / pitch));
  const parts = [stick(c, [a[0], h, a[1]], [b[0], h, b[1]], 0.009)];
  for (let i = 0; i <= n; i++) parts.push(blk(0.008, h, 0.008, c, lerp(a[0], b[0], i / n), 0, lerp(a[1], b[1], i / n), FLAT));
  return parts;
}

/** A flag on its hoist at the origin, flying toward +x: a moving part. */
function pennant(w, h, colours) {
  const flag = live(group());
  colours.forEach((c, i) => flag.add(box(w / colours.length, h, 0.005, c, w / colours.length / 2 + (i * w) / colours.length + 0.004, 0, 0, FLAT)));
  return flag;
}

/**
 * Longchamp's course for the double face (stand it at the face's middle): the sand oval between
 * its white running rails, the winning post with its red disc and the judge's box opposite, the
 * winner's pen through a gap in the outer rail, and in the infield the brush fence of the water
 * jump (the pond itself is cut by the face's plan: an oval about 0.45, 0.1), the stalls of the
 * start behind their tractor, the stewards' tower, the frame where the result goes up.
 *
 * The field of five canters round. When the face is finished they come round the far turn at
 * racing pace; the grey at the back veers off, jumps the inner rail, bolts across the infield and
 * stops dead at the brush, and its jockey goes on alone into the pond. He comes up under a lily
 * pad, wades out and stamps about while two stewards run round the water to him and the grey
 * wanders off to graze. The chestnut wins, turns in through the gap and gets its wreath. The
 * other three canter on round for good.
 */
export function vcRacecourse(_args = {}, rect = null) {
  const g = group();
  // A copy handed to a tile of the face next door has nothing to show.
  if (rect && (rect.z0 > 1 || rect.z1 < -1 || rect.x0 > 2 || rect.x1 < -2)) return g;
  const near = nearOf(rect);
  const keep = (x, z, parts, m = 0.35) => {
    if (near(x, z, m)) g.add(...parts);
  };

  // The sand, a paler lane harrowed down its middle, the finish line.
  g.add(P(ribbon(-HW - 0.012, HW + 0.012, 0, 0.007), K.sand, 0, 0, 0, FLAT));
  g.add(P(ribbon(-0.05, 0.05, 0.007, 0.0085), K.sandPale, 0, 0, 0, FLAT));
  g.add(box(0.014, 0.002, HW * 2, K.white, FINISH, 0.0095, CZ - TR, FLAT));

  // The running rails: the inner one whole, the outer one open at the gate of the winner's pen.
  const rail = (off, from, to, closed) => {
    const pts = loopPoints(off, 0.09, from, to).map(([x, z]) => [x, RAIL_H, z]);
    if (closed) pts.pop();
    return P(bar(pts, 0.0055, { closed, sides: 4, seg: pts.length * 2 }), K.white);
  };
  g.add(rail(-HW, 0, LAP, true), rail(HW, GATE[1], LAP + GATE[0], false));
  for (const off of [-HW, HW]) {
    const n = Math.round(LAP / 0.105);
    for (let i = 0; i < n; i++) {
      const d = (i / n) * LAP;
      if (off > 0 && d > GATE[0] - 0.01 && d < GATE[1] + 0.01) continue;
      onTrack(d, off, at);
      if (near(at.x, at.z, 0.06)) g.add(blk(0.008, RAIL_H, 0.008, K.white, at.x, 0, at.z, FLAT));
    }
  }

  // The winning post, and the judge's box on its stilts across the track from it.
  const PZ = CZ - TR + HW + 0.03;
  keep(FINISH, PZ, [
    cyl(0.012, 0.016, 0.014, 6, K.stoneShade, FINISH, 0, PZ),
    cyl(0.006, 0.008, 0.36, 5, K.white, FINISH, 0.014, PZ),
    P(G.cyl(0.042, 0.042, 0.008, 12), K.red, FINISH, 0.3, PZ, { r: [RIGHT, 0, 0] }),
    P(G.cyl(0.022, 0.022, 0.011, 10), K.white, FINISH, 0.3, PZ, { r: [RIGHT, 0, 0], noCast: true }),
    ball(0.012, gilt(), FINISH, 0.382, PZ),
  ]);
  const JZ = CZ - TR - HW - 0.062;
  keep(FINISH, JZ, [
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => stick(K.white, [FINISH + sx * 0.04, 0, JZ + sz * 0.036], [FINISH + sx * 0.03, 0.1, JZ + sz * 0.028], 0.007)),
    blk(0.08, 0.008, 0.074, K.woodMid, FINISH, 0.1, JZ),
    blk(0.07, 0.03, 0.006, K.white, FINISH, 0.108, JZ + 0.031), blk(0.07, 0.03, 0.006, K.white, FINISH, 0.108, JZ - 0.031),
    blk(0.006, 0.03, 0.062, K.white, FINISH - 0.032, 0.108, JZ), blk(0.006, 0.03, 0.062, K.white, FINISH + 0.032, 0.108, JZ),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => blk(0.005, 0.07, 0.005, K.white, FINISH + sx * 0.032, 0.108, JZ + sz * 0.031, FLAT)),
    P(frustum(0.094, 0.088, 0.02, 0.02, 0.04), K.red, FINISH, 0.178, JZ),
    ...[-1, 1].map((s) => P(frustum(0.03, 0.089, 0.008, 0.021, 0.0405), K.white, FINISH + s * 0.02, 0.178, JZ, FLAT)),
    ball(0.007, gilt(), FINISH, 0.222, JZ),
    ...put(folk({ body: K.dark, head: SKIN[0], hat: 'top', tint: K.dark, band: K.white, hands: [[0.02, 0.118, 0.03], [-0.02, 0.118, 0.03]] }), FINISH, 0.108, JZ - 0.004, 0, 0.5),
    box(0.03, 0.01, 0.012, K.dark, FINISH, 0.166, JZ + 0.012, FLAT),
    // its ladder up the back
    ...[-1, 1].map((s) => stick(K.woodMid, [FINISH + s * 0.012, 0, JZ - 0.07], [FINISH + s * 0.012, 0.104, JZ - 0.04], 0.004, FLAT)),
    ...[0.25, 0.5, 0.75].map((k) => box(0.026, 0.003, 0.003, K.woodMid, FINISH, 0.104 * k, JZ - 0.07 + 0.03 * k, FLAT)),
  ]);

  // The frame where the result goes up: three places, each a disc in the winner's colours.
  const BZ = PZ + 0.05;
  keep(FINISH - 0.13, BZ, [
    ...[-1, 1].map((s) => blk(0.008, 0.16, 0.008, K.white, FINISH - 0.13 + s * 0.06, 0, BZ)),
    box(0.126, 0.074, 0.008, K.dark, FINISH - 0.13, 0.12, BZ),
    P(ridgeRoof(0.024, 0.14, 0.014), K.red, FINISH - 0.13, 0.16, BZ, { r: [0, RIGHT, 0] }),
    ...[[K.red, -0.036], [K.blue, 0], [K.yellow, 0.036]].flatMap(([c, x], i) => [
      P(G.cyl(0.013, 0.013, 0.012, 8), c, FINISH - 0.13 + x, 0.132 - i * 0.008, BZ, { r: [RIGHT, 0, 0], noCast: true }),
    ]),
  ]);

  // The winner's pen: rails round a square of raked sand, a table with the cup, a photographer.
  const PEN = { x0: 0.64, x1: 1.13, z0: -0.9, z1: CZ - TR - HW };
  keep(0.88, -0.7, [
    blk(PEN.x1 - PEN.x0 - 0.02, 0.006, PEN.z1 - PEN.z0 - 0.02, K.sandPale, (PEN.x0 + PEN.x1) / 2, 0, (PEN.z0 + PEN.z1) / 2 - 0.005, FLAT),
    ...railRun([PEN.x0, PEN.z1], [PEN.x0, PEN.z0]), ...railRun([PEN.x0, PEN.z0], [PEN.x1, PEN.z0]), ...railRun([PEN.x1, PEN.z0], [PEN.x1, PEN.z1]),
    // the gate, swung back against the rail
    ...railRun([0.74, PEN.z1], [0.66, PEN.z1 - 0.2], { pitch: 0.2 }),
    // the cup on its table
    blk(0.07, 0.036, 0.05, K.white, 0.71, 0.006, -0.84), blk(0.076, 0.004, 0.056, K.red, 0.71, 0.042, -0.84, FLAT),
    P(turned([[0, 0], [0.012, 0], [0.004, 0.008], [0.004, 0.016], [0.015, 0.03], [0.017, 0.044], [0, 0.044]], 7), gilt(), 0.71, 0.046, -0.84),
    ...[-1, 1].map((s) => P(G.tor(0.008, 0.002, 3, 6), gilt(), 0.71 + s * 0.02, 0.078, -0.84, FLAT)),
    // the photographer under his cloth, the camera on three legs
    ...[0, 1, 2].map((i) => stick(K.woodDark, [1.07 + Math.sin(i * 2.1) * 0.026, 0.006, -0.55 + Math.cos(i * 2.1) * 0.026], [1.07, 0.09, -0.55], 0.005, FLAT)),
    box(0.04, 0.034, 0.05, K.woodMid, 1.07, 0.106, -0.555), cyl(0.011, 0.013, 0.014, 6, K.brass, 1.07, 0.099, -0.593, { r: [RIGHT, 0, 0] }),
    ...put(folk({ body: K.dark, legs: '#8a8fa3', head: SKIN[1] }), 1.075, 0.006, -0.51, Math.PI, 0.62, 0.5),
    box(0.05, 0.004, 0.06, K.dark, 1.073, 0.128, -0.522, { r: [-0.35, 0, 0], noCast: true }),
  ], 0.5);

  // The water jump: a clipped brush fence on the bank, white wings either side, two flags.
  const HX = -0.07;
  keep(HX, CZ, [
    blk(0.05, 0.062, 0.24, K.hedgeDark, HX, 0, CZ), blk(0.04, 0.016, 0.23, K.hedge, HX, 0.058, CZ),
    blk(0.03, 0.012, 0.24, K.white, HX - 0.036, 0, CZ),
    ...[-1, 1].flatMap((s) => [
      ...railRun([HX - 0.02, CZ + s * 0.125], [HX - 0.15, CZ + s * 0.2], { h: 0.075, pitch: 0.07 }),
      stick(K.white, [HX - 0.02, 0.04, CZ + s * 0.125], [HX - 0.15, 0.04, CZ + s * 0.2], 0.006, FLAT),
      blk(0.005, 0.12, 0.005, K.white, HX, 0, CZ + s * 0.128, FLAT),
      box(0.03, 0.02, 0.004, s > 0 ? K.red : K.white, HX + 0.017, 0.11, CZ + s * 0.128, FLAT),
    ]),
  ]);

  // The stalls of the start, hauled off into the infield behind a little tractor whose driver is asleep.
  const SX = -1.13;
  const SZ = CZ + 0.02;
  const stalls = [];
  for (let i = 0; i <= 5; i++) {
    const z = SZ - 0.15 + i * 0.06;
    stalls.push(blk(0.012, 0.11, 0.008, K.green, SX - 0.05, 0.016, z), blk(0.012, 0.11, 0.008, K.green, SX + 0.05, 0.016, z), box(0.11, 0.008, 0.008, K.green, SX, 0.128, z));
    stalls.push(box(0.1, 0.03, 0.006, K.white, SX, 0.05, z, FLAT));
    if (i < 5) stalls.push(box(0.006, 0.05, 0.05, i % 2 ? K.white : K.yellow, SX + 0.05, 0.07, z + 0.03, { r: [0, 0.5 + i * 0.1, 0], noCast: true }));
  }
  stalls.push(box(0.13, 0.012, 0.33, K.green, SX, 0.134, SZ), box(0.016, 0.012, 0.32, K.dark, SX - 0.04, 0.012, SZ), box(0.016, 0.012, 0.32, K.dark, SX + 0.04, 0.012, SZ));
  for (const [x, z] of [[-0.04, -0.13], [0.04, -0.13], [-0.04, 0.13], [0.04, 0.13]]) stalls.push(P(G.cyl(0.016, 0.016, 0.012, 8), K.dark, SX + x, 0.016, SZ + z, { r: [0, 0, RIGHT] }));
  stalls.push(stick(K.dark, [SX, 0.02, SZ + 0.16], [SX, 0.03, SZ + 0.22], 0.006, FLAT));
  const TZ = SZ + 0.27;
  stalls.push(
    blk(0.05, 0.034, 0.08, K.red, SX, 0.022, TZ), blk(0.04, 0.02, 0.04, K.red, SX, 0.056, TZ + 0.022), cyl(0.004, 0.004, 0.04, 4, K.dark, SX + 0.012, 0.076, TZ + 0.03),
    ...[-1, 1].flatMap((s) => [
      P(G.cyl(0.026, 0.026, 0.014, 9), K.dark, SX + s * 0.032, 0.026, TZ - 0.02, { r: [0, 0, RIGHT] }), P(G.cyl(0.011, 0.011, 0.016, 6), K.yellow, SX + s * 0.032, 0.026, TZ - 0.02, { r: [0, 0, RIGHT], noCast: true }),
      P(G.cyl(0.014, 0.014, 0.012, 7), K.dark, SX + s * 0.026, 0.014, TZ + 0.034, { r: [0, 0, RIGHT] }),
    ]),
    ...put(folk({ body: K.blue, legs: K.navy, head: SKIN[1], hat: 'boater', tint: K.straw, band: K.red }), SX, 0.04, TZ - 0.022, 0, 0.6, -0.45),
  );
  keep(SX, SZ + 0.1, stalls, 0.45);

  // The stewards' tower at the east end of the infield: a white box on legs under a peaked roof.
  const WX = 1.12;
  const WZ = CZ - 0.06;
  keep(WX, WZ, [
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([sx, sz]) => [stick(K.white, [WX + sx * 0.05, 0, WZ + sz * 0.05], [WX + sx * 0.036, 0.15, WZ + sz * 0.036], 0.008)]),
    ...[0, 1].map((i) => stick(K.white, [WX - 0.046, 0.04, WZ + (i ? 0.046 : -0.046)], [WX + 0.04, 0.13, WZ + (i ? 0.04 : -0.04)], 0.005, FLAT)),
    blk(0.1, 0.008, 0.1, K.woodMid, WX, 0.15, WZ),
    P(pierced(0.084, 0.07, 0.006, [[0, 0.026, 0.05, 0.03, 0]]), K.white, WX, 0.158, WZ + 0.036), P(pierced(0.084, 0.07, 0.006, [[0, 0.026, 0.05, 0.03, 0]]), K.white, WX, 0.158, WZ - 0.042),
    blk(0.006, 0.07, 0.078, K.white, WX - 0.039, 0.158, WZ), P(pierced(0.078, 0.07, 0.006, [[0, 0.026, 0.044, 0.03, 0]]), K.white, WX + 0.036, 0.158, WZ, { r: [0, RIGHT, 0] }),
    blk(0.07, 0.05, 0.07, K.window, WX, 0.164, WZ, FLAT),
    P(frustum(0.12, 0.12, 0.012, 0.012, 0.06), K.slate, WX, 0.228, WZ),
    cyl(0.003, 0.003, 0.09, 4, K.iron, WX, 0.288, WZ, FLAT),
    // the steps down
    ...[0, 1, 2, 3, 4].map((i) => blk(0.03, 0.006, 0.014, K.woodMid, WX + 0.066 + i * 0.012, 0.118 - i * 0.03, WZ + 0.02, FLAT)),
    stick(K.white, [WX + 0.06, 0.15, WZ + 0.038], [WX + 0.12, 0.012, WZ + 0.038], 0.005, FLAT),
  ]);
  const towerFlag = pennant(0.07, 0.036, [K.red, K.white]);
  towerFlag.position.set(WX, 0.354, WZ);
  if (near(WX, WZ)) g.add(towerFlag);

  // The groundsman treading the turf back in, his barrow and his fork.
  const GX = -0.4;
  const GZ = CZ + 0.24;
  keep(GX, GZ, [
    ...put(folk({ body: K.cream, legs: '#7a5838', head: SKIN[2], hat: 'cap', tint: '#7a5838', hands: [[0.03, 0.05, 0.03], null] }), GX, 0, GZ, 2.4, 0.64, 0.25),
    stick(K.woodDark, [GX + 0.035, 0, GZ - 0.01], [GX + 0.02, 0.07, GZ - 0.03], 0.004, FLAT),
    blk(0.05, 0.022, 0.034, K.green, GX - 0.07, 0.016, GZ + 0.02), P(G.cyl(0.014, 0.014, 0.008, 7), K.dark, GX - 0.1, 0.014, GZ + 0.02, { r: [RIGHT, 0, 0] }),
    ...[-1, 1].map((s) => stick(K.woodMid, [GX - 0.05, 0.034, GZ + 0.02 + s * 0.014], [GX - 0.012, 0.04, GZ + 0.02 + s * 0.016], 0.004, FLAT)),
    egg(K.turfDark, GX - 0.07, 0.04, GZ + 0.02, 0.02, 0.01, 0.014, FLAT, 5, 3),
    ...[[0.05, 0.04], [0.09, -0.02], [0.02, -0.06]].map(([x, z]) => egg('#8a6a3c', GX + x, 0.002, GZ + z, 0.012, 0.004, 0.009, FLAT, 5, 3)),
  ]);

  // ------------------------------------------------------------ the field

  const horses = STABLE.map((look, i) => {
    const frames = {};
    const add = (name, legs, neck, fly, jockey) => {
      const m = paint(`vc|horse|${i}|${name}`, () => put([...horseParts(look, legs, neck, fly), ...(jockey ? jockeyParts(look, jockey) : [])], 0, 0, 0, 0, HS));
      m.visible = false;
      g.add(m);
      frames[name] = m;
    };
    add('push', 'push', 'race', true, 'race');
    add('fly', 'fly', 'race', true, 'race');
    add('land', 'land', 'race', true, 'race');
    add('gather', 'gather', 'race', true, 'race');
    if (i === 0) {
      add('walkA', 'walkA', 'up', false, 'up');
      add('walkB', 'walkB', 'up', false, 'up');
      add('halt', 'stand', 'up', false, 'up');
      add('cheer', 'hoof', 'up', false, 'cheer');
    }
    if (i === 4) {
      add('skid', 'skid', 'back', true, null);
      add('over', 'stand', 'over', false, null);
      add('look', 'stand', 'up', false, null);
      add('walkA', 'walkA', 'low', false, null);
      add('walkB', 'walkB', 'low', false, null);
      add('graze', 'stand', 'graze', false, null);
      add('nibble', 'hoof', 'nibble', false, null);
    }
    return frames;
  });
  const STRIDE = ['push', 'fly', 'land', 'gather'];
  const PITCH = { push: 0.07, fly: 0.02, land: -0.08, gather: 0 };
  /** Shows horse i in one of its frames at x, y, z, heading the way dx, dz points. */
  const pose = (i, name, x, y, z, dx, dz, pitch = 0) => {
    const frames = horses[i];
    const seen = near(x, z, 0.3);
    for (const key in frames) frames[key].visible = seen && key === name;
    if (seen) {
      frames[name].position.set(x, y, z);
      frames[name].rotation.set(0, Math.atan2(-dz, dx), pitch);
    }
  };
  /** Horse i galloping `d` round the course, `off` out from the middle of the track. */
  const gallop = (i, d, off) => {
    onTrack(d, off, at);
    const name = STRIDE[((Math.floor((d / 0.3) * 4) % 4) + 4) % 4];
    pose(i, name, at.x, 0.008 + (name === 'fly' ? 0.008 : 0), at.z, at.dx, at.dz, PITCH[name]);
  };
  /** A walk: two frames in turn. */
  const walk = (i, x, z, dx, dz, d) => pose(i, Math.floor(d / 0.045) % 2 ? 'walkA' : 'walkB', x, 0.008 + Math.abs(Math.sin((d / 0.045) * Math.PI)) * 0.004, z, dx, dz);

  // The grey's jockey once they have parted, in his three states.
  const loose = { fly: null, sit: null, stand: null };
  for (const key of Object.keys(loose)) {
    loose[key] = paint(`vc|jockey|${key}`, () => put(looseJockey(STABLE[4], key), 0, 0, 0, 0, HS));
    loose[key].visible = false;
    loose[key].rotation.order = 'YXZ';
    g.add(loose[key]);
  }
  const jockey = (name, x, y, z, ry = 0, rx = 0, rz = 0) => {
    for (const key in loose) loose[key].visible = key === name && near(x, z, 0.2);
    if (name && loose[name].visible) {
      loose[name].position.set(x, y, z);
      loose[name].rotation.set(rx, ry, rz);
    }
  };
  const splash = burst('vc|splash', WATER_DROPS, 0.2);
  splash.scale.setScalar(0.05);
  splash.position.set(POND_AT[0], 0, POND_AT[1]);
  g.add(splash);
  const rings = [0, 1].map(() => {
    const ring = ghost(live(P(G.tor(0.05, 0.004, 3, 14), '#ffffff', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true })));
    ring.visible = false;
    g.add(ring);
    return ring;
  });

  // Two stewards in white coats and bowlers, and the man with the wreath.
  const helper = (key, o, s = 0.64) => {
    const m = paint(`vc|man|${key}`, () => put(folk(o), 0, 0, 0, 0, s));
    m.rotation.order = 'YXZ';
    g.add(m);
    return m;
  };
  const stewards = [
    helper('steward0', { body: K.white, legs: K.dark, head: SKIN[0], hat: 'bowler', tint: K.dark, hands: [[0.04, 0.11, 0.03], [-0.03, 0.06, 0.02]] }),
    helper('steward1', { body: K.white, legs: '#8a8fa3', head: SKIN[2], hat: 'bowler', tint: '#7a5838', hands: [[0.03, 0.06, 0.02], [-0.04, 0.12, 0.03]] }),
  ];
  const usher = helper('usher', { body: K.red, legs: K.white, head: SKIN[1], hat: 'top', tint: K.dark, band: K.gold, hands: [[0.024, 0.15, 0.03], [-0.024, 0.15, 0.03]] });
  const wreath = live(group());
  const garland = paint('vc|wreath', () => [
    P(G.tor(0.046, 0.012, 5, 12), K.hedge, 0, 0, 0),
    ...Array.from({ length: 8 }, (_, i) => ball(0.011, [K.red, K.white, K.yellow, K.pink][i % 4], Math.cos((i / 8) * TAU) * 0.048, Math.sin((i / 8) * TAU) * 0.048, 0.008, null, 5, 3)),
  ]);
  garland.rotation.y = RIGHT;
  wreath.add(garland);
  g.add(wreath);
  const flash = ghost(live(P(G.ico(0.03, 0), glow('#ffffff', '#fff3b0', 1.6), 1.07, 0.12, -0.6, FLAT)));
  flash.visible = false;
  if (near(1.07, -0.6)) g.add(flash);
  // Two ducks on the far end of the pond, who keep well out of it all.
  const WATER = -0.08;
  const ducks = paint('vc|ducks', () => [...duckParts('#fffaf0', 0, 0, 1), ...duckParts('#c98d5a', -0.07, 0.03, 0.85)]);
  g.add(ducks);

  // ------------------------------------------------------------ the race

  const V = 0.95; // racing pace, in tiles a second
  const CANTER = 0.42;
  /** How far the field has come by `s`: flat out to the line, then easing to a canter. */
  const run = (s) => (s <= 3.3 ? V * s : s <= 5.3 ? V * 3.3 + V * (s - 3.3) - ((V - CANTER) / 4) * (s - 3.3) ** 2 : V * 3.3 + V * 2 - (V - CANTER) + CANTER * (s - 5.3));
  const START = D_FINISH - V * 2.6; // where the leader is when the face is finished: 2.6 s from the line
  // The winner turns in at the gate.
  const IN = [[0.62, CZ - TR - 0.07], [0.8, CZ - TR - 0.07], [0.86, -0.5], [0.86, -0.66]];
  const S_IN = (TL + IN[0][0] - START) / V;
  // The grey leaves the track here, and this is its way to the brush.
  const OUT = [[-0.95, CZ - TR - 0.02], [-0.72, CZ - TR - 0.02], [-0.55, CZ], [-0.27, CZ]];
  const S_OUT = (TL + OUT[0][0] - (START - 1.1)) / V;
  const S_STOP = S_OUT + 1.2;
  const POND = POND_AT;
  const BANK = [0.24, CZ + 0.2];
  const MEADOW = [-0.66, CZ + 0.14]; // where the grey ends up grazing
  const S_SPLASH = S_STOP + 0.62;
  const stewardWay = [[1.02, CZ + 0.14], [0.9, CZ + 0.245], [0.5, CZ + 0.25], [0.34, CZ + 0.235]];
  const wayLength = stewardWay.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - stewardWay[i][0], p[1] - stewardWay[i][1]), 0);
  const onWay = (d, out) => {
    let left = Math.max(0, d);
    for (let i = 0; i < stewardWay.length - 1; i++) {
      const a = stewardWay[i];
      const b = stewardWay[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= len || i === stewardWay.length - 2) {
        const k = Math.min(1, left / len);
        out.x = lerp(a[0], b[0], k);
        out.z = lerp(a[1], b[1], k);
        out.dx = b[0] - a[0];
        out.dz = b[1] - a[1];
        return out;
      }
      left -= len;
    }
    return out;
  };

  const play = (t, s) => {
    ducks.position.set(0.7 + Math.sin(t * 0.3) * 0.08, WATER + 0.002 + Math.sin(t * 2.2) * 0.002, CZ + Math.cos(t * 0.3) * 0.05);
    ducks.rotation.y = -t * 0.3 + Math.PI;
    ducks.visible = near(0.7, CZ);
    towerFlag.rotation.y = Math.sin(t * 3.1) * 0.35;
    if (s < 0) {
      // Before the face is done: a morning canter, all five in file.
      for (let i = 0; i < 5; i++) gallop(i, CANTER * t - i * 0.37, i % 2 ? 0.02 : -0.03);
      jockey(null);
      for (const m of stewards) m.visible = false;
      usher.visible = wreath.visible = flash.visible = splash.visible = false;
      for (const ring of rings) ring.visible = false;
      return;
    }
    const D = run(s);
    // Second, third and fourth: racing in a bunch, then strung out at a canter for good.
    const ease = smooth((s - 3.4) / 3);
    gallop(1, START + D - 0.26 + 0.11 * hump(s, 0.5, 2.9), lerp(-0.07, -0.03, ease));
    // (kept a horse's width apart side by side, or a length and a half apart in file: no two
    // of them ever run through each other, legs flung out included)
    gallop(2, START + D - lerp(0.52, 0.72, ease), lerp(0.035, -0.03, ease));
    gallop(3, START + D - lerp(0.78, 1.14, ease), lerp(-0.07, -0.03, ease));

    // The winner: over the line, in at the gate, round to face the crowd, and the wreath.
    if (s < S_IN) {
      gallop(0, START + V * s, 0.07);
    } else if (s < S_IN + 0.95) {
      const k = (s - S_IN) / 0.95;
      const p = 1 - (1 - k) ** 2;
      bezier(IN[0], IN[1], IN[2], IN[3], p, at);
      if (k < 0.55) {
        const name = STRIDE[Math.floor(p * 9) % 4];
        pose(0, name, at.x, 0.008, at.z, at.dx, at.dz, PITCH[name] * 0.6);
      } else walk(0, at.x, at.z, at.dx, at.dz, p * 0.42);
    } else {
      const turn = smooth((s - S_IN - 1.15) / 0.8);
      const a = RIGHT * (1 - turn);
      const name = turn > 0 && turn < 1 ? (Math.floor(s * 7) % 2 ? 'walkA' : 'walkB') : s > S_IN + 4.2 ? 'cheer' : 'halt';
      pose(0, name, IN[3][0], 0.008, IN[3][1], Math.cos(a), -Math.sin(a));
    }
    const u = s - S_IN;
    usher.visible = wreath.visible = near(0.95, -0.7, 0.3);
    if (usher.visible) {
      const step = smooth((u - 1.9) / 0.9);
      const ux = lerp(1.05, 1.0, step);
      const uz = lerp(-0.85, -0.775, step);
      usher.position.set(ux, 0.006 + Math.abs(Math.sin(step * Math.PI * 3)) * 0.008, uz);
      usher.rotation.set(0, lerp(-0.6, 0.35, step), 0);
      // Out of his hands, up over the horse's ears, and down its neck.
      const lift = smooth((u - 3.0) / 0.55);
      const drop = smooth((u - 3.55) / 0.55);
      const hx = ux + 0.012;
      const hz = uz + 0.03;
      wreath.position.set(lerp(lerp(hx, 1.085, lift), 0.96, drop), lerp(lerp(0.112, 0.262, lift), 0.184, drop), lerp(lerp(hz, -0.66, lift), -0.66, drop));
      wreath.rotation.set(0, 0, lerp(RIGHT, 1.06, lift));
      if (drop >= 1 && s > S_IN + 4.2) usher.position.y = 0.006 + Math.abs(Math.sin(t * 5)) * 0.008 * hump(s, S_IN + 4.2, S_IN + 7);
    }
    flash.visible = flash.parent != null && [4.45, 5.0, 5.9].some((f) => u > f && u < f + 0.09);

    // The grey.
    const v = s - S_OUT;
    let thrown = false;
    if (v < 0) {
      gallop(4, START - 1.1 + V * s, 0.02);
    } else if (s < S_STOP) {
      const k = v / 1.2;
      const p = 1.14 * k - 0.14 * k * k;
      bezier(OUT[0], OUT[1], OUT[2], OUT[3], p, at);
      const over = hump(p, 0.12, 0.66);
      if (over > 0) pose(4, 'fly', at.x, 0.008 + over * 0.1, at.z, at.dx, at.dz, Math.cos(((p - 0.12) / 0.54) * Math.PI) * 0.28);
      else if (p > 0.86) pose(4, 'skid', at.x, 0.008, at.z, at.dx, at.dz, 0);
      else {
        const name = STRIDE[Math.floor(p * 12) % 4];
        pose(4, name, at.x, 0.008, at.z, at.dx, at.dz, PITCH[name]);
      }
    } else if (s < S_STOP + 0.35) {
      thrown = true;
      pose(4, 'skid', OUT[3][0], 0.008, OUT[3][1], 1, 0, -0.1 * hump(s, S_STOP, S_STOP + 0.35));
    } else if (s < S_STOP + 2.3) {
      thrown = true;
      // It looks over the brush at what it has done.
      pose(4, Math.sin((s - S_STOP) * 2.6) > -0.2 ? 'over' : 'look', OUT[3][0], 0.008, OUT[3][1], 1, 0);
    } else {
      thrown = true;
      const w = s - S_STOP - 2.3;
      const turn = smooth(w / 0.9);
      const go = clamp01((w - 0.9) / 2.4);
      const hx = MEADOW[0] - OUT[3][0];
      const hz = MEADOW[1] - OUT[3][1];
      const home = Math.atan2(-hz, hx);
      const a = (home > 0 ? home : home + TAU) * turn;
      if (go <= 0) pose(4, Math.floor(w * 6) % 2 ? 'walkA' : 'walkB', OUT[3][0], 0.008, OUT[3][1], Math.cos(a), -Math.sin(a));
      else if (go < 1) walk(4, OUT[3][0] + hx * go, OUT[3][1] + hz * go, hx, hz, go * Math.hypot(hx, hz));
      else pose(4, Math.sin(t * 1.3) > 0.55 ? 'nibble' : 'graze', MEADOW[0], 0.008, MEADOW[1], hx, hz);
    }
    horses[4].push.visible = horses[4].push.visible && !thrown;

    // Its jockey: on over the brush, down into the pond, up under a lily pad, out, and furious.
    const j = s - S_STOP;
    if (!thrown) jockey(null);
    else if (j < 0.62) {
      const k = j / 0.62;
      const from = OUT[3][0] - 0.01;
      jockey('fly', lerp(from, POND[0], k), lerp(0.2, WATER, k * k) + Math.sin(k * Math.PI) * 0.1, POND[1], 0, 0, 0.5 - k * 1.9);
    } else if (j < 1.0) jockey(null);
    else if (j < 2.9) {
      const rise = smooth((j - 1.0) / 0.35);
      jockey('sit', POND[0], WATER - 0.11 + rise * 0.1 + Math.sin(j * 5) * 0.003, POND[1], 1.2 + Math.sin(j * 3) * 0.3);
    } else if (j < 4.3) {
      const k = (j - 2.9) / 1.4;
      jockey('stand', POND[0], WATER - 0.058 + Math.abs(Math.sin(k * 16)) * 0.006, lerp(POND[1], BANK[1] - 0.105, k), 0, 0.12);
    } else if (j < 4.8) {
      const k = (j - 4.3) / 0.5;
      jockey('stand', BANK[0], lerp(WATER - 0.058, 0.004, k) + Math.sin(k * Math.PI) * 0.09, lerp(BANK[1] - 0.105, BANK[1], smooth(k)), 0, 0.2 * (1 - k));
    } else {
      // Hopping mad for a while, then only cross.
      const mad = 1 - smooth((j - 9) / 3);
      jockey('stand', BANK[0], 0.004 + Math.abs(Math.sin(t * (5 + mad * 5))) * (0.012 + 0.03 * mad), BANK[1], Math.PI + 0.9 + Math.sin(t * 2.2) * 0.5 * mad);
    }
    burstPose(splash, (j - 0.6) / 0.6, POND[0], WATER, POND[1], { size: 0.2, height: 0.2 });
    rings.forEach((ring, i) => {
      const k = (j - 0.62 - i * 0.3) / 1.3;
      ring.visible = k > 0 && k < 1 && near(POND[0], POND[1]);
      ring.position.set(POND[0], WATER + 0.004, POND[1]);
      ring.scale.setScalar(0.6 + k * 2.6);
    });

    // The stewards: down the steps and round the south bank to haul him out.
    stewards.forEach((m, i) => {
      const d = (s - S_SPLASH - 0.25 - i * 0.5) * 0.36;
      const end = wayLength - i * 0.19;
      onWay(Math.min(d, end), at);
      m.visible = d > 0 && near(at.x, at.z, 0.2);
      if (!m.visible) return;
      const there = d >= end;
      m.position.set(at.x, there ? Math.abs(Math.sin(t * 3 + i * 2)) * 0.004 : Math.abs(Math.sin(d * 40)) * 0.014, at.z);
      m.rotation.set(there ? 0 : 0.2, there ? Math.atan2(BANK[0] - at.x, BANK[1] - 0.1 - at.z) : Math.atan2(at.dx, at.dz), 0);
    });
  };

  span(g, [[-1.6, 0.3, CZ - 0.6], [1.6, 0.3, CZ + 0.6]]);
  g.userData.tick = (env) => play(env.t, sinceOf(env));
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Longchamp: the stand

/** A cheap hat for a face in the crowd, its brim on y = 0. */
function crowdHat(kind, tint, band) {
  if (kind === 'top') return [cyl(0.036, 0.036, 0.004, 6, tint, 0, 0, 0, FLAT), cyl(0.023, 0.021, 0.036, 5, tint, 0, 0.004, 0)];
  if (kind === 'boater') return [cyl(0.041, 0.041, 0.004, 6, tint, 0, 0, 0, FLAT), cyl(0.024, 0.024, 0.014, 5, band, 0, 0.004, 0)];
  if (kind === 'wide') return [cyl(0.054, 0.054, 0.004, 7, tint, 0, 0, 0, FLAT), cyl(0.016, 0.024, 0.014, 5, tint, 0, 0.004, 0), ball(0.011, band, 0.02, 0.014, 0.01, FLAT, 4, 3)];
  if (kind === 'huge') return [cyl(0.074, 0.074, 0.004, 8, tint, 0, 0, 0, FLAT), cyl(0.02, 0.028, 0.018, 5, tint, 0, 0.004, 0), ball(0.014, band, 0.026, 0.02, 0.012, FLAT, 4, 3), ball(0.012, K.white, -0.02, 0.018, 0.016, FLAT, 4, 3)];
  if (kind === 'bowler') return [cyl(0.035, 0.035, 0.004, 6, tint, 0, 0, 0, FLAT), cyl(0.016, 0.025, 0.02, 5, tint, 0, 0.004, 0)];
  if (kind === 'cap') return [cyl(0.029, 0.03, 0.012, 5, tint, 0, 0, 0, FLAT), box(0.03, 0.004, 0.02, tint, 0, 0.002, 0.028, FLAT)];
  return [];
}

/** One of the crowd from what was dealt to it, sitting tight or (`up`) on its feet with its arms in the air. */
function fan(d, up) {
  const p = [cyl(0.02, d.lady ? 0.037 : 0.026, 0.094, 5, d.body, 0, 0, 0), ball(0.028, d.head, 0, 0.118, 0, null, 5, 3)];
  const waving = up && d.waves;
  if (d.hat) p.push(...put(crowdHat(d.hat, d.tint, d.band), waving ? 0.05 : 0, waving ? 0.176 : 0.142, waving ? 0.012 : 0, 0, 1, 0, waving ? -0.5 : 0));
  if (d.glass) {
    p.push(box(0.034, 0.013, 0.016, K.dark, 0, 0.122, 0.03, FLAT));
    for (const s of [-1, 1]) p.push(stick(d.body, [s * 0.022, 0.086, 0], [s * 0.02, 0.118, 0.028], 0.01, FLAT));
  } else if (up) {
    p.push(stick(d.body, [0.022, 0.086, 0], [0.05, 0.16, 0.012], 0.011, FLAT));
    if (!d.oneArm) p.push(stick(d.body, [-0.022, 0.086, 0], [-0.048, 0.156, 0.012], 0.011, FLAT));
  }
  return p;
}

/** Deals a spectator. */
function dealFan(q) {
  const lady = q() < 0.46;
  const hat = lady ? pick(q, ['wide', 'wide', 'huge', 'boater', null]) : pick(q, ['top', 'top', 'boater', 'bowler', 'cap', null]);
  return {
    lady,
    hat,
    tint: hat === 'top' || hat === 'bowler' ? pick(q, [K.dark, '#8a8fa3', K.navy, K.dark]) : hat === 'boater' ? K.straw : pick(q, [K.white, K.pink, K.yellow, K.violet, K.straw, K.red, K.mint]),
    band: pick(q, [K.red, K.pink, K.yellow, K.blue, K.white]),
    body: lady ? pick(q, [K.pink, K.white, K.sky, K.yellow, K.violet, K.mint, K.rose, K.red, K.orange]) : pick(q, [K.navy, K.dark, '#8a8fa3', K.blue, K.cream, '#7a5838', K.teal]),
    head: pick(q, SKIN),
    waves: q() < 0.3,
    oneArm: q() < 0.35,
    glass: q() < 0.1,
    size: q() < 0.12 ? 0.4 : 0.52 + q() * 0.1,
  };
}

/** The crowd's mood: 0 calm, 1 beside itself. The race, and a cheer now and then for good. */
const uproar = (s) => (s < 0.25 ? 0 : Math.max(1 - smooth((s - 6.5) / 2.5), s > 12 ? hump(s % 15, 0, 2.4) : 0));

/**
 * The long white stand of Longchamp, along its X, facing +z: six open terraces packed with
 * racegoers (toppers, boaters, hats like cartwheels, parasols, field glasses, a boy standing on
 * the bench), the boxes above them behind a balustrade, and over those the roof that sweeps up
 * and forward on iron columns, bunting along its edge and a clock in its gable. A stair pavilion
 * with a slate cap and a tricolour closes either end. When the face is finished the terraces are
 * on their feet for the race, hats in the air.
 */
export function vcGrandstand({ seed = 3 } = {}) {
  const g = group();
  const Q = rng(seed * 31 + 7);
  const LEN = 1.24;
  const HALF = LEN / 2;
  const FRONT = 0.19;
  const TREAD = 0.042;
  const RISE = 0.03;
  const BACK = -0.062;
  const N = 6;
  const tierY = (i) => 0.04 + i * RISE;
  const tierZ = (i) => FRONT - i * TREAD;
  for (let i = 0; i < N; i++) {
    const y0 = i ? tierY(i - 1) : 0;
    g.add(blk(LEN, tierY(i) - y0, tierZ(i) - BACK, i % 2 ? K.cream : K.white, 0, y0, (tierZ(i) + BACK) / 2));
    g.add(box(LEN - 0.02, 0.005, 0.011, '#2f8f5b', 0, tierY(i) + 0.0025, tierZ(i) - TREAD + 0.009, FLAT));
    for (const x of [-0.31, 0.31]) g.add(box(0.05, RISE / 2, TREAD / 2, K.sandPale, x, tierY(i) + RISE / 4, tierZ(i) - TREAD * 0.75, FLAT));
  }
  // The front wall in racing stripes, a gap at the foot of either stair.
  for (const [x0, x1] of [[-HALF, -0.34], [-0.28, 0.28], [0.34, HALF]]) {
    g.add(blk(x1 - x0, 0.066, 0.008, K.white, (x0 + x1) / 2, 0, FRONT + 0.004));
    const n = Math.round((x1 - x0) / 0.07);
    for (let i = 0; i < n; i += 2) g.add(box(mm((x1 - x0) / n), 0.04, 0.003, K.red, x0 + ((i + 0.5) * (x1 - x0)) / n, 0.036, FRONT + 0.009, FLAT));
  }
  // The hall behind: an arcade to the lawns at the back, the boxes on its roof.
  g.add(blk(LEN, 0.19, 0.128, K.white, 0, 0, -0.126));
  g.add(box(LEN - 0.02, 0.15, 0.003, K.window, 0, 0.08, -0.1915, FLAT));
  const arcade = P(pierced(LEN, 0.19, 0.008, Array.from({ length: 10 }, (_, i) => [mm((i - 4.5) * 0.12), 0, 0.074, 0.082, 1])), K.cream, 0, 0, -0.193);
  arcade.rotation.y = Math.PI;
  g.add(arcade);
  g.add(blk(LEN + 0.02, 0.012, 0.15, K.creamShade, 0, 0.19, -0.12));
  g.add(blk(LEN, 0.165, 0.02, K.white, 0, 0.202, -0.18));
  for (let i = 0; i < 9; i++) {
    g.add(box(0.07, 0.085, 0.003, K.window, (i - 4) * 0.136, 0.268, -0.169, FLAT));
    g.add(box(0.06, 0.07, 0.003, K.window, (i - 4) * 0.136, 0.275, -0.191, FLAT), box(0.07, 0.008, 0.008, K.creamShade, (i - 4) * 0.136, 0.236, -0.193, FLAT));
  }
  g.add(box(LEN, 0.006, 0.01, K.white, 0, 0.235, -0.05, FLAT), box(LEN, 0.005, 0.008, K.white, 0, 0.205, -0.05, FLAT));
  for (let i = 0; i <= 24; i++) g.add(box(0.006, 0.03, 0.006, K.white, -HALF + 0.003 + (i * (LEN - 0.006)) / 24, 0.218, -0.05, FLAT));
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.2;
    g.add(cyl(0.006, 0.008, 0.15, 5, '#2f8f5b', x, 0.202, -0.056));
    for (const s of [-1, 1]) g.add(stick('#2f8f5b', [x, 0.312, -0.056], [x + s * 0.04, 0.35, -0.056], 0.005, FLAT));
    g.add(stick('#2f8f5b', [x, 0.31, -0.056], [x, 0.398, 0.05], 0.005, FLAT));
  }
  // The roof: low at the back and swept up and out over the terraces like the peak of a cap.
  // White ribs follow its curve; bunting hangs along its edge; the clock sits in a gable on it.
  const WIDE = LEN + 0.06;
  const roof = geo('vc|stand|roof', () => {
    const top = [[-0.215, 0.345], [-0.12, 0.352], [-0.02, 0.376], [0.07, 0.42], [0.135, 0.47]];
    const low = [[0.135, 0.46], [0.07, 0.408], [-0.02, 0.362], [-0.12, 0.337], [-0.215, 0.327]];
    const s = new THREE.Shape();
    s.moveTo(-top[0][0], top[0][1]);
    s.splineThru(top.slice(1).map(([z, y]) => new THREE.Vector2(-z, y)));
    s.lineTo(-low[0][0], low[0][1]);
    s.splineThru(low.slice(1).map(([z, y]) => new THREE.Vector2(-z, y)));
    s.closePath();
    const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 5 });
    e.rotateY(RIGHT);
    e.translate(-0.5, 0, 0);
    return e;
  });
  g.add(P(roof, K.slate, 0, 0, 0, { s: [WIDE, 1, 1] }));
  for (let i = 0; i < 11; i++) g.add(P(roof, K.white, (i - 5) * 0.129, 0.004, 0.002, { s: [0.008, 1, 1], noCast: true }));
  g.add(box(WIDE + 0.01, 0.016, 0.007, K.white, 0, 0.464, 0.137), box(WIDE + 0.01, 0.024, 0.007, K.white, 0, 0.336, -0.218));
  for (let i = 0; i < 30; i++) g.add(P(G.cone(0.014, 0.026, 3), [K.red, K.white, K.blue, K.yellow][i % 4], -WIDE / 2 + 0.022 + (i * (WIDE - 0.044)) / 29, 0.443, 0.137, { r: [Math.PI, 0, 0], s: [1, 1, 0.25], noCast: true }));
  g.add(blk(0.12, 0.074, 0.03, K.white, 0, 0.4, 0.05), P(ridgeRoof(0.14, 0.05, 0.034), K.slateDark, 0, 0.474, 0.05));
  g.add(P(G.cyl(0.024, 0.024, 0.006, 10), K.cream, 0, 0.445, 0.067, { r: [RIGHT, 0, 0], noCast: true }), P(G.tor(0.024, 0.004, 3, 10), gilt(), 0, 0.445, 0.069, FLAT));
  g.add(box(0.004, 0.02, 0.003, K.dark, 0.003, 0.453, 0.071, { r: [0, 0, -0.3], noCast: true }), box(0.004, 0.014, 0.003, K.dark, -0.005, 0.447, 0.071, { r: [0, 0, 1.2], noCast: true }));

  // The stair pavilions.
  const flags = [];
  for (const s of [-1, 1]) {
    const px = s * (HALF + 0.066);
    g.add(blk(0.13, 0.37, 0.24, K.white, px, 0, -0.08));
    g.add(box(0.1, 0.3, 0.003, K.window, px, 0.17, 0.0405, FLAT));
    g.add(P(pierced(0.13, 0.37, 0.008, [[0, 0, 0.052, 0.07, 1], [0, 0.17, 0.034, 0.07, 1], [0, 0.29, 0.04, 0, 2]]), K.cream, px, 0, 0.042));
    g.add(box(0.003, 0.3, 0.2, K.window, px + s * 0.0655, 0.17, -0.08, FLAT));
    const end = P(pierced(0.24, 0.37, 0.008, [[-0.06, 0.04, 0.04, 0.09, 1], [0.06, 0.04, 0.04, 0.09, 1], [-0.06, 0.2, 0.036, 0.07, 1], [0.06, 0.2, 0.036, 0.07, 1], [0, 0.29, 0.04, 0, 2]]), K.cream, px + s * 0.067, 0, -0.08);
    end.rotation.y = s * RIGHT;
    g.add(end);
    g.add(box(0.148, 0.012, 0.258, K.creamShade, px, 0.376, -0.08), box(0.16, 0.01, 0.27, K.white, px, 0.387, -0.08));
    g.add(P(frustum(0.15, 0.26, 0.04, 0.09, 0.12), K.slate, px, 0.392, -0.08), blk(0.05, 0.008, 0.1, K.zinc, px, 0.512, -0.08, FLAT));
    for (const c of [-1, 1]) g.add(ball(0.007, gilt(), px, 0.526, -0.08 + c * 0.045, FLAT, 5, 3));
    g.add(cyl(0.003, 0.004, 0.14, 4, K.iron, px, 0.52, -0.08, FLAT));
    const flag = pennant(0.09, 0.05, [K.blue, K.white, K.red]);
    flag.position.set(px, 0.632, -0.08);
    g.add(flag);
    flags.push(flag);
    // steps up to its door, a lamp either side
    g.add(blk(0.09, 0.012, 0.03, K.stoneShade, px, 0, 0.058), blk(0.07, 0.012, 0.016, K.stoneShade, px, 0.012, 0.052, FLAT));
  }

  // The boxes: a few of the quality, who do not jump about.
  for (let i = 0; i < 8; i++) {
    const d = dealFan(Q);
    const x = -HALF + 0.08 + i * 0.155 + (Q() - 0.5) * 0.05;
    const parts = fan({ ...d, hat: d.lady ? 'huge' : 'top', glass: i === 2 || i === 6 }, false);
    if (d.lady && i % 2) parts.push(...parasol(pick(Q, [K.pink, K.yellow, K.white, K.sky]), [0.03, 0.09, 0], 0.25, pick(Q, [K.white, K.red])));
    g.add(...put(parts, x, 0.202, -0.085, (Q() - 0.5) * 0.5, 0.56));
  }

  // The terraces. Three sets, so that they do not all go up together, each in its two moods;
  // and a few who keep their seats whatever happens, under a parasol.
  const sets = [[], [], []];
  const still = [];
  let k = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < 16; j++) {
      const x = -HALF + 0.045 + (j * (LEN - 0.09)) / 15 + (i % 2) * 0.02 - 0.01;
      const d = dealFan(Q);
      if (Math.abs(Math.abs(x) - 0.31) < 0.036 || Q() < 0.2) continue;
      const seat = { d, x, y: tierY(i) + 0.001, z: tierZ(i) - 0.02, turn: (Q() - 0.5) * 0.5 };
      if (d.lady && d.hat !== 'huge' && Q() < 0.2) still.push(seat);
      else sets[k++ % 3].push(seat);
    }
  }
  // The boy on the bench, and his sister on her father's shoulders.
  sets[0].push({ d: { ...dealFan(Q), lady: false, hat: 'cap', tint: K.red, body: K.yellow, size: 0.42, glass: false, waves: true }, x: 0.44, y: tierY(2) + 0.03, z: tierZ(2) - 0.034, turn: 0.3 });
  sets[1].push({ d: { ...dealFan(Q), lady: true, hat: 'boater', tint: K.straw, body: K.pink, size: 0.36, glass: false }, x: -0.5, y: tierY(4) + 0.075, z: tierZ(4) - 0.02, turn: -0.2 });
  for (const seat of still) {
    g.add(...put([...fan(seat.d, false), ...parasol(pick(Q, [K.pink, K.yellow, K.white, K.sky, K.violet, K.red]), [0.03, 0.09, 0], 0.2 + Q() * 0.2, pick(Q, [K.white, K.yellow]))], seat.x, seat.y, seat.z, seat.turn, seat.d.size));
  }
  const moods = sets.map((seats, i) => [false, true].map((up) => {
    const m = paint(`vc|stand|${seed}|${i}|${up}`, () => seats.flatMap((seat) => put(fan(seat.d, up), seat.x, seat.y, seat.z, seat.turn, seat.d.size)));
    g.add(m);
    return m;
  }));

  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const wild = uproar(s);
    moods.forEach(([calm, up], i) => {
      const on = wild > 0.12 + i * 0.1;
      calm.visible = !on;
      up.visible = on;
      up.position.y = on ? Math.abs(Math.sin(env.t * 8.5 + i * 2.1)) * 0.024 * wild : 0;
      calm.position.x = Math.sin(env.t * 0.9 + i * 2 + ph) * 0.003;
    });
    flags.forEach((flag, i) => {
      flag.rotation.y = Math.sin(env.t * 3 + i * 1.7 + ph) * 0.4;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Longchamp: round the course

/**
 * The old mill of Longchamp, all that is left of the abbey: a round white tower that narrows
 * upward, a cap of brown shingles with a gilt weathercock, four sails that turn (two with their
 * cloths set, two bare), a blue door up three steps, sacks of flour by it and the miller's cat on
 * them, ivy up the weather side, and somebody at the top window watching the race.
 */
export function vcWindmill() {
  const g = group();
  g.add(cyl(0.2, 0.235, 0.022, 12, K.stoneShade, 0, 0, 0), cyl(0.176, 0.19, 0.02, 12, K.stone, 0, 0.022, 0));
  g.add(P(turned([[0, 0], [0.165, 0], [0.166, 0.03], [0.152, 0.06], [0.118, 0.52], [0.128, 0.535], [0.128, 0.55], [0, 0.55]], 12), K.white, 0, 0.04, 0));
  for (const [y, r] of [[0.2, 0.146], [0.37, 0.134]]) g.add(cyl(r - 0.004, r, 0.012, 12, K.creamShade, 0, y, 0, FLAT));
  // Door and windows: each a dark opening in a stone frame, shutters open.
  const opening = (a, y, w, h, shutters) => {
    const r = 0.166 - (y / 0.52) * 0.046;
    const o = group(Math.sin(a) * r, y + 0.04, Math.cos(a) * r);
    o.rotation.y = a;
    o.add(box(w + 0.014, h + 0.014, 0.01, K.stoneShade, 0, h / 2, -0.002), box(w, h, 0.012, K.window, 0, h / 2, -0.0005, FLAT));
    if (shutters) for (const s of [-1, 1]) o.add(box(w * 0.5, h, 0.004, K.slate, s * w * 0.78, h / 2, 0.004, { r: [0, s * 0.5, 0], noCast: true }));
    g.add(o);
    return o;
  };
  const door = opening(0.5, 0.012, 0.05, 0.09, false);
  door.add(box(0.05, 0.088, 0.004, K.slate, 0.016, 0.044, 0.012, { r: [0, -0.9, 0] }));
  opening(-0.4, 0.2, 0.034, 0.044, true);
  opening(2.2, 0.14, 0.03, 0.04, true);
  const high = opening(0.9, 0.36, 0.036, 0.044, true);
  high.add(...put(folk({ body: K.white, head: SKIN[1], hat: 'cap', tint: K.white, hands: [[0.03, 0.1, 0.03], null] }), 0, -0.035, -0.01, 0, 0.5));
  for (let i = 0; i < 3; i++) g.add(blk(0.09 - i * 0.02, 0.014, 0.05, K.stoneShade, Math.sin(0.5) * (0.2 - i * 0.012), i * 0.014, Math.cos(0.5) * (0.2 - i * 0.012), { r: [0, 0.5, 0] }));
  // The cap and what turns on it.
  g.add(cyl(0.14, 0.15, 0.014, 12, K.woodDark, 0, 0.59, 0));
  g.add(P(turned([[0, 0], [0.146, 0], [0.13, 0.05], [0.08, 0.14], [0.03, 0.2], [0, 0.22]], 12), '#a8643f', 0, 0.604, 0));
  g.add(cyl(0.004, 0.004, 0.07, 4, K.iron, 0, 0.82, 0, FLAT), ball(0.01, gilt(), 0, 0.83, 0), box(0.05, 0.004, 0.004, gilt(), 0, 0.872, 0, FLAT), box(0.02, 0.02, 0.004, gilt(), -0.02, 0.882, 0, { r: [0, 0, 0.5], noCast: true }));
  const HUB = [0, 0.66, 0.15];
  g.add(limb(K.woodDark, [0, 0.655, 0.06], HUB, 0.016, 0.012, 6));
  const sails = live(group(HUB[0], HUB[1], HUB[2] + 0.012));
  sails.add(P(G.cyl(0.02, 0.02, 0.02, 8), K.woodDark, 0, 0, 0, { r: [RIGHT, 0, 0] }));
  for (let i = 0; i < 4; i++) {
    const arm = group();
    arm.rotation.z = i * RIGHT;
    arm.add(box(0.012, 0.33, 0.01, K.woodMid, 0, 0.165, 0));
    for (const x of [0.022, 0.072]) arm.add(box(0.005, 0.24, 0.005, K.wood, x, 0.2, 0.004, FLAT));
    for (let j = 0; j < 6; j++) arm.add(box(0.08, 0.005, 0.005, K.wood, 0.036, 0.09 + j * 0.044, 0.004, FLAT));
    if (i % 2 === 0) arm.add(box(0.062, i ? 0.15 : 0.21, 0.003, K.cream, 0.04, i ? 0.165 : 0.2, 0.008, FLAT));
    sails.add(arm);
  }
  g.add(sails);
  // Ivy, sacks, the cat.
  const Q = rng(77);
  for (let i = 0; i < 9; i++) {
    const a = 3.6 + Q() * 1.3;
    const y = 0.05 + Q() * 0.3;
    const r = 0.166 - (y / 0.52) * 0.046 + 0.004;
    g.add(egg(i % 3 ? K.hedge : K.leaf, Math.sin(a) * r, y + 0.04, Math.cos(a) * r, 0.03 + Q() * 0.024, 0.03 + Q() * 0.03, 0.02, { r: [0, a, 0], noCast: true }, 5, 3));
  }
  const sx = Math.sin(1.25) * 0.24;
  const sz = Math.cos(1.25) * 0.24;
  g.add(egg(K.cream, sx, 0.025, sz, 0.034, 0.025, 0.026), egg(K.creamShade, sx + 0.05, 0.024, sz - 0.03, 0.03, 0.024, 0.03), egg(K.cream, sx + 0.02, 0.064, sz - 0.014, 0.03, 0.02, 0.024));
  g.add(egg('#3d3d3d', sx + 0.02, 0.094, sz - 0.014, 0.02, 0.012, 0.013), ball(0.011, '#3d3d3d', sx + 0.04, 0.104, sz - 0.01), ...[-1, 1].map((s) => P(G.cone(0.004, 0.009, 3), '#3d3d3d', sx + 0.04, 0.117, sz - 0.01 + s * 0.006, FLAT)));
  const tail = live(stick('#3d3d3d', [0, 0, 0], [-0.012, 0.03, 0], 0.005, FLAT));
  const tailAt = group(sx + 0.002, 0.096, sz - 0.014, tail);
  g.add(tailAt);
  g.userData.tick = (env, ph) => {
    sails.rotation.z = -(env.t * 0.55 + ph);
    tailAt.rotation.z = Math.sin(env.t * 2.3 + ph) * 0.5;
  };
  return g;
}

/**
 * The paddock: a ring of raked sand inside a white rail round a clipped lawn, a horse being led
 * round by its lad for everybody to look at, and another waiting on the lawn under its rug while
 * its owner feels its legs.
 */
export function vcPaddock() {
  const g = group();
  // The ring is a stadium, not an oval: a horse and its lad are long, and on the tight ends of an
  // oval they would walk through the rail. Straights 2L long, the walk at radius W, the rail at RR.
  const L = 0.14;
  const W = 0.13;
  const RR = 0.23;
  const PER = 4 * L + TAU * W;
  /** The point u (0..1) round the walk: down the +z side heading -x, round the west end, back up the -z side. */
  const walkAt = (u, out) => {
    let d = (((u % 1) + 1) % 1) * PER;
    if (d < 2 * L) return Object.assign(out, { x: L - d, z: W, dx: -1, dz: 0 });
    d -= 2 * L;
    if (d < Math.PI * W) {
      const q = d / W;
      return Object.assign(out, { x: -L - W * Math.sin(q), z: W * Math.cos(q), dx: -Math.cos(q), dz: -Math.sin(q) });
    }
    d -= Math.PI * W;
    if (d < 2 * L) return Object.assign(out, { x: -L + d, z: -W, dx: 1, dz: 0 });
    d -= 2 * L;
    const q = d / W;
    return Object.assign(out, { x: L + W * Math.sin(q), z: -W * Math.cos(q), dx: Math.cos(q), dz: Math.sin(q) });
  };
  const ring = (r, n) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const q = (i / n) * TAU;
      const x = Math.cos(q) * r;
      pts.push([mm(x + (x >= 0 ? L : -L)), RAIL_H, mm(Math.sin(q) * r)]);
    }
    return pts;
  };
  g.add(P(geo('vc|paddock|sand', () => slab(roundedRect(2 * (L + RR + 0.03), 2 * (RR + 0.03), RR + 0.03), 0, 0.006)), K.sandPale, 0, 0, 0, FLAT));
  g.add(P(geo('vc|paddock|lawn', () => slab(roundedRect(2 * (L + 0.06), 0.12, 0.06), 0, 0.012)), K.turf, 0, 0, 0, FLAT));
  // the rail: straights and half rounds, with posts; open on the +z side where the way in is
  const railPts = ring(RR, 32);
  g.add(P(bar(railPts, 0.005, { closed: true, sides: 4, seg: 64 }), K.white));
  for (const [x, , z] of railPts) {
    if (z > RR - 0.02 && Math.abs(x) < 0.06) continue;
    g.add(blk(0.008, RAIL_H, 0.008, K.white, x, 0, z, FLAT));
  }
  for (const sz of [-1, 1]) for (const x of [-0.07, 0, 0.07]) if (!(sz > 0 && x === 0)) g.add(blk(0.008, RAIL_H, 0.008, K.white, x, 0, sz * RR, FLAT));
  // Clipped box either side of the way in, a tub of water, a heap of straw.
  for (const sx of [-1, 1]) g.add(cyl(0.02, 0.024, 0.02, 6, K.cream, sx * 0.1, 0, RR + 0.03), P(G.ico(0.03, 1), K.hedge, sx * 0.1, 0.046, RR + 0.03), ball(0.007, K.red, sx * 0.1 + 0.014, 0.062, RR + 0.048, FLAT, 4, 3));
  g.add(cyl(0.016, 0.013, 0.024, 6, K.zinc, -0.26, 0, -(RR + 0.04)), egg(K.straw, 0.24, 0.012, -(RR + 0.04), 0.034, 0.014, 0.022, FLAT, 5, 3));
  // The one that waits on the lawn, rugged up, and its owner at its quarters looking at its hocks.
  g.add(...put(horseParts({ coat: '#8a5a3c', mane: K.dark, socks: true, rug: K.blue }, 'hoof', 'low'), 0.01, 0.012, 0, 0, 0.85));
  g.add(...put(folk({ body: '#8a8fa3', legs: K.dark, head: SKIN[0], hat: 'top', tint: '#8a8fa3', band: K.dark, hands: [[0.03, 0.06, 0.04], [-0.03, 0.07, 0.04]] }), -0.135, 0.012, 0, RIGHT, 0.6, 0.35));
  // The one on show, its lad at its head on the inside of the ring; drawn about its middle.
  const look = { coat: '#c98d5a', mane: '#7a4526', blaze: true, socks: true, cloth: K.yellow };
  const steps = ['walkA', 'walkB'].map((legs) => {
    const m = paint(`vc|paddock2|${legs}`, () => [
      ...put(horseParts(look, legs, 'up'), -0.045, 0, 0, 0, 1.05),
      ...put(folk({ body: K.cream, legs: '#7a5838', head: SKIN[2], hat: 'cap', tint: K.red, hands: [[0.04, 0.1, 0.0], null] }), 0.145, 0, 0.055, RIGHT, 0.64),
      stick(K.dark, [0.115, 0.19, 0.012], [0.145, 0.07, 0.03], 0.003, FLAT),
    ]);
    g.add(m);
    return m;
  });
  const spot = { x: 0, z: 0, dx: 1, dz: 0 };
  g.userData.tick = (env, ph) => {
    const u = env.t * 0.05 + ph * 0.1;
    walkAt(u, spot);
    const on = Math.floor(u * PER / 0.045) % 2;
    steps.forEach((m, i) => {
      m.visible = i === on;
      m.position.set(spot.x, 0.006 + Math.abs(Math.sin((u * PER / 0.045) * Math.PI)) * 0.003, spot.z);
      m.rotation.y = Math.atan2(-spot.dz, spot.dx);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A horsebox: a cream and green motor van with a tall body, its ramp down at the back between
 * two wing gates, a horse looking out of the side hatch at the hay net hung just out of reach, a
 * groom coming down the ramp with a bucket in each hand, and a terrier asleep in the shade under
 * the cab.
 */
export function vcHorsebox() {
  const g = group();
  const green = '#2f8f5b';
  g.add(blk(0.3, 0.02, 0.13, K.dark, 0, 0.03, 0, FLAT));
  g.add(blk(0.21, 0.07, 0.136, green, -0.045, 0.05, 0), blk(0.21, 0.09, 0.136, K.cream, -0.045, 0.12, 0));
  g.add(P(frustum(0.214, 0.14, 0.2, 0.1, 0.022), K.white, -0.045, 0.21, 0));
  g.add(blk(0.085, 0.1, 0.126, green, 0.108, 0.05, 0), blk(0.06, 0.012, 0.13, K.white, 0.1, 0.15, 0));
  g.add(box(0.004, 0.045, 0.1, K.glass, 0.151, 0.115, 0, FLAT), ...[-1, 1].map((s) => box(0.05, 0.04, 0.004, K.glass, 0.11, 0.117, s * 0.0635, FLAT)));
  g.add(blk(0.03, 0.04, 0.11, green, 0.165, 0.045, 0), box(0.006, 0.03, 0.09, K.zinc, 0.181, 0.066, 0, FLAT));
  for (const s of [-1, 1]) {
    g.add(ball(0.011, glow(K.cream, '#ffd27a', 0.5), 0.176, 0.094, s * 0.04, FLAT));
    for (const x of [0.115, -0.09]) {
      g.add(P(G.cyl(0.03, 0.03, 0.02, 10), K.dark, x, 0.03, s * 0.062, { r: [RIGHT, 0, 0] }), P(G.cyl(0.013, 0.013, 0.024, 6), K.cream, x, 0.03, s * 0.062, { r: [RIGHT, 0, 0], noCast: true }));
      g.add(box(0.074, 0.008, 0.03, green, x, 0.064, s * 0.06, FLAT));
    }
  }
  g.add(box(0.2, 0.012, 0.004, green, -0.045, 0.165, 0.0695, FLAT), box(0.2, 0.012, 0.004, green, -0.045, 0.165, -0.0695, FLAT));
  // The side hatch, its flap up, and who is at it.
  g.add(box(0.07, 0.05, 0.004, K.window, -0.02, 0.15, 0.0695, FLAT), box(0.074, 0.004, 0.04, K.cream, -0.02, 0.182, 0.086, { r: [0.5, 0, 0] }));
  g.add(...put(horseParts({ coat: '#e9e2d4', mane: '#b9b1a4' }, 'stand', 'over').filter((_, i) => i >= 3 && i <= 9), -0.02, 0.01, -0.025, -RIGHT, 0.85));
  g.add(stick(K.woodDark, [0.045, 0.2, 0.07], [0.045, 0.2, 0.1], 0.004, FLAT), egg(K.straw, 0.045, 0.165, 0.1, 0.018, 0.03, 0.018));
  // The ramp and its gates, the groom, the dog.
  g.add(box(0.15, 0.008, 0.11, K.woodMid, -0.215, 0.036, 0, { r: [0, 0, 0.47] }));
  for (let i = 0; i < 5; i++) g.add(box(0.005, 0.004, 0.1, K.woodDark, -0.16 - i * 0.027, 0.066 - i * 0.0135, 0, { r: [0, 0, 0.47], noCast: true }));
  for (const s of [-1, 1]) g.add(box(0.1, 0.07, 0.005, K.cream, -0.195, 0.11, s * 0.075, { r: [0, s * 0.35, 0] }), box(0.1, 0.008, 0.007, green, -0.195, 0.146, s * 0.075, { r: [0, s * 0.35, 0], noCast: true }));
  g.add(box(0.004, 0.15, 0.12, K.window, -0.148, 0.135, 0, FLAT));
  g.add(...put([
    ...folk({ body: K.blue, legs: K.woodDark, head: SKIN[1], hat: 'cap', tint: K.woodDark, hands: [[0.036, 0.05, 0.01], [-0.036, 0.05, 0.01]] }),
    ...[-1, 1].map((s) => cyl(0.014, 0.011, 0.022, 6, K.zinc, s * 0.038, 0.022, 0.01)),
  ], -0.24, 0.026, 0.0, -RIGHT, 0.64));
  g.add(...put([egg('#f1e3c2', 0, 0.012, 0, 0.026, 0.012, 0.016), ball(0.011, '#f1e3c2', 0.028, 0.012, 0.006), egg('#8a5a3c', 0.026, 0.02, -0.004, 0.006, 0.004, 0.006), stick('#f1e3c2', [-0.024, 0.01, 0], [-0.04, 0.012, 0.012], 0.005)], 0.02, 0, 0.0, 0.4, 1));
  return g;
}

/**
 * The farrier: a brick forge with a fire in it under a leaning chimney, the smith at his anvil
 * bringing the hammer down on a shoe that glows, a row of shoes on a rail, the tub he quenches
 * them in, and the horse that is waiting for its shoe, one foot held up, a boy at its head.
 */
export function vcFarrier() {
  const g = group();
  g.add(blk(0.11, 0.07, 0.09, K.brick, -0.14, 0, -0.06), blk(0.12, 0.012, 0.1, K.stoneShade, -0.14, 0.07, -0.06));
  g.add(blk(0.07, 0.04, 0.05, K.brickDark, -0.14, 0.082, -0.07), P(frustum(0.07, 0.05, 0.036, 0.034, 0.17, 0.012, 0), K.brick, -0.14, 0.122, -0.07), blk(0.046, 0.012, 0.044, K.stoneShade, -0.128, 0.292, -0.07));
  g.add(box(0.05, 0.022, 0.004, K.dark, -0.14, 0.1, -0.044, FLAT), egg(glow('#ff8a3c', '#ff5a1c', 1.2), -0.14, 0.094, -0.04, 0.02, 0.01, 0.008, FLAT, 5, 3));
  const smoke = [0, 1, 2].map((i) => {
    const m = live(P(G.ico(0.016, 0), mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false }), -0.128, 0.32, -0.07, FLAT));
    m.raycast = () => {};
    g.add(m);
    return m;
  });
  // The anvil on its stump, the tub, the rail of shoes.
  g.add(cyl(0.022, 0.026, 0.04, 7, K.woodDark, -0.03, 0, -0.03), blk(0.026, 0.012, 0.02, K.iron, -0.03, 0.04, -0.03), blk(0.06, 0.014, 0.024, K.iron, -0.026, 0.052, -0.03), P(G.cone(0.012, 0.03, 5), K.iron, 0.018, 0.059, -0.03, { r: [0, 0, -RIGHT] }));
  const shoe = P(G.tor(0.009, 0.003, 3, 6, Math.PI * 1.4), glow('#ffb347', '#ff6a1c', 1), -0.03, 0.068, -0.03, { r: [RIGHT, 0, 0], noCast: true });
  g.add(shoe);
  g.add(cyl(0.03, 0.026, 0.034, 8, K.woodMid, -0.06, 0, 0.06), cyl(0.026, 0.026, 0.004, 8, K.water, -0.06, 0.03, 0.06, FLAT));
  for (const s of [-1, 1]) g.add(blk(0.006, 0.09, 0.006, K.woodDark, -0.2 + s * 0.05, 0, 0.03));
  g.add(box(0.11, 0.006, 0.006, K.woodDark, -0.2, 0.086, 0.03));
  for (let i = 0; i < 4; i++) g.add(P(G.tor(0.009, 0.003, 3, 6, Math.PI * 1.4), K.zinc, -0.236 + i * 0.024, 0.07, 0.03, { r: [0, 0, -0.4 + i * 0.1], noCast: true }));
  // The smith: a leather apron, a bald head, and the arm with the hammer, which moves.
  g.add(...put([...folk({ body: K.white, legs: K.dark, head: SKIN[1], hands: [null, [-0.03, 0.07, 0.03]] }), box(0.04, 0.07, 0.006, '#7a5838', 0, 0.06, 0.024, FLAT)], -0.03, 0, -0.085, 0, 0.7));
  const arm = live(group(-0.014, 0.062, -0.08));
  arm.add(stick(K.white, [0, 0, 0], [0.006, 0.01, 0.04], 0.008), stick(K.woodMid, [0.006, 0.01, 0.036], [0.006, 0.044, 0.05], 0.004), box(0.012, 0.012, 0.022, K.iron, 0.006, 0.046, 0.052));
  g.add(arm);
  const spark = ghost(live(P(G.ico(0.012, 0), glow('#fff3b0', '#ffb300', 1.5), -0.03, 0.078, -0.03, FLAT)));
  g.add(spark);
  // The horse and the boy.
  g.add(...put(horseParts({ coat: '#6b4630', mane: '#3a2620', blaze: true }, 'hoof', 'up'), 0.13, 0, 0.03, Math.PI - 0.5, 1.08));
  g.add(...put(folk({ body: K.red, legs: K.navy, head: SKIN[2], hat: 'cap', tint: K.navy, hands: [[0.03, 0.12, 0.02], null] }), -0.02, 0, 0.115, 1.9, 0.52));
  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    const beat = (t * 1.6) % 1;
    arm.rotation.x = beat < 0.2 ? -0.3 + (beat / 0.2) * 1.0 : 0.7 - ((beat - 0.2) / 0.8) * 1.0;
    spark.visible = beat > 0.2 && beat < 0.3;
    smoke.forEach((m, i) => {
      const u = (t * 0.25 + i / 3) % 1;
      m.position.set(-0.128 + u * 0.05, 0.31 + u * 0.16, -0.07);
      m.scale.setScalar(0.5 + u * 1.2);
      m.visible = u < 0.9;
    });
  };
  return g;
}

/** A big umbrella in gores of two colours, its pole on the origin. */
function gamp(r, h, a, b, top) {
  const parts = [cyl(0.004, 0.005, top, 5, K.woodDark, 0, 0, 0, FLAT), ball(0.007, gilt(), 0, top + 0.004, 0, FLAT, 5, 3)];
  for (let i = 0; i < 8; i++) parts.push(P(G.cyl(0.002, r, h, 1, TAU / 8), i % 2 ? a : b, 0, top - h / 2, 0, { r: [0, (i / 8) * TAU, 0] }));
  parts.push(cyl(r * 0.96, r * 0.96, 0.003, 8, K.dark, 0, top - h - 0.001, 0, { r: [0, TAU / 16, 0], noCast: true }));
  return parts;
}

/**
 * The bookmakers: `n` of them in a row along X, each on his box under his own great umbrella
 * (no two the same colours), a satchel round his neck, a slate on an easel with the odds as
 * strokes of chalk, and the punters: one holds a note up, one counts what he has left, one has
 * turned his pockets out. `seed` deals them.
 */
export function vcBookmakers({ n = 3, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 17 + 3);
  const count = Math.max(1, Math.min(5, Math.round(n)));
  const pairs = [[K.red, K.white], [K.yellow, K.navy], [K.green, K.white], [K.blue, K.yellow], [K.pink, K.dark], [K.orange, K.white]];
  const start = Math.floor(Q() * pairs.length);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.2 + (Q() - 0.5) * 0.03;
    const z = (Q() - 0.5) * 0.05;
    const [a, b] = pairs[(start + i) % pairs.length];
    const tall = 0.21 + Q() * 0.05;
    g.add(...put(gamp(0.085 + Q() * 0.02, 0.035 + Q() * 0.02, a, b, tall), x - 0.03, 0, z - 0.02, Q() * 0.6, 1, (Q() - 0.5) * 0.16, (Q() - 0.5) * 0.16));
    g.add(blk(0.05, 0.022, 0.04, K.woodMid, x, 0, z), box(0.052, 0.004, 0.042, a, x, 0.02, z, FLAT));
    const shout = i % 2 === 0;
    g.add(...put([
      ...folk({ body: pick(Q, ['#7a5838', K.navy, '#8a8fa3', K.dark]), legs: pick(Q, [K.dark, '#8a8fa3']), head: pick(Q, SKIN), hat: pick(Q, ['bowler', 'bowler', 'top', 'boater']), tint: pick(Q, [K.dark, '#7a5838', K.straw]), band: a, hands: shout ? [[0.05, 0.16, 0.01], [-0.03, 0.06, 0.03]] : [[0.03, 0.07, 0.04], [-0.03, 0.07, 0.04]] }),
      box(0.03, 0.026, 0.014, '#7a5838', 0, 0.062, 0.03, FLAT), stick('#7a5838', [-0.02, 0.1, 0.01], [0.012, 0.07, 0.03], 0.004, FLAT),
    ], x, 0.022, z, (Q() - 0.5) * 0.5, 0.66));
    // The slate: strokes of chalk, never a figure.
    const ex = x + 0.062;
    const ez = z + 0.02;
    g.add(...[-1, 1].map((s) => stick(K.woodDark, [ex + s * 0.02, 0, ez], [ex + s * 0.012, 0.12, ez - 0.012], 0.004, FLAT)), stick(K.woodDark, [ex, 0, ez - 0.04], [ex, 0.11, ez - 0.014], 0.004, FLAT));
    g.add(box(0.046, 0.06, 0.004, K.dark, ex, 0.085, ez - 0.004, { r: [-0.12, 0, 0] }));
    for (let r = 0; r < 4; r++) g.add(box(0.014 + Q() * 0.018, 0.005, 0.002, [K.white, K.yellow, K.pink, K.white][r], ex - 0.008 + Q() * 0.008, 0.106 - r * 0.013, ez - 0.0035 + (0.106 - r * 0.013 - 0.085) * -0.12, { r: [-0.12, 0, 0], noCast: true }));
    // A punter, each in his own fix.
    const fix = (start + i) % 3;
    const px = x + (Q() - 0.5) * 0.06;
    const pz = z + 0.085 + Q() * 0.02;
    const punter = anyone(Q, { hands: fix === 0 ? [[0.03, 0.15, -0.03], null] : fix === 1 ? [[0.02, 0.07, -0.04], [-0.02, 0.07, -0.04]] : [[0.05, 0.05, 0], [-0.05, 0.05, 0]] });
    if (fix === 0) punter.push(box(0.02, 0.012, 0.003, '#b8e08a', 0.03, 0.158, -0.03, FLAT));
    if (fix === 1) punter.push(box(0.02, 0.003, 0.012, '#b8e08a', 0, 0.072, -0.044, FLAT));
    if (fix === 2) for (const s of [-1, 1]) punter.push(box(0.012, 0.016, 0.003, K.white, s * 0.034, 0.04, 0.012, FLAT));
    g.add(...put(punter, px, 0, pz, Math.PI + (Q() - 0.5) * 0.4, 0.62));
  }
  return g;
}

/**
 * A brass band on a low round stage with a striped skirt: tuba, trombone, cornet, horn, the big
 * drum and the cymbals, in blue and red with kepis, round a conductor who beats time. The slide
 * of the trombone, the drumstick and the cymbals move with him.
 */
export function vcBrassBand() {
  const g = group();
  g.add(cyl(0.2, 0.2, 0.03, 12, K.white, 0, 0, 0), cyl(0.21, 0.21, 0.006, 12, K.woodMid, 0, 0.03, 0));
  for (let i = 0; i < 12; i += 2) g.add(P(G.cyl(0.202, 0.202, 0.026, 1, TAU / 12), K.red, 0, 0.015, 0, { r: [0, (i / 12) * TAU + TAU / 24, 0], noCast: true }));
  const brass = gilt();
  const Y = 0.036;
  // The kiosk over them: six slim iron posts, iron lace hung between them, a bell roof of green
  // zinc with gilt ribs, a lantern and a gilt lyre on top.
  const IRON = '#2f6f55';
  const TOP = Y + 0.25;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + TAU / 12;
    const b2 = ((i + 1) / 6) * TAU + TAU / 12;
    const [x, z] = [Math.sin(a) * 0.195, Math.cos(a) * 0.195];
    const [x2, z2] = [Math.sin(b2) * 0.195, Math.cos(b2) * 0.195];
    g.add(cyl(0.005, 0.006, TOP - Y, 5, IRON, x, Y, z), cyl(0.009, 0.009, 0.008, 6, K.gold, x, Y, z, FLAT));
    const mid = [(x + x2) / 2 * 0.98, TOP - 0.034, (z + z2) / 2 * 0.98];
    g.add(P(bar([[x, TOP - 0.004, z], mid, [x2, TOP - 0.004, z2]], 0.003, { sides: 3 }), IRON, 0, 0, 0, FLAT));
    g.add(ball(0.005, K.gold, mid[0], mid[1] - 0.004, mid[2], FLAT, 4, 3));
  }
  g.add(cyl(0.21, 0.21, 0.012, 6, IRON, 0, TOP, 0, { r: [0, TAU / 12, 0] }));
  g.add(P(turned([[0.235, 0], [0.215, 0.02], [0.15, 0.05], [0.08, 0.085], [0.04, 0.12], [0.026, 0.15], [0, 0.155]], 6), '#3f9a6a', 0, TOP + 0.012, 0, { r: [0, TAU / 12, 0] }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + TAU / 12;
    g.add(P(bar([[Math.sin(a) * 0.236, TOP + 0.012, Math.cos(a) * 0.236], [Math.sin(a) * 0.152, TOP + 0.064, Math.cos(a) * 0.152], [Math.sin(a) * 0.042, TOP + 0.133, Math.cos(a) * 0.042]], 0.004, { sides: 3 }), K.gold, 0, 0, 0, FLAT));
  }
  g.add(cyl(0.02, 0.024, 0.04, 6, glow(K.cream, '#ffd27a', 0.5), 0, TOP + 0.16, 0), P(G.cone(0.028, 0.03, 6), '#3f9a6a', 0, TOP + 0.215, 0));
  g.add(P(G.tor(0.016, 0.003, 3, 8, Math.PI * 1.3), gilt(), 0, TOP + 0.255, 0, { r: [0, 0, -0.9 * Math.PI], noCast: true }), stick(K.gold, [0, TOP + 0.23, 0], [0, TOP + 0.272, 0], 0.003, FLAT));
  const player = (a, r, skin, make) => {
    const p = [...folk({ body: K.blue, legs: K.red, head: skin, hat: 'kepi', tint: K.blue, band: K.red, hands: [[0.03, 0.1, 0.035], [-0.03, 0.1, 0.035]] }), ...make()];
    g.add(...put(p, Math.sin(a) * r, Y, Math.cos(a) * r, a + Math.PI, 0.66));
  };
  // tuba: the bell over his head
  player(2.6, 0.13, SKIN[1], () => [P(G.tor(0.03, 0.009, 4, 8), brass, 0.012, 0.08, 0.03, { r: [0, 0.4, 0] }), cyl(0.036, 0.012, 0.05, 7, brass, 0.03, 0.13, 0.02), cyl(0.008, 0.008, 0.06, 5, brass, 0.03, 0.08, 0.026)]);
  // cornet
  player(-2.5, 0.13, SKIN[0], () => [P(G.cyl(0.006, 0.006, 0.05, 5), brass, 0, 0.118, 0.05, { r: [RIGHT, 0, 0] }), P(G.cone(0.016, 0.022, 6), brass, 0, 0.118, 0.082, { r: [-RIGHT, 0, 0] })]);
  // horn
  player(-1.5, 0.14, SKIN[2], () => [P(G.tor(0.022, 0.006, 4, 8), brass, -0.01, 0.086, 0.034, { r: [0, -0.5, 0] }), P(G.cone(0.022, 0.026, 6), brass, -0.032, 0.07, 0.03, { r: [0, 0, 1.2] })]);
  // the big drum, standing on its edge in front of him
  player(1.5, 0.14, SKIN[0], () => [P(G.cyl(0.042, 0.042, 0.03, 10), K.red, 0, 0.072, 0.052, { r: [RIGHT, 0, 0] }), P(G.cyl(0.038, 0.038, 0.032, 10), K.white, 0, 0.072, 0.052, { r: [RIGHT, 0, 0], noCast: true })]);
  const drumAt = [Math.sin(1.5) * 0.14, Math.cos(1.5) * 0.14];
  const beater = live(group(drumAt[0] - 0.02, Y + 0.085, drumAt[1] - 0.018));
  beater.add(stick(K.woodMid, [0, 0, 0], [-0.03, 0.02, 0], 0.004, FLAT), ball(0.008, K.white, -0.032, 0.021, 0, FLAT, 5, 3));
  g.add(beater);
  // trombone: its slide goes in and out
  player(0.55, 0.13, SKIN[1], () => [P(G.cyl(0.005, 0.005, 0.06, 5), brass, 0.01, 0.116, 0.04, { r: [RIGHT, 0, 0] }), P(G.cone(0.018, 0.026, 6), brass, 0.022, 0.116, 0.004, { r: [RIGHT, 0, 0] })]);
  const slide = live(group(Math.sin(0.55) * 0.13, Y + 0.0766, Math.cos(0.55) * 0.13));
  slide.rotation.y = 0.55 + Math.PI;
  const tube = stick(brass, [0.0066, 0, 0.05], [0.0066, 0, 0.1], 0.005, FLAT);
  slide.add(tube);
  g.add(slide);
  // cymbals
  player(-0.6, 0.13, SKIN[2], () => []);
  const clash = [-1, 1].map((s) => {
    const c = live(P(G.cyl(0.024, 0.024, 0.003, 9), brass, 0, 0, 0, { r: [0, 0, RIGHT] }));
    g.add(c);
    return [c, s];
  });
  const cymAt = [Math.sin(-0.6) * 0.085, Math.cos(-0.6) * 0.085];
  // The conductor on his box, the stand with the score (bars of notes, no words).
  g.add(blk(0.05, 0.02, 0.05, K.red, 0, Y, 0));
  g.add(...put(folk({ body: K.red, legs: K.white, head: SKIN[0], hat: 'kepi', tint: K.red, band: K.gold, hands: [null, [-0.04, 0.11, 0.02]] }), 0, Y + 0.02, 0, 2.2, 0.7));
  const baton = live(group(0.012, Y + 0.02 + 0.062, 0.01));
  baton.add(stick(K.red, [0, 0, 0], [0.03, 0.03, -0.012], 0.008), stick(K.white, [0.03, 0.03, -0.012], [0.05, 0.07, -0.02], 0.003, FLAT));
  g.add(baton);
  g.add(cyl(0.003, 0.003, 0.07, 4, K.iron, 0.05, Y, -0.04, FLAT), box(0.04, 0.03, 0.003, K.white, 0.05, Y + 0.08, -0.04, { r: [-0.4, 2.2, 0], noCast: true }));
  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    const beat = Math.sin(t * 5.2);
    baton.rotation.z = beat * 0.5;
    baton.rotation.x = Math.cos(t * 2.6) * 0.3;
    beater.rotation.z = Math.max(0, beat) * -0.7;
    tube.position.z = 0.075 + Math.sin(t * 2.1) * 0.022;
    const open = 0.006 + Math.abs(Math.sin(t * 2.6)) * 0.022;
    clash.forEach(([c, s]) => c.position.set(cymAt[0] + Math.cos(-0.6) * s * open, Y + 0.09, cymAt[1] - Math.sin(-0.6) * s * open));
    clash.forEach(([c]) => {
      c.rotation.y = -0.6;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A lady whose hat has blown off: a cartwheel of a hat with roses on it bowls away across the
 * grass on its brim and lifts on the gusts, she runs after it with her skirts in one hand, and a
 * small boy who could catch it stands and points instead.
 */
export function vcHatLady({ seed = 1 } = {}) {
  const g = group();
  const tint = [K.yellow, K.pink, K.white][seed % 3];
  const lady = paint(`vc|hatlady|${seed}`, () => put([
    ...folk({ body: [K.violet, K.sky, K.rose][seed % 3], head: SKIN[0], skirt: true, hands: [[0.03, 0.13, 0.05], [-0.036, 0.05, 0.01]] }),
    ball(0.016, '#7a4526', 0, 0.146, -0.012),
  ], 0, 0, 0, 0, 0.68));
  lady.rotation.order = 'YXZ';
  const hat = paint(`vc|hatlady|hat|${seed}`, () => crowdHat('huge', tint, K.red));
  hat.rotation.order = 'YXZ';
  g.add(lady, hat);
  g.add(...put([...folk({ body: K.navy, legs: K.white, head: SKIN[1], hat: 'beret', tint: K.red, hands: [[0.05, 0.11, 0.03], null] })], 0.0, 0, -0.03, 0.4, 0.44));
  const where = (a, out) => {
    out.x = Math.cos(a) * 0.17;
    out.z = Math.sin(a) * 0.075 + 0.07;
    out.dx = -Math.sin(a) * 0.17;
    out.dz = Math.cos(a) * 0.075;
    return out;
  };
  g.userData.tick = (env, ph) => {
    const a = (env.t + ph) * 0.9;
    where(a + 0.75, at);
    const gust = Math.max(0, Math.sin(a * 2.3));
    hat.position.set(at.x, 0.036 + gust * 0.05, at.z);
    hat.rotation.set(1.25 - gust * 0.7, Math.atan2(at.dx, at.dz), 0);
    hat.rotation.z = a * 5;
    where(a, at);
    lady.position.set(at.x, Math.abs(Math.sin(a * 9)) * 0.012, at.z);
    lady.rotation.set(0.22, Math.atan2(at.dx, at.dz), 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Racegoers along a rail, `n` of them over `length` along X, looking toward +z: dealt by `seed`,
 * so no two groups are alike. Somebody has field glasses, somebody a parasol, a child rides on
 * its father's shoulders, a dog sits and waits. Two of them cannot keep still when the race is on.
 */
export function vcRailCrowd({ n = 6, length = 0.5, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 41 + 11);
  const count = Math.max(2, Math.min(12, Math.round(n)));
  const keen = [];
  for (let i = 0; i < count; i++) {
    const x = (count > 1 ? i / (count - 1) - 0.5 : 0) * length + (Q() - 0.5) * 0.02;
    const z = (Q() - 0.5) * 0.04;
    const what = Q();
    const size = 0.6 + Q() * 0.08;
    if (what < 0.16) {
      g.add(...put([...anyone(Q, { hands: [[0.02, 0.118, 0.03], [-0.02, 0.118, 0.03]] }), box(0.034, 0.013, 0.016, K.dark, 0, 0.123, 0.032, FLAT)], x, 0, z, (Q() - 0.5) * 0.6, size));
    } else if (what < 0.34) {
      const hand = [0.032, 0.09, 0.01];
      g.add(...put([...folk({ body: pick(Q, [K.pink, K.white, K.yellow, K.sky]), head: pick(Q, SKIN), skirt: true, hat: 'bonnet', tint: K.white, band: K.pink, hands: [hand, null] }), ...parasol(pick(Q, [K.red, K.yellow, K.white, K.violet, K.sky]), hand, 0.1 + Q() * 0.3, pick(Q, [K.white, K.yellow]))], x, 0, z, (Q() - 0.5) * 0.5, size));
    } else if (what < 0.46) {
      g.add(...put([...folk({ body: pick(Q, [K.navy, '#7a5838', K.teal]), legs: K.cream, head: pick(Q, SKIN), hat: 'boater', tint: K.straw, band: K.navy, hands: [[0.024, 0.15, 0], [-0.024, 0.15, 0]] }), ...put(folk({ body: pick(Q, [K.red, K.yellow, K.pink]), head: SKIN[0], hat: 'beret', tint: K.blue, hands: [[0.04, 0.15, 0], null] }), 0, 0.15, -0.006, 0, 0.5)], x, 0, z, (Q() - 0.5) * 0.3, size));
    } else if (what < 0.54) {
      g.add(...put([egg('#f1e3c2', 0, 0.022, 0, 0.016, 0.022, 0.018), ball(0.013, '#f1e3c2', 0, 0.05, 0.008), ...[-1, 1].map((s) => P(G.cone(0.005, 0.012, 3), '#8a5a3c', s * 0.008, 0.064, 0.006, FLAT)), stick('#f1e3c2', [0, 0.008, -0.014], [0.006, 0.02, -0.034], 0.005)], x, 0, z, (Q() - 0.5) * 1.2, 1));
    } else if (keen.length < 2 && what > 0.8) {
      const who = anyone(Q, { hands: [[0.045, 0.165, 0.01], [-0.045, 0.16, 0.01]] });
      const m = paint(`vc|rail|${seed}|${i}`, () => put(who, 0, 0, 0, 0, size));
      m.position.set(x, 0, z);
      g.add(m);
      keen.push(m);
    } else {
      g.add(...put(anyone(Q), x, 0, z, (Q() - 0.5) * 0.7, size));
    }
  }
  g.userData.tick = (env, ph) => {
    const wild = uproar(sinceOf(env));
    keen.forEach((m, i) => {
      m.position.y = Math.abs(Math.sin(env.t * (7 + i) + ph + i)) * (0.006 + 0.03 * wild);
    });
  };
  return g;
}

// ---------------------------------------------------------------- the Jardin d'Acclimatation: the little train

/** A goat, nose toward +X, about 0.09 long. `pose`: 'stand', 'trotA', 'trotB'. */
function goatParts(coat = K.white, pose = 'stand', patchy = null) {
  const horn = '#cdb68c';
  const p = [
    egg(coat, 0, 0.041, 0, 0.036, 0.022, 0.019),
    limb(coat, [0.024, 0.046, 0], [0.04, 0.072, 0], 0.014, 0.01, 5),
    box(0.03, 0.017, 0.018, coat, 0.054, 0.078, 0, { r: [0, 0, -0.3] }),
    stick(K.white, [0.06, 0.07, 0], [0.057, 0.05, 0], 0.006, FLAT),
    stick(coat, [-0.034, 0.05, 0], [-0.044, 0.066, 0], 0.007, FLAT),
    ball(0.003, K.dark, 0.06, 0.082, 0.009, FLAT, 4, 3), ball(0.003, K.dark, 0.06, 0.082, -0.009, FLAT, 4, 3),
  ];
  if (patchy) p.push(egg(patchy, -0.008, 0.048, 0, 0.02, 0.017, 0.0195, FLAT, 6, 4));
  for (const s of [-1, 1]) {
    p.push(stick(horn, [0.044, 0.086, s * 0.006], [0.032, 0.104, s * 0.011], 0.005, FLAT));
    p.push(stick(horn, [0.032, 0.104, s * 0.011], [0.02, 0.106, s * 0.014], 0.004, FLAT));
    p.push(box(0.012, 0.005, 0.008, coat, 0.04, 0.08, s * 0.014, { r: [s * 0.4, 0, 0], noCast: true }));
  }
  const swing = pose === 'trotA' ? 1 : pose === 'trotB' ? -1 : 0;
  [[0.022, 1], [0.022, -1], [-0.024, 1], [-0.024, -1]].forEach(([x, s], i) => {
    const lean = swing * (i === 0 || i === 3 ? 1 : -1) * 0.016;
    p.push(stick(coat, [x, 0.032, s * 0.01], [x + lean, 0.004, s * 0.01], 0.007));
    p.push(box(0.008, 0.005, 0.008, K.dark, x + lean, 0.0025, s * 0.01, FLAT));
  });
  return p;
}

// The loop: a square of narrow track with round corners, run clockwise, measured from the west
// end of its north side.
const LE = 0.84;
const LC = 0.3;
const LOOP = (() => {
  const s = LE - LC;
  const pts = [[-s, -LE]];
  const line = (x, z) => {
    const [ax, az] = pts[pts.length - 1];
    for (let i = 1; i <= 6; i++) pts.push([lerp(ax, x, i / 6), lerp(az, z, i / 6)]);
  };
  const corner = (cx, cz, a0) => {
    for (let i = 1; i <= 8; i++) pts.push([cx + Math.sin(a0 + (i / 8) * RIGHT) * LC, cz - Math.cos(a0 + (i / 8) * RIGHT) * LC]);
  };
  line(s, -LE);
  corner(s, -s, 0);
  line(LE, s);
  corner(s, s, RIGHT);
  line(-s, LE);
  corner(-s, s, Math.PI);
  line(-LE, -s);
  corner(-s, -s, 3 * RIGHT);
  pts.pop();
  return pts;
})();
const LOOP_AT = (() => {
  const out = [0];
  for (let i = 0; i < LOOP.length; i++) {
    const b = LOOP[(i + 1) % LOOP.length];
    out.push(out[i] + Math.hypot(b[0] - LOOP[i][0], b[1] - LOOP[i][1]));
  }
  return out;
})();
const LOOP_LEN = LOOP_AT[LOOP.length];

/** The point `d` round the loop, `off` out from the middle of the track, and the way the track heads there. */
function onLoop(d, off, out) {
  const u = ((d % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
  let i = 0;
  while (i < LOOP.length - 1 && LOOP_AT[i + 1] < u) i++;
  const a = LOOP[i];
  const b = LOOP[(i + 1) % LOOP.length];
  const len = LOOP_AT[i + 1] - LOOP_AT[i];
  const k = (u - LOOP_AT[i]) / len;
  // The heading is eased between this length of track and the next, so that nothing jerks round.
  const c = LOOP[(i + 2) % LOOP.length];
  const d0x = (b[0] - a[0]) / len;
  const d0z = (b[1] - a[1]) / len;
  const len2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
  out.dx = lerp(d0x, (c[0] - b[0]) / len2, k);
  out.dz = lerp(d0z, (c[1] - b[1]) / len2, k);
  out.x = lerp(a[0], b[0], k) + d0z * off;
  out.z = lerp(a[1], b[1], k) - d0x * off;
  return out;
}

/** Distance covered by `s` at a pace given as [second, pace] knots, straight between them and steady after the last. */
function covered(knots, s) {
  let sum = 0;
  for (let i = 0; i < knots.length - 1; i++) {
    const [s0, v0] = knots[i];
    const [s1, v1] = knots[i + 1];
    if (s <= s0) return sum;
    const u = Math.min(s, s1) - s0;
    sum += v0 * u + ((v1 - v0) / (s1 - s0)) * u * u * 0.5;
  }
  const [last, pace] = knots[knots.length - 1];
  return s > last ? sum + pace * (s - last) : sum;
}

/** A child for a wagon or a boat: small, sitting (hidden to the waist), looking toward +z. */
function rider(q, hands = null) {
  return folk({ body: pick(q, SHIRTS), head: pick(q, SKIN), hat: pick(q, ['beret', 'boater', 'cap', null, 'bonnet']), tint: pick(q, [K.red, K.straw, K.blue, K.white, K.yellow]), band: pick(q, [K.red, K.navy, K.pink]), hands });
}

/** The engine: a green tank engine with a tall funnel, red wheels, a brass dome and its driver. Nose toward +X. */
function locoParts() {
  const green = '#2f9a5e';
  const p = [
    box(0.16, 0.012, 0.05, K.red, 0, 0.026, 0),
    P(G.cyl(0.026, 0.026, 0.094, 8), green, 0.022, 0.06, 0, { r: [0, 0, RIGHT] }),
    P(G.cyl(0.028, 0.028, 0.02, 8), K.dark, 0.076, 0.06, 0, { r: [0, 0, RIGHT] }),
    ...[-0.01, 0.045].map((x) => P(G.cyl(0.0268, 0.0268, 0.006, 8), K.brass, x, 0.06, 0, { r: [0, 0, RIGHT], noCast: true })),
    cyl(0.011, 0.009, 0.036, 6, K.dark, 0.066, 0.084, 0), cyl(0.017, 0.011, 0.014, 6, K.dark, 0.066, 0.12, 0), cyl(0.018, 0.018, 0.004, 6, K.red, 0.066, 0.134, 0, FLAT),
    P(G.dome(0.014, 6, 3), K.brass, 0.018, 0.084, 0), cyl(0.004, 0.004, 0.016, 4, K.brass, -0.012, 0.084, 0, FLAT),
    blk(0.012, 0.062, 0.058, green, -0.022, 0.032, 0), blk(0.012, 0.03, 0.058, green, -0.072, 0.032, 0), blk(0.05, 0.03, 0.006, green, -0.047, 0.032, 0.026), blk(0.05, 0.03, 0.006, green, -0.047, 0.032, -0.026),
    ...[[-0.072, 1], [-0.072, -1]].map(([x, s]) => blk(0.005, 0.034, 0.005, green, x, 0.062, s * 0.026, FLAT)),
    box(0.074, 0.006, 0.07, K.red, -0.047, 0.099, 0), box(0.066, 0.006, 0.05, K.redDark, -0.047, 0.104, 0, FLAT),
    box(0.004, 0.02, 0.03, K.glass, -0.0155, 0.078, 0, FLAT),
    box(0.014, 0.014, 0.056, K.red, 0.086, 0.03, 0), P(frustum(0.03, 0.052, 0.004, 0.03, 0.02), K.dark, 0.1, 0.012, 0, { r: [0, 0, -0.5] }),
    ball(0.007, glow(K.cream, '#ffd27a', 0.6), 0.09, 0.066, 0, FLAT, 5, 3),
    ...put(folk({ body: K.navy, head: SKIN[1], hat: 'cap', tint: K.navy, hands: [[0.03, 0.09, 0.03], null] }), -0.047, 0.03, 0, RIGHT, 0.42),
  ];
  for (const s of [-1, 1]) {
    for (const x of [-0.05, 0, 0.05]) p.push(P(G.cyl(0.016, 0.016, 0.008, 8), K.red, x, 0.02, s * 0.028, { r: [RIGHT, 0, 0] }), ball(0.005, K.brass, x, 0.02, s * 0.033, FLAT, 4, 3));
    p.push(box(0.11, 0.005, 0.004, K.zinc, 0, 0.016, s * 0.034, FLAT));
  }
  return p;
}

/** An open wagon in colour `c`, nose toward +X. `kind` 1 has a striped awning; `load` puts in the children. */
function wagonParts(c, trim, kind, load) {
  const p = [
    box(0.12, 0.008, 0.05, K.dark, 0, 0.024, 0), box(0.118, 0.006, 0.066, K.woodMid, 0, 0.031, 0),
    blk(0.118, 0.026, 0.006, c, 0, 0.034, 0.03), blk(0.118, 0.026, 0.006, c, 0, 0.034, -0.03),
    blk(0.006, 0.026, 0.06, c, 0.056, 0.034, 0), blk(0.006, 0.026, 0.06, c, -0.056, 0.034, 0),
    box(0.12, 0.006, 0.068, trim, 0, 0.061, 0, FLAT), box(0.1, 0.01, 0.05, K.woodMid, 0, 0.054, 0, FLAT),
    stick(K.dark, [0.058, 0.026, 0], [0.084, 0.026, 0], 0.006, FLAT),
  ];
  for (const s of [-1, 1]) for (const x of [-0.036, 0.036]) p.push(P(G.cyl(0.013, 0.013, 0.008, 7), K.dark, x, 0.017, s * 0.028, { r: [RIGHT, 0, 0] }), ball(0.004, trim, x, 0.017, s * 0.033, FLAT, 4, 3));
  if (kind === 1) {
    for (const s of [-1, 1]) for (const x of [-0.052, 0.052]) p.push(blk(0.004, 0.07, 0.004, K.white, x, 0.06, s * 0.028, FLAT));
    p.push(box(0.13, 0.005, 0.074, K.white, 0, 0.132, 0));
    for (let i = 0; i < 5; i += 2) p.push(box(0.027, 0.006, 0.075, c, -0.052 + i * 0.026, 0.1325, 0, FLAT));
  }
  p.push(...load());
  return p;
}

/**
 * The little train of the garden, for the face's middle: a loop of narrow track right round the
 * garden (it crosses the avenue twice, on planks, by a crossing with its striped pole and a
 * keeper with a flag), a halt on the north side with a canopy, a bench and the stationmaster,
 * and the train: a green tank engine and three open wagons of children.
 *
 * When the face is finished the train pulls out, and a goat that has got out of the little farm
 * steps onto the line in front of it and trots off down the track. The engine whistles and slows
 * to a walk behind it, all down the east side and round to the south; there the goat stands
 * aside, lets the train come by, and hops into the last wagon, where it rides for good. The
 * farm boy who ran out after it is left at the lineside shaking his fist.
 */
export function vcLittleTrain(_args = {}, rect = null) {
  const g = group();
  const near = nearOf(rect);
  const keep = (x, z, parts, m = 0.3) => {
    if (near(x, z, m)) g.add(...parts);
  };
  const N = 124;
  // The bed of the track, the two rails, the sleepers.
  g.add(P(geo('vc|loop|bed', () => {
    const v = [];
    const quad = (p, q, r, s) => v.push(...p, ...q, ...r, ...p, ...r, ...s);
    const a = [];
    const b = [];
    for (let i = 0; i < N; i++) {
      onLoop((i / N) * LOOP_LEN, -0.06, at);
      a.push([at.x, at.z]);
      onLoop((i / N) * LOOP_LEN, 0.06, at);
      b.push([at.x, at.z]);
    }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      quad([a[i][0], 0.007, a[i][1]], [a[j][0], 0.007, a[j][1]], [b[j][0], 0.007, b[j][1]], [b[i][0], 0.007, b[i][1]]);
      quad([b[i][0], 0.007, b[i][1]], [b[j][0], 0.007, b[j][1]], [b[j][0], 0, b[j][1]], [b[i][0], 0, b[i][1]]);
      quad([a[j][0], 0.007, a[j][1]], [a[i][0], 0.007, a[i][1]], [a[i][0], 0, a[i][1]], [a[j][0], 0, a[j][1]]);
    }
    const bed = new THREE.BufferGeometry();
    bed.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    bed.computeVertexNormals();
    return bed;
  }), '#cdb991', 0, 0, 0, FLAT));
  for (const off of [-0.03, 0.03]) {
    const pts = [];
    for (let i = 0; i < N; i++) {
      onLoop((i / N) * LOOP_LEN, off, at);
      pts.push([mm(at.x), 0.0135, mm(at.z)]);
    }
    g.add(P(bar(pts, 0.0036, { closed: true, sides: 4, seg: N }), K.iron, 0, 0, 0, FLAT));
  }
  const ties = Math.round(LOOP_LEN / 0.064);
  for (let i = 0; i < ties; i++) {
    onLoop((i / ties) * LOOP_LEN, 0, at);
    if (near(at.x, at.z, 0.06)) g.add(box(0.014, 0.006, 0.086, K.woodDark, at.x, 0.009, at.z, { r: [0, Math.atan2(-at.dz, at.dx), 0], noCast: true }));
  }
  // The two crossings of the avenue: planks, a striped pole up on its post, a cross on a stick.
  for (const sx of [-1, 1]) {
    const x = sx * LE;
    keep(x, 0, [
      box(0.13, 0.0105, 0.25, K.woodMid, x, 0.0052, 0, FLAT),
      ...[-0.1, -0.05, 0, 0.05, 0.1].map((z) => box(0.13, 0.0012, 0.004, K.woodDark, x, 0.011, z, FLAT)),
      blk(0.012, 0.07, 0.012, K.white, x - sx * 0.1, 0, 0.15), box(0.014, 0.014, 0.014, K.red, x - sx * 0.1, 0.074, 0.15),
      ...[0, 1, 2, 3, 4].map((i) => stick(i % 2 ? K.white : K.red, [x - sx * 0.1, 0.066 + i * 0.03, 0.15 - i * 0.02], [x - sx * 0.1, 0.096 + i * 0.03, 0.13 - i * 0.02], 0.007)),
      blk(0.008, 0.11, 0.008, K.white, x - sx * 0.1, 0, -0.16),
      ...[-1, 1].map((s) => box(0.05, 0.01, 0.004, K.white, x - sx * 0.1, 0.108, -0.16, { r: [0, RIGHT, s * 0.7], noCast: true })),
      ball(0.008, glow(K.red, '#ff3020', 0.7), x - sx * 0.1, 0.082, -0.16, FLAT, 5, 3),
    ]);
  }
  keep(-LE + 0.1, 0.19, put([
    ...folk({ body: K.navy, legs: K.navy, head: SKIN[2], hat: 'kepi', tint: K.navy, band: K.red, hands: [[0.045, 0.15, 0.0], null] }),
    stick(K.woodDark, [0.045, 0.11, 0], [0.045, 0.2, 0], 0.004, FLAT), box(0.03, 0.022, 0.003, K.red, 0.061, 0.188, 0, FLAT),
  ], -LE + 0.1, 0, 0.19, -RIGHT, 0.6));

  // The halt: a platform, a canopy on iron posts with a toothed edge, a bench, a clock, a bell.
  const HX = -0.1;
  const HZ = -LE + 0.1;
  const halt = [
    blk(0.5, 0.016, 0.085, K.stone, HX, 0, HZ), box(0.5, 0.004, 0.012, K.white, HX, 0.016, HZ - 0.036, FLAT),
    ...[-0.17, 0.17].flatMap((x) => [-1, 1].map((s) => cyl(0.004, 0.005, 0.12, 5, '#2f8f5b', HX + x, 0.016, HZ + s * 0.028))),
    P(frustum(0.42, 0.11, 0.4, 0.016, 0.036), K.red, HX, 0.136, HZ), box(0.43, 0.006, 0.118, K.white, HX, 0.136, HZ),
    ...Array.from({ length: 12 }, (_, i) => P(G.cone(0.014, 0.02, 3), i % 2 ? K.white : K.yellow, HX - 0.198 + i * 0.036, 0.124, HZ - 0.056, { r: [Math.PI, 0, 0], s: [1, 1, 0.25], noCast: true })),
    P(G.cyl(0.018, 0.018, 0.008, 9), K.cream, HX, 0.112, HZ - 0.03, { r: [RIGHT, 0, 0], noCast: true }), box(0.003, 0.014, 0.002, K.dark, HX + 0.002, 0.116, HZ - 0.035, { r: [0, 0, -0.5], noCast: true }),
    box(0.09, 0.005, 0.02, K.woodMid, HX + 0.1, 0.036, HZ + 0.02), ...[-1, 1].map((s) => blk(0.005, 0.02, 0.018, K.iron, HX + 0.1 + s * 0.038, 0.016, HZ + 0.02, FLAT)), box(0.09, 0.018, 0.004, K.woodMid, HX + 0.1, 0.05, HZ + 0.03, FLAT),
    // the stationmaster, his green flag out
    ...put([...folk({ body: K.navy, legs: K.dark, head: SKIN[0], hat: 'kepi', tint: K.red, band: K.gold, hands: [[0.05, 0.13, -0.02], null] }), stick(K.woodDark, [0.05, 0.1, -0.02], [0.05, 0.19, -0.02], 0.004, FLAT), box(0.003, 0.022, 0.03, K.green, 0.05, 0.178, -0.036, FLAT)], HX - 0.19, 0.016, HZ, Math.PI, 0.6),
    // a granny on the bench with a basket, and a boy who has missed it
    ...put(folk({ body: K.violet, head: SKIN[0], skirt: true, hat: 'bonnet', tint: K.white, band: K.violet }), HX + 0.085, 0.004, HZ + 0.016, Math.PI, 0.52),
    cyl(0.01, 0.008, 0.012, 6, K.wicker, HX + 0.125, 0.039, HZ + 0.018, FLAT),
    ...put(folk({ body: K.yellow, legs: K.blue, head: SKIN[1], hat: 'cap', tint: K.blue, hands: [[0.04, 0.15, 0.02], [-0.04, 0.15, 0.02]] }), HX - 0.05, 0.016, HZ - 0.01, Math.PI - 0.6, 0.42),
    // the bell on its post at the end of the platform
    blk(0.006, 0.1, 0.006, K.white, HX + 0.235, 0.016, HZ + 0.02, FLAT), stick(K.white, [HX + 0.235, 0.112, HZ + 0.02], [HX + 0.235, 0.112, HZ - 0.01], 0.005, FLAT), cyl(0.006, 0.012, 0.016, 6, K.brass, HX + 0.235, 0.092, HZ - 0.008),
  ];
  keep(HX, HZ, halt, 0.45);

  // ------------------------------------------------------------ the train
  const Q = rng(9);
  const cars = [
    paint('vc|train|loco', () => locoParts()),
    paint('vc|train|w0', () => wagonParts(K.red, K.yellow, 0, () => [
      ...put(rider(Q, [[0.03, 0.16, 0], [-0.03, 0.16, 0]]), 0.032, 0.03, 0.004, RIGHT, 0.44), ...put(rider(Q), -0.002, 0.03, -0.008, RIGHT - 0.5, 0.38),
      ...put(rider(Q, [null, [-0.03, 0.16, 0]]), -0.034, 0.03, 0.004, -RIGHT, 0.42),
    ])),
    paint('vc|train|w1', () => wagonParts(K.yellow, K.blue, 1, () => [
      ...put(rider(Q, [[0.05, 0.09, 0.02], null]), 0.024, 0.03, 0.006, RIGHT + 0.7, 0.42), ...put(rider(Q), -0.024, 0.03, -0.004, RIGHT, 0.44),
    ])),
    // the last one carries the hay for the farm: there is room on top of it
    paint('vc|train|w2', () => wagonParts(K.sky, K.red, 0, () => [
      box(0.104, 0.02, 0.054, K.straw, 0, 0.066, 0), box(0.09, 0.012, 0.046, '#f7d98a', 0.002, 0.08, 0, FLAT),
      box(0.04, 0.02, 0.03, K.straw, 0.03, 0.094, 0.004, { r: [0, 0.3, 0] }),
      stick(K.woodDark, [0.05, 0.07, -0.016], [0.058, 0.14, -0.02], 0.004, FLAT),
    ])),
  ];
  const CAR = 1.25; // the train is drawn small and stands this much bigger
  const BEHIND = [0, 0.21, 0.385, 0.56];
  cars.forEach((car) => {
    car.scale.setScalar(CAR);
    g.add(car);
  });
  const goat = {};
  for (const pose of ['stand', 'trotA', 'trotB']) {
    goat[pose] = paint(`vc|goat|${pose}`, () => put(goatParts(K.white, pose, '#8a5a3c'), 0, 0, 0, 0, 1.25));
    g.add(goat[pose]);
  }
  const setGoat = (pose, x, y, z, dx, dz, pitch = 0) => {
    const seen = near(x, z, 0.2);
    for (const key in goat) goat[key].visible = seen && key === pose;
    if (!seen) return;
    goat[pose].position.set(x, y, z);
    goat[pose].rotation.set(0, Math.atan2(-dz, dx), pitch);
  };
  const boy = paint('vc|farmboy', () => put([
    ...folk({ body: K.blue, legs: '#7a5838', head: SKIN[1], hat: 'boater', tint: K.straw, band: K.red, hands: [[0.04, 0.16, 0.01], [-0.03, 0.06, 0.02]] }),
    stick(K.woodDark, [0.04, 0.13, 0.01], [0.05, 0.21, 0.02], 0.004, FLAT),
  ], 0, 0, 0, 0, 0.5));
  boy.rotation.order = 'YXZ';
  g.add(boy);
  const puffs = [0, 1, 2, 3, 4].map(() => {
    const m = live(P(G.ico(0.02, 0), mat('#ffffff', { transparent: true, opacity: 0.78, depthWrite: false }), 0, 0, 0, FLAT));
    m.raycast = () => {};
    g.add(m);
    return m;
  });

  const T_ON = 1.8; // the goat is on the line
  const T_OFF = 9.1; // and off it again
  const PACE = [[0, 0], [1.2, 0.45], [2.2, 0.45], [3.4, 0.22], [T_OFF, 0.22], [T_OFF + 1.5, 0.36]];
  const D0 = 0.54; // the engine stands here at the halt
  const GOAT_ON = 1.591; // where the goat steps onto the line (on the east side)
  const GOAT_OFF = GOAT_ON + 0.22 * (T_OFF - T_ON); // and where it steps off again (on the south side)
  const PEN_GATE = [0.7, 0];
  onLoop(GOAT_ON, 0, at);
  const ON = [at.x, at.z];
  PEN_GATE[1] = at.z;
  onLoop(GOAT_OFF, 0, at);
  const OFF = [at.x, at.z];
  const ASIDE = [OFF[0], OFF[1] - 0.125];
  // It hops when the back of the last wagon comes level with it.
  let S_HOP = T_OFF;
  while (D0 + covered(PACE, S_HOP) - BEHIND[3] - 0.02 < GOAT_OFF && S_HOP < T_OFF + 12) S_HOP += 0.02;
  const LOAD = 0.006 + 0.092 * CAR; // the top of the hay
  const spot = { x: 0, z: 0, dx: 1, dz: 0 };

  const play = (t, s) => {
    const d = s < 0 ? t * 0.3 : D0 + covered(PACE, s);
    cars.forEach((car, i) => {
      onLoop(d - BEHIND[i], 0, at);
      car.visible = near(at.x, at.z, 0.2);
      car.position.set(at.x, 0.006 + (i ? Math.abs(Math.sin(d * 30 + i)) * 0.0015 : 0), at.z);
      car.rotation.y = Math.atan2(-at.dz, at.dx);
    });
    // Steam: a string of puffs left behind the funnel, thicker when the whistle goes.
    const whistle = s >= 2.0 && s < 3.4;
    puffs.forEach((m, i) => {
      const u = (t * (whistle ? 1.6 : 0.7) + i / puffs.length) % 1;
      onLoop(d + 0.082 - u * (s >= 0 && s < 0.4 ? 0.02 : 0.16), 0, at);
      m.visible = near(at.x, at.z, 0.2) && (whistle || i < 3);
      m.position.set(at.x, 0.19 + u * (whistle ? 0.2 : 0.11), at.z);
      m.scale.setScalar((0.5 + u * 1.3) * (whistle ? 1.5 : 1));
    });

    // The goat.
    if (s < T_ON - 0.9) {
      // at the gate of its pen, looking out
      setGoat('stand', PEN_GATE[0] - 0.02, 0, PEN_GATE[1], 1, 0);
    } else if (s < T_ON) {
      const k = (s - (T_ON - 0.9)) / 0.9;
      setGoat(Math.floor(k * 6) % 2 ? 'trotA' : 'trotB', lerp(PEN_GATE[0] - 0.02, ON[0], k), Math.abs(Math.sin(k * Math.PI * 3)) * 0.012 + k * 0.014, PEN_GATE[1], Math.cos(k * RIGHT), Math.sin(k * RIGHT));
    } else if (s < T_OFF) {
      const dg = GOAT_ON + 0.22 * (s - T_ON);
      onLoop(dg, 0, at);
      setGoat(Math.floor(dg * 26) % 2 ? 'trotA' : 'trotB', at.x, 0.014 + Math.abs(Math.sin(dg * 26 * Math.PI)) * 0.012, at.z, at.dx, at.dz);
    } else if (s < T_OFF + 0.4) {
      const k = (s - T_OFF) / 0.4;
      setGoat('trotA', OFF[0], lerp(0.014, 0, k) + Math.sin(k * Math.PI) * 0.05, lerp(OFF[1], ASIDE[1], k), -Math.cos(k * RIGHT), -Math.sin(k * RIGHT));
    } else if (s < S_HOP) {
      // it turns to watch the train come by
      const k = smooth((s - T_OFF - 0.4) / 0.6);
      setGoat('stand', ASIDE[0], 0, ASIDE[1], Math.sin(k * Math.PI) * -0.4, lerp(-1, 1, k));
    } else {
      // into the back of the last wagon, and round and round
      onLoop(d - BEHIND[3] - 0.012, 0, spot);
      const k = clamp01((s - S_HOP) / 0.42);
      if (k < 1) setGoat('trotB', lerp(ASIDE[0], spot.x, k), lerp(0, LOAD, k) + Math.sin(k * Math.PI) * 0.09, lerp(ASIDE[1], spot.z, k), 0, 1, 0.3 - k * 0.5);
      else setGoat('stand', spot.x, LOAD + Math.abs(Math.sin(d * 30 + 3)) * 0.0015, spot.z, spot.dx, spot.dz);
    }
    if (s < 0) setGoat('stand', PEN_GATE[0] - 0.02, 0, PEN_GATE[1], 1, 0);

    // The farm boy: out after it, as far as the line.
    const run = clamp01((s - T_ON + 0.4) / 0.9);
    const bx = lerp(PEN_GATE[0] - 0.08, LE - 0.11, run);
    boy.visible = s >= T_ON - 0.4 && near(bx, PEN_GATE[1], 0.2);
    if (boy.visible) {
      const cross = 1 - smooth((s - 9) / 4);
      boy.position.set(bx, Math.abs(Math.sin(run < 1 ? run * 12 : t * 7)) * (run < 1 ? 0.014 : 0.004 + 0.016 * cross), PEN_GATE[1] - 0.045);
      boy.rotation.set(run < 1 ? 0.2 : 0, run < 1 ? RIGHT : RIGHT + 0.9 + Math.sin(t * 1.3) * 0.3, 0);
    }
  };
  span(g, [[-LE - 0.05, 0.3, -LE - 0.05], [LE + 0.05, 0.3, LE + 0.05]]);
  g.userData.tick = (env) => play(env.t, sinceOf(env));
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Jardin d'Acclimatation: the farm, the river

/**
 * The little farm: a paling fence round a yard (its gate, on the east side toward the railway,
 * stands open: that is how the goat got out), a goat house with a tiled roof and a ramp to its
 * loft, a heap of rocks with the billy on top of it, a nanny goat with her feet up on the fence
 * to be fed by a child outside, hens, a trough, and along the south fence the donkey ride: a
 * grey donkey led up and down with somebody small on its back.
 */
export function vcLittleFarm() {
  const g = group();
  const W = 0.23;
  const D = 0.2;
  const pale = (a, b, gap = null) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.round(len / 0.022);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      if (gap && k > gap[0] && k < gap[1]) continue;
      g.add(blk(0.007, 0.036 + (i % 3 === 0 ? 0.006 : 0), 0.007, i % 5 === 2 ? K.cream : K.white, lerp(a[0], b[0], k), 0, lerp(a[1], b[1], k), FLAT));
    }
    for (const y of [0.012, 0.028]) {
      if (!gap) g.add(stick(K.woodMid, [a[0], y, a[1]], [b[0], y, b[1]], 0.004, FLAT));
      else {
        g.add(stick(K.woodMid, [a[0], y, a[1]], [lerp(a[0], b[0], gap[0]), y, lerp(a[1], b[1], gap[0])], 0.004, FLAT));
        g.add(stick(K.woodMid, [lerp(a[0], b[0], gap[1]), y, lerp(a[1], b[1], gap[1])], [b[0], y, b[1]], 0.004, FLAT));
      }
    }
  };
  g.add(blk(W * 2, 0.005, D * 2, '#e9d49a', 0, 0, 0, FLAT));
  pale([-W, -D], [W, -D]);
  pale([-W, D], [W, D]);
  pale([-W, -D], [-W, D]);
  pale([W, -D], [W, D], [0.36, 0.64]);
  // the gate, swung right back
  g.add(...[0.012, 0.028].map((y) => stick(K.woodMid, [W, y, D * 0.28], [W + 0.07, y, D * 0.28 + 0.07], 0.004, FLAT)), ...[0, 1, 2, 3].map((i) => blk(0.007, 0.038, 0.007, K.white, W + 0.008 + i * 0.02, 0, D * 0.28 + 0.008 + i * 0.02, FLAT)));
  // The goat house.
  const HX = -0.12;
  const HZ = -0.1;
  g.add(blk(0.15, 0.08, 0.11, K.cream, HX, 0.005, HZ), P(ridgeRoof(0.13, 0.17, 0.06), '#cf7d5d', HX, 0.085, HZ, { r: [0, RIGHT, 0] }));
  g.add(box(0.03, 0.042, 0.004, K.window, HX - 0.03, 0.026, HZ + 0.0555, FLAT), box(0.036, 0.03, 0.004, K.window, HX + 0.035, 0.066, HZ + 0.0555, FLAT));
  g.add(box(0.024, 0.004, 0.07, K.woodMid, HX + 0.035, 0.03, HZ + 0.088, { r: [0.72, 0, 0] }));
  g.add(...put(goatParts('#c98d5a', 'stand').slice(1, 12), HX + 0.035, 0.022, HZ + 0.03, -RIGHT, 0.9));
  // The rocks and the billy.
  // (kept north of the gate, clear of the way the farm boy runs out)
  g.add(P(G.dod(0.05), '#bcb6cc', 0.1, 0.03, -0.135, { s: [1.1, 0.8, 1] }), P(G.dod(0.036), '#9c95b3', 0.15, 0.022, -0.115), P(G.dod(0.03), '#cdc8d8', 0.05, 0.018, -0.1), P(G.dod(0.028), '#bcb6cc', 0.1, 0.072, -0.14, { s: [1.2, 0.6, 1] }));
  g.add(...put(goatParts('#4a3a3a', 'stand', K.white), 0.1, 0.086, -0.14, 0.5, 1.15));
  // The nanny goat at the fence, and who is feeding her.
  g.add(...put(goatParts(K.white, 'stand'), -0.08, 0.004, D - 0.045, -RIGHT, 1.1, 0, 0).map((m) => m), ...put(folk({ body: K.pink, head: SKIN[0], skirt: true, hat: 'beret', tint: K.red, hands: [[0.02, 0.09, 0.045], null] }), -0.075, 0, D + 0.05, Math.PI, 0.45));
  g.add(egg(K.leaf, -0.076, 0.046, D + 0.022, 0.008, 0.005, 0.01, FLAT, 4, 3));
  // Hens, the trough, hay.
  const hens = [[0.04, 0.09, '#fffaf0'], [0.1, 0.12, '#c98d5a'], [-0.02, 0.05, '#3d3d3d']].map(([x, z, c], i) => {
    const hen = paint(`vc|hen|${c}`, () => [egg(c, 0, 0.014, 0, 0.014, 0.012, 0.01, null, 6, 4), ball(0.007, c, 0.012, 0.026, 0, null, 5, 3), box(0.006, 0.003, 0.003, K.orange, 0.02, 0.025, 0, FLAT), box(0.004, 0.006, 0.003, K.red, 0.012, 0.034, 0, FLAT), box(0.008, 0.012, 0.003, c, -0.014, 0.022, 0, { r: [0, 0, 0.5], noCast: true })]);
    hen.position.set(x, 0.005, z);
    hen.rotation.y = i * 2.1;
    g.add(hen);
    return hen;
  });
  g.add(blk(0.07, 0.012, 0.022, K.woodMid, 0.15, 0.005, 0.1), box(0.062, 0.003, 0.016, K.water, 0.15, 0.0165, 0.1, FLAT), egg(K.straw, -0.17, 0.02, 0.1, 0.035, 0.02, 0.03, null, 6, 4));
  // The donkey ride, outside the south fence.
  const donkey = { coat: '#9a9aa8', mane: '#5f6272' };
  const ride = ['walkA', 'walkB'].map((legs) => {
    const m = paint(`vc|donkey|${legs}`, () => [
      ...put([...horseParts(donkey, legs, 'low'), ...[-1, 1].map((s) => stick(donkey.coat, [0.122, 0.15, s * 0.01], [0.106, 0.2, s * 0.022], 0.009)), box(0.05, 0.008, 0.07, K.red, -0.004, 0.153, 0, FLAT)], 0, 0, 0, 0, 0.62),
      ...put(folk({ body: K.yellow, head: SKIN[2], hat: 'boater', tint: K.straw, band: K.blue, hands: [[0.03, 0.15, 0.02], [-0.03, 0.08, 0.03]] }), -0.004, 0.086, 0, RIGHT, 0.42),
      ...put(folk({ body: K.teal, legs: K.dark, head: SKIN[1], hat: 'cap', tint: K.dark, hands: [null, [-0.04, 0.09, 0.0]] }), 0.115, 0, 0.03, RIGHT, 0.56),
    ]);
    g.add(m);
    return m;
  });
  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    hens.forEach((hen, i) => {
      hen.rotation.z = -Math.max(0, Math.sin(t * 4 + i * 2.3)) * 0.5;
    });
    // Up and down the fence, turning at either end.
    const u = (t * 0.09) % 1;
    const there = u < 0.5;
    const k = smooth(((there ? u : u - 0.5) - 0.04) / 0.38);
    const turn = smooth(((there ? u : u - 0.5) - 0.44) / 0.06);
    const x = lerp(-0.13, 0.11, there ? k : 1 - k);
    const a = (there ? 0 : Math.PI) + turn * Math.PI;
    const on = Math.floor(k * 16) % 2;
    ride.forEach((m, i) => {
      m.visible = i === on;
      m.position.set(x, 0, D + 0.12);
      m.rotation.y = a;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// The boats of the enchanted river, each of its own sort. Nose toward +X, afloat on y = 0.
const BOATS = [
  // a swan
  (q) => [egg(K.white, 0, 0.012, 0, 0.05, 0.02, 0.028), limb(K.white, [0.036, 0.018, 0], [0.058, 0.046, 0], 0.01, 0.007, 5), limb(K.white, [0.058, 0.044, 0], [0.05, 0.074, 0], 0.007, 0.006, 5), ball(0.009, K.white, 0.054, 0.079, 0, null, 5, 4),
    box(0.016, 0.005, 0.007, K.orange, 0.068, 0.076, 0, { r: [0, 0, -0.35], noCast: true }), ball(0.004, K.dark, 0.062, 0.081, 0, FLAT, 4, 3), egg(K.white, -0.046, 0.026, 0, 0.012, 0.012, 0.014, FLAT, 5, 3),
    ...[-1, 1].map((s) => egg(K.white, -0.01, 0.03, s * 0.024, 0.036, 0.016, 0.006, { r: [0, s * 0.2, 0.2] }, 6, 4)), ...put(rider(q), -0.004, 0.0, 0, RIGHT, 0.4)],
  // a red punt with two aboard
  (q) => [P(frustum(0.1, 0.04, 0.12, 0.05, 0.022), K.red, 0, -0.002, 0), box(0.1, 0.004, 0.036, K.woodMid, 0, 0.014, 0, FLAT), box(0.122, 0.004, 0.006, K.yellow, 0, 0.021, 0.024, FLAT), box(0.122, 0.004, 0.006, K.yellow, 0, 0.021, -0.024, FLAT),
    ...put(rider(q, [[0.04, 0.12, 0.02], null]), 0.02, -0.004, 0, RIGHT, 0.4), ...put(rider(q), -0.026, -0.004, 0, RIGHT + 0.6, 0.36)],
  // a blue barque under a striped awning
  (q) => [P(frustum(0.09, 0.036, 0.11, 0.05, 0.024), K.blue, 0, -0.002, 0), box(0.034, 0.024, 0.034, K.blue, 0.047, 0.01, 0, { r: [0, RIGHT / 2, 0] }), stick(K.white, [0.066, 0.02, 0], [0.066, 0.05, 0], 0.003, FLAT), box(0.016, 0.01, 0.002, K.red, 0.057, 0.045, 0, FLAT), box(0.09, 0.004, 0.034, K.woodMid, 0, 0.014, 0, FLAT),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => blk(0.003, 0.05, 0.003, K.white, sx * 0.036, 0.02, sz * 0.02, FLAT)), box(0.086, 0.004, 0.05, K.white, 0, 0.072, 0), box(0.02, 0.005, 0.051, K.pink, -0.022, 0.0725, 0, FLAT), box(0.02, 0.005, 0.051, K.pink, 0.022, 0.0725, 0, FLAT),
    ...put(rider(q), 0, -0.004, 0, RIGHT, 0.4)],
  // a green leaf of a boat with a lantern at its prow
  (q) => [egg('#3fae4a', 0, 0.006, 0, 0.06, 0.012, 0.026, null, 8, 4), egg('#86e04f', 0, 0.012, 0, 0.05, 0.006, 0.02, FLAT, 8, 4), stick('#3fae4a', [0.05, 0.01, 0], [0.066, 0.05, 0], 0.004, FLAT), ball(0.008, glow(K.yellow, '#ffb300', 0.8), 0.066, 0.044, 0.008, FLAT, 5, 3),
    ...put(rider(q, [[0.03, 0.15, 0], [-0.03, 0.15, 0]]), 0.006, -0.006, 0, RIGHT, 0.4), ...put(rider(q), -0.03, -0.006, 0, RIGHT, 0.34)],
];

/**
 * The boats of the enchanted river: `n` of them, no two of a kind (a swan, a punt, a barque
 * under an awning, a leaf), drifting nose first round `path` ([x, z] points of the channel's
 * middle, a closed ring, relative to the prop), children aboard. It floats: place it on water.
 */
export function vcRiverBoats({ path = [[-0.2, 0], [0, -0.1], [0.2, 0], [0, 0.1]], n = 4 } = {}) {
  const g = group();
  const Q = rng(21);
  const pts = path.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const total = curve.getLength();
  const count = Math.max(1, Math.min(BOATS.length, Math.round(n)));
  const boats = BOATS.slice(0, count).map((make, i) => {
    const m = paint(`vc|riverboat|${i}`, () => put(make(Q), 0, 0, 0, 0, 1.05));
    m.rotation.order = 'YXZ';
    g.add(m);
    return m;
  });
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  const xs = path.map((q) => q[0]);
  const zs = path.map((q) => q[1]);
  span(g, [[Math.min(...xs), 0.05, Math.min(...zs)], [Math.max(...xs), 0.05, Math.max(...zs)]]);
  g.userData.tick = (env) => {
    boats.forEach((m, i) => {
      const u = (((env.t * 0.055) / total + i / count + (i % 2) * 0.04) % 1 + 1) % 1;
      curve.getPointAt(u, p);
      curve.getTangentAt(u, v);
      m.position.set(p.x, Math.sin(env.t * 1.7 + i * 2) * 0.003 - 0.004, p.z);
      m.rotation.set(Math.sin(env.t * 1.3 + i) * 0.05, Math.atan2(-v.z, v.x), Math.sin(env.t * 1.1 + i * 3) * 0.03);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
vcRiverBoats.level = 'water';

/**
 * The landing stage of the river, along X on the bank with the water toward +z: planks on piles
 * out over the water, a striped awning on four poles, a life ring, a boatman with his hook, and
 * the queue: a mother, and two children who cannot wait.
 */
export function vcBoatStage() {
  const g = group();
  g.add(blk(0.24, 0.012, 0.09, K.woodMid, 0, 0.004, 0.02));
  for (let i = 0; i < 7; i++) g.add(box(0.003, 0.002, 0.09, K.woodDark, -0.105 + i * 0.035, 0.0165, 0.02, FLAT));
  for (const x of [-0.1, 0, 0.1]) g.add(cyl(0.007, 0.007, 0.11, 5, K.woodDark, x, -0.09, 0.058));
  for (const [x, z] of [[-0.11, -0.02], [0.11, -0.02], [-0.11, 0.06], [0.11, 0.06]]) g.add(blk(0.005, 0.13, 0.005, K.white, x, 0.016, z, FLAT));
  g.add(box(0.26, 0.005, 0.11, K.white, 0, 0.148, 0.02, { r: [0.12, 0, 0] }));
  for (let i = 0; i < 6; i += 2) g.add(box(0.0435, 0.006, 0.111, K.teal, -0.108 + i * 0.0435 + 0.0217, 0.1485, 0.02, { r: [0.12, 0, 0], noCast: true }));
  for (let i = 0; i < 9; i++) g.add(P(G.cone(0.012, 0.018, 3), i % 2 ? K.white : K.teal, -0.116 + i * 0.029, 0.132, 0.075, { r: [Math.PI, 0, 0], s: [1, 1, 0.25], noCast: true }));
  g.add(P(G.tor(0.016, 0.006, 4, 8), K.red, 0.11, 0.07, 0.064, FLAT), ...[0, 1].map((i) => P(G.tor(0.016, 0.0065, 4, 3, 0.7), K.white, 0.11, 0.07, 0.064, { r: [0, 0, i * Math.PI + 0.4], noCast: true })));
  g.add(...put([...folk({ body: K.white, legs: K.navy, head: SKIN[2], hat: 'boater', tint: K.straw, band: K.navy, hands: [[0.04, 0.1, 0.03], null] }), stick(K.woodDark, [0.04, 0.0, 0.06], [0.04, 0.2, 0.01], 0.004, FLAT)], 0.06, 0.016, 0.03, 0.2, 0.6));
  g.add(...put(folk({ body: K.rose, head: SKIN[0], skirt: true, hat: 'wide', tint: K.white, band: K.pink, hands: [[0.04, 0.05, 0.01], null] }), -0.06, 0.016, 0.0, 0.5, 0.58));
  const keen = [[-0.03, 0.01, K.yellow, 1], [-0.085, 0.035, K.sky, 0]].map(([x, z, c, k]) => {
    const m = paint(`vc|stage|kid${k}`, () => put(folk({ body: c, head: SKIN[k], hat: k ? 'beret' : null, tint: K.red, hands: [[0.04, 0.15, 0.02], [-0.04, 0.15, 0.02]] }), 0, 0, 0, 0.3, 0.4));
    m.position.set(x, 0.016, z);
    g.add(m);
    return m;
  });
  g.userData.tick = (env, ph) => {
    keen.forEach((m, i) => {
      m.position.y = 0.016 + Math.abs(Math.sin(env.t * (6 + i) + ph + i)) * 0.014;
    });
  };
  return g;
}

/**
 * A little humped footbridge along X, `length` from bank to bank: planks over an arch, a rail of
 * turned posts either side, a lantern at each end, and a child lying on it to drop a paper boat.
 */
export function vcFootbridge({ length = 0.24 } = {}) {
  const g = group();
  const L = Math.max(0.16, length);
  const n = 8;
  const rise = 0.04;
  const yAt = (k) => 0.006 + Math.sin(k * Math.PI) * rise;
  for (let i = 0; i < n; i++) {
    const k0 = i / n;
    const k1 = (i + 1) / n;
    const x0 = (k0 - 0.5) * L;
    const x1 = (k1 - 0.5) * L;
    g.add(stick(i % 2 ? K.woodMid : K.wood, [x0, yAt(k0), 0], [x1, yAt(k1), 0], 0.012, { s: [1, 1, 5.5] }));
    for (const s of [-1, 1]) g.add(stick(K.white, [x0, yAt(k0) + 0.034, s * 0.032], [x1, yAt(k1) + 0.034, s * 0.032], 0.005, FLAT));
  }
  for (let i = 0; i <= n; i += 2) for (const s of [-1, 1]) g.add(blk(0.006, 0.036, 0.006, K.white, (i / n - 0.5) * L, yAt(i / n), s * 0.032, FLAT));
  for (const sx of [-1, 1]) {
    g.add(blk(0.03, 0.02, 0.09, K.stone, sx * (L / 2 + 0.006), 0, 0));
    g.add(cyl(0.003, 0.004, 0.08, 4, K.iron, sx * (L / 2 + 0.006), 0.02, -0.036, FLAT), ball(0.009, glow(K.cream, '#ffd27a', 0.7), sx * (L / 2 + 0.006), 0.106, -0.036, FLAT, 5, 3));
  }
  g.add(...put(folk({ body: K.orange, legs: K.navy, head: SKIN[1], hands: [[0.03, 0.1, 0.05], null] }), -0.01, yAt(0.5) + 0.012, -0.012, 0, 0.4, 1.35));
  g.add(P(G.cone(0.008, 0.012, 4), K.white, -0.004, yAt(0.5) + 0.01, 0.05, { r: [Math.PI, 0, 0], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- the Jardin d'Acclimatation: the carousel

/** The mounts of the carousel, nose toward +X, each its own sort. */
const MOUNTS = [
  // a white horse with a gold mane, flying
  () => [...put(horseParts({ coat: K.white, mane: K.gold, cloth: K.red }, 'fly', 'race', true), -0.01, 0, 0, 0, 0.5)],
  // a swan with a seat in its back
  () => [egg(K.white, 0, 0.03, 0, 0.05, 0.026, 0.03), limb(K.white, [0.036, 0.04, 0], [0.056, 0.07, 0], 0.011, 0.008, 5), limb(K.white, [0.056, 0.068, 0], [0.046, 0.1, 0], 0.008, 0.007, 5),
    ball(0.01, K.white, 0.05, 0.105, 0, null, 5, 4), box(0.018, 0.006, 0.008, K.orange, 0.064, 0.102, 0, { r: [0, 0, -0.35], noCast: true }), ball(0.004, K.dark, 0.056, 0.108, 0.008, FLAT, 4, 3),
    ...[-1, 1].map((s) => egg(K.white, -0.012, 0.046, s * 0.027, 0.04, 0.018, 0.007, { r: [0, s * 0.25, 0.25] }, 6, 4)), box(0.04, 0.006, 0.04, K.red, -0.01, 0.058, 0, FLAT)],
  // a dappled grey rearing
  () => [...put(horseParts({ coat: '#c9bfd9', mane: K.violet, socks: true, blaze: true, cloth: K.blue }, 'push', 'back', true), -0.01, 0, 0, 0, 0.5, 0, 0.12)],
  // a cockerel
  () => [egg(K.orange, 0, 0.05, 0, 0.042, 0.032, 0.026), ball(0.017, K.orange, 0.04, 0.09, 0, null, 6, 4), box(0.012, 0.006, 0.008, K.yellow, 0.058, 0.09, 0, FLAT),
    ...[0, 1, 2].map((i) => box(0.008, 0.012, 0.004, K.red, 0.032 + i * 0.008, 0.11 - Math.abs(i - 1) * 0.003, 0, FLAT)), box(0.006, 0.014, 0.004, K.red, 0.05, 0.076, 0, FLAT),
    ...[0, 1, 2].map((i) => stick([K.teal, K.green, K.navy][i], [-0.03, 0.06, 0], [-0.06 - i * 0.006, 0.1 - i * 0.022, (i - 1) * 0.008], 0.012)),
    ...[-1, 1].map((s) => stick(K.yellow, [0, 0.022, s * 0.01], [0.004, 0, s * 0.012], 0.006, FLAT)), box(0.034, 0.005, 0.034, K.red, -0.006, 0.082, 0, FLAT)],
  // a bay horse, head up
  () => [...put(horseParts({ coat: '#c2733f', mane: K.dark, blaze: true, cloth: K.yellow }, 'push', 'up', false), -0.01, 0, 0, 0, 0.5)],
  // a little coach for whoever is too small for a horse: a shell on two gilt wheels
  () => [P(frustum(0.08, 0.05, 0.07, 0.04, 0.04), K.pink, 0, 0.012, 0), box(0.012, 0.05, 0.05, K.pink, -0.034, 0.052, 0), ...[-1, 1].flatMap((s) => [P(G.cyl(0.018, 0.018, 0.006, 8), K.gold, 0, 0.018, s * 0.028, { r: [RIGHT, 0, 0] }), ball(0.005, K.gold, 0.04, 0.052, s * 0.022, FLAT, 4, 3)]),
    box(0.03, 0.004, 0.046, K.white, -0.008, 0.052, 0, FLAT)],
];
// where a rider sits on each, and who rides it (the swan and the bay go round empty)
const MOUNT_SEAT = [0.082, 0.05, 0.082, 0.075, 0.082, 0.045];

/**
 * The old carousel of the garden: a round floor of boards on a stepped base, a gilt column of
 * mirrors in its middle, a tent roof in red and cream stripes with a scalloped valance, lamps and
 * a flag. Its six mounts are each of another sort (a flying white horse, a swan, a rearing grey, a
 * cockerel, a bay, a little pink coach), riding up and down their brass poles while the floor
 * goes round. Outside: the organ in its painted box with its man at the handle, and a mother who
 * waves each time her child comes round.
 */
export function vcCarousel({ seed = 1 } = {}) {
  const g = group();
  const R = 0.19;
  const ROOF = 0.3;
  g.add(cyl(R + 0.03, R + 0.035, 0.012, 16, K.stoneShade, 0, 0, 0), cyl(R + 0.012, R + 0.014, 0.01, 16, K.stone, 0, 0.012, 0));
  for (let i = 0; i < 12; i++) g.add(P(turned([[R + 0.03, 0], [0.03, 0.09], [0, 0.092]], 1, TAU / 12, (i * TAU) / 12), i % 2 ? K.cream : K.red, 0, ROOF, 0));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    // the fringe: a tongue of cloth hanging from the gold band, red and cream by turns
    g.add(P(G.box(0.034, 0.022, 0.004), i % 2 ? K.red : K.cream, Math.cos(a) * (R + 0.033), ROOF - 0.03, -Math.sin(a) * (R + 0.033), { r: [0, a + RIGHT, 0], noCast: true }));
    g.add(P(G.cone(0.0105, 0.012, 4), i % 2 ? K.red : K.cream, Math.cos(a) * (R + 0.033), ROOF - 0.047, -Math.sin(a) * (R + 0.033), { r: [Math.PI, a + RIGHT + Math.PI / 4, 0], s: [1.6, 1, 0.3], noCast: true }));
    if (i % 3 === 0) g.add(ball(0.007, glow(K.cream, '#ffd27a', 0.8), Math.cos(a) * (R + 0.006), ROOF - 0.006, Math.sin(a) * (R + 0.006), FLAT, 4, 3));
  }
  g.add(cyl(R + 0.032, R + 0.032, 0.014, 16, K.gold, 0, ROOF - 0.012, 0, FLAT));
  g.add(P(turned([[0.03, 0], [0.024, 0.02], [0.012, 0.03], [0.016, 0.05], [0, 0.07]], 8), gilt(), 0, ROOF + 0.088, 0));
  g.add(cyl(0.003, 0.003, 0.09, 4, K.iron, 0, ROOF + 0.15, 0, FLAT));
  const flag = pennant(0.06, 0.03, [K.red, K.yellow]);
  flag.position.set(0, ROOF + 0.225, 0);
  g.add(flag);
  // The turning floor: boards, the column of mirrors, brass poles, the mounts.
  const floor = live(group());
  floor.position.y = 0.022;
  g.add(floor);
  floor.add(cyl(R, R, 0.01, 16, K.woodMid, 0, 0, 0));
  for (let i = 0; i < 4; i++) floor.add(box(0.003, 0.002, R * 1.96, K.woodDark, 0, 0.011, 0, { r: [0, (i * Math.PI) / 4, 0], noCast: true }));
  floor.add(cyl(0.05, 0.055, ROOF - 0.034, 8, K.gold, 0, 0.01, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    floor.add(box(0.032, 0.1, 0.004, i % 2 ? K.glass : '#d8f6fb', Math.cos(a) * 0.053, 0.13, -Math.sin(a) * 0.053, { r: [0, a + RIGHT, 0], noCast: true }));
  }
  floor.add(cyl(0.062, 0.062, 0.022, 8, K.red, 0, 0.01, 0), cyl(0.062, 0.062, 0.018, 8, K.red, 0, ROOF - 0.064, 0));
  const Q = rng(seed + 40);
  const rides = MOUNTS.map((make, i) => {
    const a = (i / MOUNTS.length) * TAU;
    const x = Math.cos(a) * 0.14;
    const z = -Math.sin(a) * 0.14;
    floor.add(cyl(0.0035, 0.0035, ROOF - 0.034, 4, K.brass, x, 0.01, z, FLAT));
    // children astride the white horse and the grey (one of them waving), a small one in the coach
    const child = { silk: pick(Q, SHIRTS), sleeve: pick(Q, SHIRTS), cap: pick(Q, [K.red, K.navy, K.yellow]), head: pick(Q, SKIN) };
    const kid = i === 0 || i === 2 ? put(jockeyParts(child, i === 0 ? 'cheer' : 'up'), -0.01, 0, 0, 0, 0.5, 0, i === 2 ? 0.12 : 0) : i === 5 ? put(rider(Q), -0.006, MOUNT_SEAT[i] - 0.004, 0, RIGHT, 0.34) : [];
    const m = paint(`vc|carousel|${i}`, () => [...make(), ...kid]);
    m.position.set(x, 0.03, z);
    m.rotation.y = a + RIGHT;
    floor.add(m);
    return m;
  });
  // The organ, its man at the handle, a mother waving.
  const OX = 0.27;
  const OZ = 0.16;
  g.add(blk(0.07, 0.06, 0.04, K.teal, OX, 0.008, OZ), blk(0.074, 0.008, 0.044, K.gold, OX, 0.068, OZ, FLAT), box(0.05, 0.03, 0.004, K.yellow, OX, 0.04, OZ - 0.021, FLAT));
  for (let i = 0; i < 5; i++) g.add(cyl(0.004, 0.004, 0.02 + (i % 3) * 0.008 + i * 0.002, 4, K.brass, OX - 0.018 + i * 0.009, 0.076, OZ, FLAT));
  for (const s of [-1, 1]) g.add(P(G.cyl(0.014, 0.014, 0.006, 8), K.red, OX + s * 0.026, 0.014, OZ + 0.023, { r: [RIGHT, 0, 0] }));
  g.add(...put(folk({ body: K.red, legs: K.dark, head: SKIN[1], hat: 'beret', tint: K.dark, hands: [[0.024, 0.07, 0.05], null] }), OX - 0.01, 0, OZ + 0.07, Math.PI, 0.55));
  const crank = live(group());
  crank.position.set(OX - 0.014, 0.044, OZ + 0.024);
  crank.add(stick(K.brass, [0, 0, 0], [0, 0.016, 0], 0.004, FLAT), stick(K.dark, [0, 0.016, 0], [0, 0.016, 0.01], 0.004, FLAT));
  g.add(crank);
  const mum = paint('vc|carousel|mum', () => put(folk({ body: K.mint, head: SKIN[0], skirt: true, hat: 'wide', tint: K.white, band: K.pink, hands: [[0.03, 0.2, 0.02], [-0.03, 0.06, 0.03]] }), 0, 0, 0, 0, 0.6));
  mum.position.set(-0.22, 0, 0.17);
  mum.rotation.y = -2.2;
  g.add(mum);
  span(g, [[-R - 0.04, ROOF + 0.25, -R - 0.04], [R + 0.04, 0, R + 0.04]]);
  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    const turn = t * 0.55;
    floor.rotation.y = turn;
    rides.forEach((m, i) => {
      m.position.y = 0.024 + 0.014 * (1 + Math.sin(t * 2.4 + i * 2.1));
    });
    crank.rotation.x = t * 5;
    flag.rotation.y = Math.sin(t * 2.7) * 0.4;
    // a hop and a wave as the white horse comes past her side
    const by = Math.max(0, Math.cos(turn - 2.4));
    mum.position.y = by * by * Math.abs(Math.sin(t * 8)) * 0.01;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Jardin d'Acclimatation: the mirrors

/**
 * The hall of funny mirrors, open to the garden: a low pavilion of green trellis under a zinc
 * canopy with a fringe and gilt knobs, and three tall mirrors in arched gilt frames. In front of
 * each somebody looks at himself, and what the mirror gives back is not what stands there: a boy
 * drawn out as tall and thin as a bean pole, a girl squashed as round as a pumpkin, and a gentleman
 * whose top hat goes up and up. The two children laugh themselves silly, and the reflections do the
 * same. About 0.4 wide, the mirrors facing +z.
 */
export function vcMirrors() {
  const g = group();
  const W = 0.4;
  const Z = -0.04; // the plane of the mirrors
  g.add(blk(W + 0.04, 0.012, 0.16, K.stone, 0, 0, 0.0), blk(W + 0.05, 0.004, 0.17, K.stoneShade, 0, 0, 0.0, FLAT));
  // the back wall: trellis panels between pilasters
  g.add(blk(W, 0.2, 0.02, '#2f8f5b', 0, 0.012, Z - 0.02));
  for (let i = 0; i < 9; i++) g.add(box(0.003, 0.19, 0.003, '#8fd6a8', -W / 2 + 0.02 + i * 0.045, 0.107, Z - 0.009, { r: [0, 0, 0.5], noCast: true }), box(0.003, 0.19, 0.003, '#8fd6a8', -W / 2 + 0.02 + i * 0.045, 0.107, Z - 0.009, { r: [0, 0, -0.5], noCast: true }));
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) g.add(blk(0.018, 0.21, 0.03, K.cream, x, 0.012, Z - 0.016), blk(0.024, 0.008, 0.036, K.creamShade, x, 0.012, Z - 0.016, FLAT));
  // the canopy on two iron posts, its fringe, the knobs along its ridge
  // a striped awning sloping out over the visitors, and a cresting of gilt along the wall's top
  for (let i = 0; i < 10; i++) g.add(box((W + 0.06) / 10, 0.006, 0.156, i % 2 ? K.white : K.pink, -(W + 0.06) / 2 + ((i + 0.5) * (W + 0.06)) / 10, 0.238, 0.0, { r: [0.3, 0, 0] }));
  g.add(blk(W + 0.02, 0.02, 0.03, K.cream, 0, 0.222, Z - 0.02), blk(W + 0.03, 0.006, 0.036, K.creamShade, 0, 0.242, Z - 0.02, FLAT));
  for (let i = 0; i < 15; i++) g.add(P(G.cone(0.012, 0.02, 3), i % 2 ? K.white : K.pink, -W / 2 - 0.02 + i * 0.031, 0.212, 0.076, { r: [Math.PI, 0, 0], s: [1, 1, 0.25], noCast: true }));
  for (const x of [-0.15, -0.05, 0.05, 0.15]) g.add(cyl(0.004, 0.006, 0.014, 5, K.gold, x, 0.248, Z - 0.03, FLAT), ball(0.009, gilt(), x, 0.268, Z - 0.03, FLAT, 5, 3));
  for (const s of [-1, 1]) g.add(cyl(0.005, 0.006, 0.196, 5, K.iron, s * (W / 2 + 0.01), 0.012, 0.066, FLAT), ball(0.008, K.iron, s * (W / 2 + 0.01), 0.012, 0.066, FLAT, 4, 3));
  // Three mirrors: an arched gilt frame, the glass, and in it the reflection.
  const MX = [-0.13, 0, 0.13];
  MX.forEach((x, i) => {
    g.add(blk(0.1, 0.16, 0.008, K.gold, x, 0.026, Z), P(G.cyl(0.05, 0.05, 0.008, 12), K.gold, x, 0.186, Z, { r: [RIGHT, 0, 0] }));
    g.add(blk(0.084, 0.15, 0.004, glow('#c9f0f8', '#9fe6ff', 0.35), x, 0.032, Z + 0.005, FLAT), P(G.cyl(0.042, 0.042, 0.007, 12), glow('#c9f0f8', '#9fe6ff', 0.35), x, 0.182, Z + 0.0055, { r: [RIGHT, 0, 0], noCast: true }));
    g.add(ball(0.009, gilt(), x, 0.244, Z + 0.004, FLAT, 5, 3), blk(0.11, 0.014, 0.014, K.gold, x, 0.012, Z + 0.004, FLAT));
  });
  // Who stands before them (backs to the garden) and what the glass makes of them.
  const who = [
    { o: { body: K.yellow, legs: K.navy, head: SKIN[1], hat: 'cap', tint: K.red, hands: [[0.03, 0.06, 0.03], [-0.03, 0.06, 0.03]] }, s: 0.5, warp: [0.55, 1.9] },
    { o: { body: K.pink, head: SKIN[0], skirt: true, hat: 'beret', tint: K.violet, hands: [[0.04, 0.12, -0.02], [-0.04, 0.12, -0.02]] }, s: 0.48, warp: [1.9, 0.62] },
    { o: { body: K.dark, legs: '#8a8fa3', head: SKIN[2], hat: 'top', tint: K.dark, band: K.red, hands: [[0.02, 0.07, 0.04], null] }, s: 0.62, warp: [0.8, 1.35] },
  ];
  const people = [];
  const ghosts = [];
  who.forEach(({ o, s, warp }, i) => {
    const m = paint(`vc|mirrors|who${i}`, () => put(folk(o), 0, 0, 0, 0, s));
    m.position.set(MX[i], 0.012, 0.05);
    m.rotation.y = Math.PI;
    g.add(m);
    people.push(m);
    // the reflection: the same figure, pressed flat against the glass and pulled out of shape
    const r = paint(`vc|mirrors|ghost${i}`, () => put(folk(o), 0, 0, 0, 0, s));
    r.position.set(MX[i], 0.036, Z + 0.009);
    r.scale.set(warp[0], warp[1], 0.12);
    g.add(r);
    ghosts.push({ r, warp });
  });
  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    [0, 1].forEach((i) => {
      const laugh = Math.max(0, Math.sin(t * 0.9 + i * 2));
      people[i].position.y = 0.012 + Math.abs(Math.sin(t * 9 + i)) * 0.008 * laugh;
      people[i].rotation.x = -0.25 * laugh;
      const { r, warp } = ghosts[i];
      r.rotation.x = -0.25 * laugh * 0.12;
      r.scale.set(warp[0] * (1 + 0.08 * Math.sin(t * 3 + i)), warp[1] * (1 - 0.06 * Math.sin(t * 3 + i)), 0.12);
    });
    const tip = Math.sin(t * 0.7);
    ghosts[2].r.scale.y = ghosts[2].warp[1] * (1 + 0.05 * tip);
    people[2].rotation.z = 0.06 * tip;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---- more below
