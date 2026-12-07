// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// Trees and planting. A park is dull when one tree is stamped across a lawn, so nothing here is
// built twice the same: every builder takes a `seed`, and a grove deals each of its trees a seed
// from where it stands. Each species has an outline of its own (a plane's two tiers on a pale
// mottled trunk, a cedar's shelves, a willow's curtain, a cypress like a pencil) and a green of
// its own, from the yellow-green of the plane to the near black of the cypress.
import * as THREE from 'three';
import { G, P, group, geo, turned, frustum, archWall, polySlab } from '../../kit.js';
import { live, fuse } from '../act.js';

const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- chance and colour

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
const span = (q, a, b) => a + (b - a) * q();

const tints = new Map();
/** A colour moved in hue, saturation and lightness. Only ever called with a few fixed steps. */
function tint(hex, dh = 0, ds = 0, dl = 0) {
  if (!dh && !ds && !dl) return hex;
  const key = `${hex}|${dh}|${ds}|${dl}`;
  let v = tints.get(key);
  if (!v) {
    const c = new THREE.Color(hex);
    c.offsetHSL(dh, ds, dl);
    v = `#${c.getHexString()}`;
    tints.set(key, v);
  }
  return v;
}

// The greens, dark to light. They differ between species on purpose.
const LEAF = {
  plane: ['#4aa62a', '#74c930', '#a2e03c', '#c9ee5c'],
  round: ['#178f43', '#27b352', '#4fd35a', '#86e25a'],
  chestnut: ['#0f7a3a', '#1a9642', '#31b04a', '#58c94e'],
  willow: ['#5c9f58', '#7dbb62', '#a0d46e', '#c2e688'],
  cypress: ['#0f4a38', '#145c44', '#1b7050', '#25865e'],
  cedar: ['#0f6258', '#167a6c', '#209383', '#35ab94'],
  pine: ['#16704e', '#1f8a5e', '#2fa570', '#52c084'],
  poplar: ['#2a9438', '#3fb440', '#66cf44', '#98e052'],
  palm: ['#2c9c4a', '#4fbf46', '#8ed944', '#b8e85a'],
  blossom: ['#f27aa6', '#ff9fc0', '#ffc0d6', '#ffe2ec'],
  box: ['#176f3f', '#1f8a4c', '#2ca35a', '#49bb66'],
};
const BARK = {
  plane: '#dccfb2', planeOlive: '#a7a47c', planePale: '#f6eedb',
  round: '#8d6f55', cherry: '#7d4638', chestnut: '#8a5a3e', willow: '#93785a',
  cedar: '#8c6e5c', pine: '#8a5f45', poplar: '#b9a988', palm: '#b99266', palmDark: '#9c7850',
};

/** One tree's own cast of its species' greens: a touch warmer or cooler, lighter or darker. */
function shades(base, q) {
  const dh = pick(q, [-0.014, 0, 0, 0.014]);
  const dl = pick(q, base === LEAF.cypress ? [0, 0, 0.025] : [-0.03, 0, 0.03]);
  return base.map((c) => tint(c, dh, 0, dl));
}

// ---------------------------------------------------------------- shapes

/**
 * A faceted lump of radius 1, knocked out of round: crowns, rocks, cushions of flowers. `fine`
 * 2 has 80 faces, 1 has 36, 0 has 20; four different ones of each.
 */
function knob(fine, k) {
  return geo(`garden|knob|${fine}|${k}`, () => {
    const g = fine === 1 ? new THREE.DodecahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, fine === 2 ? 1 : 0);
    const p = g.attributes.position;
    const push = fine === 2 ? 0.085 : 0.07;
    for (let i = 0; i < p.count; i++) {
      // Rounded first, so that the corners which meet at one point are moved by one amount.
      const x = Math.round(p.getX(i) * 1e4) / 1e4;
      const y = Math.round(p.getY(i) * 1e4) / 1e4;
      const z = Math.round(p.getZ(i) * 1e4) / 1e4;
      const n = Math.sin(x * 5.1 + k * 1.7) * Math.cos(y * 4.3 + k * 2.9) + Math.sin(z * 6.2 + x * 2.1 + k * 0.8);
      const f = 1 + push * n;
      p.setXYZ(i, x * f, y * f, z * f);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** A lump at x, y, z with radii rx, ry, rz, turned by `yaw`. */
function lump(q, fine, c, x, y, z, rx, ry = rx, rz = rx, yaw = null) {
  return P(knob(fine, Math.floor(q() * 4)), c, x, y, z, { r: [0, yaw == null ? q() * TAU : yaw, 0], s: [rx, ry, rz] });
}

/** A round bar from a to b, `r` thick at a and narrowing to `top` of that at b. */
function limb(c, a, b, r, sides = 5, top = 0.7) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const m = P(G.cyl(top, 1, 1, sides), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { s: [r, len, r] });
  m.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
  return m;
}

/** A box of any size from the one unit box. */
const ubox = (c, w, h, d, x, y, z, o) => P(G.box(1, 1, 1), c, x, y, z, { ...o, s: [w, h, d] });

/** Tips a part over by `tilt` in its own frame and then turns it by `yaw`. */
function spin(m, tilt, yaw, roll = 0) {
  m.rotation.order = 'YXZ';
  m.rotation.set(tilt, yaw, roll);
  return m;
}

/** A small gem with eight faces, radius 1: a bloom, a fruit. */
const gem = () => geo('garden|gem', () => new THREE.OctahedronGeometry(1, 0));
const bloom = (c, x, y, z, r, tall = 1) => P(gem(), c, x, y, z, { s: [r, r * tall, r], noCast: true });

/** A four-sided drop hanging from its origin to y = -1, widest just under the top. */
const drop = () => geo('garden|drop', () => {
  const g = new THREE.OctahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0.5 ? 0 : p.getY(i) < -0.5 ? -1 : -0.16);
  g.computeVertexNormals();
  return g;
});
/** A four-sided spike of height 1 standing on its origin. */
const spike = (sides = 4) => geo(`garden|spike|${sides}`, () => new THREE.ConeGeometry(1, 1, sides).translate(0, 0.5, 0));

/** A flame of height 1 and radius 1 standing on its origin, twisted and bent at the tip. */
const FLAME = [[0, 0], [0.5, 0.035], [0.86, 0.15], [1, 0.3], [0.9, 0.48], [0.62, 0.68], [0.3, 0.86], [0.08, 0.97], [0, 1]];
const FLAMES = [[0.9, 0.55, 0.4], [-0.7, 0.85, 2.6], [0.4, 0.3, 4.4]];
function flame(k) {
  return geo(`garden|flame|${k}`, () => {
    const [twist, bend, toward] = FLAMES[k % FLAMES.length];
    const g = new THREE.LatheGeometry(FLAME.map(([r, y]) => new THREE.Vector2(r, y)), 7).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const a = twist * y;
      const x = p.getX(i) * Math.cos(a) - p.getZ(i) * Math.sin(a);
      const z = p.getX(i) * Math.sin(a) + p.getZ(i) * Math.cos(a);
      p.setXYZ(i, x + Math.cos(toward) * bend * y * y * y, y, z + Math.sin(toward) * bend * y * y * y);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** One tier of a spruce: a skirt that hangs. */
const SKIRT = [[0, 0.2], [1, 0], [0.5, 0.48], [0.15, 1], [0, 1]];

/** Leans a finished tree a little and turns it to face anywhere. */
function settle(t, q, lean = 0.07) {
  t.rotation.set((q() - 0.5) * 2 * lean, q() * TAU, (q() - 0.5) * 2 * lean);
  return t;
}

// ---------------------------------------------------------------- the species
// Each builds one tree on y = 0 from the chances `q` deals. `o.still` leaves out what would move.

/** A plane tree: a pale trunk mottled where the bark has flaked, and a broad crown in two tiers. */
function plane(q) {
  const t = group();
  const c = shades(LEAF.plane, q);
  const H = span(q, 0.17, 0.23);
  const r0 = span(q, 0.022, 0.028);
  const way = q() * TAU;
  const off = span(q, 0, 0.03);
  const top = [Math.sin(way) * off, H, Math.cos(way) * off];
  t.add(limb(BARK.plane, [0, 0, 0], [top[0] * 1.15, H * 1.15, top[2] * 1.15], r0, 6, 0.7));
  for (let i = 0; i < 4; i++) {
    const a = way + i * 1.9 + q();
    const k = (i + 0.25 + q() * 0.5) / 4.3;
    const rr = r0 * (1 - 0.26 * k) * 0.9;
    t.add(ubox(i % 2 ? BARK.planeOlive : BARK.planePale, span(q, 0.012, 0.02), span(q, 0.024, 0.042), 0.009,
      top[0] * k + Math.sin(a) * rr, 0.022 + k * (H - 0.04), top[2] * k + Math.cos(a) * rr, { r: [0, a, 0], noCast: true }));
  }
  // The limbs it was pollarded to, and the lower tier they carry.
  const turn = q() * TAU;
  const low = H + span(q, 0.08, 0.1);
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * TAU + span(q, -0.3, 0.3);
    const ring = span(q, 0.064, 0.08);
    const r = span(q, 0.088, 0.106);
    const x = top[0] + Math.sin(a) * ring;
    const z = top[2] + Math.cos(a) * ring;
    t.add(limb(BARK.plane, top, [x * 0.8, low - 0.02, z * 0.8], r0 * 0.56, 4, 0.75));
    t.add(lump(q, i === 2 ? 1 : 2, c[i === 1 ? 0 : 1], x, low + span(q, -0.012, 0.012), z, r, r * 0.7, r));
  }
  const odd = turn + span(q, 0, TAU);
  t.add(lump(q, 0, c[2], top[0] + Math.sin(odd) * 0.135, low + 0.02, top[2] + Math.cos(odd) * 0.135, 0.05, 0.042, 0.05));
  // The upper tier, narrower, and lighter where the sun is on it.
  const high = low + span(q, 0.105, 0.125);
  const ux = top[0] * 1.3 + span(q, -0.015, 0.015);
  const uz = top[2] * 1.3 + span(q, -0.015, 0.015);
  t.add(lump(q, 2, c[2], ux, high, uz, span(q, 0.092, 0.104), 0.074));
  for (let i = 0; i < 2; i++) {
    const a = odd + 1.2 + i * 2.6 + span(q, -0.4, 0.4);
    t.add(lump(q, i ? 0 : 1, c[i ? 1 : 2], ux + Math.sin(a) * 0.066, high - 0.012, uz + Math.cos(a) * 0.066, 0.062, 0.05, 0.062));
  }
  t.add(lump(q, 0, c[3], ux + span(q, -0.02, 0.02), high + 0.066, uz + span(q, -0.02, 0.02), 0.052, 0.042, 0.052));
  return settle(t, q, 0.045);
}

/** A lime tree: a straight dark trunk and a neat crown like an egg, tall in one and stout in the next. */
function linden(q) {
  const t = group();
  const c = shades(LEAF.round, q);
  const H = span(q, 0.1, 0.19);
  const tall = span(q, 0.82, 1.2);
  const wide = span(q, 0.9, 1.12) / Math.sqrt(tall);
  t.add(limb(BARK.round, [0, 0, 0], [0, H + 0.08, 0], span(q, 0.019, 0.024), 6, 0.6));
  const mid = H + 0.14 * tall;
  t.add(lump(q, 2, c[1], 0, mid, 0, 0.12 * wide, 0.152 * tall, 0.12 * wide));
  const turn = q() * TAU;
  const n = q() < 0.4 ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU + span(q, -0.4, 0.4);
    const r = span(q, 0.066, 0.092) * wide;
    t.add(lump(q, i ? 1 : 2, c[i === 2 ? 2 : 0], Math.sin(a) * 0.078 * wide, H + span(q, 0.05, 0.11), Math.cos(a) * 0.078 * wide, r, r * 0.86, r));
  }
  const a = turn + 1 + q() * 2;
  t.add(lump(q, 1, c[2], Math.sin(a) * 0.064 * wide, mid + span(q, 0.04, 0.09) * tall, Math.cos(a) * 0.064 * wide, 0.07, 0.074, 0.07));
  t.add(lump(q, 0, c[3], Math.sin(a + 2.6) * 0.024, mid + 0.142 * tall, Math.cos(a + 2.6) * 0.024, 0.05, 0.048, 0.05));
  return settle(t, q, 0.05);
}

/** A cherry in flower: a dark trunk that forks low, a wide low crown, petals drifted to one side. */
function cherry(q) {
  const g = group();
  const t = group();
  g.add(t);
  const c = shades(LEAF.blossom, q);
  const H = span(q, 0.085, 0.115);
  const way = q() * TAU;
  const fork = [Math.sin(way) * 0.022, H, Math.cos(way) * 0.022];
  t.add(limb(BARK.cherry, [0, 0, 0], fork, span(q, 0.023, 0.027), 6, 0.78));
  const turn = q() * TAU;
  const lift = H + span(q, 0.12, 0.14);
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * TAU + span(q, -0.35, 0.35);
    const ring = span(q, 0.094, 0.118);
    const r = span(q, 0.098, 0.12);
    const x = fork[0] + Math.sin(a) * ring;
    const z = fork[2] + Math.cos(a) * ring;
    const y = lift + span(q, -0.018, 0.012);
    t.add(limb(BARK.cherry, [fork[0], fork[1] - 0.012, fork[2]], [x * 0.9, y - 0.03, z * 0.9], 0.013, 4, 0.6));
    t.add(lump(q, 2, c[i === 0 ? 0 : 1], x, y, z, r, r * 0.6, r));
  }
  t.add(lump(q, 1, c[2], fork[0] + span(q, -0.02, 0.02), lift + 0.05, fork[2] + span(q, -0.02, 0.02), 0.092, 0.058, 0.092));
  for (let i = 0; i < 2; i++) {
    const a = turn + 0.9 + i * 2.7 + q();
    const ring = span(q, 0.07, 0.15);
    t.add(lump(q, 1, c[3], fork[0] + Math.sin(a) * ring, lift + 0.042 - ring * 0.12, fork[2] + Math.cos(a) * ring, 0.05, 0.036, 0.05));
  }
  // Petals on the ground, most of them where the wind has taken them.
  const wind = q() * TAU;
  const n = 9 + Math.floor(q() * 4);
  for (let i = 0; i < n; i++) {
    const a = wind + (i < n - 3 ? span(q, -0.9, 0.9) : span(q, 0, TAU));
    const far = i < n - 3 ? span(q, 0.07, 0.25) : span(q, 0.05, 0.16);
    const s = span(q, 0.011, 0.018);
    g.add(P(spike(3), c[1 + (i % 3)], Math.sin(a) * far, 0, Math.cos(a) * far, { r: [0, q() * 3, 0], s: [s, 0.012, s], noCast: true }));
  }
  t.rotation.set((q() - 0.5) * 0.08, 0, (q() - 0.5) * 0.08);
  return g;
}

/** A spruce: hanging skirts one over the other, never quite in line, and a leader on top. */
function spruce(q) {
  const t = group();
  const c = shades(LEAF.pine, q);
  const n = 3 + Math.floor(q() * 3);
  const foot = span(q, 0.05, 0.1);
  const tall = span(q, 0.36, 0.52);
  const girth = span(q, 0.86, 1.12);
  t.add(limb(BARK.pine, [0, 0, 0], [0, foot + 0.1, 0], 0.02, 5, 0.6));
  // Each skirt starts where the one under it is half way up; the last ends at `tall` over the foot.
  const h0 = tall / (0.5 * (n - 1) * 0.88 + 0.8);
  let y = foot;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const r = (0.15 - 0.09 * k) * girth * span(q, 0.92, 1.08);
    const h = h0 * (1 - 0.24 * k);
    t.add(P(turned(SKIRT, i % 2 ? 7 : 6), c[i === n - 1 ? 2 : i % 2], span(q, -0.01, 0.01), y, span(q, -0.01, 0.01),
      { r: [span(q, -0.08, 0.08), q() * TAU, span(q, -0.08, 0.08)], s: [r, h, r] }));
    if (i === n - 1) t.add(P(spike(4), c[3], span(q, -0.006, 0.006), y + h * 0.86, 0, { r: [span(q, -0.2, 0.2), 0, span(q, -0.2, 0.2)], s: [0.012, 0.08, 0.012] }));
    y += h * 0.5;
  }
  return settle(t, q, 0.04);
}

/** A Lombardy poplar: one tall flame with smaller ones licking up its sides. */
function lombardy(q) {
  const t = group();
  const c = shades(LEAF.poplar, q);
  const foot = span(q, 0.07, 0.1);
  const tall = span(q, 0.56, 0.72);
  const r = span(q, 0.056, 0.068);
  t.add(limb(BARK.poplar, [0, 0, 0], [0, foot + 0.1, 0], 0.016, 5, 0.6));
  const k = Math.floor(q() * 3);
  t.add(P(flame(k), c[1], 0, foot, 0, { r: [0, q() * TAU, 0], s: [r, tall, r] }));
  const turn = q() * TAU;
  const n = 2 + (q() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = turn + i * (TAU / n) + span(q, -0.5, 0.5);
    const s = span(q, 0.42, 0.6) - i * 0.06;
    const m = P(flame((k + 1 + i) % 3), c[i === 0 ? 0 : 2], Math.sin(a) * r * 0.46, foot + 0.01 + i * tall * 0.13, Math.cos(a) * r * 0.46, { s: [r * 0.7, tall * s, r * 0.7] });
    t.add(spin(m, 0.07 + i * 0.02, a));
  }
  return settle(t, q, 0.035);
}

/** A cypress: a dark pencil, a second point beside the first, the very tip nodding over. */
function spire(q) {
  const t = group();
  const c = shades(LEAF.cypress, q);
  const tall = span(q, 0.56, 0.74);
  const r = span(q, 0.036, 0.046);
  t.add(P(G.cyl(0.7, 1, 1, 5), '#5f4636', 0, 0.02, 0, { s: [0.012, 0.04, 0.012] }));
  const k = Math.floor(q() * 3);
  t.add(P(flame(k), c[1], 0, 0.022, 0, { r: [0, q() * TAU, 0], s: [r, tall, r] }));
  const a = q() * TAU;
  const s = span(q, 0.6, 0.8);
  t.add(P(flame((k + 1) % 3), c[0], Math.sin(a) * r * 0.42, 0.016, Math.cos(a) * r * 0.42, { r: [0, q() * TAU, 0], s: [r * 0.84, tall * s, r * 0.84] }));
  t.add(P(flame((k + 2) % 3), c[2], Math.sin(a + 2.4) * r * 0.4, 0.03, Math.cos(a + 2.4) * r * 0.4, { r: [0, q() * TAU, 0], s: [r * 0.6, tall * span(q, 0.3, 0.46), r * 0.6] }));
  return settle(t, q, 0.03);
}

/**
 * A cedar of Lebanon: a thick trunk carrying flat shelves that reach out to either side, each
 * tier turned from the one under it and shorter, and a flat cap on top.
 */
function lebanon(q) {
  const t = group();
  const c = shades(LEAF.cedar, q);
  const tall = span(q, 0.48, 0.6);
  t.add(limb(BARK.cedar, [0, 0, 0], [0, tall - 0.02, 0], span(q, 0.032, 0.038), 6, 0.36));
  const n = 3 + (q() < 0.55 ? 1 : 0);
  const foot = span(q, 0.17, 0.21);
  let a = q() * TAU;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const y = foot + (tall - foot) * k;
    for (let side = 0; side < 2; side++) {
      const b = a + side * Math.PI + span(q, -0.3, 0.3);
      const reach = (0.104 - 0.05 * k) * span(q, side ? 0.72 : 0.94, side ? 0.96 : 1.06);
      const out = reach * span(q, 0.8, 0.92);
      const yy = y + (side ? span(q, 0.02, 0.045) : 0) + span(q, -0.006, 0.006);
      t.add(spin(lump(q, i === 0 ? 2 : 1, c[(i + side) % 2 ? 1 : 2] , Math.sin(b) * out, yy, Math.cos(b) * out, reach * span(q, 0.52, 0.66), span(q, 0.022, 0.028), reach),
        span(q, -0.02, 0.1), b, span(q, -0.06, 0.06)));
      if (i < 2) t.add(limb(BARK.cedar, [0, yy - 0.04, 0], [Math.sin(b) * out * 0.9, yy - 0.004, Math.cos(b) * out * 0.9], 0.011, 4, 0.7));
    }
    a += span(q, 1.2, 1.9);
  }
  t.add(lump(q, 1, c[3], span(q, -0.012, 0.012), tall, span(q, -0.012, 0.012), span(q, 0.07, 0.085), 0.026, span(q, 0.055, 0.07)));
  return settle(t, q, 0.03);
}

/** A weeping willow: a leaning trunk, a cap of grey-green, and the curtain hanging from its rim. */
function weeping(q, o = {}) {
  const g = group();
  const t = group();
  g.add(t);
  const c = shades(LEAF.willow, q);
  const way = q() * TAU;
  const H = span(q, 0.17, 0.23);
  const fork = [Math.sin(way) * 0.04, H, Math.cos(way) * 0.04];
  t.add(limb(BARK.willow, [0, 0, 0], fork, span(q, 0.028, 0.034), 6, 0.7));
  const cap = H + span(q, 0.16, 0.19);
  const R = span(q, 0.15, 0.17);
  for (let i = 0; i < 2; i++) {
    const a = way + 1.2 + i * 3 + span(q, -0.4, 0.4);
    t.add(limb(BARK.willow, [fork[0], H - 0.014, fork[2]], [fork[0] + Math.sin(a) * 0.07, cap - 0.03, fork[2] + Math.cos(a) * 0.07], 0.016, 5, 0.6));
  }
  t.add(lump(q, 2, c[1], fork[0], cap, fork[2], R * 0.9, 0.1, R * 0.9));
  for (let i = 0; i < 2; i++) {
    const a = way + i * 2.8 + span(q, 0, 1.4);
    t.add(lump(q, 1, c[2 + i], fork[0] + Math.sin(a) * 0.066, cap + 0.05, fork[2] + Math.cos(a) * 0.066, 0.076, 0.06, 0.076));
  }
  // The curtain: long thin drops all round the rim, and a shorter, darker row inside them.
  const turn = q() * TAU;
  for (let i = 0; i < 6; i++) {
    const a = turn + 0.3 + (i / 6) * TAU;
    t.add(spin(P(drop(), c[0], fork[0] + Math.sin(a) * R * 0.6, cap - 0.03, fork[2] + Math.cos(a) * R * 0.6, { s: [0.044, span(q, 0.12, 0.2), 0.028] }), 0, a));
  }
  const strands = [];
  const n = 16 + 2 * Math.floor(q() * 2);
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU + span(q, -0.1, 0.1);
    const rr = R * span(q, 0.84, 0.98);
    const len = Math.min(cap - 0.02, span(q, 0.2, 0.36) * (cap / 0.37));
    const m = P(drop(), c[2 + (i % 2)], fork[0] + Math.sin(a) * rr, cap + span(q, -0.01, 0.022), fork[2] + Math.cos(a) * rr,
      { s: [span(q, 0.03, 0.042), len, span(q, 0.02, 0.026)] });
    strands.push(spin(m, span(q, -0.09, 0), a));
  }
  if (o.still) {
    for (const m of strands) t.add(m);
  } else {
    // Two halves of the curtain that swing a hair out of step.
    const halves = [0, 1].map((h) => {
      const part = group(fork[0], cap, fork[2]);
      part.add(fuse(`willow|${o.seed}|${h}`, () => strands.filter((_, i) => i % 2 === h).map((m) => {
        m.position.x -= fork[0];
        m.position.y -= cap;
        m.position.z -= fork[2];
        return m;
      })));
      t.add(live(part));
      return part;
    });
    g.userData.tick = (env, ph = 0) => {
      halves.forEach((part, h) => {
        part.rotation.x = Math.sin(env.t * 0.9 + ph + h * 1.3) * 0.02;
        part.rotation.z = Math.sin(env.t * 0.7 + ph * 1.7 + h * 2.1) * 0.02;
      });
    };
  }
  t.rotation.y = q() * TAU;
  return g;
}

/** A horse chestnut: a heavy dome that comes low, set all over with white flower candles. */
function horseChestnut(q) {
  const t = group();
  const c = shades(LEAF.chestnut, q);
  const H = span(q, 0.13, 0.17);
  t.add(limb(BARK.chestnut, [0, 0, 0], [0, H + 0.1, 0], span(q, 0.028, 0.034), 6, 0.6));
  const lumps = [];
  const put = (fine, colour, x, y, z, rx, ry) => {
    lumps.push([x, y, z, rx, ry]);
    t.add(lump(q, fine, colour, x, y, z, rx, ry, rx));
  };
  const mid = H + span(q, 0.17, 0.2);
  put(2, c[1], span(q, -0.012, 0.012), mid, span(q, -0.012, 0.012), span(q, 0.15, 0.166), span(q, 0.13, 0.148));
  const turn = q() * TAU;
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * TAU + span(q, -0.3, 0.3);
    const r = span(q, 0.088, 0.102);
    put(i === 2 ? 1 : 2, c[i === 1 ? 2 : 0], Math.sin(a) * 0.086, H + span(q, 0.075, 0.105), Math.cos(a) * 0.086, r, r * 0.8);
  }
  for (let i = 0; i < 2; i++) {
    const a = turn + 1 + i * 3.1 + span(q, -0.4, 0.4);
    put(1, c[3 - i], Math.sin(a) * 0.125, H + 0.13 + i * 0.04, Math.cos(a) * 0.125, 0.056, 0.046);
  }
  // The candles stand upright wherever there is crown under them.
  const n = 11 + Math.floor(q() * 4);
  for (let i = 0; i < n; i++) {
    const [x, y, z, rx, ry] = lumps[i < 6 ? 0 : 1 + (i % 3)];
    const a = turn + i * 2.4 + q();
    const up = i < 6 ? span(q, 0.45, 1.3) : span(q, 0.3, 0.85);
    const s = span(q, 0.9, 1.25);
    t.add(P(gem(), i % 4 === 3 ? '#ffe3ea' : '#ffffff', x + Math.sin(a) * Math.cos(up) * rx * 0.92, y + Math.sin(up) * ry * 0.9 + 0.016, z + Math.cos(a) * Math.cos(up) * rx * 0.92,
      { r: [0, q() * 3, 0], s: [0.015 * s, 0.036 * s, 0.015 * s], noCast: true }));
  }
  return settle(t, q, 0.035);
}

/** The head of a palm at the origin: arching fronds, a tuft, and its fruit. */
function palmHead(t, q, c, size = 1, fronds = 9, fruit = '#f2a03d') {
  const turn = q() * TAU;
  const blade = frustum(0.022, 0.009, 0.054, 0.006, 1);
  const tip = frustum(0.054, 0.006, 0.004, 0.003, 1);
  for (let i = 0; i < fronds; i++) {
    const a = turn + (i / fronds) * TAU + span(q, -0.18, 0.18);
    const rise = i % 3 === 2 ? span(q, 0.45, 0.7) : span(q, 0.85, 1.25);
    const l1 = span(q, 0.085, 0.11) * size;
    const l2 = span(q, 0.1, 0.14) * size;
    const colour = c[1 + (i % 3)];
    t.add(spin(P(blade, colour, 0, 0, 0, { s: [size, l1, size] }), rise, a));
    const ex = Math.sin(a) * Math.sin(rise) * l1;
    const ey = Math.cos(rise) * l1;
    const ez = Math.cos(a) * Math.sin(rise) * l1;
    t.add(spin(P(tip, colour, ex * 0.98, ey * 0.98, ez * 0.98, { s: [size, l2, size] }), rise + span(q, 0.7, 1.05), a));
  }
  for (let i = 0; i < 3; i++) {
    const a = turn + 0.6 + i * 2.2;
    t.add(bloom(fruit, Math.sin(a) * 0.02 * size, -0.022 * size, Math.cos(a) * 0.02 * size, 0.014 * size, 1.25));
  }
}

/** A palm: a ringed trunk that curves as it climbs, and a head of arching fronds with dates under it. */
function datePalm(q) {
  const t = group();
  const c = shades(LEAF.palm, q);
  const tall = span(q, 0.3, 0.46);
  const way = q() * TAU;
  const drift = span(q, 0.02, 0.09);
  const n = 5;
  let from = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n;
    const to = [Math.sin(way) * drift * k * k, tall * k, Math.cos(way) * drift * k * k];
    const r = 0.026 - 0.01 * k;
    t.add(limb(i % 2 ? BARK.palmDark : BARK.palm, from, [to[0], to[1] + 0.006, to[2]], r, 6, 1.2));
    from = to;
  }
  t.add(P(G.cyl(0.8, 1, 1, 6), BARK.palmDark, 0, 0.012, 0, { s: [0.036, 0.024, 0.036] }));
  const head = group(from[0], from[1] + 0.012, from[2]);
  palmHead(head, q, c);
  t.add(head);
  t.rotation.y = q() * TAU;
  return t;
}

const SPECIES = {
  round: linden, blossom: cherry, pine: spruce, poplar: lombardy, plane, chestnut: horseChestnut,
  willow: weeping, cypress: spire, cedar: lebanon, palm: datePalm,
};
// What a Paris park is planted with, most of it limes, planes and chestnuts.
const MIX = ['round', 'plane', 'chestnut', 'round', 'plane', 'chestnut', 'round', 'plane', 'chestnut', 'blossom', 'blossom', 'pine', 'cedar', 'willow', 'poplar', 'cypress'];

// ---------------------------------------------------------------- single trees

/** A scene sets the turn and the size of what a builder returns, so the tree's own lean goes one level in. */
const planted = (t) => group(0, 0, 0, t);

/** A plane tree of the boulevards. `seed` changes its height, lean, crown and tint. */
export function planeTree({ seed = 0 } = {}) {
  return planted(plane(rng(seed * 7 + 1)));
}

/** A cherry in blossom, low and spreading, its petals on the ground. */
export function blossomTree({ seed = 0 } = {}) {
  return cherry(rng(seed * 7 + 2));
}

/** A Lombardy poplar, a tall flame. */
export function poplar({ seed = 0 } = {}) {
  return planted(lombardy(rng(seed * 7 + 3)));
}

/** A horse chestnut in flower. */
export function chestnut({ seed = 0 } = {}) {
  return planted(horseChestnut(rng(seed * 7 + 4)));
}

/** A weeping willow; its curtain sways a very little. */
export function willow({ seed = 0 } = {}) {
  return weeping(rng(seed * 7 + 5), { seed });
}

/** A cypress, dark and thin. */
export function cypress({ seed = 0 } = {}) {
  return planted(spire(rng(seed * 7 + 6)));
}

/** A cedar of Lebanon in flat tiers. */
export function cedar({ seed = 0 } = {}) {
  return planted(lebanon(rng(seed * 7 + 7)));
}

/**
 * Many trees at once: points are map [x, z] with an optional third number, their size.
 * kind: 'round' (limes), 'blossom', 'pine', 'poplar', 'plane', 'chestnut', 'willow', 'cypress',
 * 'cedar', 'palm', or 'mixed'. No two come out alike: each is dealt from where it stands.
 */
export function grove({ points = [[0, 0]], kind = 'round' } = {}) {
  const g = group();
  for (const [x = 0, z = 0, s = 1] of points) {
    const seed = (Math.imul(Math.round(x * 997), 73856093) ^ Math.imul(Math.round(z * 997), 19349663)) | 0;
    const q = rng(seed);
    const name = kind === 'mixed' ? pick(q, MIX) : SPECIES[kind] ? kind : 'round';
    const big = name === 'cedar' || name === 'chestnut' || name === 'plane';
    const size = kind === 'mixed' ? span(q, big ? 0.98 : 0.84, big ? 1.18 : 1.06) : span(q, 0.93, 1.08);
    const t = SPECIES[name](rng(seed ^ 0x5bd1e995), { still: true });
    t.position.set(x, 0, z);
    t.scale.setScalar(s * size);
    g.add(t);
  }
  return g;
}

// ---------------------------------------------------------------- clipped and potted

const POT = [[0, 0], [0.026, 0], [0.035, 0.034], [0.04, 0.034], [0.04, 0.044], [0, 0.044]];
const CLIP_CONE = [[0, 0.01], [0.05, 0], [0.054, 0.014], [0.007, 0.18], [0, 0.18]];
const STEM = '#6b4a36';
const whole = (seed) => Math.floor(Number(seed) || 0);

/** A crisp clipped ball. */
const ball = (c, x, y, z, r, squash = 1) => P(G.ico(1, 1), c, x, y, z, { s: [r, r * squash, r] });

/**
 * Clipped box in a terracotta pot. The seed picks the shape (0 a cone, 1 a ball on a stem, 2 a
 * spiral, 3 a tiered cake, and round again from 4) and then its height, girth and green.
 */
export function topiary({ seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const shape = ((n % 4) + 4) % 4;
  const q = rng(n * 13 + 5);
  const c = shades(LEAF.box, q);
  const k = span(q, 0.9, 1.16);
  const girth = span(q, 0.92, 1.08);
  g.add(P(turned(POT, 7), pick(q, ['#cf7d5d', '#d98a62', '#c4704f']), 0, 0, 0));
  const y0 = 0.044;
  const stem = (h) => g.add(P(G.cyl(1, 1, 1, 5), STEM, 0, y0 + h / 2 - 0.004, 0, { s: [0.007, h + 0.008, 0.007] }));
  if (shape === 0) {
    stem(0.03);
    g.add(P(turned(CLIP_CONE, 8), c[1], 0, y0 + 0.02, 0, { r: [0, q() * TAU, 0], s: [girth, k, girth] }));
    g.add(ball(c[2], 0, y0 + 0.02 + 0.18 * k + 0.006, 0, 0.014));
  } else if (shape === 1) {
    const h = 0.08 * k;
    const r = span(q, 0.044, 0.054);
    stem(h + 0.01);
    g.add(ball(c[1], 0, y0 + h + r * 0.9, 0, r, 0.94));
    if (q() < 0.55) {
      const top = y0 + h + r * 1.8;
      g.add(P(G.cyl(1, 1, 1, 5), STEM, 0, top + 0.012, 0, { s: [0.006, 0.04, 0.006] }));
      g.add(ball(c[2], 0, top + 0.05, 0, r * 0.6));
    }
  } else if (shape === 2) {
    const turns = 6;
    const rise = 0.027 * k;
    stem(0.03 + turns * rise);
    const hand = q() < 0.5 ? 1 : -1;
    const phase = q() * TAU;
    for (let i = 0; i < turns; i++) {
      const r = (0.054 - i * 0.0068) * girth;
      const a = phase + hand * i * 1.85;
      const m = P(G.cyl(0.74, 1, 1, 7), c[i % 2 ? 1 : 2], Math.sin(a) * 0.012, y0 + 0.034 + i * rise, Math.cos(a) * 0.012, { s: [r, 0.026 * k, r] });
      g.add(spin(m, 0.3, a));
    }
    g.add(ball(c[2], 0, y0 + 0.04 + turns * rise, 0, 0.014));
  } else {
    stem(0.02 + 0.16 * k);
    let y = y0 + 0.02;
    [[0.058, 0.036], [0.045, 0.031], [0.031, 0.027]].forEach(([r, h], i) => {
      g.add(P(G.cyl(0.84, 1, 1, 8), c[i % 2 ? 2 : 1], 0, y + (h * k) / 2, 0, { s: [r * girth, h * k, r * girth] }));
      y += h * k + 0.022;
    });
    g.add(ball(c[2], 0, y + 0.004, 0, 0.015));
  }
  return g;
}

const TUB_LEAF = {
  orange: ['#157a3c', '#1f9648', '#35b257', '#58c96a'],
  lemon: ['#3a9a3c', '#58b946', '#86d353', '#b0e56a'],
  laurel: ['#125f3a', '#1a7646', '#268f54', '#3da868'],
};

/** A white Versailles box on its feet, panelled, a finial on each corner post. Returns the level of its earth. */
function tub(g, q) {
  const W = 0.088;
  const H = 0.076;
  const LIFT = 0.012;
  const POST = 0.016;
  const white = '#fdf8ec';
  g.add(ubox(pick(q, ['#e6dfcf', '#dce6d8', '#e9e2d4']), W - 0.008, H - 0.004, W - 0.008, 0, LIFT + H / 2, 0));
  g.add(ubox(white, W, 0.011, W, 0, LIFT + H - 0.0055, 0));
  g.add(ubox(white, W, 0.011, W, 0, LIFT + 0.0055, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (W / 2 - POST / 2 + 0.003);
      const z = sz * (W / 2 - POST / 2 + 0.003);
      g.add(ubox(white, POST, LIFT + H + 0.005, POST, x, (LIFT + H + 0.005) / 2, z));
      g.add(bloom(white, x, LIFT + H + 0.014, z, 0.0095));
    }
  }
  g.add(ubox('#5b4332', W - 0.026, 0.006, W - 0.026, 0, LIFT + H + 0.002, 0, FLAT));
  return LIFT + H + 0.004;
}

/**
 * A tree in a white planter box, as they stand in rows in a French formal garden.
 * kind: 'orange' (a clipped ball hung with oranges), 'lemon', 'laurel' (a pyramid, or two balls
 * on a stem), 'palm'.
 */
export function tubTree({ kind = 'orange', seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 19 + String(kind).length * 101);
  const soil = tub(g, q);
  if (kind === 'palm') {
    const c = shades(LEAF.palm, q);
    const h = span(q, 0.07, 0.12);
    for (let i = 0; i < 3; i++) {
      g.add(limb(i % 2 ? BARK.palmDark : BARK.palm, [0, soil + (h * i) / 3 - 0.004, 0], [0, soil + (h * (i + 1)) / 3 + 0.004, 0], 0.016 - 0.003 * i, 6, 1.2));
    }
    const head = group(0, soil + h + 0.008, 0);
    palmHead(head, q, c, span(q, 0.6, 0.72), 8);
    g.add(head);
  } else if (kind === 'laurel') {
    const c = shades(TUB_LEAF.laurel, q);
    if (n % 2 === 0) {
      g.add(P(G.cyl(1, 1, 1, 5), STEM, 0, soil + 0.01, 0, { s: [0.008, 0.03, 0.008] }));
      const tall = span(q, 0.19, 0.25);
      g.add(P(spike(4), c[1], 0, soil + 0.018, 0, { r: [0, Math.PI / 4, 0], s: [0.058, tall, 0.058] }));
      g.add(ball(c[2], 0, soil + 0.018 + tall, 0, 0.013));
    } else {
      const h = span(q, 0.05, 0.08);
      const r = span(q, 0.044, 0.052);
      g.add(P(G.cyl(1, 1, 1, 5), STEM, 0, soil + (h + r * 2.4) / 2, 0, { s: [0.007, h + r * 2.4, 0.007] }));
      g.add(ball(c[1], 0, soil + h + r * 0.9, 0, r, 0.94));
      g.add(ball(c[2], 0, soil + h + r * 1.9 + 0.045, 0, r * 0.62));
    }
  } else {
    const lemon = kind === 'lemon';
    const c = shades(lemon ? TUB_LEAF.lemon : TUB_LEAF.orange, q);
    const h = span(q, 0.07, 0.105);
    const r = span(q, 0.056, 0.068);
    const ry = r * (lemon ? 1.06 : 0.93);
    g.add(P(G.cyl(0.8, 1, 1, 5), '#8a6a4f', 0, soil + (h + 0.02) / 2 - 0.004, 0, { s: [0.0075, h + 0.028, 0.0075] }));
    const cy = soil + h + ry * 0.86;
    const way = q() * TAU;
    if (lemon) {
      g.add(lump(q, 2, c[1], 0, cy, 0, r * 0.94, ry, r * 0.94));
      g.add(lump(q, 1, c[2], Math.sin(way) * r * 0.5, cy + ry * 0.5, Math.cos(way) * r * 0.5, r * 0.56, r * 0.5, r * 0.56));
    } else {
      g.add(ball(c[1], 0, cy, 0, r, 0.93));
      g.add(lump(q, 0, c[2], Math.sin(way) * r * 0.3, cy + ry * 0.66, Math.cos(way) * r * 0.3, r * 0.5, r * 0.36, r * 0.5));
    }
    const fruit = lemon ? '#ffe14d' : '#ff9a2e';
    const size = lemon ? 0.0105 : 0.0125;
    const count = 8 + Math.floor(q() * 4);
    for (let i = 0; i < count; i++) {
      const a = way + i * 2.4 + q() * 0.8;
      const up = span(q, -0.4, 0.95);
      g.add(bloom(fruit, Math.sin(a) * Math.cos(up) * r * 0.99, cy + Math.sin(up) * ry * 0.97, Math.cos(a) * Math.cos(up) * r * 0.99, size, lemon ? 1.45 : 1));
    }
    // One has dropped.
    if (q() < 0.7) g.add(bloom(fruit, Math.sin(way + 2) * 0.075, size, Math.cos(way + 2) * 0.075, size, lemon ? 1.3 : 1));
  }
  return g;
}

// ---------------------------------------------------------------- beds

const BLOOMS = ['#fffaf0', '#ffd24d', '#b594ff', '#ff5d6c', '#ff9a3c', '#7cc4ff'];
const EARTH = '#8a5a3c';
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const mm = (v) => Math.round(v * 1000) / 1000;

/**
 * A flower bed, `w` by `d`: a stone kerb, the flowers in three tints (the `color` asked for, a
 * paler one and a partner) set out in rows, in drifts or in chevrons as the seed has it, and a
 * few tall spires standing over them.
 */
export function flowerBed({ w = 0.5, d = 0.15, color = '#ff7fb0', seed = 0 } = {}) {
  const g = group();
  const q = rng(whole(seed) * 23 + 7);
  const W = mm(w);
  const D = mm(d);
  const stone = '#f6ecd9';
  g.add(box(mm(W + 0.034), 0.018, mm(D + 0.034), stone, 0, 0.009, 0, FLAT));
  g.add(box(W, 0.012, D, EARTH, 0, 0.018, 0, FLAT));
  const mode = Math.floor(q() * 3);
  if (q() < 0.5) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(ubox(stone, 0.03, 0.03, 0.03, sx * (W / 2 + 0.004), 0.015, sz * (D / 2 + 0.004)));
  }
  const partner = pick(q, BLOOMS.filter((b) => b.toLowerCase() !== String(color).toLowerCase()));
  const tones = [color, partner, tint(color, 0, 0, 0.1)];
  const pitch = Math.max(0.044, Math.sqrt((W * D) / 56));
  const cols = Math.max(2, Math.round(W / pitch));
  const rows = Math.max(1, Math.round(D / pitch));
  const dx = W / cols;
  const dz = D / rows;
  const phase = q() * TAU;
  const green = pick(q, ['#2f9a48', '#3aa850', '#278f52']);
  g.add(ubox(green, W - 0.014, 0.012, D - 0.014, 0, 0.03, 0, FLAT));
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = (col - (cols - 1) / 2) * dx + (r % 2 ? 0.2 : -0.2) * dx + span(q, -0.004, 0.004);
      const z = (r - (rows - 1) / 2) * dz + span(q, -0.004, 0.004);
      const which = mode === 0 ? (rows > 1 ? r % 3 : Math.floor(col / 3) % 3)
        : mode === 1 ? Math.floor((Math.sin(x * 11 + z * 17 + phase) * 0.5 + 0.5) * 2.999)
          : (Math.round(Math.abs(x) / dx) + r) % 3;
      const size = [0.02, 0.0215, 0.017][which] * span(q, 0.9, 1.1);
      const tall = [1.3, 0.8, 1.05][which];
      g.add(bloom(tones[which], x, 0.034 + size * tall * 0.8 + (which === 1 ? 0.005 : 0), z, size, tall));
    }
  }
  // The tall ones: spires of blue or white along the middle.
  const spires = Math.max(2, Math.min(5, Math.round(W / 0.14)));
  const high = pick(q, ['#7c6cf0', '#9a7bff', '#5b8cff', '#fffaf0'].filter((b) => b !== partner));
  for (let i = 0; i < spires; i++) {
    const x = ((i + 0.5) / spires - 0.5) * (W - 0.05) + span(q, -0.02, 0.02);
    const z = span(q, -0.25, 0.25) * dz;
    g.add(lump(q, 0, tint(green, 0, 0, -0.04), x, 0.042, z, 0.024, 0.018, 0.024));
    g.add(P(spike(5), high, x, 0.044, z, { s: [0.014, span(q, 0.08, 0.115), 0.014] }));
  }
  return g;
}

const ROSES = ['#e4334a', '#ff7fa6', '#ffd24d', '#fffaf0', '#ff9a5a', '#c2185b'];

/**
 * Standard roses: a bed edged with clipped box, and in it a row of roses grown as little trees,
 * each tied to its stake, lavender between them, a butterfly on one.
 */
export function roseBed({ seed = 0 } = {}) {
  const g = group();
  const q = rng(whole(seed) * 29 + 3);
  const W = 0.44;
  const D = 0.17;
  const c = shades(LEAF.box, q);
  g.add(box(W, 0.02, D, EARTH, 0, 0.01, 0, FLAT));
  for (const sz of [-1, 1]) g.add(box(mm(W + 0.03), 0.034, 0.022, c[1], 0, 0.017, sz * (D / 2 + 0.004)));
  for (const sx of [-1, 1]) g.add(box(0.022, 0.034, mm(D - 0.014), c[1], sx * (W / 2 + 0.004), 0.017, 0));
  const count = q() < 0.5 ? 4 : 5;
  const scheme = Math.floor(q() * 3);
  const first = Math.floor(q() * ROSES.length);
  const lucky = Math.floor(q() * count);
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count - 0.5) * (W - 0.04) + span(q, -0.012, 0.012);
    const z = span(q, -0.022, 0.022);
    const h = span(q, 0.085, 0.135);
    const colour = ROSES[(first + (scheme === 0 ? i : scheme === 1 ? (i % 2) * 3 : 0)) % ROSES.length];
    const lean = span(q, -0.012, 0.012);
    g.add(ubox('#d2ab72', 0.006, h + 0.012, 0.006, x + 0.011, 0.02 + (h + 0.012) / 2, z - 0.004, FLAT));
    g.add(limb('#3f8a45', [x, 0.018, z], [x + lean, 0.024 + h, z], 0.0055, 3, 0.8));
    const r = span(q, 0.031, 0.04);
    const hy = 0.02 + h + r * 0.62;
    g.add(lump(q, 1, c[2 + (i % 2)], x + lean, hy, z, r, r * 0.84, r));
    const blooms = (count === 5 ? 3 : 4) + Math.floor(q() * 3);
    for (let b = 0; b < blooms; b++) {
      const a = b * 2.4 + q();
      const up = b === 0 ? 1.35 : span(q, -0.1, 0.9);
      g.add(bloom(colour, x + lean + Math.sin(a) * Math.cos(up) * r, hy + Math.sin(up) * r * 0.86, z + Math.cos(a) * Math.cos(up) * r, span(q, 0.0105, 0.014)));
    }
    if (i === lucky) {
      const top = hy + r * 0.86 + 0.016;
      for (const side of [-1, 1]) g.add(ubox('#fff3a8', 0.013, 0.0016, 0.011, x + lean + side * 0.0055, top + 0.004, z, { r: [0, 0.5, side * 0.7], noCast: true }));
    }
    // Lavender in the gaps.
    if (i < count - 1) {
      const lx = x + (W - 0.04) / count / 2;
      const lz = span(q, -0.03, 0.03);
      g.add(lump(q, 0, '#79b86a', lx, 0.03, lz, 0.026, 0.014, 0.022));
      for (let b = 0; b < 2; b++) g.add(P(spike(3), b % 2 ? '#a78bfa' : '#8f7cf0', lx + (b - 0.5) * 0.016, 0.034, lz + span(q, -0.008, 0.008), { s: [0.007, span(q, 0.03, 0.042), 0.007], noCast: true }));
    }
  }
  return g;
}

// ---------------------------------------------------------------- the formal garden

/**
 * A clipped hedge following [x, z] points over the ground: `w` wide at its foot and a little
 * narrower on top, `h` high from `y0`, mitred at its corners. It has no underside: it stands on
 * the ground.
 */
function ribbon(points, w, h, closed = false, y0 = 0.01) {
  return geo(`garden|ribbon|${JSON.stringify(points)}|${w}|${h}|${closed}|${y0}`, () => {
    const n = points.length;
    const foot = [];
    const top = [];
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const a = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)];
      const b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let ax = p[0] - a[0];
      let az = p[1] - a[1];
      let bx = b[0] - p[0];
      let bz = b[1] - p[1];
      const al = Math.hypot(ax, az) || 1;
      const bl = Math.hypot(bx, bz) || 1;
      ax /= al;
      az /= al;
      bx /= bl;
      bz /= bl;
      if (!closed && i === 0) {
        ax = bx;
        az = bz;
      }
      if (!closed && i === n - 1) {
        bx = ax;
        bz = az;
      }
      let nx = -(az + bz);
      let nz = ax + bx;
      const len = Math.hypot(nx, nz) || 1;
      nx /= len;
      nz /= len;
      const k = Math.min(2.4, 2 / Math.max(0.4, len));
      const f = (k * w) / 2;
      const t = f * 0.76;
      foot.push([[p[0] + nx * f, p[1] + nz * f], [p[0] - nx * f, p[1] - nz * f]]);
      top.push([[p[0] + nx * t, p[1] + nz * t], [p[0] - nx * t, p[1] - nz * t]]);
    }
    const out = [];
    // Each face is wound so that it looks toward `facing`.
    const tri = (a, b, c, facing) => {
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      const d = (uy * vz - uz * vy) * facing[0] + (uz * vx - ux * vz) * facing[1] + (ux * vy - uy * vx) * facing[2];
      if (d >= 0) out.push(...a, ...b, ...c);
      else out.push(...a, ...c, ...b);
    };
    const quad = (a, b, c, d, facing) => {
      tri(a, b, c, facing);
      tri(a, c, d, facing);
    };
    const at = (pair, side, y) => [pair[side][0], y, pair[side][1]];
    const y1 = y0 + h;
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % n;
      quad(at(top[i], 0, y1), at(top[i], 1, y1), at(top[j], 1, y1), at(top[j], 0, y1), [0, 1, 0]);
      for (const side of [0, 1]) {
        const mx = (foot[i][side][0] + foot[j][side][0] - points[i][0] - points[j][0]) / 2;
        const mz = (foot[i][side][1] + foot[j][side][1] - points[i][1] - points[j][1]) / 2;
        quad(at(foot[i], side, y0), at(foot[j], side, y0), at(top[j], side, y1), at(top[i], side, y1), [mx, 0, mz]);
      }
    }
    if (!closed) {
      for (const i of [0, n - 1]) {
        const o = points[i === 0 ? 1 : n - 2];
        quad(at(foot[i], 0, y0), at(foot[i], 1, y0), at(top[i], 1, y1), at(top[i], 0, y1), [points[i][0] - o[0], 0, points[i][1] - o[1]]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  });
}

const polar = (r, a) => [mm(Math.sin(a) * r), mm(Math.cos(a) * r)];
const ring = (r, n, phase = 0) => Array.from({ length: n }, (_, i) => polar(r, phase + (i / n) * TAU));
const GRAVEL = '#f1e2c4';
const STONE = '#f6ecd9';
const URN = [[0, 0], [0.026, 0], [0.011, 0.024], [0.03, 0.058], [0.035, 0.08], [0.027, 0.086], [0, 0.086]];

/** What stands in the middle of a parterre: an urn of flowers on its plinth, a clipped cone, or a ball. */
function centrepiece(g, q, c, flowers) {
  const what = Math.floor(q() * 3);
  if (what === 0) {
    g.add(ubox(STONE, 0.056, 0.034, 0.056, 0, 0.027, 0));
    g.add(P(turned(URN, 7), '#fffaf0', 0, 0.044, 0));
    g.add(lump(q, 0, c[2], 0, 0.134, 0, 0.03, 0.018, 0.03));
    for (let i = 0; i < 3; i++) g.add(bloom(flowers, Math.sin(i * 2.1) * 0.016, 0.152, Math.cos(i * 2.1) * 0.016, 0.014));
  } else if (what === 1) {
    g.add(P(G.cyl(1, 1, 1, 8), STONE, 0, 0.02, 0, { s: [0.05, 0.016, 0.05] }));
    g.add(P(turned(CLIP_CONE, 8), c[0], 0, 0.026, 0, { s: [0.9, 0.9, 0.9] }));
    g.add(P(G.ico(1, 0), c[2], 0, 0.196, 0, { s: 0.013 }));
  } else {
    g.add(P(G.cyl(1, 1, 1, 8), STONE, 0, 0.02, 0, { s: [0.05, 0.016, 0.05] }));
    g.add(P(G.cyl(1, 1, 1, 5), STEM, 0, 0.05, 0, { s: [0.007, 0.05, 0.007] }));
    g.add(ball(c[0], 0, 0.11, 0, 0.046, 0.94));
  }
}

/**
 * A formal bed, `r` from its middle to its edge: a pattern of low clipped box, the spaces filled
 * with flowers in `colors[0]` and flowers or gravel in `colors[1]`, something to look at in the
 * middle. shape: 'round' (four quarters), 'diamond' (a diamond in a square), 'star', 'scroll'
 * (embroidery: four scrolls on coloured gravel).
 */
export function parterre({ shape = 'round', r = 0.3, colors = ['#ff5d6c', '#ffd24d'], seed = 0 } = {}) {
  const root = group();
  const g = group();
  root.add(g);
  const R = 0.3;
  g.scale.setScalar((Number(r) || R) / R);
  const q = rng(whole(seed) * 31 + 13 + String(shape).length * 7);
  const c = shades(LEAF.box, q);
  const A = (colors && colors[0]) || '#ff5d6c';
  const B = (colors && colors[1]) || '#ffd24d';
  const bed = (pts, colour, h = 0.012) => g.add(P(geo(`garden|bed|${JSON.stringify(pts)}|${h}`, () => polySlab(pts, 0.011, h)), colour, 0, 0, 0, FLAT));
  const dots = (colour, spots, size = 0.018) => {
    for (const [x, z] of spots) g.add(bloom(tint(colour, 0, 0, 0.07), x, 0.03, z, size, 0.9));
  };
  const cone = (x, z, k = 1) => g.add(P(spike(5), c[0], x, 0.03, z, { s: [0.022 * k, 0.085 * k, 0.022 * k] }));
  if (shape === 'diamond') {
    const S = R - 0.013;
    g.add(box(mm(R * 2 + 0.05), 0.012, mm(R * 2 + 0.05), GRAVEL, 0, 0.006, 0, FLAT));
    g.add(P(ribbon([[-S, -S], [S, -S], [S, S], [-S, S]], 0.026, 0.034, true), c[1]));
    const d = mm(S - 0.03);
    g.add(P(ribbon([[d, 0], [0, d], [-d, 0], [0, -d]], 0.022, 0.03, true), c[2]));
    const f = mm(d - 0.022);
    bed([[f, 0], [0, f], [-f, 0], [0, -f]], A);
    const e = mm(S - 0.02);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        bed([[sx * e, sz * e], [sx * e, sz * 0.03], [sx * 0.03, sz * e]], B);
        g.add(P(G.ico(1, 0), c[3], sx * S, 0.064, sz * S, { s: 0.028 }));
      }
    }
    g.add(P(G.cyl(1, 1, 1, 10), GRAVEL, 0, 0.018, 0, { s: [0.075, 0.014, 0.075], noCast: true }));
    dots(A, ring(0.135, 8, q()));
    dots(B, [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx * (e - 0.06), sz * (e - 0.06)])), 0.017);
  } else if (shape === 'star') {
    const n = pick(q, [5, 6, 8]);
    g.add(P(G.cyl(R + 0.03, R + 0.03, 0.012, 18), GRAVEL, 0, 0.006, 0, FLAT));
    g.add(P(ribbon(ring(R - 0.013, 16), 0.024, 0.03, true), c[1]));
    g.add(P(G.cyl(1, 1, 1, 18), B, 0, 0.016, 0, { s: [R - 0.028, 0.01, R - 0.028], noCast: true }));
    const far = R - 0.05;
    const near = far * (n === 5 ? 0.45 : n === 6 ? 0.56 : 0.64);
    const turn = q() * TAU;
    const star = (k) => Array.from({ length: n * 2 }, (_, i) => polar((i % 2 ? near : far) * k, turn + (i / (n * 2)) * TAU));
    bed(star(0.94), A, 0.016);
    g.add(P(ribbon(star(1), 0.02, 0.032, true), c[2]));
    g.add(P(G.cyl(1, 1, 1, 10), GRAVEL, 0, 0.021, 0, { s: [0.07, 0.016, 0.07], noCast: true }));
    dots(A, ring(far * 0.52, n, turn));
    dots(B, ring(far * 0.86, n, turn + Math.PI / n), 0.017);
  } else if (shape === 'scroll') {
    g.add(P(G.cyl(R + 0.03, R + 0.03, 0.012, 16), GRAVEL, 0, 0.006, 0, FLAT));
    g.add(P(ribbon(ring(R - 0.013, 14), 0.024, 0.03, true), c[1]));
    g.add(P(G.cyl(1, 1, 1, 14), B, 0, 0.015, 0, { s: [R - 0.028, 0.008, R - 0.028], noCast: true }));
    const hand = q() < 0.5 ? 1 : -1;
    const turn = q() * TAU;
    for (let k = 0; k < 4; k++) {
      const a0 = turn + (k * TAU) / 4;
      const eye = [Math.sin(a0 + hand * 0.6) * 0.165, Math.cos(a0 + hand * 0.6) * 0.165];
      const from = [Math.sin(a0) * 0.066, Math.cos(a0) * 0.066];
      const rho = Math.hypot(from[0] - eye[0], from[1] - eye[1]);
      const phi = Math.atan2(from[0] - eye[0], from[1] - eye[1]);
      const pts = [];
      for (let j = 0; j <= 9; j++) {
        const t = j / 9;
        const b = phi - hand * t * 2.9 * Math.PI;
        pts.push([mm(eye[0] + Math.sin(b) * rho * (1 - 0.78 * t)), mm(eye[1] + Math.cos(b) * rho * (1 - 0.78 * t))]);
      }
      g.add(P(ribbon(pts, 0.02, 0.03), c[2]));
      g.add(bloom(A, eye[0], 0.036, eye[1], 0.021, 0.9));
      const out = polar(0.235, a0 - hand * 0.42);
      cone(out[0], out[1], 0.9);
      dots(A, [polar(0.22, a0 - hand * 0.12), polar(0.25, a0 - hand * 0.72)], 0.014);
    }
    g.add(P(ribbon(ring(0.066, 6, turn), 0.02, 0.03, true), c[1]));
  } else {
    g.add(P(G.cyl(R + 0.03, R + 0.03, 0.012, 18), GRAVEL, 0, 0.006, 0, FLAT));
    g.add(P(ribbon(ring(R - 0.013, 16), 0.026, 0.034, true), c[1]));
    const ro = R - 0.032;
    const ri = 0.118;
    const gap = 0.024;
    const turn = pick(q, [0, Math.PI / 4]);
    for (let k = 0; k < 4; k++) {
      const a0 = turn + (k * TAU) / 4;
      const wo = Math.asin(gap / ro);
      const wi = Math.asin(gap / ri);
      const pts = [];
      for (let j = 0; j <= 5; j++) pts.push(polar(ro, a0 + wo + (j / 5) * (Math.PI / 2 - wo * 2)));
      for (let j = 0; j <= 2; j++) pts.push(polar(ri, a0 + Math.PI / 2 - wi - (j / 2) * (Math.PI / 2 - wi * 2)));
      bed(pts, k % 2 ? B : A);
      dots(k % 2 ? B : A, [0.25, 0.5, 0.75].map((t) => polar((ro + ri) / 2, a0 + t * (Math.PI / 2))), 0.016);
      const post = polar(R - 0.013, a0 + Math.PI / 4);
      cone(post[0], post[1]);
    }
    g.add(P(ribbon(ring(0.094, 10, turn), 0.022, 0.03, true), c[2]));
  }
  centrepiece(g, q, c, A);
  return root;
}

/** A small bird sitting at x, y, z, looking along `yaw`. */
function birdOn(g, q, x, y, z, yaw) {
  const [coat, breast, bill] = pick(q, [['#8a6a4f', '#d9c2a0', '#3d2b35'], ['#2d2a33', '#2d2a33', '#ffab3a'], ['#8a6a4f', '#ef5d4e', '#3d2b35']]);
  const b = group(x, y, z);
  b.rotation.y = yaw;
  b.add(P(gem(), coat, 0, 0.012, 0, { s: [0.012, 0.011, 0.02] }));
  b.add(P(gem(), breast, 0, 0.011, 0.007, { s: [0.009, 0.009, 0.011], noCast: true }));
  b.add(P(gem(), coat, 0, 0.025, 0.012, { s: 0.0085 }));
  b.add(P(spike(3), bill, 0, 0.025, 0.018, { r: [Math.PI / 2, 0, 0], s: [0.003, 0.009, 0.003], noCast: true }));
  b.add(ubox(coat, 0.007, 0.003, 0.018, 0, 0.016, -0.022, { r: [-0.4, 0, 0], noCast: true }));
  g.add(b);
}

/**
 * A clipped hedge along X with a pier and a ball at either end. `arch` cuts a way through its
 * middle under a tall portal. The seed picks how its top is clipped (level with buttresses,
 * scalloped, or in battlements), its height and green, and whether a bird sits on it.
 */
export function hedge({ length = 0.6, arch = false, seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 37 + 17);
  const c = shades(LEAF.box, q);
  const L = Math.max(arch ? 0.5 : 0.24, mm(Number(length) || 0.6));
  const H = pick(q, [0.12, 0.135, 0.15]);
  const D = 0.07;
  const style = ((n % 3) + 3) % 3;
  const PIER = 0.084;
  const tall = mm(H + 0.022);
  for (const sx of [-1, 1]) {
    const x = sx * (L / 2 - PIER / 2);
    g.add(P(frustum(PIER, PIER, PIER - 0.012, PIER - 0.012, tall), c[0], x, 0, 0));
    g.add(ball(c[2], x, tall + 0.028, 0, 0.035));
  }
  const inner = mm(L / 2 - PIER + 0.004);
  const PORTAL = 0.25;
  const runs = arch ? [[-inner, -PORTAL / 2 + 0.004], [PORTAL / 2 - 0.004, inner]] : [[-inner, inner]];
  for (const [x0, x1] of runs) {
    const len = mm(x1 - x0);
    if (len < 0.03) continue;
    const mid = (x0 + x1) / 2;
    g.add(P(frustum(len, D, len, D - 0.018, H), c[1], mid, 0, 0));
    if (style === 0) {
      const count = Math.max(1, Math.round(len / 0.2));
      for (let i = 0; i < count; i++) {
        g.add(P(frustum(0.05, D + 0.024, 0.036, D, mm(H - 0.014)), c[0], x0 + ((i + 0.5) / count) * len, 0, 0));
      }
    } else if (style === 1) {
      const count = Math.max(1, Math.round(len / 0.09));
      for (let i = 0; i < count; i++) {
        g.add(P(G.cyl(1, 1, 1, 8, Math.PI), c[2], x0 + ((i + 0.5) / count) * len, H - 0.006, 0,
          { r: [0, Math.PI / 2, Math.PI / 2], s: [0.034, D - 0.02, (len / count) * 0.5] }));
      }
    } else {
      const count = Math.max(1, Math.round(len / 0.11));
      for (let i = 0; i < count; i++) {
        g.add(ubox(c[2], (len / count) * 0.5, 0.028, D - 0.022, x0 + ((i + 0.5) / count) * len, H + 0.012, 0));
      }
    }
  }
  if (arch) {
    const top = 0.28;
    g.add(P(archWall(PORTAL, 0, top, mm(D + 0.018), [[0, 0.07, 0.125]]), c[1]));
    g.add(P(frustum(PORTAL, D + 0.018, 0.1, D - 0.014, 0.044), c[2], 0, top, 0));
    g.add(ball(c[3], 0, top + 0.044 + 0.022, 0, 0.03));
  }
  if (q() < 0.6) {
    const sx = q() < 0.5 ? -1 : 1;
    birdOn(g, q, sx * (L / 2 - PIER / 2), tall + 0.062, 0, span(q, -1, 1));
  }
  if (q() < 0.4) {
    // A hedge in flower.
    const count = Math.round(L / 0.07);
    for (let i = 0; i < count; i++) {
      const x = span(q, -inner, inner);
      if (arch && Math.abs(x) < PORTAL / 2) continue;
      const front = q() < 0.5 ? -1 : 1;
      const y = span(q, 0.03, H - 0.02);
      g.add(bloom('#fffaf0', x, y, front * (D / 2 - 0.009 * (y / H) + 0.002), 0.008));
    }
  }
  return g;
}

/**
 * A rose pergola along X: white posts and beams, rafters across with their ends standing out,
 * roses climbing the posts and lying in bloom over the top, a gravel walk under it.
 */
export function pergola({ length = 0.7, seed = 0 } = {}) {
  const g = group();
  const q = rng(whole(seed) * 41 + 19);
  const L = Math.max(0.3, mm(Number(length) || 0.7));
  const WOOD = '#fffaf0';
  const SHADE = '#eadcc2';
  const H = 0.215;
  const HALF = 0.085;
  const POST = 0.016;
  const bays = Math.max(2, Math.round(L / 0.17));
  const pitch = (L - 0.04) / bays;
  g.add(box(mm(L + 0.02), 0.012, 0.13, GRAVEL, 0, 0.006, 0, FLAT));
  const leaf = shades(['#2a8a42', '#3aa34e', '#58bd58', '#7fd266'], q);
  const rose = pick(q, ['#ff5d7a', '#ff7fa6', '#e4334a', '#ff6f91', '#f0527a']);
  const pale = pick(q, ['#ffc4d8', '#fff1e6', '#ffd24d']);
  let grown = 0;
  const bud = (x, y, z) => g.add(bloom(grown++ % 4 ? rose : pale, x, y, z, span(q, 0.014, 0.019)));
  for (let i = 0; i <= bays; i++) {
    const x = -L / 2 + 0.02 + i * pitch;
    for (const sz of [-1, 1]) {
      g.add(ubox(WOOD, POST, H, POST, x, H / 2, sz * HALF));
      // Every other post has a rose up it, on alternate sides of the walk: sprays one under the other.
      if ((i + (sz > 0 ? 1 : 0)) % 2) continue;
      for (let k = 0; k < 3; k++) {
        const y = H - 0.002 - k * 0.058 + span(q, -0.008, 0.008);
        const side = k % 2 ? 1 : -1;
        const len = span(q, 0.062, 0.084);
        g.add(P(drop(), leaf[k % 2], x + side * 0.007, y, sz * (HALF + 0.012), { s: [0.027, len, 0.017] }));
        if (k !== 1) bud(x + side * span(q, 0.004, 0.016), y - len * span(q, 0.3, 0.6), sz * (HALF + 0.03));
      }
    }
  }
  for (const sz of [-1, 1]) g.add(ubox(WOOD, L, 0.016, 0.014, 0, H + 0.008, sz * HALF));
  const rafters = Math.max(5, Math.round((L - 0.04) / 0.105) + 1);
  for (let i = 0; i < rafters; i++) {
    g.add(ubox(i % 2 ? SHADE : WOOD, 0.012, 0.014, HALF * 2 + 0.07, -L / 2 + 0.02 + (i / (rafters - 1)) * (L - 0.04), H + 0.023, 0));
  }
  // What has reached the top lies along it in a garland, now over one beam and now over the other.
  const heaps = Math.max(4, Math.round(L / 0.115));
  for (let i = 0; i < heaps; i++) {
    const x = ((i + 0.5) / heaps - 0.5) * (L - 0.04) + span(q, -0.015, 0.015);
    const z = (i % 2 ? 1 : -1) * span(q, 0.02, 0.085);
    const r = span(q, 0.05, 0.064);
    g.add(lump(q, 0, leaf[1 + (i % 3)], x, H + 0.04, z, r * 1.3, 0.025, r * 0.66, span(q, -0.35, 0.35)));
    for (let k = 0; k < 3; k++) bud(x + (k - 1) * 0.62 * r + span(q, -0.008, 0.008), H + 0.064 - Math.abs(k - 1) * 0.006, z + span(q, -0.3, 0.3) * r);
    // A spray hanging over the side, a rose at its end.
    if (i % 3 === 1) {
      const side = z > 0 ? 1 : -1;
      const len = span(q, 0.04, 0.07);
      g.add(P(drop(), leaf[2], x + 0.02, H + 0.03, side * (HALF + 0.045), { s: [0.012, len, 0.01] }));
      bud(x + 0.02, H + 0.03 - len, side * (HALF + 0.045));
    }
  }
  return g;
}

// ---------------------------------------------------------------- the wilder corners

const ROCK = ['#cfc8bb', '#b6aea1', '#e2dbcd', '#a59d92'];
const ALPINE = ['#ff7fb0', '#a78bfa', '#ffd24d', '#fffaf0', '#ff5d6c'];
const WATER = '#7fd0f0';
const FOAM = '#e9f8ff';

/** A flat board from a to b, `w` wide and `t` thick. */
function plank(c, a, b, w, t) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const m = ubox(c, w, len, t, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, FLAT);
  m.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
  return m;
}

/**
 * A rockery: boulders heaped on a cushion of moss, alpine flowers in the cracks, and (as the seed
 * has it) a small cascade into a pool or a clump of tall grasses beside a dwarf conifer. Now and
 * then a lizard suns itself on top.
 */
export function rockery({ seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 43 + 23);
  const wet = ((n % 2) + 2) % 2 === 0;
  const moss = pick(q, ['#7ccf62', '#8fd46a', '#6fc468']);
  g.add(P(G.cyl(0.9, 1, 1, 7), moss, -0.03, 0.007, 0, { r: [0, q() * TAU, 0], s: [0.17, 0.014, 0.16], noCast: true }));
  g.add(P(G.cyl(0.9, 1, 1, 6), moss, 0.06, 0.007, 0.04, { r: [0, q() * TAU, 0], s: [0.15, 0.014, 0.14], noCast: true }));
  const rocks = [];
  const rock = (fine, x, y, z, rx, ry, rz, tone) => {
    rocks.push([x, y, z, rx, ry, rz]);
    g.add(spin(lump(q, fine, ROCK[tone], x, y, z, rx, ry, rz), span(q, -0.2, 0.2), q() * TAU, span(q, -0.2, 0.2)));
  };
  const big = span(q, 0.074, 0.088);
  rock(2, span(q, -0.02, 0.02), big * 0.74, -0.03, big, big * span(q, 0.95, 1.15), big * 0.84, 0);
  rock(1, -0.1, 0.04, span(q, 0, 0.04), span(q, 0.06, 0.072), span(q, 0.05, 0.062), 0.056, 1);
  rock(1, 0.092, 0.034, span(q, -0.01, 0.04), span(q, 0.052, 0.064), span(q, 0.044, 0.056), 0.052, 2);
  const turn = q() * TAU;
  const small = 3 + Math.floor(q() * 2);
  for (let i = 0; i < small; i++) {
    const a = turn + (i / small) * TAU + span(q, -0.3, 0.3);
    if (wet && Math.abs(Math.sin(a)) < 0.45 && Math.cos(a) > 0) continue;
    const r = span(q, 0.026, 0.038);
    rock(0, Math.sin(a) * span(q, 0.13, 0.165), r * 0.5, Math.cos(a) * span(q, 0.11, 0.14), r, r * 0.8, r, 1 + (i % 3));
  }
  // Cushions of flowers pressed against the stone, and their leaves beside them.
  const cushions = 5 + Math.floor(q() * 2);
  for (let i = 0; i < cushions; i++) {
    const [x, y, z, rx, ry, rz] = rocks[i % 3];
    const a = turn + i * 2.3 + q();
    const up = span(q, 0.25, 1.0);
    const px = x + Math.sin(a) * Math.cos(up) * rx * 0.96;
    const py = y + Math.sin(up) * ry * 0.92;
    const pz = z + Math.cos(a) * Math.cos(up) * rz * 0.96;
    const r = span(q, 0.02, 0.029);
    g.add(lump(q, 0, ALPINE[(n + i) % ALPINE.length], px, py, pz, r, r * 0.6, r));
    if (i % 2 === 0) g.add(lump(q, 0, '#4fae58', px + Math.cos(a) * r * 0.9, py - 0.006, pz - Math.sin(a) * r * 0.9, r * 0.8, r * 0.45, r * 0.8));
  }
  if (wet) {
    // The cascade: from between the stones, over a ledge, into a pool with pebbles round it.
    const top = [0.012, big * 1.05, 0.02];
    const ledge = [0.006, 0.05, 0.088];
    const foot = [0, 0.016, 0.118];
    g.add(plank(WATER, top, ledge, 0.036, 0.008));
    g.add(plank(FOAM, [ledge[0], ledge[1] + 0.004, ledge[2] - 0.004], foot, 0.03, 0.008));
    g.add(P(G.cyl(1, 1, 1, 7), WATER, 0, 0.011, 0.152, { s: [0.074, 0.012, 0.05], noCast: true }));
    g.add(bloom(FOAM, 0.004, 0.02, 0.124, 0.014, 0.6));
    g.add(bloom(FOAM, -0.012, 0.019, 0.136, 0.009, 0.6));
    for (const [x, z] of [[-0.07, 0.165], [0.064, 0.172], [0.03, 0.2]]) g.add(lump(q, 0, ROCK[2], x, 0.01, z, 0.02, 0.014, 0.017));
  } else {
    // Tall grasses, some in feather, and a dwarf conifer on the other side.
    const side = q() < 0.5 ? -1 : 1;
    const gx = side * 0.13;
    const gz = 0.09;
    const blades = 7;
    for (let i = 0; i < blades; i++) {
      const a = (i / blades) * TAU + q();
      const h = span(q, 0.1, 0.17);
      const tilt = span(q, 0.12, 0.5);
      g.add(spin(P(spike(3), ['#9ad24a', '#b9e25e', '#7cc44a'][i % 3], gx, 0.01, gz, { s: [0.008, h, 0.008] }), tilt, a));
      if (i % 3 === 0) g.add(bloom('#fff1c9', gx + Math.sin(a) * Math.sin(tilt) * h, 0.012 + Math.cos(tilt) * h, gz + Math.cos(a) * Math.sin(tilt) * h, 0.008, 2.2));
    }
    g.add(P(spike(6), '#1f7a55', -side * 0.135, 0.008, 0.1, { s: [0.034, span(q, 0.085, 0.12), 0.034] }));
    g.add(P(spike(6), '#2a9468', -side * 0.135, 0.05, 0.1, { r: [0, 0.5, 0], s: [0.022, 0.07, 0.022] }));
  }
  if (q() < 0.6) {
    // A lizard on the warm stone.
    const [x, y, z, , ry] = rocks[0];
    const l = group(x + span(q, -0.02, 0.02), y + ry * 0.98, z + span(q, -0.01, 0.02));
    l.rotation.y = q() * TAU;
    l.add(ubox('#58b04a', 0.011, 0.007, 0.034, 0, 0.004, 0, FLAT));
    l.add(P(gem(), '#58b04a', 0, 0.006, 0.022, { s: [0.007, 0.005, 0.009], noCast: true }));
    l.add(P(spike(3), '#4a9c40', 0.004, 0.003, -0.014, { r: [-Math.PI / 2, 0.5, 0], s: [0.004, 0.032, 0.004], noCast: true }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) l.add(ubox('#4a9c40', 0.009, 0.003, 0.004, sx * 0.008, 0.002, sz * 0.011, FLAT));
    g.add(l);
  }
  return g;
}

/**
 * A kitchen-garden plot: plank edging, four ridges of earth, cabbages, lettuces and carrots in
 * their rows and bean poles at the back; a scarecrow with a crow on its arm (even seeds) or a
 * watering can and a basket (odd seeds).
 */
export function vegPatch({ seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 47 + 29);
  const W = 0.46;
  const D = 0.36;
  const PLANK = '#d09a62';
  g.add(box(W, 0.016, D, EARTH, 0, 0.008, 0, FLAT));
  for (const sz of [-1, 1]) g.add(box(mm(W + 0.02), 0.03, 0.012, PLANK, 0, 0.015, sz * (D / 2 + 0.004)));
  for (const sx of [-1, 1]) g.add(box(0.012, 0.03, mm(D - 0.004), PLANK, sx * (W / 2 + 0.004), 0.015, 0));
  const rows = [-0.125, -0.042, 0.042, 0.125];
  for (const z of rows) g.add(ubox('#a06d48', W - 0.05, 0.012, 0.052, 0, 0.02, z, FLAT));
  const top = 0.026;
  const crops = ['cabbage', 'lettuce', 'carrot'];
  const first = Math.floor(q() * 3);
  const across = (count, i) => ((i + 0.5) / count - 0.5) * (W - 0.09);
  const red = q() < 0.5;
  for (let r = 0; r < 3; r++) {
    const z = rows[r + 1];
    const crop = crops[(first + r) % 3];
    if (crop === 'cabbage') {
      for (let i = 0; i < 4; i++) {
        const x = across(4, i) + span(q, -0.008, 0.008);
        if (i === 3 && q() < 0.6) {
          // The pumpkin that got away.
          g.add(lump(q, 1, '#ff9a3c', x, top + 0.02, z, 0.036, 0.026, 0.036));
          g.add(ubox('#5a9a3c', 0.007, 0.012, 0.007, x, top + 0.048, z, FLAT));
          continue;
        }
        const s = span(q, 0.9, 1.15);
        g.add(lump(q, 0, '#4fae8c', x, top + 0.012, z, 0.033 * s, 0.02 * s, 0.033 * s));
        g.add(bloom('#bfe9a6', x, top + 0.026 * s, z, 0.017 * s, 0.8));
      }
    } else if (crop === 'lettuce') {
      for (let i = 0; i < 5; i++) {
        const x = across(5, i) + span(q, -0.006, 0.006);
        const purple = red && i % 2 === 1;
        g.add(P(gem(), purple ? '#b5506e' : '#9fe05a', x, top + 0.008, z, { r: [0, q() * 3, 0], s: [0.024, 0.013, 0.024], noCast: true }));
        g.add(bloom(purple ? '#d77a94' : '#d2f28a', x, top + 0.017, z, 0.012, 0.9));
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const x = across(6, i) + span(q, -0.005, 0.005);
        g.add(P(spike(3), i % 2 ? '#4fbf4a' : '#66cc52', x, top - 0.002, z, { r: [span(q, -0.25, 0.25), q() * 3, span(q, -0.25, 0.25)], s: [0.012, span(q, 0.034, 0.05), 0.012], noCast: true }));
        if (i % 2 === 0) g.add(bloom('#ff8a2a', x + 0.004, top + 0.003, z + 0.009, 0.009));
      }
    }
  }
  // Bean poles along the back, each a wigwam of three canes with the vine up it, in flower.
  for (let i = 0; i < 2; i++) {
    const x = across(2, i) + span(q, -0.02, 0.02);
    const z = rows[0];
    const apex = [x + span(q, -0.006, 0.006), span(q, 0.19, 0.225), z];
    const turn = q() * TAU;
    for (let k = 0; k < 3; k++) {
      const a = turn + (k / 3) * TAU;
      g.add(limb('#e0bb78', [x + Math.sin(a) * 0.034, top - 0.006, z + Math.cos(a) * 0.022], [apex[0] - Math.sin(a) * 0.004, apex[1], apex[2] - Math.cos(a) * 0.004], 0.0036, 3, 0.9));
    }
    const r = span(q, 0.026, 0.032);
    g.add(lump(q, 0, '#3fa852', x, top + 0.05, z, r, r * 1.5, r * 0.82));
    g.add(P(drop(), '#58bd58', x + 0.004, apex[1] - 0.03, z, { s: [0.018, 0.075, 0.016] }));
    g.add(bloom('#ef3b3b', x + r * 0.7, top + 0.07, z + r * 0.5, 0.008));
    g.add(bloom('#ef3b3b', x - r * 0.5, top + 0.1, z + r * 0.4, 0.008));
  }
  const sx = q() < 0.5 ? -1 : 1;
  if (((n % 2) + 2) % 2 === 0) {
    // The scarecrow, in the furrow between two rows.
    const x = sx * 0.12;
    const z = 0;
    const shirt = pick(q, ['#e4483c', '#3a6fd4', '#ffcb47', '#2fb8a8']);
    g.add(ubox('#a87445', 0.01, 0.15, 0.01, x, top + 0.07, z));
    g.add(ubox('#a87445', 0.14, 0.009, 0.009, x, top + 0.106, z, { r: [0, 0, span(q, -0.12, 0.12)] }));
    g.add(ubox(shirt, 0.056, 0.056, 0.024, x, top + 0.09, z));
    for (const side of [-1, 1]) g.add(P(spike(3), '#f0cf6a', x + side * 0.066, top + 0.106, z, { r: [0, 0, -side * Math.PI / 2], s: [0.01, 0.024, 0.01], noCast: true }));
    g.add(P(G.ico(1, 0), '#ecd9b6', x, top + 0.14, z, { s: 0.022 }));
    g.add(P(G.cyl(1, 1, 1, 6), '#e0b84f', x, top + 0.156, z, { r: [0.12, 0, 0.1], s: [0.038, 0.005, 0.038] }));
    g.add(P(G.cyl(0.8, 1, 1, 6), '#e0b84f', x, top + 0.166, z, { r: [0.12, 0, 0.1], s: [0.019, 0.022, 0.019] }));
    birdOn(g, q, x - sx * 0.05, top + 0.11, z, span(q, -0.8, 0.8));
  } else {
    // A watering can left in the furrow, and a basket of what was picked.
    const x = sx * 0.14;
    const zinc = pick(q, ['#8fb0c9', '#4fa58c', '#e0a030']);
    g.add(P(G.cyl(0.88, 1, 1, 7), zinc, x, top + 0.014, 0, { s: [0.021, 0.04, 0.021] }));
    g.add(limb(zinc, [x + sx * -0.014, top + 0.006, 0], [x + sx * -0.052, top + 0.044, 0], 0.005, 4, 0.8));
    g.add(P(G.cyl(1, 0.6, 1, 6), zinc, x + sx * -0.056, top + 0.048, 0, { r: [0, 0, sx * 0.75], s: [0.0095, 0.008, 0.0095], noCast: true }));
    g.add(P(G.tor(0.016, 0.003, 4, 6, Math.PI), zinc, x + sx * 0.018, top + 0.018, 0, { r: [0, sx > 0 ? Math.PI : 0, Math.PI / 2], noCast: true }));
    const bx = -sx * 0.1;
    g.add(ubox('#b9844f', 0.05, 0.022, 0.036, bx, top - 0.001, 0));
    for (let i = 0; i < 3; i++) g.add(bloom(i === 1 ? '#ff9a3c' : '#ef3b3b', bx + (i - 1) * 0.014, top + 0.014, span(q, -0.006, 0.006), 0.009));
  }
  return g;
}

/**
 * The planting of a water's edge, along X: clumps of reeds, bulrushes, yellow and violet irises,
 * and a heron standing among them that looks one way and then the other.
 */
export function reedBank({ length = 0.5, seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 53 + 31);
  const L = Math.max(0.24, Number(length) || 0.5);
  const REED = ['#4fa85a', '#63b765', '#86cc6a', '#a9da78'];
  const clumps = Math.max(3, Math.round(L / 0.1));
  const gapAt = 1 + Math.floor(q() * (clumps - 2));
  const flag = q() < 0.5 ? '#ffd633' : '#8f6cf0';
  for (let i = 0; i < clumps; i++) {
    const x = ((i + 0.5) / clumps - 0.5) * (L - 0.05) + span(q, -0.012, 0.012);
    const z = span(q, -0.03, 0.015) - (i === gapAt ? 0.03 : 0);
    g.add(P(spike(6), '#4c9950', x, 0, z, { r: [0, q() * 3, 0], s: [span(q, 0.044, 0.056), 0.022, span(q, 0.032, 0.042)], noCast: true }));
    if ((i + n) % 3 === 1) {
      // Irises: sword leaves and three flowers.
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + q();
        g.add(spin(P(spike(3), REED[1 + (k % 2)], x + Math.sin(a) * 0.012, 0.008, z + Math.cos(a) * 0.012, { s: [0.01, span(q, 0.07, 0.1), 0.005] }), span(q, 0.1, 0.3), a));
      }
      for (let k = 0; k < 3; k++) {
        const fx = x + (k - 1) * 0.02 + span(q, -0.005, 0.005);
        const fz = z + span(q, -0.012, 0.014);
        const h = span(q, 0.09, 0.125);
        const colour = k === 1 && q() < 0.4 ? '#fffaf0' : (i % 2 ? flag : flag === '#ffd633' ? '#8f6cf0' : '#ffd633');
        g.add(P(spike(3), REED[0], fx, 0.008, fz, { s: [0.004, h, 0.004], noCast: true }));
        g.add(bloom(colour, fx, 0.008 + h, fz, 0.014, 0.7));
        g.add(bloom(tint(colour, 0, 0, 0.08), fx, 0.02 + h, fz, 0.008, 1.3));
      }
    } else {
      // Reeds, and a bulrush or two standing over them.
      const blades = 5 + Math.floor(q() * 2);
      for (let k = 0; k < blades; k++) {
        const a = k * 2.1 + q();
        const h = span(q, 0.11, 0.21);
        g.add(spin(P(spike(3), REED[k % 4], x + Math.sin(a) * 0.016, 0.008, z + Math.cos(a) * 0.012, { s: [0.0085, h, 0.0085] }), span(q, 0.03, 0.26), a));
      }
      const rushes = i === gapAt ? 0 : 1 + (q() < 0.4 ? 1 : 0);
      for (let k = 0; k < rushes; k++) {
        const rx = x + span(q, -0.02, 0.02);
        const rz = z + span(q, -0.01, 0.012);
        const h = span(q, 0.15, 0.2);
        const lean = span(q, -0.08, 0.08);
        g.add(P(spike(3), '#6aa858', rx, 0.008, rz, { r: [0, 0, lean], s: [0.004, h + 0.05, 0.004], noCast: true }));
        g.add(P(G.cyl(1, 1, 1, 5), '#8a5330', rx - Math.sin(lean) * h, 0.008 + Math.cos(lean) * h, rz, { r: [0, 0, lean], s: [0.0085, 0.04, 0.0085] }));
      }
    }
  }
  // The heron, in the gap, a step toward the water.
  const hx = ((gapAt + 0.5) / clumps - 0.5) * (L - 0.05);
  const heron = group(hx + span(q, -0.01, 0.01), 0, 0.03);
  heron.rotation.y = span(q, -0.8, 0.8);
  const GREY = '#9fafc4';
  const WHITE = '#f6f8fb';
  for (const sx of [-1, 1]) heron.add(limb('#d9a441', [sx * 0.007, 0, sx * 0.004], [sx * 0.007, 0.08, -0.004], 0.003, 3, 1));
  heron.add(P(G.sph(1, 6, 4), GREY, 0, 0.096, -0.008, { r: [-0.4, 0, 0], s: [0.022, 0.022, 0.042] }));
  for (const sx of [-1, 1]) heron.add(P(gem(), '#6b7c93', sx * 0.017, 0.094, -0.016, { r: [-0.4, 0, 0], s: [0.008, 0.013, 0.03] }));
  heron.add(limb(WHITE, [0, 0.102, 0.02], [0, 0.14, 0.01], 0.007, 4, 0.8));
  heron.add(limb(WHITE, [0, 0.136, 0.01], [0, 0.17, 0.022], 0.0056, 4, 0.86));
  const head = fuse('garden|heron|head', () => [
    P(gem(), WHITE, 0, 0.004, 0.005, { s: [0.0095, 0.009, 0.015] }),
    P(spike(3), '#ffb52e', 0, 0.003, 0.016, { r: [Math.PI / 2, 0, 0], s: [0.0045, 0.038, 0.0045] }),
    ubox('#2d3140', 0.0045, 0.003, 0.03, 0, 0.008, -0.014, { r: [0.4, 0, 0] }),
  ]);
  head.position.set(0, 0.17, 0.022);
  heron.add(head);
  g.add(heron);
  g.userData.tick = (env, ph = 0) => {
    // It holds its look to one side, then swings its head across to the other.
    const a = Math.sin(env.t * 0.5 + ph);
    const c = Math.min(1, Math.abs(a) * 1.7);
    head.rotation.y = Math.sign(a) * c * c * (3 - 2 * c) * 0.95;
    head.rotation.x = Math.sin(env.t * 1.3 + ph) * 0.05;
  };
  g.userData.tick({ t: 0 }, 0);
  return g;
}
