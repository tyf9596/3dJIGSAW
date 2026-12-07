// The small things of the faces of level "south" of Paris (prefix south). See docs/paris-faces.md.
//
// The South is mostly still lifes: the pastry shop's counter, the cinema's props, the flea
// market's oddments, seen as large as landmarks; and two grounds, the pétanque court and the clay
// court, with the people who live on them. Every builder here takes a seed or a kind, so that no
// two things on a face come out alike.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, turned, bar, slab, polySlab, roundedRect, pierced, frustum } from '../../kit.js';
import { clamp01, smooth, sinceOf, live, ghost, fuse, personParts, SKIN, dogParts, STILL, hump, dice, cycle, lerp } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const K = {
  china: '#fffdf6', chinaShade: '#efe6d4', paper: '#fffaf0', rouge: '#dc2f5a', pink: '#ff9fc4', blush: '#ffd9e4',
  red: '#e4483c', blue: '#3a6fd4', navy: '#27376b', yellow: '#ffcb47', gold: '#ffcb47', brass: '#e9b23a', brassDark: '#b9862a',
  leaf: '#33c653', leafDark: '#1f9c48', choux: '#eab768', bake: '#c98a3e', crust: '#f3b250', cream: '#fff1d6', custard: '#ffe39a',
  choc: '#8a5a3c', chocDark: '#5e3a26', steel: '#d5dae3', steelDark: '#9aa0ad', wood: '#c9925e', woodDark: '#8e5632', woodPale: '#e6c18d',
  night: '#2f2b3d', iron: '#4b3f52', sugar: '#ffffff',
};
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 8, h = 6) => P(G.sph(r, w, h), c, x, y, z, o);
const gilt = () => glow(K.gold, '#ffab00', 0.45);

/** A fixed stream of numbers in 0..1 for a seed. */
function rng(seed) {
  let s = (Math.floor(seed * 7919) + 0x9e3779b9) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

const WHITE = new THREE.Color('#ffffff');
const BLACK = new THREE.Color('#000000');
const tones = new Map();
/** A colour pushed toward white (k > 0) or black (k < 0). */
function tone(hex, k) {
  const key = `${hex}|${k}`;
  let out = tones.get(key);
  if (!out) {
    out = `#${new THREE.Color(hex).lerp(k >= 0 ? WHITE : BLACK, Math.abs(k)).getHexString()}`;
    tones.set(key, out);
  }
  return out;
}

/**
 * A skin drawn through rings of [x, y, z] points (every ring the same number, going the same way
 * round), closed with a fan at either end unless `open`; the faces always look outward.
 */
function loft(key, makeRings, open = false) {
  return geo(`south|loft|${key}|${open}`, () => {
    const rings = makeRings();
    const n = rings[0].length;
    const body = [];
    const ends = [];
    const tri = (list, a, b, c) => list.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        tri(body, rings[i][j], rings[i][k], rings[i + 1][k]);
        tri(body, rings[i][j], rings[i + 1][k], rings[i + 1][j]);
      }
    }
    const mid = (ring) => ring.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
    const first = rings[0];
    const last = rings[rings.length - 1];
    const c0 = mid(first);
    const c1 = mid(last);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      tri(ends, c0, first[k], first[j]);
      tri(ends, c1, last[j], last[k]);
    }
    const all = open ? body : body.concat(ends);
    const whole = body.concat(ends);
    let volume = 0;
    for (let i = 0; i < whole.length; i += 9) {
      volume += whole[i] * (whole[i + 4] * whole[i + 8] - whole[i + 5] * whole[i + 7])
        - whole[i + 1] * (whole[i + 3] * whole[i + 8] - whole[i + 5] * whole[i + 6])
        + whole[i + 2] * (whole[i + 3] * whole[i + 7] - whole[i + 4] * whole[i + 6]);
    }
    if (volume < 0) {
      for (let i = 0; i < all.length; i += 9) {
        for (let c = 0; c < 3; c++) {
          const keep = all[i + 3 + c];
          all[i + 3 + c] = all[i + 6 + c];
          all[i + 6 + c] = keep;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Rings for `loft` from an outline and a profile: `outline(a, k)` gives the [x, z] of the point at
 * angle a on the ring scaled k; the profile is [k, y] pairs from the foot up.
 */
const rings = (n, profile, outline) => profile.map(([k, y]) => Array.from({ length: n }, (_, i) => {
  const [x, z] = outline((i / n) * TAU, k);
  return [mm(x), mm(y), mm(z)];
}));

/** Thin flecks lying on the ground or on a top: icing sugar, crumbs, flaked almonds. */
function flecks(g, Q, n, x0, z0, rx, rz, y, color, size = 0.008) {
  for (let i = 0; i < n; i++) {
    const a = Q() * TAU;
    const d = Math.sqrt(Q());
    g.add(box(size * (0.6 + Q() * 0.8), size * 0.35, size * (0.6 + Q() * 0.8), color, x0 + Math.cos(a) * rx * d, y, z0 + Math.sin(a) * rz * d, { r: [0, Q() * 3, 0], noCast: true }));
  }
}

// ---------------------------------------------------------------- T: la pâtisserie

const MACARON_TINTS = ['#ffe06a', '#b9e07c', '#ff9fc4', '#b9a0ec', '#9a6a4a', '#7fd0e8', '#ff8a5c'];
const fillingOf = (c) => (c === '#9a6a4a' ? '#6b4430' : tone(c, 0.55));

/**
 * One macaron lying flat, `r` across the half: two domed shells with their ruffled feet, the
 * filling between, a gleam. With `bite` someone has had a go at it: a round bite with tooth marks
 * taken out of the side toward +X, straight down through shells and filling, and crumbs by it.
 * `lean` stands it up on its edge, tipped that far toward -X.
 */
export function southMacaron({ color = '#ffe06a', r = 0.12, bite = 0, lean = 0, seed = 0 } = {}) {
  const g = group();
  const m = group();
  g.add(m);
  const h = r * 0.6875;
  const n = 26;
  const bx = r * 1.08;
  const br = r * 0.4;
  const outline = (a, k) => {
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    let t = k * r;
    if (bite) {
      const rb = br * (1 + 0.06 * Math.sin(a * 46));
      const dot = ux * bx;
      const disc = dot * dot - bx * bx + rb * rb;
      if (disc > 0) t = Math.min(t, Math.max(r * 0.2, dot - Math.sqrt(disc)));
    }
    return [ux * t, uz * t];
  };
  const key = `mac|${r}|${bite}`;
  const shell = (prof, c, tag) => m.add(P(loft(`${key}|${tag}`, () => rings(n, prof.map(([k, y]) => [k, y * h]), outline)), c));
  shell([[0.84, 0], [0.96, 0.1], [1, 0.22], [0.97, 0.34]], color, 'lo');
  m.add(P(loft(`${key}|fill`, () => rings(n, [[0.94, 0.33 * h], [0.97, 0.5 * h], [0.94, 0.67 * h]], outline)), fillingOf(color), 0, 0, 0, FLAT));
  shell([[0.97, 0.66], [1, 0.78], [0.96, 0.9], [0.78, 0.975], [0.4, 1], [0.05, 1.002]], color, 'hi');
  // The feet: a ruffle round the foot of each shell.
  const ruffle = (y0, y1, tag) => loft(`${key}|foot|${tag}`, () => [y0, y1].map((v) => Array.from({ length: n * 2 }, (_, i) => {
    const [x, z] = outline((i / (n * 2)) * TAU, i % 2 ? 1.035 : 0.99);
    return [mm(x), mm(v * h), mm(z)];
  })), true);
  const pale = tone(color, 0.22);
  m.add(P(ruffle(0.26, 0.4, 'a'), pale, 0, 0, 0, FLAT));
  m.add(P(ruffle(0.6, 0.74, 'b'), pale, 0, 0, 0, FLAT));
  m.add(P(G.cyl(1, 1, 0.002, 6), tone(color, 0.5), -r * 0.36, h * 0.995, r * 0.3, { s: [mm(r * 0.22), 1, mm(r * 0.07)], r: [0, 0.65, 0], noCast: true }));
  if (bite) {
    // crumbs fallen from the bite
    const Q = rng(seed + 3);
    flecks(g, Q, 7, r * 1.35, 0, r * 0.35, r * 0.6, 0.003, color, 0.016);
    flecks(g, Q, 3, r * 1.25, r * 0.2, r * 0.2, r * 0.2, 0.003, pale, 0.012);
  }
  if (lean) {
    m.position.y = r * Math.sin(lean) * 0.98;
    m.position.x = r * (1 - Math.cos(lean)) * 0.2;
    m.rotation.z = lean;
  }
  return g;
}

/** A canelé: fluted, dark caramel outside, a paler crater on top. About 0.11 across, 0.06 high. */
function canele(g, x, y, z, k = 1, turn = 0) {
  const n = 20;
  const outline = (a, s) => {
    const rr = 0.052 * s * (1 + 0.075 * Math.cos(a * 10));
    return [Math.cos(a) * rr, Math.sin(a) * rr];
  };
  const o = { r: [0, turn, 0], s: k };
  g.add(P(loft('canele|body', () => rings(n, [[0.9, 0], [1, 0.006], [1.01, 0.028], [0.97, 0.05], [0.9, 0.058]], outline), false), '#8a3f1c', x, y, z, o));
  g.add(P(loft('canele|top', () => rings(n, [[0.9, 0.0585], [0.7, 0.061], [0.5, 0.055], [0.2, 0.052]], outline)), '#c4692c', x, y, z, { ...o, noCast: true }));
}

/** A madeleine: a shell with its ridges fanned out from the narrow end, or turned over to show its hump. */
function madeleine(g, x, y, z, turn = 0, humpUp = false, k = 1) {
  const n = 18;
  const outline = (a, s) => [0.07 * s * Math.cos(a), 0.048 * s * Math.sin(a) * (0.72 + 0.28 * Math.cos(a))];
  const m = group(x, y, z);
  m.rotation.y = turn;
  m.scale.setScalar(k);
  g.add(m);
  m.add(P(loft('madeleine|edge', () => rings(n, [[0.94, 0], [1, 0.006], [1, 0.012]], outline), true), '#c77a2e'));
  m.add(P(loft(`madeleine|${humpUp}`, () => rings(n, humpUp
    ? [[1, 0.012], [0.96, 0.022], [0.8, 0.03], [0.5, 0.034], [0.2, 0.046], [0, 0.048]]
    : [[1, 0.012], [0.95, 0.024], [0.78, 0.032], [0.45, 0.036], [0, 0.037]], outline)), '#f0b860'));
  if (!humpUp) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 1.9;
      m.add(P(bar([[-0.05, 0.034, 0], [-0.02 + Math.cos(a) * 0.02, 0.036, Math.sin(a) * 0.022], [0.02 + Math.cos(a) * 0.042, 0.032, Math.sin(a) * 0.036]], 0.0032, { sides: 3, seg: 4 }), '#d9913a', 0, 0, 0, FLAT));
    }
  } else {
    m.add(P(G.sph(1, 8, 5), '#e0a04c', 0.006, 0.044, 0, { s: [0.022, 0.006, 0.016], noCast: true }));
  }
}

/**
 * A two-tier cake stand of china with gilt rims and a brass ring to carry it by: madeleines on the
 * lower plate (two of them turned over to show the hump), canelés on the upper, one canelé gone
 * and only its crumbs left. About 0.5 across and 0.5 high.
 */
export function southCakeStand({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 11);
  g.add(P(turned([[0, 0], [0.11, 0], [0.114, 0.01], [0.09, 0.02], [0.04, 0.04], [0.026, 0.07], [0.024, 0.1], [0, 0.1]], 16), K.china));
  g.add(P(turned([[0.112, 0.002], [0.1155, 0.003], [0.1155, 0.0105], [0.105, 0.013]], 16), gilt(), 0, 0, 0, FLAT));
  g.add(P(turned([[0, 0.1], [0.2, 0.1], [0.24, 0.116], [0.247, 0.126], [0.238, 0.127], [0.2, 0.113], [0, 0.113]], 22), K.china));
  g.add(P(turned([[0.236, 0.1235], [0.2485, 0.1245], [0.2475, 0.1285], [0.236, 0.1275]], 22), gilt(), 0, 0, 0, FLAT));
  g.add(cyl(0.196, 0.196, 0.002, 18, '#ffdbe6', 0, 0.114, 0, FLAT));
  // the rod, with a bead halfway up
  g.add(cyl(0.011, 0.011, 0.31, 8, K.brass, 0, 0.27, 0));
  g.add(P(turned([[0, 0], [0.02, 0.004], [0.026, 0.016], [0.02, 0.028], [0, 0.032]], 8), K.brass, 0, 0.19, 0));
  g.add(P(turned([[0, 0.3], [0.12, 0.3], [0.15, 0.314], [0.155, 0.322], [0.147, 0.323], [0.12, 0.311], [0, 0.311]], 18), K.china));
  g.add(P(turned([[0.145, 0.3195], [0.1565, 0.3205], [0.1555, 0.3245], [0.145, 0.3235]], 18), gilt(), 0, 0, 0, FLAT));
  g.add(P(G.tor(0.034, 0.006, 4, 14), K.brass, 0, 0.47, 0, { r: [0, 0.4, 0] }));
  g.add(ball(0.012, gilt(), 0, 0.432, 0, FLAT, 6, 4));
  // madeleines on the lower plate, fanned round the rod
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    madeleine(g, Math.cos(a) * 0.13, 0.115, Math.sin(a) * 0.13, -a + Math.PI + (Q() - 0.5) * 0.3, i === 1 || i === 3, 0.95 + Q() * 0.1);
  }
  // canelés on the upper plate; where the fourth stood, crumbs
  for (let i = 0; i < 3; i++) {
    const a = (i / 4) * TAU + 0.6;
    canele(g, Math.cos(a) * 0.08, 0.311, Math.sin(a) * 0.08, 0.92 + Q() * 0.12, Q() * 3);
  }
  flecks(g, Q, 6, Math.cos(0.6 + 1.5 * Math.PI) * 0.08, Math.sin(0.6 + 1.5 * Math.PI) * 0.08, 0.03, 0.03, 0.313, '#8a3f1c', 0.012);
  return g;
}

/**
 * A religieuse: a big choux under a small one, both glazed, a collar of piped cream between and a
 * rosette on top with a sugared violet, in a fluted paper case. `seed` picks the glaze. About 0.36 high.
 */
export function southReligieuse({ seed = 0 } = {}) {
  const g = group();
  const GLAZES = ['#a679dc', '#a8713f', '#9fcf6a', '#ff8fb0'];
  const glaze = GLAZES[((Math.round(seed) % GLAZES.length) + GLAZES.length) % GLAZES.length];
  const cream = tone(glaze, 0.8);
  const N = 30;
  const rim = (s, y, flute) => Array.from({ length: N }, (_, i) => {
    const a = (i * TAU) / N;
    const k = s * (i % 2 ? 1 : flute);
    return [mm(Math.cos(a) * k), y, mm(Math.sin(a) * k)];
  });
  g.add(P(loft('religieuse|case', () => [rim(0.135, 0, 1), rim(0.165, 0.04, 0.93)]), K.paper));
  const grow = (pts, k, dy) => pts.map(([r, y]) => [mm(r * k), mm(y + dy)]);
  g.add(P(turned([[0, 0.004], [0.095, 0.005], [0.122, 0.025], [0.136, 0.06], [0.134, 0.1], [0.115, 0.137], [0.078, 0.163], [0.035, 0.175], [0, 0.177]], 18), K.choux));
  g.add(P(turned(grow([[0.136, 0.09], [0.126, 0.122], [0.1, 0.15], [0.062, 0.17], [0, 0.178]], 1.035, 0.002), 18), glaze));
  g.add(P(turned([[0, 0.176], [0.045, 0.178], [0.068, 0.196], [0.08, 0.224], [0.076, 0.252], [0.058, 0.276], [0.03, 0.289], [0, 0.291]], 16), K.choux));
  g.add(P(turned(grow([[0.08, 0.238], [0.072, 0.262], [0.05, 0.282], [0.024, 0.292], [0, 0.293]], 1.04, 0.002), 16), glaze));
  // the glaze runs a little way down in places
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.4;
    const l = 0.016 + (i % 3) * 0.01;
    g.add(P(G.cyl(0.011, 0.008, l, 5), glaze, Math.cos(a) * 0.139, 0.094 - l / 2 + 0.004, Math.sin(a) * 0.139, { r: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12], noCast: true }));
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 1;
    g.add(P(G.cyl(0.008, 0.006, 0.016, 5), glaze, Math.cos(a) * 0.081, 0.236, Math.sin(a) * 0.081, { r: [Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15], noCast: true }));
  }
  g.add(box(0.05, 0.003, 0.012, tone(glaze, 0.4), -0.05, 0.158, 0.06, { r: [0.5, 0.8, 0.2], noCast: true }));
  g.add(box(0.026, 0.003, 0.008, tone(glaze, 0.4), -0.026, 0.282, 0.03, { r: [0.5, 0.8, 0.2], noCast: true }));
  // the collar: piped stars of cream all round the neck, each with its peak
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.add(P(G.ico(0.026, 1), cream, Math.cos(a) * 0.084, 0.18, Math.sin(a) * 0.084, { s: [1, 0.75, 1], r: [0, i, 0] }));
    g.add(P(G.cone(0.012, 0.022, 5), cream, Math.cos(a) * 0.092, 0.198, Math.sin(a) * 0.092, { r: [Math.sin(a) * 0.5, i, -Math.cos(a) * 0.5], noCast: true }));
  }
  g.add(P(G.ico(0.02, 1), cream, 0, 0.3, 0, { s: [1, 0.8, 1] }));
  g.add(P(G.cone(0.014, 0.026, 6), cream, 0, 0.322, 0, { r: [0, 0.5, 0], noCast: true }));
  g.add(P(G.dod(0.012), '#7a4bc4', 0.012, 0.318, 0.006, { r: [0.3, 0.2, 0] }));
  g.add(ball(0.006, gilt(), -0.012, 0.314, 0.01, FLAT, 5, 3));
  return g;
}

/**
 * A Paris-Brest: a wheel of choux split across, piped full of praline cream, its lid set back on
 * a little crooked, flaked almonds and a fall of icing sugar on it and round it. 0.36 across.
 */
export function southParisBrest({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 29);
  g.add(cyl(0.2, 0.2, 0.003, 22, K.brass, 0, 0.0015, 0, FLAT));
  g.add(P(G.tor(0.13, 0.05, 7, 20), K.choux, 0, 0.026, 0, { r: [RIGHT, 0, 0], s: [1, 1, 0.5] }));
  // the cream, piped in a zigzag round the ring
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const rr = 0.13 + (i % 2 ? 0.024 : -0.024);
    g.add(P(G.ico(0.033, 1), '#f3d29c', Math.cos(a) * rr, 0.058, Math.sin(a) * rr, { s: [1, 0.8, 1], r: [i, i * 2, 0] }));
    g.add(P(G.cone(0.016, 0.026, 5), '#f3d29c', Math.cos(a) * (rr + (i % 2 ? 0.012 : -0.012)), 0.078, Math.sin(a) * (rr + (i % 2 ? 0.012 : -0.012)), { r: [Math.sin(a) * (i % 2 ? 0.7 : -0.7), i, -Math.cos(a) * (i % 2 ? 0.7 : -0.7)], noCast: true }));
  }
  const lid = group(0.004, 0.084, -0.006);
  lid.rotation.set(0.06, 0.4, -0.04);
  lid.add(P(G.tor(0.13, 0.046, 7, 20), K.bake, 0, 0.012, 0, { r: [RIGHT, 0, 0], s: [1, 1, 0.42] }));
  lid.add(P(G.tor(0.13, 0.038, 6, 20), K.choux, 0, 0.022, 0, { r: [RIGHT, 0, 0], s: [1, 1, 0.42], noCast: true }));
  g.add(lid);
  for (let i = 0; i < 16; i++) {
    const a = Q() * TAU;
    const rr = 0.13 + (Q() - 0.5) * 0.05;
    g.add(box(0.026, 0.004, 0.016, '#f2dcae', Math.cos(a) * rr, 0.123 + Q() * 0.006, Math.sin(a) * rr, { r: [(Q() - 0.5) * 0.6, Q() * 3, (Q() - 0.5) * 0.6], noCast: true }));
  }
  flecks(g, Q, 22, 0, 0, 0.16, 0.16, 0.13, K.sugar, 0.01);
  // the sugar that missed
  for (let i = 0; i < 6; i++) {
    const a = 0.6 + i * 0.32 + Q() * 0.2;
    const rr = 0.215 + Q() * 0.03;
    g.add(P(G.sph(1, 8, 4), K.sugar, Math.cos(a) * rr, 0, Math.sin(a) * rr, { s: [0.024 + Q() * 0.016, 0.004, 0.018 + Q() * 0.012], r: [0, a, 0], noCast: true }));
  }
  flecks(g, Q, 12, Math.cos(1.4) * 0.25, Math.sin(1.4) * 0.25, 0.08, 0.06, 0.002, K.sugar, 0.008);
  return g;
}

/**
 * A slice of mille-feuille on a gilt card: three leaves of flaky pastry, two of cream piped in
 * bulges along the sides, white fondant feathered with chocolate on top, and a forkful already
 * gone from the near end; the fork lies across the card with that forkful on it.
 */
export function southMilleFeuille({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 41);
  g.add(P(geo('mf|card', () => slab(roundedRect(0.36, 0.2, 0.03), 0, 0.006)), K.brass));
  const L = 0.27;
  const D = 0.11;
  const GONE = 0.06;
  const leaf = (y, h, short) => {
    const l = short ? L - GONE : L;
    const x = short ? -GONE / 2 : 0;
    g.add(box(l, h, D, K.crust, x, y + h / 2, 0));
    // the laminations: thin darker leaves showing at the sides
    for (const k of [0.3, 0.7]) g.add(box(l + 0.004, 0.003, D + 0.004, K.bake, x, y + h * k, 0, FLAT));
  };
  const creamLayer = (y, h, short) => {
    const l = short ? L - GONE : L;
    const x = short ? -GONE / 2 : 0;
    g.add(box(l - 0.01, h, D - 0.014, K.custard, x, y + h / 2, 0));
    const n = short ? 6 : 7;
    for (let i = 0; i < n; i++) {
      for (const s of [-1, 1]) g.add(P(G.sph(0.017, 6, 4), K.custard, x - l / 2 + 0.022 + i * ((l - 0.044) / (n - 1)), y + h / 2, s * (D / 2 - 0.006), { s: [1, 1.05, 0.75] }));
    }
  };
  leaf(0.006, 0.026, false);
  creamLayer(0.032, 0.036, false);
  leaf(0.068, 0.022, true);
  creamLayer(0.09, 0.032, true);
  leaf(0.122, 0.02, true);
  const tx = -GONE / 2;
  const tl = L - GONE;
  g.add(box(tl, 0.008, D + 0.002, K.china, tx, 0.146, 0));
  for (let row = 0; row < 4; row++) {
    const z = (row - 1.5) * 0.024;
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push([mm(tx - tl / 2 + 0.01 + (i / 8) * (tl - 0.02)), 0.1505, mm(z + (i % 2 ? 0.006 : -0.006))]);
    g.add(P(bar(pts, 0.0025, { sides: 3, seg: 16 }), K.chocDark, 0, 0, 0, FLAT));
  }
  // flakes that fell on the card
  flecks(g, Q, 9, 0.1, 0.06, 0.06, 0.03, 0.007, K.crust, 0.014);
  // the fork, across the near end of the card, the forkful on its tines
  const fork = group(0.07, 0.007, 0.07);
  fork.rotation.y = -0.12;
  fork.add(P(polySlab([[-0.2, -0.012], [-0.19, -0.016], [-0.04, -0.008], [0.03, -0.01], [0.05, -0.018], [0.11, -0.018], [0.11, 0.018], [0.05, 0.018], [0.03, 0.01], [-0.04, 0.008], [-0.19, 0.016], [-0.2, 0.012]], 0, 0.008), K.steel));
  for (let i = 0; i < 4; i++) fork.add(box(0.05, 0.006, 0.006, K.steel, 0.135, 0.004, (i - 1.5) * 0.011));
  fork.add(box(0.03, 0.002, 0.012, K.steelDark, -0.17, 0.009, 0, FLAT));
  const bite = group(0.12, 0.006, 0);
  bite.add(box(0.04, 0.014, 0.04, K.crust, 0, 0.007, 0));
  bite.add(box(0.036, 0.016, 0.036, K.custard, 0, 0.022, 0));
  bite.add(box(0.04, 0.012, 0.04, K.crust, 0, 0.036, 0));
  bite.add(box(0.04, 0.005, 0.04, K.china, 0, 0.044, 0));
  bite.add(box(0.03, 0.0015, 0.004, K.chocDark, 0, 0.0472, 0.008, FLAT));
  bite.rotation.y = 0.3;
  fork.add(bite);
  g.add(fork);
  return g;
}

/**
 * Pastry tongs lying on the table with a macaron caught in them, stood on its edge: two arms of
 * steel from a sprung loop to two scalloped paddles. About 0.4 long, along X.
 */
export function southTongs({ color = '#ff8a5c' } = {}) {
  const g = group();
  const R = 0.085;
  const thick = R * 0.6875;
  const Y = R + 0.004;
  // the loop at the hinge end, lying flat
  g.add(P(G.tor(0.026, 0.006, 4, 12), K.steel, -0.2, 0.007, 0, { r: [RIGHT, 0, 0] }));
  for (const s of [-1, 1]) {
    const zp = s * (thick / 2 + 0.003);
    g.add(P(bar([[-0.176, 0.008, s * 0.012], [-0.06, 0.02, s * 0.03], [0.04, 0.05, s * 0.034], [0.075, Y - 0.012, zp]], 0.0065, { sides: 4, seg: 10 }), K.steel, 0, 0, 0, { s: [1, 0.7, 1] }));
    // the paddle: a scalloped round pressed to the macaron's shell
    const paddle = P(geo('tongs|paddle', () => {
      const sh = new THREE.Shape();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU;
        const rr = 0.03 * (1 + 0.12 * Math.cos(a * 7));
        if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      return new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false, curveSegments: 2 }).translate(0, 0, -0.002);
    }), K.steel, 0.098, Y - 0.006, zp, { s: [1.25, 1, 1] });
    g.add(paddle);
    g.add(box(0.03, 0.007, 0.004, K.steelDark, 0.085, Y - 0.006, zp, { r: [0, 0, 0.5], noCast: true }));
  }
  const mac = southMacaron({ color, r: R });
  mac.rotation.x = RIGHT;
  mac.position.set(0.11, Y, -thick / 2);
  g.add(mac);
  return g;
}

/**
 * A pastry box from the shop, untied and half open: striped card, the lid thrown back on its
 * hinge, the front flap folded down flat, tissue paper inside, and in it a choux swan, a pistachio
 * macaron and a lemon one. The ribbon lies where it fell, its bow still tied. About 0.3 across.
 */
export function southPastryBox({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 7);
  const W = 0.3;
  const D = 0.24;
  const H = 0.11;
  const T = 0.006;
  const card = K.blush;
  const stripe = '#ff8fb0';
  g.add(box(W, T, D, card, 0, T / 2, 0));
  g.add(box(W, H, T, card, 0, H / 2, -D / 2 + T / 2));
  for (const s of [-1, 1]) g.add(box(T, H, D - T * 2, card, s * (W / 2 - T / 2), H / 2, 0));
  // the stripes on the outside walls
  for (let i = 0; i < 7; i++) g.add(box(0.016, H - 0.004, 0.002, stripe, -W / 2 + 0.03 + i * 0.04, H / 2, -D / 2 - 0.001, FLAT));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.add(box(0.002, H - 0.004, 0.016, stripe, s * (W / 2 + 0.001), H / 2, -D / 2 + 0.03 + i * 0.045, FLAT));
  // the front flap, folded down onto the table
  g.add(box(W, T, H, card, 0, T / 2, D / 2 + H / 2));
  for (let i = 0; i < 7; i++) g.add(box(0.016, 0.002, H - 0.004, stripe, -W / 2 + 0.03 + i * 0.04, T + 0.001, D / 2 + H / 2, FLAT));
  // the lid, thrown back past upright and resting on its flap
  const lid = group(0, H, -D / 2);
  lid.rotation.x = -1.95;
  lid.add(box(W + 0.008, T, D + 0.004, card, 0, T / 2, D / 2));
  lid.add(box(W + 0.008, 0.03, T, card, 0, -0.012, D + 0.002));
  lid.add(box(0.03, 0.002, D, K.rouge, 0, T + 0.001, D / 2, FLAT));
  g.add(lid);
  // tissue paper, crumpled over the edges
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + Q();
    g.add(box(0.1, 0.004, 0.07, '#ffffff', Math.cos(a) * 0.11, H - 0.012 + Q() * 0.02, Math.sin(a) * 0.085, { r: [(Q() - 0.5) * 0.9, a, (Q() - 0.5) * 0.9], noCast: true }));
  }
  g.add(box(W - 0.02, 0.004, D - 0.02, '#fff4f7', 0, H - 0.05, 0, FLAT));
  // the swan: a choux body with its wings stuck in the cream, a neck piped in an S
  const swan = group(-0.055, H - 0.048, 0.01);
  swan.rotation.y = 0.5;
  swan.add(P(G.sph(1, 10, 7), K.choux, 0, 0.03, 0, { s: [0.065, 0.04, 0.05] }));
  swan.add(P(G.sph(1, 8, 5), K.cream, 0, 0.06, 0, { s: [0.05, 0.022, 0.036] }));
  for (const s of [-1, 1]) swan.add(P(G.sph(1, 6, 4), K.choux, -0.006, 0.075, s * 0.026, { s: [0.05, 0.012, 0.024], r: [s * 0.6, 0, 0.3] }));
  swan.add(P(bar([[0.045, 0.05, 0], [0.07, 0.085, 0], [0.058, 0.12, 0], [0.072, 0.142, 0]], 0.007, { sides: 5, seg: 10 }), K.choux));
  swan.add(P(G.cone(0.006, 0.02, 4), K.chocDark, 0.085, 0.142, 0, { r: [0, 0, -RIGHT], noCast: true }));
  for (let i = 0; i < 9; i++) swan.add(box(0.004, 0.003, 0.004, K.sugar, (Q() - 0.5) * 0.08, 0.08 + Q() * 0.004, (Q() - 0.5) * 0.06, FLAT));
  g.add(swan);
  const pist = southMacaron({ color: '#b9e07c', r: 0.05, lean: 1.2 });
  pist.position.set(0.08, H - 0.048, -0.04);
  pist.rotation.y = -0.4;
  g.add(pist);
  const lemon = southMacaron({ color: '#ffe06a', r: 0.048, lean: 1.05 });
  lemon.position.set(0.075, H - 0.048, 0.05);
  lemon.rotation.y = 0.5;
  g.add(lemon);
  // the ribbon, dropped in loose curls beside the box, its bow still tied
  const curl = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    curl.push([mm(W / 2 + 0.02 + t * 0.2 + Math.sin(t * 9) * 0.03), 0.005, mm(-0.04 + t * 0.2 + Math.cos(t * 9) * 0.04)]);
  }
  g.add(P(bar(curl, 0.006, { sides: 3, seg: 48 }), K.rouge, 0, 0, 0, { s: [1, 0.6, 1] }));
  const bow = group(W / 2 + 0.2, 0.012, 0.15);
  for (const s of [-1, 1]) bow.add(P(G.tor(0.024, 0.007, 4, 10), K.rouge, s * 0.024, 0, 0, { r: [RIGHT, 0, 0], s: [1.2, 0.8, 0.5] }));
  bow.add(ball(0.011, tone(K.rouge, -0.15), 0, 0.004, 0, FLAT, 6, 4));
  for (const s of [-1, 1]) bow.add(box(0.012, 0.003, 0.05, K.rouge, s * 0.012, -0.005, 0.03, { r: [0, s * 0.4, 0], noCast: true }));
  g.add(bow);
  return g;
}

/**
 * A sugar dredger tipped over on the table: a turned body with its pierced dome, and the icing
 * sugar run out of it in a drift. About 0.2 long, along X.
 */
export function southDredger({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 61);
  const d = group(0, 0.044, 0);
  d.rotation.z = RIGHT + 0.05;
  d.add(P(turned([[0, 0], [0.036, 0], [0.04, 0.008], [0.04, 0.1], [0.043, 0.104], [0.043, 0.118], [0.04, 0.12], [0.038, 0.13], [0.03, 0.148], [0.016, 0.158], [0, 0.16]], 12), K.steel));
  d.add(P(turned([[0.0405, 0.04], [0.0425, 0.042], [0.0425, 0.07], [0.0405, 0.072]], 12), K.rouge, 0, 0, 0, FLAT));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const up = i % 2 ? 0.14 : 0.148;
    const rr = i % 2 ? 0.032 : 0.022;
    d.add(box(0.006, 0.003, 0.006, K.steelDark, Math.cos(a) * rr, up, Math.sin(a) * rr, { r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], noCast: true }));
  }
  d.add(ball(0.008, K.brass, 0, 0.163, 0, FLAT, 6, 4));
  g.add(d);
  // the drift: thick by the holes, thinning out across the table
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    g.add(P(G.sph(1, 8, 5), K.sugar, -0.19 - t * 0.2 + (Q() - 0.5) * 0.04, 0, (Q() - 0.5) * 0.08 + Math.sin(t * 4) * 0.03, { s: [0.05 - t * 0.022, 0.012 - t * 0.006, 0.04 - t * 0.016], r: [0, Q() * 3, 0], noCast: true }));
  }
  flecks(g, Q, 14, -0.3, 0, 0.16, 0.1, 0.002, K.sugar, 0.009);
  return g;
}

// ---------------------------------------------------------------- F: pétanque
// Built at the size of the game's peg people; the face stands them 1.5 times bigger, as the
// players of `carreau` are.

const OLD = { tweed: '#8a6a4a', navy: '#27376b', coat: '#6b7a8f', olive: '#6f7d3a', straw: '#f3dc8f', hair: '#eef0f4', bench: '#3f8a5c' };

/** A peg person sitting on something `seat` high, facing +Z: torso, thighs, shins and shoes. */
function seatedParts(body, x, seat, { legs = '#3d3a4a', shoes = '#2a2530', spread = 0 } = {}) {
  const parts = [P(G.cyl(0.02, 0.029, 0.072, 7), body, x, seat + 0.036, 0)];
  for (const s of [-1, 1]) {
    const lx = x + s * (0.012 + spread);
    parts.push(box(0.018, 0.016, 0.054, legs, lx, seat + 0.008, 0.026));
    parts.push(box(0.016, seat, 0.016, legs, lx, seat / 2, 0.05));
    parts.push(box(0.02, 0.01, 0.03, shoes, lx, 0.005, 0.058));
  }
  return parts;
}

/**
 * The old men's bench by the court: a slatted green bench, and three regulars who have watched
 * every throw since the war. One in a flat cap points with his stick at the boule that has just
 * landed; one in a beret, arms folded, shakes his head at it; the third, in a straw hat, leans in
 * to say what he would have done. Their fuss keeps time with the throws of `carreau`.
 */
export function southOldMen({ every = 13 } = {}) {
  const g = group();
  const W = 0.4;
  for (const s of [-1, 1]) {
    g.add(P(bar([[s * W * 0.45, 0, 0.04], [s * W * 0.45, 0.052, 0.03], [s * W * 0.45, 0.056, -0.02], [s * W * 0.45, 0.12, -0.04]], 0.005, { sides: 4 }), K.iron));
    g.add(P(bar([[s * W * 0.45, 0, -0.025], [s * W * 0.45, 0.05, -0.02]], 0.005, { sides: 4 }), K.iron));
    g.add(P(bar([[s * W * 0.45, 0.056, 0.035], [s * W * 0.48, 0.07, 0.03], [s * W * 0.48, 0.072, -0.01]], 0.004, { sides: 4 }), K.iron));
  }
  for (let i = 0; i < 3; i++) g.add(box(W, 0.006, 0.016, OLD.bench, 0, 0.056, -0.012 + i * 0.019));
  for (let i = 0; i < 2; i++) g.add(box(W, 0.02, 0.006, OLD.bench, 0, 0.082 + i * 0.03, -0.032 - i * 0.006, { r: [-0.2, 0, 0] }));
  const seat = 0.06;
  // the man with the cap and the stick
  g.add(...seatedParts(OLD.coat, -0.13, seat, { legs: '#4a4658' }));
  const capHead = live(group(-0.13, seat + 0.072, 0));
  capHead.add(ball(0.03, SKIN[0], 0, 0.03, 0, null, 8, 6));
  capHead.add(P(G.cyl(0.032, 0.033, 0.012, 9), OLD.tweed, 0, 0.054, -0.002, { r: [-0.15, 0, 0] }));
  capHead.add(box(0.044, 0.004, 0.022, tone(OLD.tweed, -0.2), 0, 0.05, 0.03, { r: [0.2, 0, 0], noCast: true }));
  capHead.add(box(0.024, 0.006, 0.008, OLD.hair, 0, 0.018, 0.028, FLAT));
  capHead.add(P(G.sph(0.008, 5, 4), '#e8a88a', 0, 0.028, 0.03, FLAT));
  g.add(capHead);
  const arm = live(group(-0.105, seat + 0.064, 0.004));
  arm.add(box(0.012, 0.012, 0.06, OLD.coat, 0, 0, 0.03));
  arm.add(ball(0.008, SKIN[0], 0, 0, 0.062, FLAT, 6, 4));
  arm.add(P(bar([[0, 0, 0.06], [0, 0.02, 0.2]], 0.0035, { sides: 4 }), K.woodDark, 0, 0, 0, FLAT));
  arm.add(box(0.008, 0.008, 0.012, K.iron, 0, 0.021, 0.2, FLAT));
  g.add(arm);
  g.add(box(0.012, 0.012, 0.05, OLD.coat, -0.16, seat + 0.05, 0.02, { r: [0.4, 0, 0] }));
  // the man in the beret, arms folded
  g.add(...seatedParts(OLD.olive, 0.01, seat, { legs: '#5a5148', spread: 0.004 }));
  g.add(box(0.05, 0.016, 0.018, OLD.olive, 0.01, seat + 0.05, 0.024));
  g.add(ball(0.008, SKIN[1], -0.016, seat + 0.052, 0.034, FLAT, 6, 4), ball(0.008, SKIN[1], 0.036, seat + 0.05, 0.03, FLAT, 6, 4));
  const beretHead = live(group(0.01, seat + 0.072, 0));
  beretHead.add(ball(0.03, SKIN[1], 0, 0.03, 0, null, 8, 6));
  beretHead.add(P(G.sph(0.036, 9, 5), OLD.navy, 0.004, 0.054, -0.004, { s: [1, 0.36, 1], r: [0, 0, 0.18] }));
  beretHead.add(box(0.004, 0.01, 0.004, OLD.navy, 0.008, 0.068, 0, FLAT));
  beretHead.add(box(0.03, 0.007, 0.008, '#7a6a5a', 0, 0.016, 0.028, FLAT));
  beretHead.add(P(G.sph(0.009, 5, 4), '#e09a7a', 0, 0.028, 0.03, FLAT));
  g.add(beretHead);
  // the man in the straw hat, a folded paper on his knee, leaning in
  const talker = live(group(0.14, 0, 0));
  talker.add(...seatedParts('#d2603f', 0, seat, { legs: '#6a6a7a' }));
  talker.add(box(0.04, 0.004, 0.03, K.paper, 0.012, seat + 0.019, 0.034, { r: [0, 0.3, 0], noCast: true }));
  const strawHead = group(0, seat + 0.072, 0);
  strawHead.add(ball(0.03, SKIN[2], 0, 0.03, 0, null, 8, 6));
  strawHead.add(P(G.cyl(0.05, 0.05, 0.004, 12), OLD.straw, 0, 0.05, 0));
  strawHead.add(P(G.cyl(0.026, 0.03, 0.026, 10), OLD.straw, 0, 0.064, 0));
  strawHead.add(P(G.cyl(0.0305, 0.0305, 0.007, 10), '#3a3550', 0, 0.056, 0, FLAT));
  strawHead.add(box(0.026, 0.004, 0.008, OLD.hair, 0, 0.014, 0.027, FLAT));
  talker.add(strawHead);
  g.add(talker);
  // under the bench a bag of boules; at their feet a page of the paper that blew off
  g.add(box(0.05, 0.03, 0.03, '#8a5a32', 0.12, 0.015, -0.01), P(bar([[0.1, 0.03, -0.01], [0.12, 0.05, -0.01], [0.14, 0.03, -0.01]], 0.003, { sides: 3 }), '#5e3a26', 0, 0, 0, FLAT));
  g.add(box(0.05, 0.002, 0.04, K.paper, -0.02, 0.001, 0.08, { r: [0, 0.6, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    const c = cycle(sinceOf(env), 0.4, every);
    // the boule lands 1.2 s into a throw; they have opinions until about 5
    const fuss = c < 0 ? 0 : smooth((c - 1.3) / 0.4) * (1 - smooth((c - 4.6) / 0.6));
    const t = env.t + ph;
    arm.rotation.x = -0.15 - fuss * (0.9 + Math.sin(t * 7) * 0.12);
    capHead.rotation.set(-fuss * 0.15, Math.sin(t * 0.4) * 0.3 * (1 - fuss), 0);
    beretHead.rotation.y = fuss * Math.sin(t * 9) * 0.45 + (1 - fuss) * Math.sin(t * 0.33 + 1) * 0.25;
    talker.rotation.z = 0.12 + fuss * 0.1 + Math.sin(t * 0.8) * 0.03;
    talker.position.x = 0.14 - talker.rotation.z * 0.06;
    strawHead.rotation.x = Math.sin(t * 2.4) * 0.08 * (0.4 + fuss);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The pastis table under the plane tree: a marble top on a cast-iron foot, two tall glasses gone
 * cloudy yellow with the water, the carafe, a saucer of olives, and a wasp that will not leave the
 * glasses alone. A chair with a jacket over its back. Peg-person size.
 */
export function southPastis({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 81);
  const H = 0.09;
  g.add(P(turned([[0, 0], [0.04, 0], [0.042, 0.004], [0.02, 0.01], [0.008, 0.02], [0.006, H - 0.006], [0.012, H - 0.004], [0, H - 0.004]], 8), K.iron));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3;
    g.add(P(bar([[0, 0.012, 0], [Math.cos(a) * 0.03, 0.006, Math.sin(a) * 0.03], [Math.cos(a) * 0.048, 0.002, Math.sin(a) * 0.048]], 0.004, { sides: 3 }), K.iron));
  }
  g.add(cyl(0.066, 0.066, 0.008, 18, '#f4f1ea', 0, H, 0));
  g.add(P(turned([[0.066, H - 0.004], [0.069, H - 0.003], [0.069, H + 0.003], [0.066, H + 0.004]], 18), K.brass, 0, 0, 0, FLAT));
  const top = H + 0.004;
  for (const [x, z, fill] of [[-0.024, 0.018, 0.04], [0.02, 0.026, 0.024]]) {
    g.add(P(turned([[0, 0], [0.012, 0], [0.013, 0.05], [0.0115, 0.05], [0.0105, 0.004], [0, 0.004]], 10), mat('#dff4fb', { transparent: true, opacity: 0.55 }), x, top, z, FLAT));
    g.add(cyl(0.0102, 0.0102, fill, 10, '#f6e7a2', x, top + 0.004 + fill / 2, z, FLAT));
    g.add(box(0.008, 0.008, 0.008, '#e9f8ff', x + 0.002, top + 0.004 + fill - 0.003, z, { r: [0.3, 0.5, 0], noCast: true }));
  }
  g.add(P(turned([[0, 0], [0.016, 0], [0.02, 0.012], [0.018, 0.03], [0.008, 0.046], [0.008, 0.06], [0.011, 0.064], [0, 0.064]], 10), mat('#cfeefa', { transparent: true, opacity: 0.6 }), 0.008, top, -0.03, FLAT));
  g.add(cyl(0.0155, 0.017, 0.03, 10, '#bfe6f4', 0.008, top + 0.016, -0.03, FLAT));
  g.add(cyl(0.022, 0.016, 0.006, 12, K.china, -0.032, top + 0.003, -0.022));
  for (let i = 0; i < 6; i++) g.add(P(G.sph(0.0065, 6, 4), i % 3 ? '#7a8f2e' : '#2f2a3a', -0.032 + Math.cos(i * 1.3) * 0.01 * (i % 2 + 0.4), top + 0.009, -0.022 + Math.sin(i * 1.3) * 0.01 * (i % 2 + 0.4), { s: [1, 0.8, 1.3], r: [0, i, 0] }));
  const chair = group(0.02, 0, -0.1);
  chair.rotation.y = 0.35 + Q() * 0.2;
  for (const [x, z] of [[-0.024, 0.024], [0.024, 0.024], [-0.024, -0.02], [0.024, -0.02]]) chair.add(box(0.005, 0.05, 0.005, K.woodDark, x, 0.025, z));
  chair.add(box(0.054, 0.006, 0.052, '#c9925e', 0, 0.052, 0.002));
  for (const s of [-1, 1]) chair.add(box(0.005, 0.06, 0.005, K.woodDark, s * 0.024, 0.085, -0.022));
  chair.add(box(0.052, 0.014, 0.004, '#c9925e', 0, 0.104, -0.022));
  chair.add(box(0.058, 0.05, 0.012, '#4a5f8a', 0, 0.086, -0.03, { r: [0.1, 0, 0] }));
  chair.add(box(0.06, 0.012, 0.016, '#3f5279', 0, 0.112, -0.026, FLAT));
  g.add(chair);
  const wasp = ghost(fuse('south|wasp', () => [
    P(G.sph(1, 6, 4), '#ffcb47', 0, 0, 0, { s: [0.009, 0.006, 0.006] }),
    box(0.004, 0.0065, 0.0065, '#2a2530', 0.002, 0, 0, FLAT),
    box(0.014, 0.001, 0.008, '#e9f8ff', 0, 0.006, 0, FLAT),
  ]));
  g.add(wasp);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t * 1.4 + ph;
    wasp.position.set(-0.002 + Math.sin(t * 2.1) * 0.04, top + 0.075 + Math.sin(t * 5.3) * 0.012, 0.02 + Math.cos(t * 1.7) * 0.035);
    wasp.rotation.y = t * 2.1 + 1;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A dog asleep in the shade, curled nose to tail: a round of russet coat, the head laid on the
 * paws, an ear that twitches, the side going up and down as it breathes. Peg-person size.
 */
export function southDogAsleep({ coat = '#d9a066', patch = '#fff3e0', seed = 0 } = {}) {
  const g = group();
  const dark = tone(coat, -0.35);
  const body = live(group());
  body.add(P(G.tor(0.04, 0.03, 7, 12, 4.6), coat, 0, 0.026, 0, { r: [RIGHT, 0, 0.9], s: [1, 1, 0.85] }));
  body.add(P(G.sph(0.034, 8, 6), coat, 0, 0.022, 0, { s: [1, 0.7, 1] }));
  body.add(P(G.sph(0.022, 7, 5), patch, 0.018, 0.034, 0.03, { s: [1, 0.6, 0.8], noCast: true }));
  g.add(body);
  g.add(box(0.03, 0.012, 0.012, coat, 0.03, 0.008, 0.052), box(0.03, 0.012, 0.012, coat, 0.034, 0.008, 0.034));
  g.add(box(0.008, 0.008, 0.012, patch, 0.048, 0.007, 0.052, FLAT), box(0.008, 0.008, 0.012, patch, 0.051, 0.007, 0.034, FLAT));
  const head = group(0.026, 0.026, 0.046);
  head.rotation.y = -0.5;
  head.add(P(G.sph(0.024, 8, 6), coat, 0, 0, 0, { s: [1.1, 0.85, 1] }));
  head.add(box(0.024, 0.016, 0.02, patch, 0.026, -0.006, 0));
  head.add(P(G.sph(0.0055, 5, 4), '#1d1a26', 0.04, -0.002, 0, FLAT));
  head.add(box(0.012, 0.0015, 0.004, '#1d1a26', 0.008, 0.006, 0.016, { r: [0, 0, 0.2], noCast: true }));
  head.add(box(0.012, 0.0015, 0.004, '#1d1a26', 0.008, 0.006, -0.016, { r: [0, 0, 0.2], noCast: true }));
  const ear = live(group(-0.006, 0.016, -0.016));
  ear.add(box(0.02, 0.006, 0.016, dark, -0.008, 0, 0, { r: [0.4, 0, 0.3] }));
  head.add(ear, box(0.02, 0.006, 0.016, dark, -0.012, 0.012, 0.018, { r: [-0.5, 0, 0.5] }));
  g.add(head);
  g.add(P(bar([[-0.04, 0.02, 0.02], [-0.03, 0.022, 0.05], [0, 0.02, 0.07], [0.03, 0.02, 0.072]], 0.007, { sides: 5 }), coat));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed;
    body.scale.set(1, 1 + Math.sin(t * 1.8) * 0.06, 1 + Math.sin(t * 1.8) * 0.02);
    ear.rotation.x = Math.max(0, Math.sin(t * 0.7) - 0.92) * 9;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The peg rack where the players hang their things: two posts and a rail with pegs, a flat cap,
 * a beret and a jacket on them, and under it a leather carrier of three boules. Peg-person size.
 */
export function southCapRack() {
  const g = group();
  for (const s of [-1, 1]) {
    g.add(box(0.012, 0.19, 0.012, K.woodDark, s * 0.09, 0.095, 0));
    g.add(box(0.03, 0.008, 0.03, K.woodDark, s * 0.09, 0.004, 0));
  }
  g.add(box(0.21, 0.018, 0.01, K.wood, 0, 0.17, 0.004));
  g.add(P(G.cone(0.008, 0.012, 4), K.woodDark, 0, 0.196, 0));
  for (const x of [-0.06, 0, 0.06]) g.add(cyl(0.004, 0.004, 0.024, 5, K.woodPale, x, 0.165, 0.02, { r: [RIGHT, 0, 0] }));
  g.add(P(G.cyl(0.03, 0.031, 0.012, 9), OLD.tweed, -0.06, 0.15, 0.03, { r: [1.3, 0, 0] }));
  g.add(box(0.04, 0.004, 0.02, tone(OLD.tweed, -0.2), -0.06, 0.128, 0.034, { r: [1.0, 0, 0], noCast: true }));
  g.add(P(G.sph(0.034, 9, 5), '#c8323f', 0.0, 0.142, 0.03, { s: [1, 0.36, 1], r: [1.35, 0, 0.1] }));
  g.add(box(0.05, 0.08, 0.016, '#5a7a9a', 0.06, 0.12, 0.024, { r: [0, 0, 0.05] }));
  for (const s of [-1, 1]) g.add(box(0.014, 0.07, 0.014, '#4c6a88', 0.06 + s * 0.03, 0.12, 0.024, { r: [0, 0, s * 0.08] }));
  g.add(box(0.03, 0.01, 0.018, '#4c6a88', 0.06, 0.162, 0.024, FLAT));
  const R = 0.022;
  [K.steel, '#e3c08a', '#8b93a6'].forEach((c, i) => g.add(ball(R, c, -0.03 + i * 0.045, R, 0.06, null, 10, 7)));
  g.add(box(0.13, 0.008, 0.012, '#8a5a32', 0.015, R, 0.06, FLAT));
  g.add(P(bar([[-0.03, R + 0.005, 0.06], [0.015, R + 0.06, 0.06], [0.06, R + 0.005, 0.06]], 0.003, { sides: 3 }), '#8a5a32', 0, 0, 0, FLAT));
  return g;
}

/**
 * The club's scoreboard: an abacus on two legs, a row of blue beads and a row of red slid across
 * as the points come (no figures, only beads), a little brass bell on top. Peg-person size.
 */
export function southScoreboard({ blue = 9, red = 11 } = {}) {
  const g = group();
  const W = 0.2;
  for (const s of [-1, 1]) {
    g.add(box(0.012, 0.22, 0.012, K.woodDark, s * (W / 2 + 0.006), 0.11, 0));
    g.add(box(0.012, 0.012, 0.06, K.woodDark, s * (W / 2 + 0.006), 0.006, 0));
  }
  g.add(box(W + 0.024, 0.012, 0.016, K.wood, 0, 0.214, 0));
  g.add(box(W + 0.024, 0.012, 0.016, K.wood, 0, 0.1, 0));
  g.add(box(W, 0.1, 0.004, '#2f4f3f', 0, 0.157, -0.006));
  for (const [y, c, n] of [[0.182, K.blue, blue], [0.132, K.red, red]]) {
    g.add(cyl(0.002, 0.002, W, 4, K.steelDark, 0, y, 0.004, { r: [0, 0, RIGHT], noCast: true }));
    g.add(cyl(0.012, 0.012, 0.004, 10, c, -W / 2 - 0.016, y, 0.004, { r: [RIGHT, 0, 0] }));
    for (let i = 0; i < 13; i++) {
      const x = i < 13 - n ? -W / 2 + 0.012 + i * 0.0105 : W / 2 - 0.012 - (12 - i) * 0.0105;
      g.add(P(G.sph(0.0055, 6, 4), i % 2 ? tone(c, 0.15) : c, x, y, 0.004, { s: [0.9, 1, 1] }));
    }
  }
  g.add(P(turned([[0, 0], [0.012, 0], [0.011, 0.006], [0.007, 0.016], [0, 0.02]], 8), K.brass, 0, 0.22, 0));
  g.add(ball(0.004, K.brassDark, 0, 0.243, 0, FLAT, 5, 3));
  return g;
}

/** The throwing circle drawn on the sand, red, with the scuffs of feet in it. Peg-person size. */
export function southThrowRing({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 5);
  g.add(P(G.tor(0.05, 0.004, 3, 22), '#e4483c', 0, 0.002, 0, { r: [RIGHT, 0, 0], s: [1, 1, 0.5], noCast: true }));
  for (let i = 0; i < 4; i++) g.add(P(G.sph(1, 6, 3), '#d9b06c', (Q() - 0.5) * 0.05, 0.0005, (Q() - 0.5) * 0.05, { s: [0.012, 0.002, 0.02], r: [0, Q() * 3, 0], noCast: true }));
  return g;
}

/**
 * Fallen plane leaves and scraps of peeled bark under a tree: five-pointed, in dry ochres and
 * browns, each lying its own way. `r` is how far they spread.
 */
export function southLeaves({ seed = 0, n = 12, r = 0.2 } = {}) {
  const g = group();
  const Q = rng(seed + 19);
  const TINTS = ['#d9a441', '#c77a2e', '#e8c45a', '#a8693a', '#b9b24a'];
  const leaf = geo('south|leaf', () => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const rr = i % 2 ? 0.45 : 1;
      pts.push([mm(Math.cos(a) * rr * 0.03), mm(Math.sin(a) * rr * 0.03)]);
    }
    return polySlab(pts, 0, 0.002);
  });
  for (let i = 0; i < n; i++) {
    const a = Q() * TAU;
    const d = Math.sqrt(Q()) * r;
    g.add(P(leaf, TINTS[i % TINTS.length], Math.cos(a) * d, 0.001 + (i % 3) * 0.0012, Math.sin(a) * d, { r: [(Q() - 0.5) * 0.3, Q() * TAU, (Q() - 0.5) * 0.3], s: 0.8 + Q() * 0.6, noCast: true }));
  }
  for (let i = 0; i < 3; i++) g.add(box(0.03, 0.003, 0.018, i % 2 ? '#c9c08a' : '#8f9a6a', (Q() - 0.5) * r, 0.0015, (Q() - 0.5) * r, { r: [0, Q() * 3, 0.2], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- B: le cinéma
// The props of a shoot, seen as large as the camera: the director's chair, the cans, the lamp,
// and a nod or two to the films everybody knows.

const CINE = { canvas: '#d9433f', frame: '#c9925e', frameDark: '#8e5632', can: '#9aa0ad', film: '#2f2b3d', filmEdge: '#57527a', bowler: '#2a2530' };

/**
 * The director's chair: a folding X frame of wood, a red canvas seat and back, and on it the
 * megaphone, put down between takes. Over one arm hang a bowler hat and a bamboo cane that
 * belong to a little tramp of the silent pictures. About 0.4 high.
 */
export function southDirectorChair() {
  const g = group();
  const W = 0.22;
  const D = 0.18;
  const S = 0.2;
  for (const s of [-1, 1]) {
    const x = s * W / 2;
    // the X under the seat, seen from the side
    g.add(P(bar([[x, 0, -D / 2], [x, S, D / 2]], 0.009, { sides: 4 }), CINE.frame));
    g.add(P(bar([[x, 0, D / 2], [x, S, -D / 2]], 0.009, { sides: 4 }), CINE.frame));
    g.add(box(0.02, 0.012, D + 0.02, CINE.frameDark, x, 0.006, 0));
    // the arm and the back post
    g.add(box(0.018, 0.012, D + 0.02, CINE.frame, x, S + 0.09, 0.005));
    g.add(box(0.016, 0.24, 0.016, CINE.frame, x, S + 0.1, -D / 2));
    g.add(box(0.014, 0.09, 0.014, CINE.frame, x, S + 0.045, D / 2));
    g.add(ball(0.009, CINE.frameDark, x, S + 0.226, -D / 2, FLAT, 6, 4));
  }
  g.add(box(W, 0.008, D, CINE.canvas, 0, S, 0));
  g.add(box(W - 0.01, 0.06, 0.006, CINE.canvas, 0, S + 0.17, -D / 2 - 0.004));
  g.add(box(W - 0.01, 0.008, 0.007, tone(CINE.canvas, -0.2), 0, S + 0.2, -D / 2 - 0.004, FLAT));
  // the megaphone on the seat
  const mega = group(0.01, S + 0.032, 0.01);
  mega.rotation.set(0, 0.5, RIGHT - 0.05);
  mega.add(P(turned([[0.012, -0.07], [0.018, -0.06], [0.024, 0], [0.05, 0.07], [0.054, 0.074], [0.05, 0.074], [0.02, 0.002]], 12), '#ffcb47'));
  mega.add(box(0.012, 0.03, 0.01, K.night, 0.02, -0.03, 0));
  mega.add(P(turned([[0.0505, 0.066], [0.055, 0.0745], [0.05, 0.075]], 12), K.night, 0, 0, 0, FLAT));
  g.add(mega);
  // Chaplin's bowler and cane, hung on the left arm
  const hat = group(-W / 2 - 0.004, S + 0.11, 0.05);
  hat.rotation.z = 0.35;
  hat.add(P(turned([[0, 0], [0.05, 0], [0.056, 0.006], [0.05, 0.008], [0.034, 0.01], [0.036, 0.03], [0.03, 0.046], [0.016, 0.052], [0, 0.053]], 12), CINE.bowler));
  hat.add(P(turned([[0.0345, 0.01], [0.0365, 0.017], [0.0355, 0.018]], 12), '#4b3f52', 0, 0, 0, FLAT));
  g.add(hat);
  g.add(P(bar([[-W / 2 - 0.03, S + 0.11, -0.03], [-W / 2 - 0.012, S + 0.1, -0.06], [-W / 2 + 0.01, S + 0.094, -0.04], [-W / 2 - 0.04, 0.003, 0.08]], 0.006, { sides: 5, seg: 16 }), '#c9a46a'));
  return g;
}

/**
 * Film cans stacked askew: four round tins of different sizes and tints, the top one open with
 * its coil of film showing, and one more rolled off and lying on its side. About 0.22 high.
 */
export function southFilmCans({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 33);
  const TINTS = ['#9aa0ad', '#c8323f', '#3a6fd4', '#e9b23a', '#2fb8a8'];
  let y = 0;
  let x = 0;
  let z = 0;
  const can = (r, h, c, open = false) => {
    const t = group(x, y, z);
    t.rotation.set((Q() - 0.5) * 0.06, Q() * 3, (Q() - 0.5) * 0.06);
    t.add(cyl(r, r, h, 18, c, 0, h / 2, 0));
    t.add(P(turned([[r, 0.004], [r + 0.004, 0.006], [r + 0.004, h - 0.006], [r, h - 0.004]], 18), tone(c, -0.18), 0, 0, 0, FLAT));
    if (open) {
      t.add(cyl(r - 0.008, r - 0.008, 0.004, 18, CINE.film, 0, h + 0.001, 0, FLAT));
      t.add(cyl(r * 0.3, r * 0.3, 0.006, 12, '#d5dae3', 0, h + 0.002, 0, FLAT));
      for (const k of [0.5, 0.7, 0.88]) t.add(P(G.tor(r * k, 0.0012, 3, 20), CINE.filmEdge, 0, h + 0.0035, 0, { r: [RIGHT, 0, 0], noCast: true }));
      // its lid leant against the stack
      const lid = group(r + 0.03, 0, 0.02);
      lid.rotation.z = 1.25;
      lid.add(cyl(r + 0.004, r + 0.004, 0.012, 18, c, 0, 0.006, 0));
      t.add(lid);
    } else {
      t.add(cyl(r * 0.5, r * 0.5, 0.003, 14, tone(c, 0.25), 0, h + 0.001, 0, FLAT));
      t.add(box(r * 0.7, 0.002, r * 0.3, K.paper, 0, h + 0.002, r * 0.55, FLAT));
    }
    g.add(t);
    y += h;
    x += (Q() - 0.5) * 0.03;
    z += (Q() - 0.5) * 0.03;
  };
  can(0.15, 0.045, TINTS[0]);
  can(0.13, 0.04, TINTS[1]);
  can(0.14, 0.042, TINTS[2]);
  can(0.11, 0.04, TINTS[0], true);
  // the one that rolled away
  const away = group(0.24, 0.12, 0.12);
  away.rotation.set(RIGHT, 0, 0.6);
  away.add(cyl(0.12, 0.12, 0.04, 18, TINTS[3]));
  away.add(cyl(0.06, 0.06, 0.042, 14, tone(TINTS[3], 0.25), 0, 0, 0, FLAT));
  g.add(away);
  return g;
}

/**
 * A studio lamp on its stand: three splayed legs, a column, a round fresnel housing with its
 * four barn doors open, the lens lit, a cable trailing off. About 0.62 high, lighting along +Z.
 */
export function southSpotlight() {
  const g = group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    g.add(P(bar([[0, 0.12, 0], [Math.cos(a) * 0.14, 0.004, Math.sin(a) * 0.14]], 0.006, { sides: 4 }), K.iron));
    g.add(box(0.02, 0.008, 0.02, '#2a2530', Math.cos(a) * 0.14, 0.004, Math.sin(a) * 0.14));
  }
  g.add(cyl(0.012, 0.014, 0.4, 6, K.iron, 0, 0.32, 0));
  g.add(cyl(0.018, 0.018, 0.02, 8, '#2a2530', 0, 0.2, 0));
  // the yoke and the lamp, tipped down toward the set
  const lamp = group(0, 0.56, 0);
  lamp.rotation.x = 0.35;
  for (const s of [-1, 1]) lamp.add(box(0.008, 0.1, 0.012, K.iron, s * 0.085, -0.03, 0));
  lamp.add(box(0.18, 0.01, 0.012, K.iron, 0, -0.08, 0));
  lamp.add(cyl(0.075, 0.08, 0.17, 14, '#2f2b3d', 0, 0, 0, { r: [RIGHT, 0, 0] }));
  for (let i = 0; i < 5; i++) lamp.add(cyl(0.082, 0.082, 0.008, 14, '#4b3f52', 0, 0, -0.07 + i * 0.03, { r: [RIGHT, 0, 0], noCast: true }));
  lamp.add(cyl(0.06, 0.06, 0.01, 14, glow('#fff6c8', '#ffe08a', 1.1), 0, 0, 0.086, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 3; i++) lamp.add(P(G.tor(0.02 + i * 0.016, 0.002, 3, 16), '#fffbe6', 0, 0, 0.092, { noCast: true }));
  // barn doors
  for (const [rx, ry, x, y] of [[0.5, 0, 0, 0.08], [-0.5, 0, 0, -0.08]]) {
    const d = group(x, y, 0.09);
    d.rotation.x = -rx;
    d.add(box(0.15, 0.004, 0.07, '#2a2530', 0, 0, 0.035));
    lamp.add(d);
  }
  for (const s of [-1, 1]) {
    const d = group(s * 0.08, 0, 0.09);
    d.rotation.y = s * 0.5;
    d.add(box(0.004, 0.13, 0.06, '#2a2530', 0, 0, 0.03));
    lamp.add(d);
  }
  lamp.add(box(0.04, 0.03, 0.04, '#4b3f52', 0, 0.06, -0.05));
  g.add(lamp);
  // the cable, coiled off across the floor
  g.add(P(bar([[0, 0.3, -0.012], [0.01, 0.12, -0.02], [0.02, 0.004, -0.04], [0.1, 0.004, -0.12], [0.2, 0.004, -0.08], [0.24, 0.004, -0.18]], 0.006, { sides: 4, seg: 30 }), '#2a2530'));
  return g;
}

/**
 * A roll of cinema tickets come undone: the roll on its side, a ribbon of perforated tickets
 * running off it in loops, and two torn off and dropped, one of them already a little trodden.
 * About 0.45 long along +X.
 */
export function southTickets({ color = '#ff8a5c' } = {}) {
  const g = group();
  const roll = group(0, 0.05, 0);
  roll.rotation.x = RIGHT;
  roll.add(cyl(0.05, 0.05, 0.05, 16, color));
  roll.add(cyl(0.018, 0.018, 0.052, 10, K.paper, 0, 0, 0, FLAT));
  roll.add(cyl(0.012, 0.012, 0.054, 8, '#8e5632', 0, 0, 0, FLAT));
  for (const k of [0.6, 0.8]) roll.add(P(G.tor(0.05 * k, 0.001, 3, 16), tone(color, -0.25), 0, 0.026, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(roll);
  // the ribbon: a strip of tickets lying in loose waves, a line of perforation between each
  const n = 9;
  for (let i = 0; i < n; i++) {
    const x = 0.06 + i * 0.045;
    const z = Math.sin(i * 0.9) * 0.03;
    const turn = Math.cos(i * 0.9) * 0.5;
    const y = 0.002 + Math.max(0, Math.sin(i * 1.3)) * 0.01;
    g.add(box(0.044, 0.003, 0.05, color, x, y, z, { r: [0, turn, 0] }));
    g.add(box(0.004, 0.0035, 0.046, tone(color, 0.45), x + 0.022 * Math.cos(turn), y, z - 0.022 * Math.sin(turn), { r: [0, turn, 0], noCast: true }));
    g.add(box(0.02, 0.0035, 0.008, tone(color, -0.2), x, y + 0.0005, z, { r: [0, turn, 0], noCast: true }));
  }
  for (const [x, z, a, tilt] of [[0.2, 0.12, 0.8, 0], [0.32, -0.1, 2.1, 0.05]]) {
    g.add(box(0.044, 0.003, 0.05, color, x, 0.002, z, { r: [tilt, a, 0] }));
    g.add(box(0.02, 0.0035, 0.008, tone(color, -0.2), x, 0.0025, z, { r: [tilt, a, 0], noCast: true }));
  }
  return g;
}

/**
 * Round spectacles and a straw boater dropped together: the hat and glasses of the bespectacled
 * comic of the silent films who hung from the hands of a clock. About 0.3 across.
 */
export function southGlasses() {
  const g = group();
  // the boater: a flat crown, a ribbon, a wide flat brim, tipped on its side
  const hat = group(-0.06, 0, -0.02);
  hat.rotation.set(0, 0.4, 0.12);
  hat.add(cyl(0.12, 0.12, 0.008, 22, '#f3dc8f', 0, 0.006, 0));
  hat.add(cyl(0.072, 0.075, 0.05, 20, '#f3dc8f', 0, 0.035, 0));
  hat.add(cyl(0.0755, 0.0755, 0.016, 20, '#27376b', 0, 0.02, 0, FLAT));
  hat.add(cyl(0.07, 0.07, 0.004, 20, '#e8cc78', 0, 0.061, 0, FLAT));
  for (let i = 0; i < 3; i++) hat.add(P(G.tor(0.09 + i * 0.01, 0.0012, 3, 22), '#e0c46a', 0, 0.0105, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(hat);
  // the glasses, folded, lying in front of it
  const gl = group(0.08, 0.004, 0.11);
  gl.rotation.y = -0.3;
  const rim = '#2a2530';
  for (const s of [-1, 1]) {
    gl.add(P(G.tor(0.032, 0.004, 4, 18), rim, s * 0.04, 0.032, 0));
    gl.add(cyl(0.03, 0.03, 0.002, 16, mat('#e2f3f8', { transparent: true, opacity: 0.45 }), s * 0.04, 0.032, 0, { r: [RIGHT, 0, 0], noCast: true }));
    gl.add(P(bar([[s * 0.072, 0.034, 0], [s * 0.074, 0.03, -0.02], [s * 0.03, 0.006, -0.04], [s * 0.02, 0.004, -0.06]], 0.0025, { sides: 3 }), rim, 0, 0, 0, FLAT));
  }
  gl.add(P(bar([[-0.009, 0.04, 0], [0, 0.046, 0.002], [0.009, 0.04, 0]], 0.003, { sides: 3 }), rim, 0, 0, 0, FLAT));
  g.add(gl);
  return g;
}

/**
 * A film reel on its edge, five holes in its flange, the film running off its foot and away
 * along +X in a ribbon of frames: the reel the long strip of the face is wound off. About 0.4 high.
 */
export function southReel({ color = '#c8323f' } = {}) {
  const g = group();
  const R = 0.19;
  const reel = live(group(0, R + 0.004, 0));
  const flange = geo('south|reelFlange', () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, R, 0, TAU, false);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const h = new THREE.Path();
      h.absarc(Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58, R * 0.22, 0, TAU, true);
      s.holes.push(h);
    }
    const c = new THREE.Path();
    c.absarc(0, 0, R * 0.1, 0, TAU, true);
    s.holes.push(c);
    return new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 5 });
  });
  for (const s of [-1, 1]) reel.add(P(flange, color, 0, 0, s * 0.03 - 0.004));
  reel.add(cyl(R * 0.82, R * 0.82, 0.052, 22, CINE.film, 0, 0, 0, { r: [RIGHT, 0, 0] }));
  reel.add(cyl(R * 0.14, R * 0.14, 0.07, 10, '#d5dae3', 0, 0, 0, { r: [RIGHT, 0, 0] }));
  for (const k of [0.4, 0.6, 0.75]) for (const s of [-1, 1]) reel.add(P(G.tor(R * k, 0.0015, 3, 22), CINE.filmEdge, 0, 0, s * 0.026, { noCast: true }));
  g.add(reel);
  // the film off its foot, on the ground
  g.add(box(0.16, 0.003, 0.05, CINE.film, R * 0.4 + 0.08, 0.0025, 0));
  for (let i = 0; i < 4; i++) g.add(box(0.026, 0.0035, 0.034, ['#bfe6ff', '#ffd95a', '#ff9fc4', '#b9e07c'][i], R * 0.4 + 0.02 + i * 0.04, 0.003, 0, FLAT));
  g.userData.tick = (env) => {
    reel.rotation.z = -(env.t * 0.25 + Math.max(0, sinceOf(env)) * 1.2);
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * The Moon of the first great French fantasy film, as a painted flat of the studio: a round
 * face with heavy-lidded eyes and a sour mouth, cream piped round a rocket stuck fast in its
 * right eye, propped on a wooden brace. About 0.6 high, facing +Z.
 */
export function southMoon() {
  const g = group();
  const R = 0.24;
  const C = 0.33;
  const face = group(0, C, 0);
  face.rotation.x = -0.12;
  face.add(cyl(R, R, 0.03, 26, '#f4ecd2', 0, 0, 0, { r: [RIGHT, 0, 0] }));
  face.add(P(G.tor(R, 0.012, 4, 26), '#d9cfae', 0, 0, 0));
  // craters and the shading of the cheeks
  for (const [x, y, r] of [[-0.14, 0.12, 0.03], [0.12, 0.15, 0.022], [-0.16, -0.08, 0.026], [0.06, -0.17, 0.02], [0.17, -0.05, 0.018]]) face.add(cyl(r, r, 0.006, 10, '#e2d6b4', x, y, 0.016, { r: [RIGHT, 0, 0], noCast: true }));
  // the left eye, half shut and fed up
  face.add(P(G.sph(1, 10, 6), '#ffffff', -0.08, 0.05, 0.016, { s: [0.042, 0.024, 0.012] }));
  face.add(ball(0.012, '#2f2b3d', -0.076, 0.046, 0.026, FLAT, 6, 4));
  face.add(box(0.1, 0.012, 0.014, '#c9bd98', -0.08, 0.072, 0.02, { r: [0, 0, -0.15] }));
  // the nose and the mouth
  face.add(P(G.cone(0.03, 0.07, 6), '#efe2c0', 0, -0.01, 0.04, { r: [RIGHT, 0, 0] }));
  face.add(P(bar([[-0.08, -0.1, 0.017], [-0.03, -0.115, 0.018], [0.03, -0.11, 0.018], [0.08, -0.085, 0.017]], 0.008, { sides: 4 }), '#c25a4a', 0, 0, 0, FLAT));
  // the right eye: the rocket in it, and the cream splashed round
  const eye = [0.085, 0.05];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    face.add(P(G.ico(0.018, 0), '#ffffff', eye[0] + Math.cos(a) * 0.04, eye[1] + Math.sin(a) * 0.04, 0.02, FLAT));
  }
  face.add(P(G.ico(0.015, 0), '#ffffff', eye[0] + 0.07, eye[1] - 0.03, 0.02, FLAT));
  const rocket = group(eye[0], eye[1], 0.128);
  rocket.add(P(turned([[0, -0.01], [0.03, 0], [0.032, 0.08], [0.022, 0.12], [0, 0.14]], 10), '#d5dae3', 0, 0, 0, { r: [-RIGHT, 0, 0] }));
  rocket.add(P(turned([[0.031, 0.02], [0.034, 0.024], [0.034, 0.034], [0.031, 0.036]], 10), '#e9b23a', 0, 0, 0, { r: [-RIGHT, 0, 0], noCast: true }));
  for (const s of [-1, 1]) rocket.add(box(0.004, 0.04, 0.03, '#c8323f', s * 0.032, 0, -0.005));
  rocket.add(box(0.04, 0.004, 0.03, '#c8323f', 0, 0.032, -0.005));
  // its nose is buried in the eye, its tail sticks out toward whoever looks
  rocket.rotation.set(0.2, 0.25, 0);
  face.add(rocket);
  g.add(face);
  // the brace behind and the foot it stands on
  g.add(box(0.36, 0.02, 0.1, CINE.frameDark, 0, 0.01, -0.02));
  g.add(box(0.03, 0.34, 0.02, CINE.frame, 0, 0.17, -0.04));
  g.add(P(bar([[0, 0.3, -0.04], [0, 0.004, -0.2]], 0.01, { sides: 4 }), CINE.frame));
  g.add(box(0.06, 0.03, 0.04, '#8a7a6a', 0.12, 0.015, -0.02));
  return g;
}

// ---------------------------------------------------------------- L: terre battue
// Peg-person size, like the players of `rally`.

/**
 * A stand of spectators along local X, facing -Z (the court), on a two-step wooden bleacher:
 * `w` long, every one of them dressed by the seed. side 'sun' holds up parasols and fans itself;
 * side 'shade' wears hats and has one fellow asleep under his newspaper. When the face is
 * finished they jump up and cheer in three waves, as the older crowd did, and cheer again now
 * and then; the parasols and the sleeper stay put.
 */
export function southStand({ seed = 0, n = 10, w = 1.2, side = 'sun' } = {}) {
  const g = group();
  const Q = rng(seed + 101);
  const SHIRTS = ['#e4483c', '#3a6fd4', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#fffaf0', '#27376b'];
  const HATS = ['#fffaf0', '#f3dc8f', '#27376b', '#e4483c', null, null];
  const PARASOLS = [['#ff8fb0', '#fffaf0'], ['#3a6fd4', '#fffaf0'], ['#ffcb47', '#e4483c'], ['#2fb8a8', '#fffaf0']];
  // the bleacher: two steps of planks on a green frame
  for (let row = 0; row < 2; row++) {
    const y = 0.03 + row * 0.04;
    const z = 0.02 + row * 0.075;
    g.add(box(w + 0.06, 0.008, 0.06, row ? '#c9925e' : '#dba15f', 0, y, z));
    g.add(box(w + 0.06, y - 0.004, 0.006, '#2f7a4a', 0, (y - 0.004) / 2, z - 0.03));
  }
  g.add(box(w + 0.06, 0.07, 0.008, '#2f7a4a', 0, 0.035, 0.145 + 0.015));
  for (const s of [-1, 1]) g.add(box(0.008, 0.11, 0.17, '#2f7a4a', s * (w / 2 + 0.034), 0.055, 0.075));
  const sets = [[], [], []];
  const sleeperAt = side === 'shade' ? 3 + Math.floor(Q() * 4) : -1;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < n; i++) {
      const x = (n > 1 ? (i / (n - 1) - 0.5) * w : 0) + (row ? w / (n - 1) / 2 : 0) + (Q() - 0.5) * 0.02;
      if (row && x > w / 2) continue;
      const y = 0.034 + row * 0.04;
      const z = 0.02 + row * 0.075;
      if (Q() < 0.12) {
        // an empty seat with a cushion and a programme on it
        g.add(box(0.04, 0.008, 0.035, SHIRTS[Math.floor(Q() * SHIRTS.length)], x, y + 0.004, z));
        continue;
      }
      const shirt = SHIRTS[Math.floor(Q() * SHIRTS.length)];
      const head = SKIN[Math.floor(Q() * 3)];
      if (row === 0 && i === sleeperAt) {
        // asleep, slid down, the paper over his face
        const parts = personParts(shirt, { head, x: 0, y: 0, z: 0 });
        const p = group(x, y, z);
        p.rotation.x = 0.35;
        p.add(...parts);
        p.add(box(0.06, 0.004, 0.05, K.paper, 0, 0.13, -0.022, { r: [-1.0, 0, 0] }));
        p.add(box(0.04, 0.005, 0.004, '#b9b4a8', 0, 0.135, -0.03, { r: [-1.0, 0, 0], noCast: true }));
        g.add(p);
        continue;
      }
      const parasol = side === 'sun' && Q() < 0.3;
      if (parasol) {
        g.add(...personParts(shirt, { head, x, y, z }));
        const [a, b] = PARASOLS[Math.floor(Q() * PARASOLS.length)];
        const tilt = (Q() - 0.5) * 0.6;
        const pg = group(x + 0.02, y + 0.1, z + 0.01);
        pg.rotation.set(0.25, 0, tilt);
        pg.add(cyl(0.002, 0.002, 0.14, 4, '#8e5632', 0, 0.07, 0, FLAT));
        pg.add(P(G.cone(0.075, 0.035, 8), a, 0, 0.15, 0));
        pg.add(P(G.cone(0.042, 0.02, 8), b, 0, 0.1595, 0, { noCast: true }));
        pg.add(P(G.cyl(0.077, 0.077, 0.006, 8), b, 0, 0.133, 0, { noCast: true }));
        pg.add(ball(0.006, b, 0, 0.17, 0, FLAT, 5, 3));
        g.add(pg);
        continue;
      }
      const hat = side === 'shade' ? HATS[Math.floor(Q() * HATS.length)] : (Q() < 0.25 ? '#fffaf0' : null);
      const parts = personParts(shirt, { head, hat, x, y, z });
      if (hat && Q() < 0.5) parts.push(P(G.cyl(0.05, 0.05, 0.004, 10), hat, x, y + 0.148, z, { noCast: true }));
      sets[i % 3].push(...parts);
    }
  }
  const moving = sets.map((parts, k) => {
    const f = fuse(`southStand|${seed}|${side}|${n}|${w}|${k}`, () => parts);
    g.add(f);
    return f;
  });
  g.userData.tick = (env, phase = 0) => {
    const s = sinceOf(env);
    const level = s < 0 ? 0 : Math.max(1 - smooth((s - 5) / 2.5), 0.6 * hump(s % 7, 0, 2.2));
    moving.forEach((set, k) => {
      set.position.y = level * 0.06 * Math.abs(Math.sin(env.t * 9 + k * 2.1 + phase));
      set.position.x = Math.sin(env.t * 1.7 + k * 2 + phase) * 0.005;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * What keeps the clay true: the heavy roller with its long handle, the drag mat of netting on
 * its rope, a line brush, and the groundsman leaning on the roller waiting for the set to end.
 */
export function southGroundsKit({ seed = 0 } = {}) {
  const g = group();
  // the roller
  const roller = group(0, 0, 0);
  roller.add(cyl(0.05, 0.05, 0.14, 14, '#2f7a4a', 0, 0.05, 0, { r: [0, 0, RIGHT] }));
  for (const s of [-1, 1]) roller.add(cyl(0.052, 0.052, 0.01, 14, '#4b3f52', s * 0.07, 0.05, 0, { r: [0, 0, RIGHT], noCast: true }));
  for (const s of [-1, 1]) roller.add(box(0.006, 0.01, 0.05, '#4b3f52', s * 0.078, 0.05, 0.025));
  roller.add(P(bar([[-0.078, 0.05, 0.05], [0, 0.07, 0.12], [0, 0.14, 0.2]], 0.005, { sides: 4 }), '#4b3f52'));
  roller.add(P(bar([[0.078, 0.05, 0.05], [0, 0.07, 0.12]], 0.005, { sides: 4 }), '#4b3f52'));
  roller.add(box(0.07, 0.01, 0.01, '#8e5632', 0, 0.142, 0.2));
  g.add(roller);
  // the groundsman, leaning on its handle
  const man = group(0.0, 0, 0.27);
  man.rotation.set(-0.2, Math.PI, 0);
  man.add(...personParts('#2f7a4a', { head: SKIN[1], hat: '#fffaf0' }));
  man.add(box(0.012, 0.05, 0.012, '#2f7a4a', 0.03, 0.11, 0.03, { r: [0.8, 0, 0] }));
  g.add(man);
  // the drag mat: a square of netting with its pole and rope, lying on the clay
  const mat = group(-0.24, 0.002, 0.06);
  mat.rotation.y = 0.3;
  mat.add(box(0.2, 0.002, 0.12, '#c96a3c', 0, 0, 0, FLAT));
  for (let i = 0; i <= 6; i++) mat.add(box(0.002, 0.004, 0.12, '#f3e6cc', -0.1 + i * (0.2 / 6), 0.001, 0, FLAT));
  for (let i = 0; i <= 4; i++) mat.add(box(0.2, 0.004, 0.002, '#f3e6cc', 0, 0.001, -0.06 + i * 0.03, FLAT));
  mat.add(cyl(0.006, 0.006, 0.22, 5, '#8e5632', 0, 0.006, -0.065, { r: [0, 0, RIGHT] }));
  mat.add(P(bar([[-0.1, 0.006, -0.065], [-0.08, 0.004, -0.12], [0.0, 0.003, -0.16], [0.08, 0.004, -0.13], [0.1, 0.006, -0.065]], 0.0025, { sides: 3, seg: 16 }), '#f3e6cc', 0, 0, 0, FLAT));
  g.add(mat);
  // the line brush, leant on the roller
  g.add(P(bar([[0.09, 0.003, -0.04], [0.06, 0.13, 0.03]], 0.0035, { sides: 4 }), '#c9925e'));
  g.add(box(0.07, 0.016, 0.022, '#4b3f52', 0.095, 0.009, -0.05, { r: [0, 0.4, 0] }));
  return g;
}

/**
 * The players' cooler: a white and blue chest with its lid propped open on bottles in ice, a
 * towel folded on the lid, another rolled beside it, and a spare racket in its cover leant on it.
 */
export function southCooler({ seed = 0 } = {}) {
  const g = group();
  const W = 0.12;
  const D = 0.08;
  const H = 0.07;
  g.add(box(W, H, D, '#fffaf0', 0, H / 2, 0));
  g.add(box(W + 0.004, 0.018, D + 0.004, '#3a6fd4', 0, 0.012, 0));
  for (const s of [-1, 1]) g.add(box(0.01, 0.008, 0.03, '#27376b', s * (W / 2 + 0.004), H - 0.012, 0));
  g.add(box(W - 0.012, 0.004, D - 0.012, '#dff4fb', 0, H - 0.004, 0, FLAT));
  for (let i = 0; i < 4; i++) {
    const x = -0.04 + i * 0.026;
    g.add(cyl(0.008, 0.009, 0.05, 8, ['#2fb85a', '#e4483c', '#9fdff0', '#ffcb47'][i], x, H + 0.012, (i % 2 ? 0.012 : -0.01), { r: [0.1 * (i - 1.5), 0, 0.1] }));
    g.add(cyl(0.004, 0.004, 0.008, 6, '#fffaf0', x + 0.004, H + 0.04, (i % 2 ? 0.014 : -0.008), FLAT));
  }
  const lid = group(0, H, -D / 2);
  lid.rotation.x = -1.9;
  lid.add(box(W + 0.006, 0.012, D + 0.004, '#3a6fd4', 0, 0.006, D / 2));
  lid.add(box(W - 0.02, 0.004, 0.05, '#fffaf0', 0, 0.014, D / 2, FLAT));
  g.add(lid);
  // a towel over the front, one rolled on the ground
  g.add(box(0.06, 0.05, 0.004, '#fffaf0', 0.02, H - 0.02, D / 2 + 0.003));
  for (const y of [0.012, 0.03]) g.add(box(0.062, 0.004, 0.005, '#dc2f5a', 0.02, H - 0.045 + y, D / 2 + 0.004, FLAT));
  g.add(cyl(0.016, 0.016, 0.07, 10, '#ffcb47', 0.1, 0.016, 0.03, { r: [0, 0.5, RIGHT] }));
  g.add(P(G.tor(0.012, 0.004, 4, 10), '#fffaf0', 0.1 + 0.03, 0.016, 0.03 - 0.016, { r: [0, 0.5 + RIGHT, 0], noCast: true }));
  // a racket in its cover, leant against the chest
  const r = group(-W / 2 - 0.01, 0, 0.0);
  r.rotation.z = 0.3;
  r.add(P(G.sph(1, 10, 6), '#27376b', 0, 0.09, 0, { s: [0.006, 0.05, 0.04] }));
  r.add(box(0.012, 0.06, 0.012, '#fffaf0', 0, 0.03, 0));
  g.add(r);
  return g;
}

/**
 * A line judge on a low chair at the corner of the court, in a cream blazer and a panama, who
 * flings an arm out and calls a ball out now and then while the rally goes on (`beat` as rally's).
 */
export function southLineJudge({ beat = 1.5 } = {}) {
  const g = group();
  for (const [x, z] of [[-0.02, 0.02], [0.02, 0.02], [-0.02, -0.02], [0.02, -0.02]]) g.add(box(0.005, 0.05, 0.005, '#4b3f52', x, 0.025, z));
  g.add(box(0.05, 0.006, 0.05, '#2f7a4a', 0, 0.052, 0));
  g.add(box(0.05, 0.05, 0.006, '#2f7a4a', 0, 0.08, -0.024));
  g.add(...seatedParts('#f3e6cc', 0, 0.055, { legs: '#27376b' }));
  g.add(ball(0.03, SKIN[0], 0, 0.157, 0, null, 8, 6));
  g.add(P(G.cyl(0.045, 0.045, 0.004, 12), '#f3dc8f', 0, 0.183, 0, { noCast: true }));
  g.add(P(G.cyl(0.026, 0.03, 0.022, 10), '#f3dc8f', 0, 0.195, 0));
  g.add(P(G.cyl(0.0305, 0.0305, 0.006, 10), '#dc2f5a', 0, 0.188, 0, FLAT));
  g.add(box(0.012, 0.05, 0.012, '#f3e6cc', -0.028, 0.1, 0.008, { r: [0.3, 0, 0.1] }));
  const arm = live(group(0.024, 0.125, 0));
  arm.add(box(0.012, 0.012, 0.07, '#f3e6cc', 0, 0, 0.035));
  arm.add(ball(0.008, SKIN[0], 0, 0, 0.072, FLAT, 6, 4));
  g.add(arm);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const n = Math.floor(Math.max(0, s) / beat);
    // every fifth shot lands long, and he says so
    const k = (Math.max(0, s) / beat) % 1;
    const call = s >= 0 && n % 5 === 4 ? Math.sin(Math.min(1, k * 2) * Math.PI) : 0;
    arm.rotation.set(-0.2 - call * 1.0, call * 0.9, 0);
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * The ball kids' wire basket on its folding legs, heaped with balls, a few more spilt across the
 * clay towards the court, and a towel thrown over one handle.
 */
export function southBallBasket({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 31);
  const FELT = ['#d8f04a', '#e8f86a', '#c9e03c'];
  const R = 0.05;
  const Y = 0.09;
  // the legs, crossed
  for (const s of [-1, 1]) {
    g.add(P(bar([[-0.045, 0, s * 0.04], [0.045, Y, s * 0.04]], 0.003, { sides: 4 }), '#4b3f52'));
    g.add(P(bar([[0.045, 0, s * 0.04], [-0.045, Y, s * 0.04]], 0.003, { sides: 4 }), '#4b3f52'));
  }
  // the basket: a wire cage of rings and uprights
  for (const y of [0, 0.03, 0.06]) g.add(P(G.tor(R, 0.002, 3, 12), '#4b3f52', 0, Y + y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(box(0.003, 0.06, 0.003, '#4b3f52', Math.cos(a) * R, Y + 0.03, Math.sin(a) * R, FLAT));
  }
  g.add(cyl(R, R, 0.004, 12, '#4b3f52', 0, Y, 0, FLAT));
  // handles
  for (const s of [-1, 1]) g.add(P(bar([[s * R, Y + 0.06, -0.02], [s * (R + 0.02), Y + 0.08, 0], [s * R, Y + 0.06, 0.02]], 0.0025, { sides: 3 }), '#4b3f52'));
  // the balls, heaped above the rim
  for (let i = 0; i < 12; i++) {
    const a = Q() * TAU;
    const d = Math.sqrt(Q()) * (R - 0.014);
    const y = Y + 0.014 + (i / 12) * 0.06 + Q() * 0.006;
    g.add(ball(0.0135, FELT[i % 3], Math.cos(a) * d * (1 - i / 17), y, Math.sin(a) * d * (1 - i / 17), i < 7 ? FLAT : null, 6, 4));
  }
  // spilt balls rolling off, the towel on a handle
  for (let i = 0; i < 4; i++) g.add(ball(0.0135, FELT[i % 3], 0.07 + i * 0.05 + Q() * 0.02, 0.0135, -0.03 + (Q() - 0.5) * 0.08, null, 6, 4));
  g.add(box(0.004, 0.05, 0.03, '#fffaf0', -R - 0.022, Y + 0.055, 0, { r: [0, 0, 0.2] }));
  g.add(box(0.0045, 0.006, 0.031, '#3a6fd4', -R - 0.02, Y + 0.04, 0, { r: [0, 0, 0.2], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- R: the observatory garden
// Peg-person size. The orrery wheels high over the dome; everything here stays low.

/**
 * A brass refractor on a wooden tripod, pointed at the sky, an astronomer in a long coat with her
 * eye at it, and children waiting their turn in a little queue along +X, the smallest on her
 * father's shoulders when `seed` is odd. The telescope creeps across the sky after its star.
 */
export function southStargazers({ seed = 0, n = 3 } = {}) {
  const g = group();
  const Q = rng(seed + 57);
  // tripod
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3;
    g.add(P(bar([[Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], [0, 0.14, 0]], 0.004, { sides: 4 }), '#a8713f'));
  }
  g.add(cyl(0.012, 0.012, 0.016, 8, K.brassDark, 0, 0.145, 0));
  // the tube, live, on its mount
  const scope = live(group(0, 0.155, 0));
  const tube = group(0, 0, 0);
  tube.rotation.z = 0.7;
  tube.add(cyl(0.016, 0.013, 0.2, 10, K.brass, 0.03, 0, 0, { r: [0, 0, -RIGHT] }));
  tube.add(cyl(0.019, 0.019, 0.03, 10, K.brassDark, 0.13, 0, 0, { r: [0, 0, -RIGHT] }));
  tube.add(cyl(0.008, 0.008, 0.03, 6, K.brassDark, -0.085, 0, 0, { r: [0, 0, -RIGHT] }));
  tube.add(cyl(0.006, 0.006, 0.07, 6, K.brass, 0.02, 0.022, 0, { r: [0, 0, -RIGHT] }));
  tube.add(P(G.cyl(0.0175, 0.0175, 0.002, 10), '#9fdff0', 0.146, 0, 0, { r: [0, 0, -RIGHT], noCast: true }));
  scope.add(tube);
  g.add(scope);
  // the astronomer at the eyepiece, stooped
  const coat = ['#27376b', '#6f3a5a', '#2f6b5a'][seed % 3];
  const ast = group(-0.1, 0, 0);
  ast.rotation.z = -0.18;
  ast.add(...personParts(coat, { head: SKIN[seed % 3] }));
  ast.add(P(G.cyl(0.024, 0.036, 0.05, 7), coat, 0, 0.025, 0));
  ast.add(box(0.012, 0.012, 0.05, coat, 0.02, 0.1, 0.02, { r: [0, -0.6, 0] }));
  g.add(ast);
  // the queue, each child its own height and colour
  const KIDS = ['#ff8fb0', '#ffcb47', '#2fb85a', '#e4483c', '#3a6fd4', '#7a5cc9'];
  for (let i = 0; i < n; i++) {
    const s = 0.62 + Q() * 0.12;
    const kid = group(0.1 + i * 0.065, 0, (Q() - 0.5) * 0.03);
    kid.scale.setScalar(s);
    kid.add(...personParts(KIDS[Math.floor(Q() * KIDS.length)], { head: SKIN[Math.floor(Q() * 3)], hat: Q() < 0.4 ? '#e4483c' : null }));
    g.add(kid);
  }
  if (seed % 2) {
    const dad = group(0.1 + n * 0.065 + 0.01, 0, 0);
    dad.add(...personParts('#8a6a4a', { head: SKIN[1] }));
    const tot = group(0, 0.14, 0);
    tot.scale.setScalar(0.55);
    tot.add(...personParts('#ffcb47', { head: SKIN[1], hat: '#3a6fd4' }));
    dad.add(tot);
    g.add(dad);
  }
  // a star chart unrolled on a stool
  g.add(cyl(0.025, 0.025, 0.006, 8, '#a8713f', -0.06, 0.07, 0.07));
  for (const [x, z] of [[-0.075, 0.06], [-0.045, 0.06], [-0.06, 0.085]]) g.add(box(0.004, 0.07, 0.004, '#8e5632', x, 0.035, z));
  g.add(box(0.05, 0.002, 0.036, '#27376b', -0.06, 0.075, 0.07, { r: [0, 0.4, 0], noCast: true }));
  for (let i = 0; i < 5; i++) g.add(box(0.004, 0.0025, 0.004, '#ffe9a8', -0.075 + Q() * 0.03, 0.077, 0.06 + Q() * 0.02, FLAT));
  g.userData.tick = (env) => {
    scope.rotation.y = Math.sin(env.t * 0.15 + seed) * 0.25;
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * An armillary sphere on a stone column: brass rings for the equator, the tropics and the
 * meridian round a little globe, the ecliptic band tilted across, an arrow for the pole. It
 * turns slowly, as the sky does.
 */
export function southArmillary({ seed = 0 } = {}) {
  const g = group();
  g.add(P(turned([[0.0, 0], [0.05, 0], [0.05, 0.012], [0.035, 0.02], [0.026, 0.03], [0.022, 0.1], [0.03, 0.11], [0.034, 0.12], [0.0, 0.12]], 10), '#e8dcc4'));
  g.add(box(0.12, 0.01, 0.12, '#cfc2a6', 0, 0.005, 0));
  const top = 0.12;
  const sphere = live(group(0, top + 0.07, 0));
  sphere.rotation.x = 0.85;
  const ringR = 0.06;
  sphere.add(P(G.tor(ringR, 0.0035, 4, 24), K.brass, 0, 0, 0, { r: [RIGHT, 0, 0] }));
  sphere.add(P(G.tor(ringR, 0.0035, 4, 24), K.brassDark, 0, 0, 0));
  sphere.add(P(G.tor(ringR, 0.003, 4, 24), K.brass, 0, 0, 0, { r: [0, RIGHT, 0] }));
  for (const y of [-0.026, 0.026]) sphere.add(P(G.tor(Math.sqrt(ringR * ringR - y * y), 0.0025, 4, 20), K.brassDark, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  sphere.add(P(G.tor(ringR + 0.002, 0.006, 3, 24), '#c8323f', 0, 0, 0, { r: [RIGHT + 0.41, 0, 0], noCast: true }));
  sphere.add(cyl(0.002, 0.002, ringR * 2.6, 4, K.brassDark));
  sphere.add(P(G.cone(0.008, 0.016, 6), K.brassDark, 0, ringR * 1.3 + 0.008, 0));
  sphere.add(ball(0.016, '#5a92f0', 0, 0, 0, FLAT, 8, 6));
  g.add(sphere);
  // the meridian half-ring that holds it
  g.add(P(bar([[0, top, 0], [0.04, top + 0.01, 0], [ringR + 0.012, top + 0.07, 0]], 0.004, { sides: 4 }), K.brassDark));
  g.userData.tick = (env) => {
    sphere.rotation.y = env.t * 0.25 + seed;
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * A garden lamp on a fluted green post with moths wheeling round its glowing globe, and a bench
 * under it where an old astronomer has fallen asleep over a book.
 */
export function southLampMoths({ seed = 0 } = {}) {
  const g = group();
  g.add(P(turned([[0, 0], [0.024, 0], [0.024, 0.012], [0.014, 0.02], [0.01, 0.06], [0.007, 0.26], [0.012, 0.27], [0, 0.27]], 8), '#2f6b4a'));
  g.add(P(G.sph(0.028, 10, 8), glow('#fff6c8', '#ffe08a', 1.1), 0, 0.3, 0, FLAT));
  g.add(cyl(0.016, 0.03, 0.008, 8, '#2f6b4a', 0, 0.272, 0));
  g.add(P(G.cone(0.014, 0.02, 8), '#2f6b4a', 0, 0.334, 0));
  // bench and sleeper
  const bench = group(0.1, 0, 0.02);
  for (const s of [-1, 1]) bench.add(box(0.006, 0.05, 0.05, '#2f6b4a', s * 0.07, 0.025, 0));
  for (let i = 0; i < 3; i++) bench.add(box(0.16, 0.005, 0.014, '#a8713f', 0, 0.05, -0.016 + i * 0.016));
  for (let i = 0; i < 2; i++) bench.add(box(0.16, 0.014, 0.005, '#a8713f', 0, 0.08 + i * 0.022, -0.028, { r: [-0.15, 0, 0] }));
  const man = group(0.02, 0, 0.0);
  man.add(...seatedParts('#4b3f52', 0, 0.052, { legs: '#27376b' }));
  man.add(ball(0.03, SKIN[2], 0.012, 0.155, 0.012, null, 8, 6));
  man.add(P(G.cyl(0.033, 0.033, 0.012, 8), '#eef0f4', 0.012, 0.18, 0.012, { noCast: true }));
  man.add(box(0.05, 0.004, 0.034, '#c8323f', 0, 0.1, 0.03, { r: [0.5, 0, 0] }));
  man.add(box(0.046, 0.005, 0.03, K.paper, 0, 0.102, 0.03, { r: [0.5, 0, 0], noCast: true }));
  bench.add(man);
  g.add(bench);
  // the moths
  const moths = [];
  for (let i = 0; i < 4; i++) {
    const m = live(group(0, 0.3, 0));
    for (const s of [-1, 1]) m.add(P(G.box(0.012, 0.001, 0.008), '#f3e6cc', s * 0.006, 0, 0, { r: [0, 0, s * 0.3], noCast: true }));
    g.add(m);
    moths.push(m);
  }
  g.userData.tick = (env) => {
    moths.forEach((m, i) => {
      const a = env.t * (2.2 + i * 0.4) + i * 1.7 + seed;
      const r = 0.045 + 0.012 * Math.sin(env.t * 3 + i);
      m.position.set(Math.cos(a) * r, 0.3 + Math.sin(a * 1.3 + i) * 0.025, Math.sin(a) * r);
      m.rotation.y = -a;
      m.children[0].rotation.z = 0.3 + Math.sin(env.t * 30 + i) * 0.5;
      m.children[1].rotation.z = -0.3 - Math.sin(env.t * 30 + i) * 0.5;
    });
  };
  g.userData.tick(STILL);
  return g;
}

// ---------------------------------------------------------------- D: the flea market
// Peg-person size, like the dancers of `waltz`.

/** A little clock: kind 0 a mantel clock with a round top, 1 a carriage clock, 2 an alarm clock with bells. */
function clock(kind, color, x, z, turn) {
  const c = group(x, 0, z);
  c.rotation.y = turn;
  if (kind === 0) {
    c.add(box(0.07, 0.05, 0.03, color, 0, 0.025, 0));
    c.add(P(G.cyl(0.035, 0.035, 0.03, 12, Math.PI), color, 0, 0.05, 0, { r: [0, RIGHT, RIGHT] }));
    c.add(cyl(0.02, 0.02, 0.004, 12, K.paper, 0, 0.05, 0.016, { r: [RIGHT, 0, 0], noCast: true }));
    c.add(box(0.002, 0.014, 0.002, K.navy, 0, 0.055, 0.019, FLAT));
    c.add(box(0.012, 0.002, 0.002, K.navy, 0.005, 0.05, 0.019, FLAT));
    c.add(box(0.08, 0.006, 0.036, K.brassDark, 0, 0.003, 0));
  } else if (kind === 1) {
    c.add(box(0.04, 0.05, 0.03, K.brass, 0, 0.025, 0));
    c.add(box(0.032, 0.03, 0.002, '#dff4fb', 0, 0.03, 0.016, FLAT));
    c.add(cyl(0.011, 0.011, 0.003, 10, K.paper, 0, 0.032, 0.017, { r: [RIGHT, 0, 0], noCast: true }));
    c.add(P(bar([[-0.012, 0.05, 0], [0, 0.066, 0], [0.012, 0.05, 0]], 0.002, { sides: 3 }), K.brassDark));
  } else {
    c.add(cyl(0.024, 0.024, 0.016, 12, color, 0, 0.032, 0, { r: [RIGHT, 0, 0] }));
    c.add(cyl(0.019, 0.019, 0.003, 12, K.paper, 0, 0.032, 0.009, { r: [RIGHT, 0, 0], noCast: true }));
    for (const s of [-1, 1]) {
      c.add(P(G.dome(0.011, 8, 4), K.brass, s * 0.015, 0.054, 0));
      c.add(box(0.004, 0.012, 0.004, K.brassDark, s * 0.014, 0.006, 0));
    }
  }
  return c;
}

/**
 * The clock man's stall: a trestle table under a striped awning, crowded with clocks of every
 * sort, a cuckoo clock and a sunburst clock hung on the back board, a grandfather clock standing
 * at the end with its pendulum swinging, and the clock man behind it all.
 */
export function southClockStall({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 77);
  const T = 0.11;
  // table and its cloth
  g.add(box(0.36, 0.01, 0.12, '#a8713f', 0, T, 0));
  g.add(box(0.36, 0.05, 0.004, '#3a6fd4', 0, T - 0.03, 0.062));
  for (let i = 0; i < 9; i++) g.add(box(0.016, 0.05, 0.005, '#fffaf0', -0.16 + i * 0.04, T - 0.03, 0.063, FLAT));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.008, T, 0.008, '#8e5632', sx * 0.16, T / 2, sz * 0.05));
  // the back board and awning
  for (const s of [-1, 1]) g.add(box(0.01, 0.34, 0.01, '#8e5632', s * 0.18, 0.17, -0.07));
  g.add(box(0.36, 0.14, 0.008, '#6f3a2a', 0, 0.22, -0.072));
  const awning = group(0, 0.34, -0.07);
  awning.rotation.x = 0.35;
  for (let i = 0; i < 6; i++) awning.add(box(0.064, 0.005, 0.16, i % 2 ? '#fffaf0' : '#2fb85a', -0.16 + i * 0.064, 0, 0.08));
  for (let i = 0; i < 6; i++) awning.add(P(G.cone(0.032, 0.03, 3), i % 2 ? '#fffaf0' : '#2fb85a', -0.16 + i * 0.064, -0.012, 0.162, { r: [Math.PI, 0, 0], noCast: true }));
  g.add(awning);
  // on the board: a cuckoo clock with its pine-cone weights, a sunburst clock
  const cu = group(-0.08, 0.22, -0.06);
  cu.add(box(0.05, 0.06, 0.016, '#8e5632', 0, 0, 0));
  cu.add(P(G.cone(0.045, 0.026, 4), '#6f3a2a', 0, 0.042, 0, { r: [0, Math.PI / 4, 0], s: [1, 1, 0.45] }));
  cu.add(cyl(0.014, 0.014, 0.003, 10, K.paper, 0, -0.005, 0.009, { r: [RIGHT, 0, 0], noCast: true }));
  cu.add(box(0.012, 0.012, 0.004, '#2a2530', 0, 0.02, 0.009, FLAT));
  for (const s of [-1, 1]) {
    cu.add(box(0.0015, 0.06, 0.0015, K.brassDark, s * 0.01, -0.06, 0.004, FLAT));
    cu.add(cyl(0.005, 0.005, 0.016, 6, '#6f3a2a', s * 0.01, -0.095, 0.004));
  }
  g.add(cu);
  const sun = group(0.08, 0.23, -0.064);
  sun.add(cyl(0.022, 0.022, 0.006, 12, K.brass, 0, 0, 0, { r: [RIGHT, 0, 0] }));
  sun.add(cyl(0.015, 0.015, 0.003, 12, K.paper, 0, 0, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    sun.add(box(0.004, i % 2 ? 0.02 : 0.03, 0.003, K.brass, Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0, { r: [0, 0, a - RIGHT], noCast: true }));
  }
  g.add(sun);
  // the clocks on the table, each its own
  const COLS = ['#6f3a2a', '#2f6b4a', '#c8323f', '#27376b', '#e9b23a'];
  [0, 2, 1, 0, 2, 1].forEach((k, i) => {
    const c = clock(k, COLS[(i + seed) % COLS.length], -0.15 + i * 0.058, (Q() - 0.5) * 0.04, (Q() - 0.5) * 0.5);
    c.position.y = T + 0.005;
    g.add(c);
  });
  // the grandfather clock at the end, its pendulum live
  const gf = group(0.24, 0, -0.02);
  gf.add(box(0.07, 0.04, 0.05, '#6f3a2a', 0, 0.02, 0));
  gf.add(box(0.05, 0.2, 0.04, '#8e5632', 0, 0.14, 0));
  gf.add(box(0.064, 0.07, 0.05, '#6f3a2a', 0, 0.275, 0));
  gf.add(P(G.cyl(0.032, 0.032, 0.05, 10, Math.PI), '#6f3a2a', 0, 0.31, 0, { r: [0, RIGHT, RIGHT] }));
  gf.add(cyl(0.022, 0.022, 0.003, 12, K.paper, 0, 0.278, 0.026, { r: [RIGHT, 0, 0], noCast: true }));
  gf.add(box(0.03, 0.15, 0.003, '#dff4fb', 0, 0.15, 0.021, FLAT));
  const pend = live(group(0, 0.225, 0.024));
  pend.add(box(0.002, 0.1, 0.002, K.brassDark, 0, -0.05, 0, FLAT));
  pend.add(cyl(0.01, 0.01, 0.003, 10, K.brass, 0, -0.1, 0, { r: [RIGHT, 0, 0], noCast: true }));
  gf.add(pend);
  g.add(gf);
  // the clock man behind his table
  const man = group(-0.05, 0, -0.04);
  man.add(...personParts('#6f7d3a', { head: SKIN[1], hat: '#2a2530' }));
  man.add(box(0.034, 0.04, 0.004, '#f3e6cc', 0, 0.06, 0.03, FLAT));
  g.add(man);
  g.userData.tick = (env) => {
    pend.rotation.z = Math.sin(env.t * 3.2) * 0.25;
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * The junk man's heap: bistro chairs stacked high and askew with a birdcage on top, a dappled
 * rocking horse that rocks by itself, and a brass diving helmet on a sea chest.
 */
export function southJunkHeap({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 9);
  const chair = (y, turn, color) => {
    const c = group(-0.06, y, 0);
    c.rotation.set((Q() - 0.5) * 0.08, turn, (Q() - 0.5) * 0.08);
    c.add(cyl(0.04, 0.04, 0.008, 12, color, 0, 0.07, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78;
      c.add(P(bar([[Math.cos(a) * 0.034, 0.068, Math.sin(a) * 0.034], [Math.cos(a) * 0.042, 0, Math.sin(a) * 0.042]], 0.003, { sides: 4 }), color));
    }
    c.add(P(bar([[-0.034, 0.072, -0.02], [-0.04, 0.13, -0.03], [0, 0.145, -0.042], [0.04, 0.13, -0.03], [0.034, 0.072, -0.02]], 0.004, { sides: 4, seg: 12 }), color));
    return c;
  };
  ['#2f6b4a', '#c8323f', '#27376b', '#2f6b4a'].forEach((col, i) => g.add(chair(i * 0.03, i * 0.35, col)));
  // a birdcage on top
  const cage = group(-0.06, 0.2, 0);
  cage.add(cyl(0.028, 0.028, 0.006, 10, K.brass, 0, 0, 0));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    cage.add(P(bar([[Math.cos(a) * 0.027, 0, Math.sin(a) * 0.027], [Math.cos(a) * 0.02, 0.06, Math.sin(a) * 0.02], [0, 0.075, 0]], 0.0015, { sides: 3 }), K.brassDark, 0, 0, 0, FLAT));
  }
  cage.add(P(G.tor(0.008, 0.0018, 3, 8), K.brassDark, 0, 0.084, 0, { noCast: true }));
  cage.add(ball(0.009, '#ffcb47', 0, 0.026, 0, FLAT, 6, 4));
  g.add(cage);
  // the rocking horse
  const horse = live(group(0.12, 0, 0.06));
  horse.rotation.y = -0.4;
  for (const s of [-1, 1]) horse.add(P(bar([[-0.08, 0.016, s * 0.024], [-0.03, 0.002, s * 0.024], [0.03, 0.002, s * 0.024], [0.08, 0.016, s * 0.024]], 0.004, { sides: 4, seg: 10 }), '#c8323f'));
  for (const [x, s] of [[-0.035, -1], [-0.035, 1], [0.035, -1], [0.035, 1]]) horse.add(box(0.008, 0.06, 0.008, '#fffaf0', x, 0.035, s * 0.016));
  horse.add(P(G.sph(1, 10, 7), '#fffaf0', 0, 0.075, 0, { s: [0.06, 0.026, 0.024] }));
  horse.add(P(G.box(0.022, 0.05, 0.02), '#fffaf0', 0.05, 0.1, 0, { r: [0, 0, -0.5] }));
  horse.add(P(G.box(0.038, 0.02, 0.018), '#fffaf0', 0.07, 0.122, 0, { r: [0, 0, 0.25] }));
  horse.add(P(G.box(0.006, 0.05, 0.022), '#8e5632', 0.04, 0.112, 0, { r: [0, 0, -0.5] }));
  horse.add(P(G.cone(0.012, 0.05, 5), '#8e5632', -0.065, 0.065, 0, { r: [0, 0, -2.3] }));
  horse.add(box(0.03, 0.006, 0.05, '#c8323f', -0.005, 0.1, 0, FLAT));
  for (let i = 0; i < 5; i++) horse.add(ball(0.006, '#8a8fa0', -0.04 + Q() * 0.08, 0.075 + (Q() - 0.5) * 0.02, (Q() < 0.5 ? -1 : 1) * 0.024, FLAT, 5, 3));
  g.add(horse);
  // the sea chest and the diving helmet on it
  const chest = group(0.02, 0, -0.1);
  chest.rotation.y = 0.2;
  chest.add(box(0.1, 0.05, 0.06, '#5a6b8a', 0, 0.025, 0));
  chest.add(P(G.cyl(0.03, 0.03, 0.1, 10, Math.PI), '#4a5a78', 0, 0.05, 0, { r: [0, 0, RIGHT] }));
  for (const x of [-0.03, 0.03]) chest.add(box(0.008, 0.082, 0.062, K.brassDark, x, 0.041, 0, { noCast: true }));
  const helm = group(0, 0.08, 0);
  helm.add(ball(0.038, K.brass, 0, 0.04, 0, null, 12, 8));
  helm.add(cyl(0.032, 0.042, 0.014, 12, K.brassDark, 0, 0.007, 0));
  helm.add(cyl(0.016, 0.016, 0.008, 10, '#9fdff0', 0, 0.04, 0.034, { r: [RIGHT, 0, 0], noCast: true }));
  helm.add(P(G.tor(0.016, 0.003, 4, 12), K.brassDark, 0, 0.04, 0.036, { noCast: true }));
  for (const s of [-1, 1]) helm.add(cyl(0.01, 0.01, 0.006, 8, '#9fdff0', s * 0.035, 0.044, 0, { r: [0, 0, RIGHT], noCast: true }));
  chest.add(helm);
  g.add(chest);
  g.userData.tick = (env) => {
    horse.rotation.z = Math.sin(env.t * 1.6 + seed) * 0.08;
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * Haggling over a lamp: the seller in her apron waves her hand at the price, the buyer clutches a
 * fringed lamp and shakes his head; at their feet a wicker basket of wool where a ginger cat
 * sleeps, one ball of wool unrolled across the ground.
 */
export function southHaggle({ seed = 0 } = {}) {
  const g = group();
  const seller = group(-0.06, 0, 0);
  seller.rotation.y = RIGHT;
  seller.add(...personParts('#7a5cc9', { head: SKIN[2] }));
  seller.add(box(0.03, 0.06, 0.004, '#fffaf0', 0, 0.045, 0.026, FLAT));
  const sArm = live(group(0.024, 0.085, 0));
  sArm.add(box(0.01, 0.05, 0.01, '#7a5cc9', 0, 0.025, 0));
  sArm.add(ball(0.008, SKIN[2], 0, 0.054, 0, FLAT, 6, 4));
  seller.add(sArm);
  g.add(seller);
  const buyer = group(0.08, 0, 0);
  buyer.rotation.y = -RIGHT;
  const body = live(group(0, 0, 0));
  body.add(...personParts('#c97a3a', { head: SKIN[0], hat: '#6b7a8f' }));
  buyer.add(body);
  const lamp = group(0, 0.08, 0.035);
  lamp.add(P(turned([[0, 0], [0.012, 0], [0.006, 0.01], [0.004, 0.05], [0, 0.05]], 8), K.brass));
  lamp.add(P(G.cyl(0.018, 0.03, 0.03, 10), '#ff8fb0', 0, 0.062, 0));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    lamp.add(box(0.003, 0.012, 0.003, '#ffcb47', Math.cos(a) * 0.03, 0.042, Math.sin(a) * 0.03, FLAT));
  }
  buyer.add(lamp);
  g.add(buyer);
  // the basket of wool and its cat
  const bk = group(0.01, 0, 0.09);
  bk.add(P(turned([[0, 0], [0.04, 0], [0.046, 0.03], [0.044, 0.034], [0, 0.034]], 12), '#c9925e'));
  for (const y of [0.01, 0.02]) bk.add(P(G.tor(0.044, 0.003, 3, 14), '#a8713f', 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const WOOL = ['#ff8fb0', '#5a92f0', '#ffcb47', '#2fb8a8'];
  [[-0.02, -0.015], [0.022, -0.02], [0.025, 0.018]].forEach(([x, z], i) => bk.add(ball(0.014, WOOL[(i + seed) % 4], x, 0.036, z, null, 8, 6)));
  const cat = live(group(-0.012, 0.036, 0.012));
  cat.add(P(G.sph(1, 10, 7), '#f08a3c', 0, 0.01, 0, { s: [0.026, 0.014, 0.022] }));
  cat.add(ball(0.012, '#f08a3c', -0.022, 0.016, 0.008, null, 8, 6));
  for (const s of [-1, 1]) cat.add(P(G.cone(0.005, 0.009, 4), '#f08a3c', -0.026, 0.03, 0.008 + s * 0.006));
  cat.add(P(bar([[0.022, 0.006, 0], [0.026, 0.006, 0.02], [0.006, 0.006, 0.03], [-0.014, 0.008, 0.026]], 0.0035, { sides: 4, seg: 10 }), '#d96f2a'));
  for (let i = 0; i < 3; i++) cat.add(box(0.003, 0.002, 0.03, '#d96f2a', -0.006 + i * 0.01, 0.023, 0, FLAT));
  bk.add(cat);
  g.add(bk);
  // the runaway ball of wool and its thread
  g.add(ball(0.014, WOOL[(seed + 3) % 4], 0.14, 0.014, 0.15, null, 8, 6));
  g.add(P(bar([[0.04, 0.034, 0.1], [0.06, 0.002, 0.13], [0.1, 0.002, 0.12], [0.13, 0.004, 0.15]], 0.0018, { sides: 3, seg: 14 }), WOOL[(seed + 3) % 4], 0, 0, 0, FLAT));
  g.userData.tick = (env) => {
    const t = env.t;
    sArm.rotation.x = -0.6 - Math.max(0, Math.sin(t * 2.4)) * 0.6;
    body.rotation.y = Math.sin(t * 5) * 0.15 * Math.max(0, Math.sin(t * 0.9));
    cat.scale.y = 1 + Math.sin(t * 1.4) * 0.06;
  };
  g.userData.tick(STILL);
  return g;
}
