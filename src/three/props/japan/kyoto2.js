// Kyoto: the White Castle, the Deer of Nara, Tea and Sweets (faces B F D). Kinds start with kz.
// Props are built the way docs/modelling.md says; docs/japan.md is the plan and the faces module
// is tools/city/japan_faces/kz.py.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z. The little scenes are written in their face's own coordinates (placed at the face centre).
// Water (the moat) lies 0.08 below the land.
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, turned, bar, ridgeRoof, pierced, squareDome, polySlab } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, lerp, STILL, cycle,
  along, pathLength, burst, burstPose, dice,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const WY = -0.076;
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);

/** Kyoto's colours (B, F, D). */
const K = {
  // the castle: white plaster, blue-grey tiles, warm grey stone
  plaster: '#fffbf3', plasterShade: '#ebe3d4', tile: '#5f6f8f', tileDark: '#48577a', tileLight: '#7d8db0',
  stone: '#c9c0b0', stoneDark: '#a99f8e', stoneLight: '#e0d8c9', window: '#2c2a38',
  wood: '#6e4630', woodDark: '#4b2e21', woodLight: '#a8744a', iron: '#3a3542',
  // Nara: unpainted timber, charcoal tiles, bronze
  hall: '#7a4b33', hallDark: '#57331f', hallPlaster: '#f6ecd8', hallTile: '#5d6782', hallTileDark: '#474f68',
  bronze: '#6f7656', bronzeDark: '#525a40', bronzeLight: '#8f9670',
  deer: '#c0834c', deerDark: '#9a6233', deerLight: '#f3e6cf', nose: '#2b2430',
  lawn: '#7fcf62', moss: '#5fb85a', gravel: '#e9dfcc',
  // tea: lacquer, glaze, sweets
  lacquer: '#2a2228', lacquerRed: '#b8282c', tatami: '#d8d88f', heri: '#2f3b4f',
  matcha: '#8cc63f', matchaFoam: '#b5dc6a', bamboo: '#e8cf8e', bambooDark: '#c9a95f',
  ink: '#2a2630', red: '#e2392f', verm: '#e8502f', pink: '#ff9fbf', blossom: '#ffc2d6', white: '#fffaf2',
  gold: '#ffc93c', navy: '#2c3d6e', blue: '#3a6fd8', yellow: '#ffd23f', green: '#3fae5a',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.6);
const ember = () => glow('#ff7a3c', '#ff4a1c', 0.9);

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

function shell(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A Japanese roof standing on y = 0 (its eave line; the underside is `t` lower): `w` by `d` at
 * the eaves, `h` high, a ridge `2 * ridge` long along X (0 makes a pyramid). The slopes are
 * hollow (steep at the top, flat at the eaves) and the corners sweep up by `lift` and out by
 * `flare`. It is a shell `t` thick, so the inside of a hall stays open. `vmax` under 1 stops the
 * slopes part way up: a skirt roof round a wall.
 */
function jroof(w, d, h, { ridge = 0, lift = 0.03, t = 0.01, flare = 0.012, vmax = 1, N = 4, M = 4, under = N } = {}) {
  return geo(`kzRoof|${mm(w)}|${mm(d)}|${mm(h)}|${mm(ridge)}|${mm(lift)}|${mm(t)}|${mm(flare)}|${vmax}|${N}|${M}|${under}`, () => {
    const a = w / 2;
    const b = d / 2;
    const rx = Math.min(ridge, a - 0.001);
    const sides = [
      [[-a, b], [a, b], [-rx, 0], [rx, 0]],
      [[a, b], [a, -b], [rx, 0], [rx, 0]],
      [[a, -b], [-a, -b], [rx, 0], [-rx, 0]],
      [[-a, -b], [-a, b], [-rx, 0], [-rx, 0]],
    ];
    const pt = (s, u, v, under = 0) => {
      const [e0, e1, t0, t1] = s;
      const ex = e0[0] + (e1[0] - e0[0]) * u;
      const ez = e0[1] + (e1[1] - e0[1]) * u;
      const tx = t0[0] + (t1[0] - t0[0]) * u;
      const tz = t0[1] + (t1[1] - t0[1]) * u;
      const c = Math.abs(2 * u - 1) ** 3;
      const k = (1 - v) ** 2;
      const len = Math.hypot(ex, ez) || 1;
      return [
        ex + (tx - ex) * v + (ex / len) * flare * c * k,
        h * (0.35 * v + 0.65 * v * v) + lift * c * k - under * t,
        ez + (tz - ez) * v + (ez / len) * flare * c * k,
      ];
    };
    const pos = [];
    const tri = (p, q, r) => pos.push(...p, ...q, ...r);
    for (const s of sides) {
      for (let i = 0; i < M; i++) {
        const u0 = i / M;
        const u1 = (i + 1) / M;
        for (let j = 0; j < N; j++) {
          const v0 = (j / N) * vmax;
          const v1 = ((j + 1) / N) * vmax;
          tri(pt(s, u0, v0), pt(s, u1, v0), pt(s, u1, v1));
          tri(pt(s, u0, v0), pt(s, u1, v1), pt(s, u0, v1));
          if (j >= under) continue;
          tri(pt(s, u0, v0, 1), pt(s, u1, v1, 1), pt(s, u1, v0, 1));
          tri(pt(s, u0, v0, 1), pt(s, u0, v1, 1), pt(s, u1, v1, 1));
        }
        tri(pt(s, u0, 0, 1), pt(s, u1, 0, 1), pt(s, u1, 0));
        tri(pt(s, u0, 0, 1), pt(s, u1, 0), pt(s, u0, 0));
      }
    }
    return shell(pos);
  });
}

/** Height of a jroof's slope above its eave line at fraction v of the way up (no corner lift). */
const roofAt = (h, v) => h * (0.35 * v + 0.65 * v * v);

/**
 * A pierced wall skin with no back and no underside: those face the dark core of a storey and
 * the floor, and are never seen. The openings keep their reveals.
 */
function skin(w, h, t, holes) {
  return geo(`kzSkin|${w}|${h}|${t}|${JSON.stringify(holes)}`, () => {
    const src = pierced(w, h, t, holes);
    const g = src.index ? src.toNonIndexed() : src;
    const pos = g.attributes.position.array;
    const nor = g.attributes.normal.array;
    const keep = [];
    for (let i = 0; i < pos.length; i += 9) {
      const nz = nor[i + 2] + nor[i + 5] + nor[i + 8];
      const ny = nor[i + 1] + nor[i + 4] + nor[i + 7];
      if (nz < -2.7 || ny < -2.7) continue;
      for (let j = 0; j < 9; j++) keep.push(pos[i + j]);
    }
    return shell(keep);
  });
}

/**
 * A storey: a dark core and four wall skins with real openings. `holesW` are the openings of the
 * two long fronts (along X), `holesD` of the two ends.
 */
function storey(w, d, h, wall, dark, holesW = [], holesD = [], t = 0.008, y = 0, x = 0, z = 0) {
  const parts = [box(w - 2 * t - 0.002, h - 0.002, d - 2 * t - 0.002, dark, x, y + h / 2, z)];
  for (let k = 0; k < 4; k++) {
    const a = k * RIGHT;
    const long = k % 2 === 0;
    const along = long ? w : d - 2 * t;
    const half = long ? d / 2 : w / 2;
    parts.push(P(skin(mm(along), mm(h), t, long ? holesW : holesD), wall, x + Math.sin(a) * (half - t), y, z + Math.cos(a) * (half - t), { r: [0, a, 0] }));
  }
  return parts;
}

/** `n` windows `ww` x `wh` spread across a wall `w` wide, their feet at y. */
function windows(w, n, y, ww, wh, kind = 0) {
  const out = [];
  for (let i = 0; i < n; i++) out.push([mm((i - (n - 1) / 2) * (w / n)), mm(y), mm(ww), mm(wh), kind]);
  return out;
}

/**
 * A triangular gable on a roof slope (chidori-hafu), its face toward +z of its own frame: a dark
 * tiled cap, the white face inside it, a gilded boss at the top.
 */
function gable(gw, gh, gd, wall, roof, x, y, z, ry = 0) {
  const g = group(x, y, z);
  g.rotation.y = ry;
  g.add(P(ridgeRoof(mm(gw), mm(gd), mm(gh)), roof, 0, 0, 0));
  g.add(P(ridgeRoof(mm(gw * 0.78), mm(gd + 0.008), mm(gh * 0.78)), wall, 0, 0, 0));
  g.add(ball(gw * 0.06, gold(), 0, gh * 0.62, gd / 2 + 0.006, FLAT, 5, 3));
  return g;
}

/** A curved gable (kara-hafu): an arched barge over a white arched face, toward +z. */
function curvedGable(gw, gh, wall, roof, x, y, z, ry = 0) {
  const g = group(x, y, z);
  g.rotation.y = ry;
  const pts = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const s = Math.sin(u * Math.PI);
    const yy = gh * (0.25 * s + 0.75 * s ** 3);
    pts.push([mm((u - 0.5) * gw), mm(yy), 0]);
  }
  g.add(P(bar(pts, mm(gw * 0.07), { sides: 5, seg: 16 }), roof, 0, 0, 0));
  const crown = pts.slice(1, -1).reverse().map(([px, py]) => [mm(px * 0.86), mm(Math.max(0.003, py * 0.86))]);
  g.add(P(pierced(mm(gw * 0.86), 0.002, 0.01, [], crown), wall, 0, 0, -0.012));
  // the bonnet roof behind the barge
  g.add(P(G.cyl(0.5, 0.5, 1, 10, Math.PI), roof, 0, 0, -gw * 0.18, { r: [RIGHT, -RIGHT, 0], s: [gh * 0.95, gw * 0.36, gw * 0.5] }));
  g.add(ball(gw * 0.05, gold(), 0, gh * 0.78, 0.006, FLAT, 5, 3));
  return g;
}

/** A gilded roof fish (shachihoko) standing on its head, tail curled up, facing +x * side. */
function shachi(x, y, z, s = 1, side = 1) {
  const g = group(x, y, z);
  g.scale.set(side * s, s, s);
  const m = gold();
  g.add(P(G.sph(1, 5, 4), m, 0, 0.018, 0, { s: [0.011, 0.02, 0.009], r: [0, 0, -0.35] }));
  g.add(ball(0.009, m, 0.004, 0.006, 0, null, 5, 3));
  g.add(P(G.cone(0.008, 0.02, 5), m, -0.008, 0.042, 0, { r: [0, 0, 0.9] }));
  g.add(P(G.box(0.014, 0.004, 0.012), m, -0.016, 0.05, 0, { r: [0, 0, 0.5] }));
  g.add(P(G.box(0.012, 0.003, 0.016), m, 0.006, 0.02, 0, { r: [0.4, 0, -0.5], noCast: true }));
  return g;
}

/** A battered stone base (ishigaki) `w` x `d`, `h` high, its sides swept in like a fan. */
function stoneBase(w, d, h, color, light, x = 0, y = 0, z = 0) {
  const parts = [P(squareDome(mm(w), mm(d), [[1, 0], [0.955, h * 0.4], [0.925, h * 0.7], [0.91, h], [0, h]].map(([r, yy]) => [r, mm(yy)])), color, x, y, z)];
  // The corner stones, long and short in turn, a little proud of the face.
  const reach = (yy) => (yy < h * 0.4 ? 1 - 0.045 * (yy / (h * 0.4)) : yy < h * 0.7 ? 0.955 - 0.03 * ((yy - h * 0.4) / (h * 0.3)) : 0.925 - 0.015 * ((yy - h * 0.7) / (h * 0.3)));
  const rows = Math.max(3, Math.round(h / 0.035));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < rows; i++) {
        const yy = (i + 0.5) * (h / rows);
        const r = reach(yy);
        const cx = sx * (w / 2) * r;
        const cz = sz * (d / 2) * r;
        const longX = i % 2 === 0;
        const lw = Math.min(0.05, w * 0.14);
        parts.push(box(longX ? lw : 0.022, (h / rows) * 0.86, longX ? 0.022 : lw, light, x + cx - sx * (longX ? lw / 2 - 0.009 : 0.002), y + yy, z + cz - sz * (longX ? 0.002 : lw / 2 - 0.009), FLAT));
      }
    }
  }
  return parts;
}

// ================================================================ B: the White Castle

/** The tiers of the great keep: wall w, d, h; roof w, d, rise, ridge; what dresses the roof. */
const KEEP = [
  [0.36, 0.29, 0.13, 0.5, 0.42, 0.09, 0.07, 'gables'],
  [0.3, 0.24, 0.12, 0.43, 0.36, 0.085, 0.06, 'curved'],
  [0.25, 0.2, 0.11, 0.36, 0.3, 0.08, 0.05, 'pair'],
  [0.2, 0.16, 0.105, 0.3, 0.25, 0.075, 0.04, 'none'],
  [0.16, 0.125, 0.11, 0.27, 0.22, 0.12, 0.045, 'top'],
];
const KEEP_AT = [0.08, -0.06];
const BAILEY = 0.06;
const KEEP_BASE = 0.18;

/** A tower of tiers (a keep or a corner turret): parts in its own frame, its foot at y0. */
function tiers(list, y0, { holes = 3, fish = true } = {}) {
  const parts = [];
  let y = y0;
  list.forEach(([w, d, h, rw, rd, rh, ridge, dress], i) => {
    const top = i === list.length - 1;
    const nW = Math.max(2, Math.round(w / 0.065));
    const nD = Math.max(2, Math.round(d / 0.075));
    const wh = h * 0.32;
    const holesW = windows(w, nW, h * 0.42, 0.022, wh);
    const holesD = windows(d - 0.016, nD, h * 0.42, 0.022, wh);
    if (holes && i === 0) {
      // Gun ports low on the first storey, square and round in turn, between the windows.
      for (let k = 0; k < nW - 1; k++) holesW.push([mm((k - (nW - 2) / 2) * (w / nW)), 0.02, 0.012, 0.012, k % 2 ? 2 : 0]);
    }
    parts.push(...storey(w, d, h, K.plaster, K.window, holesW, holesD, 0.008, y));
    // the band under the windows
    parts.push(box(w + 0.006, 0.006, d + 0.006, K.plasterShade, 0, y + h * 0.38, 0, FLAT));
    const roofY = y + h - 0.004;
    parts.push(P(jroof(mm(rw), mm(rd), mm(rh), { ridge: mm(ridge), lift: top ? 0.03 : 0.024, t: 0.009, flare: 0.014, N: top ? 4 : 3, under: 2 }), K.tile, 0, roofY + 0.009, 0));
    if (dress === 'gables') {
      // A big gable on each long side, a smaller one on each end.
      for (const s of [-1, 1]) {
        parts.push(gable(rw * 0.42, rh * 1.05, 0.12, K.plaster, K.tile, 0, roofY + roofAt(rh, 0.25), s * (rd / 2 - 0.09), s > 0 ? 0 : Math.PI));
        parts.push(gable(rd * 0.34, rh * 0.9, 0.1, K.plaster, K.tile, s * (rw / 2 - 0.08), roofY + roofAt(rh, 0.3), 0, s * RIGHT));
      }
    } else if (dress === 'curved') {
      for (const s of [-1, 1]) parts.push(curvedGable(rw * 0.3, rh * 0.9, K.plaster, K.tile, 0, roofY + roofAt(rh, 0.2), s * (rd / 2 - 0.05), s > 0 ? 0 : Math.PI));
    } else if (dress === 'pair') {
      for (const s of [-1, 1]) for (const sx of [-1, 1]) parts.push(gable(rw * 0.24, rh * 0.75, 0.08, K.plaster, K.tile, sx * rw * 0.18, roofY + roofAt(rh, 0.3), s * (rd / 2 - 0.07), s > 0 ? 0 : Math.PI));
    } else if (dress === 'top') {
      // The hip-and-gable top: gables at the ridge ends, the ridge, the golden fish.
      const gy = roofY + roofAt(rh, 0.58) + 0.009;
      for (const s of [-1, 1]) {
        const tri = pierced(mm(rd * 0.42), 0.002, 0.008, [], [[0, mm(rh * 0.42)]]);
        parts.push(P(tri, K.plaster, s * (ridge + 0.012), gy, 0, { r: [0, s * RIGHT, 0] }));
        parts.push(ball(0.006, gold(), s * (ridge + 0.022), gy + rh * 0.22, 0, FLAT, 5, 3));
      }
      const ry = roofY + rh + 0.009;
      parts.push(box(ridge * 2 + 0.03, 0.014, 0.018, K.tileDark, 0, ry + 0.004, 0));
      if (fish) for (const s of [-1, 1]) parts.push(shachi(s * (ridge + 0.012), ry + 0.01, 0, 1.15, s));
    }
    y += h + 0.016;
  });
  return parts;
}

/** A plastered wall with a tiled cap along X (dobei), its gun ports right through. */
function dobei(length, x, z, ry, y = BAILEY) {
  const g = group(x, y, z);
  g.rotation.y = ry;
  const n = Math.max(2, Math.round(length / 0.1));
  const holes = [];
  for (let i = 0; i < n; i++) {
    const px = mm((i - (n - 1) / 2) * (length / n));
    holes.push(i % 3 === 1 ? [px, 0.02, 0.01, 0.01, 2] : [px, 0.018, 0.009, 0.012, 0]);
  }
  g.add(blk(length, 0.01, 0.022, K.stoneDark, 0, 0, 0));
  g.add(P(pierced(mm(length), 0.038, 0.016, holes), K.plaster, 0, 0.01, -0.008));
  g.add(P(ridgeRoof(0.03, mm(length + 0.01), 0.016), K.tile, 0, 0.048, 0, { r: [0, RIGHT, 0] }));
  g.add(box(length + 0.012, 0.004, 0.006, K.tileDark, 0, 0.064, 0, FLAT));
  return g;
}

/** A tall banner on a pole, white with a coloured crest; swings from its pole. */
function nobori(color, crest, x, z, y = BAILEY, k = 0) {
  const g = group(x, y, z);
  g.add(cyl(0.003, 0.003, 0.2, 4, K.woodDark, 0, 0, 0, FLAT));
  const cloth = live(group(0, 0.19, 0));
  cloth.add(box(0.032, 0.004, 0.004, K.woodDark, 0.016, 0.004, 0, FLAT));
  cloth.add(box(0.032, 0.13, 0.003, K.white, 0.017, -0.065, 0));
  cloth.add(box(0.032, 0.02, 0.0035, color, 0.017, -0.12, 0, FLAT));
  if (crest === 0) cloth.add(P(G.cyl(0.009, 0.009, 0.004, 10), color, 0.017, -0.05, 0, { r: [RIGHT, 0, 0], noCast: true }));
  else cloth.add(box(0.013, 0.013, 0.004, color, 0.017, -0.05, 0, { r: [0, 0, Math.PI / 4], noCast: true }));
  g.add(cloth);
  g.userData.flap = (t) => {
    cloth.rotation.y = Math.sin(t * 1.3 + k) * 0.5 - 0.2;
    cloth.rotation.z = Math.sin(t * 2.1 + k) * 0.03;
  };
  return g;
}

/** Where the scene's ninja can stand on the castle, in the castle's own frame (y on top). */
export const CASTLE_SPOTS = (() => {
  let y = BAILEY + KEEP_BASE;
  const out = {};
  KEEP.forEach(([, d, h, , rd, rh], i) => {
    const roofY = y + h - 0.004 + 0.009;
    // A ledge on the front slope, halfway between the wall and the eave.
    const v = 0.5 * ((rd / 2 - d / 2) / (rd / 2));
    out[`front${i}`] = [KEEP_AT[0], roofY + roofAt(rh, v), KEEP_AT[1] + rd / 2 - (rd / 2) * v];
    if (i === KEEP.length - 1) out.ridge = [KEEP_AT[0] + 0.0, roofY + rh + 0.009 + 0.011, KEEP_AT[1]];
    y += h + 0.016;
  });
  out.gate = [0, BAILEY + 0.165 + 0.06 + 0.012 + 0.006, 0.41];
  return out;
})();

/**
 * The White Castle: its island in the moat (the stone revetment rising out of the water), the
 * bailey walls with their gun ports, two corner turrets, the gate tower over the bridge, the
 * great keep of five tiers on its fan-sloped stone base with gables and golden fish, the small
 * keep joined to it, banners at the gate. Origin at the island's centre; the island is 1.0 x 0.9
 * and the gate faces +z.
 */
export function kzCastle() {
  const g = group();
  // ---- the island: stone out of the moat, the gravel of the bailey on top
  g.add(...stoneBase(1.04, 0.94, BAILEY + 0.085, K.stone, K.stoneLight, 0, -0.085, 0));
  g.add(blk(0.95, 0.004, 0.85, K.gravel, 0, BAILEY - 0.002, 0, FLAT));
  g.add(blk(0.12, 0.005, 0.3, '#ded2bb', 0, BAILEY - 0.001, 0.25, FLAT));
  // ---- the bailey walls, the gap for the gate
  g.add(dobei(0.9, 0, -0.41, 0));
  g.add(dobei(0.8, -0.455, 0, RIGHT));
  g.add(dobei(0.8, 0.455, 0, RIGHT));
  g.add(dobei(0.33, -0.285, 0.41, 0));
  g.add(dobei(0.33, 0.285, 0.41, 0));
  // ---- corner turrets
  const turret = [[0.15, 0.12, 0.08, 0.21, 0.18, 0.05, 0.04, 'none'], [0.1, 0.085, 0.065, 0.16, 0.14, 0.07, 0.03, 'top']];
  for (const [tx, tz, ry] of [[0.37, -0.32, 0], [-0.37, 0.3, Math.PI]]) {
    const t = group(tx, 0, tz);
    t.rotation.y = ry;
    t.add(...tiers(turret, BAILEY, { holes: 0, fish: false }));
    t.add(gable(0.08, 0.04, 0.06, K.plaster, K.tile, 0, BAILEY + 0.08, 0.06));
    g.add(t);
  }
  // ---- the gate tower: two posts, the doors swung open, the storey over them
  const gate = group(0, BAILEY, 0.41);
  for (const s of [-1, 1]) {
    gate.add(blk(0.03, 0.1, 0.05, K.stoneDark, s * 0.075, 0, 0));
    gate.add(blk(0.016, 0.1, 0.016, K.woodDark, s * 0.055, 0, 0.012));
    const leaf = group(s * 0.047, 0, -0.012);
    leaf.rotation.y = s * 1.35;
    leaf.add(blk(0.046, 0.085, 0.008, K.woodDark, -s * 0.023, 0, 0));
    for (const sy of [0.02, 0.042, 0.064]) leaf.add(box(0.046, 0.004, 0.01, K.iron, -s * 0.023, sy, 0, FLAT));
    gate.add(leaf);
  }
  gate.add(...storey(0.22, 0.09, 0.06, K.plaster, K.window, windows(0.22, 4, 0.02, 0.022, 0.022), [], 0.007, 0.1));
  gate.add(box(0.15, 0.016, 0.07, K.woodDark, 0, 0.093, 0));
  gate.add(P(jroof(0.3, 0.16, 0.06, { ridge: 0.08, lift: 0.02, t: 0.008, flare: 0.01, N: 3, under: 2 }), K.tile, 0, 0.165, 0));
  gate.add(box(0.19, 0.012, 0.014, K.tileDark, 0, 0.231, 0));
  for (const s of [-1, 1]) gate.add(shachi(s * 0.09, 0.236, 0, 0.7, s));
  g.add(gate);
  // ---- banners inside the gate
  const flags = [nobori(K.red, 0, -0.1, 0.33, BAILEY, 0), nobori(K.navy, 1, 0.1, 0.33, BAILEY, 2), nobori(K.red, 0, 0.17, 0.29, BAILEY, 4)];
  g.add(...flags);
  // ---- the small keep and the corridor to the great one
  const small = group(-0.3, 0, -0.2);
  small.add(...stoneBase(0.22, 0.2, 0.12, K.stone, K.stoneLight, 0, BAILEY, 0));
  small.add(...tiers([[0.16, 0.13, 0.1, 0.24, 0.2, 0.06, 0.04, 'none'], [0.12, 0.1, 0.09, 0.2, 0.17, 0.09, 0.035, 'top']], BAILEY + 0.12, { holes: 0 }));
  small.add(gable(0.1, 0.05, 0.07, K.plaster, K.tile, 0, BAILEY + 0.12 + 0.1 + 0.012, 0.07));
  g.add(small);
  g.add(...stoneBase(0.14, 0.1, 0.1, K.stone, K.stoneLight, -0.16, BAILEY, -0.14));
  g.add(...storey(0.15, 0.07, 0.06, K.plaster, K.window, windows(0.15, 3, 0.02, 0.02, 0.022), [], 0.007, BAILEY + 0.1, -0.16, -0.14));
  g.add(P(jroof(0.19, 0.12, 0.045, { ridge: 0.06, lift: 0.012, t: 0.007, N: 3, under: 2 }), K.tile, -0.16, BAILEY + 0.165, -0.14));
  // ---- the great keep
  const keep = group(KEEP_AT[0], 0, KEEP_AT[1]);
  keep.add(...stoneBase(0.46, 0.38, KEEP_BASE, K.stone, K.stoneLight, 0, BAILEY, 0));
  keep.add(...tiers(KEEP, BAILEY + KEEP_BASE));
  g.add(keep);
  // ---- a stone lantern and a covered well in the bailey
  g.add(cyl(0.012, 0.016, 0.03, 6, K.stoneDark, 0.3, BAILEY, 0.12));
  g.add(P(G.cyl(0.024, 0.024, 0.01, 6), K.stone, 0.3, BAILEY + 0.035, 0.12));
  g.add(blk(0.026, 0.02, 0.026, K.stone, 0.3, BAILEY + 0.04, 0.12));
  g.add(P(G.cone(0.03, 0.022, 6), K.stoneDark, 0.3, BAILEY + 0.071, 0.12));
  g.add(cyl(0.022, 0.022, 0.025, 8, K.stoneDark, -0.3, BAILEY, 0.13));
  g.add(cyl(0.017, 0.017, 0.004, 8, '#5aa9d6', -0.3, BAILEY + 0.023, 0.13, FLAT));
  for (const s of [-1, 1]) g.add(blk(0.004, 0.07, 0.004, K.wood, -0.3 + s * 0.022, BAILEY + 0.02, 0.13, FLAT));
  g.add(P(ridgeRoof(0.06, 0.05, 0.022), K.tile, -0.3, BAILEY + 0.09, 0.13, { r: [0, RIGHT, 0] }));
  g.userData.tick = (env) => flags.forEach((f) => f.userData.flap(env.t));
  g.userData.tick(STILL);
  return g;
}

/**
 * The castle bridge along Z, from the bank (+z end, at land level) up to the gate (-z end, at
 * the bailey's height): an arched timber deck on posts out of the water, vermilion railings with
 * gilded onion caps. `length` is the span.
 */
export function kzCastleBridge({ length = 0.3 } = {}) {
  const g = group();
  const L = length;
  const W = 0.1;
  const n = 8;
  const yAt = (u) => BAILEY * (1 - u) + Math.sin(u * Math.PI) * 0.025;
  // u = 0 at the gate (z = -L/2), 1 at the bank.
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    const z0 = -L / 2 + u0 * L;
    const z1 = -L / 2 + u1 * L;
    const deck = beam([0, yAt(u0) - 0.006, z0], [0, yAt(u1) - 0.006, z1], 0.012, i % 2 ? K.woodLight : '#b98352');
    deck.scale.x = W / 0.012;
    g.add(deck);
    const under = beam([0, yAt(u0) - 0.018, z0], [0, yAt(u1) - 0.018, z1], 0.012, K.woodDark, FLAT);
    under.scale.x = (W / 0.012) * 0.9;
    g.add(under);
  }
  // posts in the water, cross ties
  for (const u of [0.3, 0.55, 0.8]) {
    const z = -L / 2 + u * L;
    for (const s of [-1, 1]) g.add(blk(0.012, yAt(u) + 0.07, 0.012, K.woodDark, s * 0.035, -0.09, z));
    g.add(box(0.09, 0.008, 0.008, K.woodDark, 0, yAt(u) - 0.04, z, FLAT));
  }
  // railings with onion caps on the posts
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.004);
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push([x, mm(yAt(i / n) + 0.035), mm(-L / 2 + (i / n) * L)]);
    g.add(P(bar(pts, 0.004, { sides: 4 }), K.verm, 0, 0, 0, FLAT));
    const low = pts.map(([px, py, pz]) => [px, mm(py - 0.02), pz]);
    g.add(P(bar(low, 0.0025, { sides: 4 }), K.verm, 0, 0, 0, FLAT));
    for (let i = 0; i <= n; i += 2) {
      const u = i / n;
      const y = yAt(u);
      const z = -L / 2 + u * L;
      g.add(blk(0.008, 0.04, 0.008, K.verm, x, y - 0.004, z));
      if (i === 0 || i === n) g.add(P(turned([[0, 0], [0.008, 0.002], [0.009, 0.007], [0.005, 0.013], [0.001, 0.02], [0, 0.022]], 6), gold(), x, y + 0.036, z, FLAT));
    }
  }
  return g;
}

/**
 * Hanami: a blue sheet under the blossom with three friends on it, a stack of lacquer lunch
 * boxes, a bottle and cups, a basket of sweets on sticks, one of them up and dancing with a fan.
 */
export function kzHanami({ seed = 1 } = {}) {
  const g = group();
  // the sheet, a little rumpled
  g.add(blk(0.3, 0.004, 0.22, '#3d8fe0', 0, 0, 0, FLAT));
  g.add(P(G.box(0.08, 0.006, 0.05), '#3584d4', 0.11, 0.003, -0.08, { r: [0, 0.3, 0.06], noCast: true }));
  g.add(box(0.3, 0.005, 0.012, '#5aa5ec', 0, 0.004, 0.11, FLAT));
  // the lunch: a stack of red-and-black boxes, an open one full of colour
  g.add(blk(0.06, 0.016, 0.06, K.lacquerRed, -0.02, 0.004, 0.0));
  g.add(blk(0.062, 0.003, 0.062, K.lacquer, -0.02, 0.02, 0.0));
  g.add(blk(0.06, 0.016, 0.06, K.lacquerRed, -0.02, 0.023, 0.0));
  g.add(blk(0.06, 0.012, 0.06, K.lacquer, 0.05, 0.004, 0.03));
  const foods = ['#fff4d8', '#ffd23f', '#ff8fa8', '#5fbf5a', '#e8572f', '#fff4d8'];
  foods.forEach((c, i) => g.add(blk(0.018, 0.006, 0.018, c, 0.05 + ((i % 3) - 1) * 0.019, 0.013, 0.03 + (i < 3 ? -0.01 : 0.01), FLAT)));
  // a bottle and three little cups
  g.add(cyl(0.008, 0.012, 0.04, 6, '#f2f0e6', 0.09, 0.004, -0.03));
  g.add(cyl(0.004, 0.004, 0.012, 5, '#f2f0e6', 0.09, 0.044, -0.03, FLAT));
  for (const [cx, cz] of [[0.06, -0.05], [-0.07, 0.06], [0.0, 0.07]]) g.add(cyl(0.006, 0.005, 0.008, 6, K.white, cx, 0.004, cz, FLAT));
  // a basket of skewered sweets
  g.add(cyl(0.022, 0.018, 0.014, 8, K.bambooDark, -0.09, 0.004, -0.06));
  for (const [i, c] of ['#ff9fbf', '#fffaf0', '#8fd06a'].entries()) g.add(ball(0.006, c, -0.098 + i * 0.008, 0.026, -0.06, FLAT));
  // two sitting, one dancing
  const sitter = (body, head, x, z, ry) => {
    const s = group(x, 0.004, z);
    s.rotation.y = ry;
    s.add(P(G.sph(1, 6, 4), body, 0, 0.02, 0.01, { s: [0.032, 0.02, 0.04] }));
    s.add(P(G.cyl(0.018, 0.026, 0.06, 6), body, 0, 0.05, -0.006));
    s.add(ball(0.025, head, 0, 0.1, -0.006, null, 7, 5));
    s.add(ball(0.026, '#2a2630', 0, 0.108, -0.012, FLAT, 7, 4));
    return s;
  };
  g.add(sitter('#ff8a5c', SKIN[0], -0.1, 0.05, 0.6 + seed * 0.1));
  g.add(sitter('#7ac06a', SKIN[1], 0.1, 0.06, -0.7));
  const dancer = live(group(0.02, 0.004, -0.07));
  dancer.add(fuse('kzDancer', () => [...personParts('#ffd23f', { head: SKIN[0] }), ball(0.032, '#2a2630', 0, 0.13, -0.006, FLAT, 7, 4), box(0.07, 0.012, 0.012, '#e8572f', 0, 0.152, 0, FLAT)]));
  const arm = live(group(0.024, 0.09, 0));
  arm.add(box(0.008, 0.045, 0.008, '#ffd23f', 0, 0.022, 0, FLAT));
  arm.add(P(G.cyl(0.026, 0.026, 0.003, 8, Math.PI), '#ff5a7a', 0, 0.05, 0, { r: [RIGHT, 0, 0], noCast: true }));
  dancer.add(arm);
  g.add(dancer);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed;
    dancer.position.y = 0.004 + Math.abs(Math.sin(t * 3)) * 0.012;
    dancer.rotation.y = Math.sin(t * 1.5) * 0.9;
    arm.rotation.z = -0.5 + Math.sin(t * 3) * 0.6;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The archery range by the moat, along its Z: an archer in a dark skirt drawing a long bow at
 * the back (-z), a sand bank with a ringed target at the front with two arrows in it, a little
 * roof over the archer.
 */
export function kzArchery({ length = 0.5 } = {}) {
  const g = group();
  const back = -length / 2;
  const front = length / 2;
  // the shooting hall: a wooden floor and a light roof
  g.add(blk(0.16, 0.014, 0.12, K.woodLight, 0, 0, back + 0.04));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(blk(0.008, 0.1, 0.008, K.wood, sx * 0.07, 0.014, back + 0.04 + sz * 0.05, FLAT));
  g.add(P(jroof(0.2, 0.15, 0.04, { ridge: 0.05, lift: 0.01, t: 0.006, N: 3 }), K.tile, 0, 0.12, back + 0.04));
  // a sand bank and the target
  g.add(blk(0.18, 0.06, 0.05, '#d8c49c', 0, 0, front - 0.02));
  g.add(P(ridgeRoof(0.06, 0.2, 0.03), K.tile, 0, 0.06, front - 0.02, { r: [0, RIGHT, 0] }));
  const rings = [[0.03, K.ink], [0.024, K.white], [0.018, K.ink], [0.012, K.white], [0.006, K.red]];
  rings.forEach(([r, c], i) => g.add(P(G.cyl(r, r, 0.004, 14), c, 0, 0.035, front - 0.047 - i * 0.0015, { r: [RIGHT, 0, 0], noCast: true })));
  for (const [ax, ay] of [[0.004, 0.038], [-0.012, 0.028]]) {
    g.add(box(0.002, 0.002, 0.05, K.woodLight, ax, ay, front - 0.075, FLAT));
    g.add(box(0.008, 0.006, 0.002, K.white, ax, ay, front - 0.098, FLAT));
  }
  // the archer: white top, dark skirt, the bow taller than she is, drawn
  const archer = group(0.02, 0.014, back + 0.05);
  archer.add(P(G.cyl(0.022, 0.034, 0.06, 6), K.navy, 0, 0.03, 0));
  archer.add(P(G.cyl(0.018, 0.022, 0.04, 6), K.white, 0, 0.08, 0));
  archer.add(ball(0.026, SKIN[0], 0, 0.122, 0, null, 7, 5));
  archer.add(ball(0.027, '#2a2630', 0, 0.13, -0.006, FLAT, 7, 4));
  archer.add(box(0.06, 0.008, 0.008, K.white, -0.015, 0.11, 0.02, { r: [0, 0.6, 0], noCast: true }));
  const bowPts = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    bowPts.push([mm(-0.03 - Math.sin(u * Math.PI) * 0.025), mm(0.01 + u * 0.22), 0.04]);
  }
  archer.add(P(bar(bowPts, 0.0025, { sides: 4 }), K.woodDark, 0, 0, 0, FLAT));
  archer.add(beam([-0.03, 0.01, 0.04], [0.0, 0.11, 0.01], 0.0015, K.white, FLAT));
  archer.add(beam([-0.03, 0.23, 0.04], [0.0, 0.11, 0.01], 0.0015, K.white, FLAT));
  archer.add(box(0.002, 0.002, 0.09, K.woodLight, -0.02, 0.11, 0.04, FLAT));
  g.add(archer);
  return g;
}

// ---------------------------------------------------------------- the castle's little scene

/** A ninja, as parts: dark blue all over, a slit for the eyes, a red sash, a sword on his back. */
function ninjaParts() {
  return [
    P(G.cyl(0.018, 0.026, 0.09, 6), '#2a2e4a', 0, 0.045, 0),
    box(0.054, 0.01, 0.05, '#d8352f', 0, 0.06, 0, FLAT),
    ball(0.029, '#2a2e4a', 0, 0.12, 0, null, 7, 5),
    box(0.034, 0.008, 0.012, SKIN[0], 0, 0.124, 0.022, FLAT),
    box(0.006, 0.004, 0.004, K.ink, -0.007, 0.124, 0.029, FLAT),
    box(0.006, 0.004, 0.004, K.ink, 0.007, 0.124, 0.029, FLAT),
    box(0.008, 0.012, 0.03, '#d8352f', 0, 0.13, -0.032, { r: [0.5, 0, 0], noCast: true }),
    beam([-0.026, 0.05, -0.026], [0.03, 0.15, -0.024], 0.006, K.ink, FLAT),
    box(0.016, 0.004, 0.006, K.gold, 0.012, 0.115, -0.025, FLAT),
  ];
}

/** The castle's guide in red armour: plated skirt, shoulder guards, a horned helmet with a gold crescent. */
function samuraiParts() {
  return [
    P(G.cyl(0.02, 0.032, 0.09, 6), '#c42a2a', 0, 0.045, 0),
    P(G.cyl(0.034, 0.036, 0.03, 6), K.ink, 0, 0.03, 0),
    ...[-1, 1].map((s) => box(0.016, 0.03, 0.034, '#c42a2a', s * 0.028, 0.085, 0, { r: [0, 0, s * 0.3] })),
    box(0.044, 0.006, 0.04, K.gold, 0, 0.065, 0, FLAT),
    ball(0.027, SKIN[1], 0, 0.122, 0, null, 7, 5),
    P(G.dome(0.031, 7, 3), K.ink, 0, 0.13, -0.002),
    box(0.07, 0.006, 0.05, K.ink, 0, 0.128, -0.006, FLAT),
    P(bar([[-0.024, 0.15, 0.02], [-0.03, 0.18, 0.024], [-0.018, 0.2, 0.02]], 0.003, { sides: 3 }), gold(), 0, 0, 0, FLAT),
    P(bar([[0.024, 0.15, 0.02], [0.03, 0.18, 0.024], [0.018, 0.2, 0.02]], 0.003, { sides: 3 }), gold(), 0, 0, 0, FLAT),
    beam([0.032, 0.0, 0.01], [0.032, 0.22, 0.01], 0.004, K.woodDark, FLAT),
    P(G.cone(0.006, 0.026, 4), '#e8ecf4', 0.032, 0.233, 0.01, FLAT),
  ];
}

/** A visitor as parts: a shirt, a sun hat or none, a camera at the chest. */
function visitorParts(shirt, head, hat) {
  const p = personParts(shirt, { head });
  if (hat) p.push(cyl(0.04, 0.04, 0.004, 10, hat, 0, 0.146, 0, FLAT), cyl(0.024, 0.026, 0.016, 8, hat, 0, 0.15, 0));
  p.push(box(0.022, 0.016, 0.012, K.ink, 0, 0.1, 0.03, FLAT));
  return p;
}

/**
 * The White Castle, the little scene (stand it at the face centre; the castle stands at
 * (0, -0.21)). A puff of smoke on the gate roof, and a ninja is there; he leaps from corner to
 * corner up the keep, five tiers, and strikes a pose on the ridge between the golden fish. The
 * armoured guide on the bank points up, the visitors take pictures. Another puff: he is gone, and
 * is standing behind the guide, who jumps round; the ninja bows, and vanishes again. Then, now
 * and again, a second ninja walks the moat on floating shoes, and the first peeks over the ridge.
 */
export function kzNinjaScene() {
  const g = group();
  const CZ = -0.21;
  // ---- the people on the bank
  const samurai = ghost(fuse('kzSamurai', samuraiParts));
  const S_AT = [0.12, 0.62];
  g.add(samurai);
  const point = live(group(-0.022, 0.09, 0));
  point.add(box(0.008, 0.048, 0.008, '#c42a2a', 0, 0.024, 0, FLAT));
  point.add(ball(0.006, SKIN[1], 0, 0.05, 0, FLAT));
  samurai.add(point);
  const fans = [
    [visitorParts('#ff8fb0', SKIN[0], '#fff2a8'), -0.07, 0.72, 0.3],
    [visitorParts('#3fa6d9', SKIN[2], null), 0.2, 0.78, -0.4],
  ].map(([parts, x, z, ry], i) => {
    const v = ghost(fuse(`kzFan${i}`, () => parts));
    v.position.set(x, 0, z);
    v.rotation.y = Math.PI + ry;
    const flash = live(box(0.012, 0.012, 0.004, glow('#ffffff', '#ffffff', 1.2), 0, 0.104, 0.038, FLAT));
    v.add(flash);
    g.add(v);
    return { v, flash, x, z, ry, i };
  });
  // ---- the ninja, and his friend on the moat
  const ninja = ghost(fuse('kzNinja', ninjaParts));
  ninja.scale.setScalar(0.62);
  ninja.rotation.order = 'YXZ';
  g.add(ninja);
  const arms = live(group(0, 0.09, 0));
  for (const s of [-1, 1]) arms.add(box(0.044, 0.008, 0.008, '#2a2e4a', s * 0.03, 0, 0, { r: [0, 0, s * 0.5], noCast: true }));
  ninja.add(arms);
  const walker = ghost(fuse('kzNinjaWalker', () => [
    ...ninjaParts(),
    ...[-1, 1].map((s) => P(G.cyl(0.03, 0.03, 0.008, 10), K.woodLight, s * 0.03, 0.0, 0, { noCast: true })),
    beam([0.05, -0.04, 0.02], [0.03, 0.17, 0.0], 0.004, K.woodLight, FLAT),
  ]));
  walker.scale.setScalar(0.62);
  g.add(walker);
  const puffs = [0, 1, 2].map((i) => {
    const b = burst(`kzPuff${i}`, ['#f4f2f8', '#d9d6e6', '#ffffff', '#e6e2f0', '#f4f2f8', '#c9c5d8', '#ffffff'], 0.5);
    g.add(b);
    return b;
  });
  span(g, [[-0.4, 1.2, -0.6], [0.7, 0.1, 0.85], [0.7, -0.1, -0.7]]);

  // The keep's tiers, and the corner tips the ninja leaps to (in the face's frame).
  const floors = [];
  {
    let y = BAILEY + KEEP_BASE;
    for (const t of KEEP) {
      floors.push(y);
      y += t[2] + 0.016;
    }
  }
  const tip = (i, sx) => {
    const [, , h, rw, rd] = KEEP[i];
    const lift = i === KEEP.length - 1 ? 0.03 : 0.024;
    const len = Math.hypot(rw / 2, rd / 2);
    const fl = 0.014;
    return [KEEP_AT[0] + sx * (rw / 2 + (rw / 2 / len) * fl) - sx * 0.006, floors[i] + h - 0.004 + 0.009 + lift + 0.002, CZ + KEEP_AT[1] + rd / 2 + (rd / 2 / len) * fl - 0.006];
  };
  const top = KEEP[KEEP.length - 1];
  const RIDGE = [KEEP_AT[0], floors[4] + top[2] - 0.004 + 0.009 + top[5] + 0.009 + 0.011, CZ + KEEP_AT[1]];
  const GATE = [0, BAILEY + 0.237, CZ + 0.41];
  const hops = [GATE, tip(0, 1), tip(1, -1), tip(2, 1), tip(3, -1), RIDGE];
  const HOP0 = 0.9;
  const HOP = 0.62;
  const REST = 0.22;
  const hopStart = (k) => HOP0 + k * (HOP + REST);
  const LANDED = hopStart(hops.length - 1);
  const VANISH = 6.4;
  const BEHIND = [S_AT[0] + 0.01, S_AT[1] + 0.1];
  const BACK = 6.8;
  const GONE = 9.2;
  const at = { x: 0, y: 0, z: 0 };
  const hopAt = (k, u) => {
    const a = hops[k];
    const b = hops[k + 1];
    // Out round the front of the keep: the path bows toward +z and up.
    const bow = Math.sin(u * Math.PI);
    at.x = lerp(a[0], b[0], u);
    at.z = lerp(a[2], b[2], u) + bow * 0.05;
    at.y = lerp(a[1], b[1], u) + bow * (0.07 + Math.abs(b[1] - a[1]) * 0.4);
    return at;
  };

  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    // ---- the ninja
    let shown = s >= 0.3 && s < VANISH;
    ninja.rotation.set(0, 0, 0);
    arms.rotation.set(0, 0, 0);
    arms.position.y = 0.09;
    if (shown) {
      if (s < HOP0) {
        ninja.position.set(GATE[0], GATE[1], GATE[2]);
        ninja.rotation.y = Math.PI * 0.8;
      } else if (s < LANDED) {
        const k = Math.min(hops.length - 2, Math.floor((s - HOP0) / (HOP + REST)));
        const u = clamp01((s - hopStart(k)) / HOP);
        hopAt(k, u);
        ninja.position.set(at.x, at.y, at.z);
        const a = hops[k];
        const b = hops[k + 1];
        ninja.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
        // tuck in the air, face out on landing
        ninja.rotation.x = Math.sin(u * Math.PI) * 0.6;
        if (u >= 1) ninja.rotation.y = Math.PI * (k % 2 ? 0.15 : -0.15);
      } else {
        ninja.position.set(RIDGE[0], RIDGE[1], RIDGE[2]);
        const k = s - LANDED;
        ninja.rotation.y = Math.sin(k * 1.6) * 0.3;
        arms.rotation.z = smooth(k / 0.3) * (Math.sin(env.t * 6) > 0 ? 0.6 : -0.6);
        arms.position.y = 0.09 + smooth(k / 0.3) * 0.02;
      }
    } else if (s >= BACK && s < GONE) {
      shown = true;
      const k = s - BACK;
      ninja.position.set(BEHIND[0], 0, BEHIND[1]);
      ninja.rotation.y = Math.PI;
      ninja.rotation.x = hump(k, 1.3, 2.2) * 0.7;
    }
    ninja.visible = shown;
    // ---- the puffs: on the gate, on the ridge, behind the guide, and away again
    const puffAt = (b, t0, p) => burstPose(b, s < t0 ? -1 : (s - t0) / 0.7, p[0], p[1] + 0.04, p[2], { size: 0.09, height: 0.03 });
    puffAt(puffs[0], 0.1, GATE);
    if (s < BACK) puffAt(puffs[1], VANISH - 0.15, RIDGE);
    else puffAt(puffs[1], GONE - 0.15, [BEHIND[0], 0, BEHIND[1]]);
    puffAt(puffs[2], BACK - 0.15, [BEHIND[0], 0, BEHIND[1]]);
    // ---- the guide: watches the keep, points up, jumps round at the tap
    const startle = hump(s, BACK + 0.3, BACK + 0.75);
    const round = smooth((s - BACK - 0.35) / 0.4) * (1 - smooth((s - GONE - 0.5) / 0.8));
    samurai.position.set(S_AT[0], startle * 0.04, S_AT[1]);
    samurai.rotation.y = Math.PI - 0.25 + round * Math.PI * 0.95 + Math.sin(env.t * 0.7 + ph) * 0.05;
    const pointing = s > LANDED - 0.6 && s < VANISH + 0.3 ? 1 : 0;
    point.rotation.x = -pointing * 2.6;
    point.rotation.z = pointing * 0.2;
    // ---- the visitors: turn to the keep, flash, flash
    fans.forEach(({ v, flash, ry, i }) => {
      const look = s > 1 && s < GONE + 1 ? 1 : 0;
      v.rotation.y = Math.PI + ry * (1 - look * 0.6) + Math.sin(env.t * 0.5 + i * 2 + ph) * 0.06;
      const burstNow = s > LANDED && s < VANISH && Math.floor((s - LANDED) * 2.2 + i) % 3 === 0;
      const now = (env.t * 0.4 + i * 1.7) % 9;
      flash.visible = burstNow || (s > GONE && now < 0.08);
    });
    // ---- the calm round: the moat walker, the peek over the ridge
    const c = cycle(s, 10, 16);
    walker.visible = c >= 0;
    if (c >= 0) {
      const u = c < 8 ? c / 8 : 1 - (c - 8) / 8;
      const wz = lerp(0.28, -0.62, smooth(u));
      walker.position.set(0.62, -0.074 + Math.sin(env.t * 3) * 0.002, wz);
      walker.rotation.set(0, c < 8 ? Math.PI : 0, Math.sin(env.t * 4) * 0.08);
    }
    const peek = cycle(s, 13, 8);
    if (s >= GONE && peek >= 0 && peek < 2.2) {
      ninja.visible = true;
      const up = hump(peek, 0, 2.2);
      ninja.position.set(RIDGE[0] + 0.03, RIDGE[1] - 0.09 + Math.min(1, up * 1.6) * 0.035, RIDGE[2] - 0.035);
      ninja.rotation.set(0, 0, Math.sin(peek * 3) * 0.15);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: the Deer of Nara

/**
 * A sika deer, nose toward +X, as two sets of parts: the body (legs, spots, white rump) and the
 * head on its neck, laid out about the neck's foot at (0.042, 0.082) so that it can bow.
 */
function deerBody(coat = K.deer, k = 0) {
  const p = [
    P(G.sph(1, 7, 5), coat, 0, 0.082, 0, { s: [0.06, 0.03, 0.028] }),
    P(G.sph(1, 6, 4), K.deerLight, 0.0, 0.066, 0, { s: [0.045, 0.016, 0.022], noCast: true }),
    P(G.sph(1, 6, 4), K.deerLight, -0.055, 0.088, 0, { s: [0.012, 0.018, 0.018], noCast: true }),
    box(0.012, 0.016, 0.008, K.deerLight, -0.064, 0.1, 0, { r: [0, 0, -0.5], noCast: true }),
  ];
  for (const [x, z] of [[-0.036, 0.014], [-0.036, -0.014], [0.034, 0.014], [0.034, -0.014]]) {
    p.push(box(0.009, 0.064, 0.009, coat, x, 0.035, z));
    p.push(box(0.009, 0.008, 0.01, K.nose, x + 0.001, 0.004, z, FLAT));
  }
  // the white spots along the back, never quite the same
  for (let i = 0; i < 7; i++) {
    const x = -0.04 + i * 0.013 + dice(i + k * 7) * 0.004;
    const z = (i % 2 ? 1 : -1) * (0.012 + dice(i * 3 + k) * 0.008);
    p.push(box(0.006, 0.003, 0.006, K.deerLight, x, 0.109 - Math.abs(x) * 0.15, z, FLAT));
  }
  return p;
}

function deerHead(coat = K.deer, stag = false) {
  const p = [
    beam([0, 0, 0], [0.022, 0.05, 0], 0.022, coat),
    P(G.sph(1, 6, 5), coat, 0.034, 0.058, 0, { s: [0.026, 0.017, 0.015], r: [0, 0, -0.35] }),
    box(0.01, 0.01, 0.012, K.nose, 0.058, 0.049, 0, FLAT),
    box(0.006, 0.006, 0.026, K.nose, 0.04, 0.064, 0, FLAT),
    ...[-1, 1].map((s) => P(G.sph(1, 5, 4), coat, 0.02, 0.074, s * 0.018, { s: [0.006, 0.014, 0.01], r: [s * 0.6, 0, 0], noCast: true })),
  ];
  if (stag) {
    for (const s of [-1, 1]) {
      p.push(P(bar([[0.026, 0.07, s * 0.008], [0.022, 0.1, s * 0.018], [0.03, 0.125, s * 0.024]], 0.0025, { sides: 3 }), '#efe2c4', 0, 0, 0, FLAT));
      p.push(P(bar([[0.023, 0.096, s * 0.017], [0.038, 0.108, s * 0.02]], 0.002, { sides: 3 }), '#efe2c4', 0, 0, 0, FLAT));
    }
  }
  return p;
}

/** A deer as a moving figure: the body and a head that bows (`userData.bow(k)`, k 0 to 1). */
function deerFigure(key, { coat = K.deer, stag = false, k = 0 } = {}) {
  const g = ghost(live(group()));
  g.add(fuse(`kzDeerBody|${key}`, () => deerBody(coat, k)));
  const neck = live(group(0.042, 0.082, 0));
  neck.add(fuse(`kzDeerHead|${key}|${stag}`, () => deerHead(coat, stag)));
  g.add(neck);
  g.userData.neck = neck;
  g.userData.bow = (b) => {
    neck.rotation.z = -b * 1.45;
  };
  return g;
}

/**
 * The great hall of the temple, front toward +z: a stone platform and steps, a hall of dark
 * timber and white plaster, a skirt roof, an upper storey with the great window, the huge
 * hip-and-gable roof with gilded horns on its ridge. It is hollow: through the open doors and
 * the window you see the bronze Buddha inside, seated on his lotus, his gold halo behind him.
 */
export function kzGreatHall() {
  const g = group();
  const PW = 0.86;
  const PD = 0.6;
  const PH = 0.035;
  // ---- the platform and the steps
  g.add(blk(PW, PH, PD, K.stone, 0, 0, 0));
  g.add(blk(PW + 0.012, 0.008, PD + 0.012, K.stoneDark, 0, 0, 0, FLAT));
  for (let i = 0; i < 3; i++) g.add(blk(0.2, PH * (i + 1) / 3, 0.022, K.stoneLight, 0, 0, PD / 2 + 0.033 - i * 0.022));
  g.add(blk(0.6, 0.002, 0.4, '#3a3240', 0, PH, -0.02, FLAT));
  // ---- the lower hall: hollow, a front of white panels between dark posts
  const W1 = 0.76;
  const D1 = 0.46;
  const H1 = 0.16;
  const t = 0.01;
  const y0 = PH;
  const doors = [[0, 0, 0.2, 0.148, 0], [-0.25, 0, 0.08, 0.1, 0], [0.25, 0, 0.08, 0.1, 0]];
  const front = (y, w, h, holes, z) => {
    g.add(P(pierced(mm(w), mm(h), t, holes), K.hallPlaster, 0, y, z - t));
    g.add(P(pierced(mm(w - 0.004), mm(h - 0.002), 0.003, holes), K.hallDark, 0, y, z - t - 0.004));
  };
  front(y0, W1, H1, doors, D1 / 2);
  for (const s of [-1, 1]) {
    g.add(blk(t, H1, D1 - 0.02, K.hallPlaster, s * (W1 / 2 - t / 2), y0, 0));
    g.add(blk(0.003, H1 - 0.004, D1 - 0.03, K.hallDark, s * (W1 / 2 - t - 0.002), y0, 0, FLAT));
  }
  g.add(blk(W1, H1, t, K.hallPlaster, 0, y0, -D1 / 2 + t / 2));
  g.add(blk(W1 - 0.03, H1 - 0.004, 0.003, K.hallDark, 0, y0, -D1 / 2 + t + 0.002, FLAT));
  // the timber frame on the front: posts at the bays, two tie beams
  const bays = [-0.38, -0.3, -0.2, -0.085, 0.085, 0.2, 0.3, 0.38];
  for (const x of bays) if (Math.abs(x) > 0.1) g.add(blk(0.014, H1, 0.014, K.hall, x, y0, D1 / 2 + 0.002));
  for (const s of [-1, 1]) g.add(blk(0.014, H1, 0.014, K.hall, s * 0.107, y0, D1 / 2 + 0.002));
  for (const y of [0.012, H1 - 0.012]) g.add(box(W1 + 0.01, 0.012, 0.012, K.hall, 0, y0 + y, D1 / 2 + 0.004));
  for (const s of [-1, 1]) for (const x of [-0.16, 0, 0.16]) g.add(blk(0.012, H1, 0.012, K.hall, s * (W1 / 2 + 0.002), y0, x));
  // the big doors, swung in
  for (const s of [-1, 1]) {
    const leaf = group(s * 0.1, y0, D1 / 2 - t);
    leaf.rotation.y = s * -1.25;
    leaf.add(blk(0.09, 0.14, 0.008, K.hallDark, -s * 0.045, 0, -0.004));
    for (const yy of [0.03, 0.07, 0.11]) leaf.add(box(0.09, 0.004, 0.011, gold(), -s * 0.045, yy, -0.004, FLAT));
    g.add(leaf);
  }
  // ---- the skirt roof
  const yS = y0 + H1;
  g.add(P(jroof(0.9, 0.6, 0.085, { ridge: 0.15, lift: 0.018, t: 0.01, flare: 0.012, vmax: 0.5, N: 2, M: 6 }), K.hallTile, 0, yS + 0.01, 0));
  // ---- the upper hall, with the great window
  const W2 = 0.62;
  const D2 = 0.36;
  const H2 = 0.22;
  const y2 = yS + 0.012;
  const win = [[0, 0.075, 0.13, 0.07, 0], ...[-0.24, -0.15, 0.15, 0.24].map((x) => [x, 0.09, 0.05, 0.05, 0])];
  front(y2, W2, H2, win, D2 / 2);
  for (const s of [-1, 1]) {
    g.add(blk(t, H2, D2 - 0.02, K.hallPlaster, s * (W2 / 2 - t / 2), y2, 0));
    g.add(blk(0.003, H2 - 0.004, D2 - 0.03, K.hallDark, s * (W2 / 2 - t - 0.002), y2, 0, FLAT));
  }
  g.add(blk(W2, H2, t, K.hallPlaster, 0, y2, -D2 / 2 + t / 2));
  g.add(blk(W2 - 0.03, H2 - 0.004, 0.003, K.hallDark, 0, y2, -D2 / 2 + t + 0.002, FLAT));
  for (const x of [-0.3, -0.195, -0.1, 0.1, 0.195, 0.3]) g.add(blk(0.014, H2, 0.014, K.hall, x, y2, D2 / 2 + 0.002));
  for (const y of [0.04, H2 - 0.014]) g.add(box(W2 + 0.01, 0.012, 0.012, K.hall, 0, y2 + y, D2 / 2 + 0.004));
  // window lattice
  for (const x of [-0.04, 0, 0.04]) g.add(box(0.004, 0.07, 0.004, K.hall, x, y2 + 0.11, D2 / 2 - 0.002, FLAT));
  // a ceiling over the upper hall, dark
  // ---- the great roof: hip and gable, gilded horns
  const yR = y2 + H2;
  const RW = 0.94;
  const RD = 0.62;
  const RH = 0.27;
  const RIDGE = 0.24;
  g.add(P(jroof(RW, RD, RH, { ridge: RIDGE, lift: 0.035, t: 0.012, flare: 0.02, N: 4, M: 6 }), K.hallTile, 0, yR + 0.012, 0));
  const gy = yR + 0.012 + roofAt(RH, 0.55);
  for (const s of [-1, 1]) {
    const tri = pierced(mm(RD * 0.42), 0.002, 0.01, [], [[0, mm(RH * 0.45)]]);
    g.add(P(tri, K.hallPlaster, s * (RIDGE + 0.03), gy, 0, { r: [0, s * RIGHT, 0] }));
    g.add(P(bar([[s * (RIDGE + 0.036), gy, RD * 0.21], [s * (RIDGE + 0.036), gy + RH * 0.45, 0], [s * (RIDGE + 0.036), gy, -RD * 0.21]], 0.006, { sides: 4 }), K.hall, 0, 0, 0, FLAT));
    g.add(box(0.004, RH * 0.3, 0.004, K.hall, s * (RIDGE + 0.036), gy + RH * 0.15, 0, FLAT));
    g.add(ball(0.01, gold(), s * (RIDGE + 0.04), gy + RH * 0.34, 0, FLAT));
  }
  const ry = yR + 0.012 + RH + 0.01;
  g.add(box(RIDGE * 2 + 0.06, 0.022, 0.026, K.hallTileDark, 0, ry, 0));
  for (const s of [-1, 1]) {
    // the gilded horns (shibi), fins curling inward
    const horn = group(s * (RIDGE + 0.03), ry + 0.01, 0);
    horn.scale.x = s;
    horn.add(P(G.box(0.028, 0.05, 0.02), gold(), 0, 0.022, 0, { r: [0, 0, 0.25] }));
    horn.add(P(G.cone(0.016, 0.04, 5), gold(), -0.012, 0.058, 0, { r: [0, 0, 0.7] }));
    horn.add(box(0.03, 0.004, 0.024, gold(), 0.004, 0.004, 0, FLAT));
    g.add(horn);
  }
  // ---- the curved gable over the great window
  g.add(curvedGable(0.24, 0.07, K.hallPlaster, K.hallTile, 0, yR - 0.004, D2 / 2 + 0.07));
  // ---- inside: the Buddha on his lotus, the halo, two candles either side
  const buddha = group(0, PH, 0.0);
  buddha.scale.setScalar(1.15);
  const B = mat('#8c8458', { emissive: '#2e2812', emissiveIntensity: 0.7 });
  const BL = mat('#b0a470', { emissive: '#3a3216', emissiveIntensity: 0.8 });
  buddha.add(P(turned([[0.12, 0], [0.12, 0.02], [0.1, 0.03], [0.1, 0.045], [0.13, 0.06], [0, 0.064]], 10), K.bronzeDark, 0, 0, 0));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    buddha.add(P(G.sph(1, 5, 4), gold(), Math.sin(a) * 0.11, 0.058, Math.cos(a) * 0.11, { s: [0.024, 0.012, 0.012], r: [0, a + RIGHT, 0.5], noCast: true }));
  }
  buddha.add(P(G.sph(1, 8, 5), B, 0, 0.09, 0.01, { s: [0.1, 0.035, 0.07] }));
  buddha.add(P(turned([[0.07, 0], [0.072, 0.04], [0.06, 0.1], [0.05, 0.13], [0.025, 0.145], [0, 0.146]], 9), B, 0, 0.09, -0.005));
  buddha.add(P(G.sph(1, 7, 5), BL, 0, 0.2, 0.025, { s: [0.04, 0.05, 0.02], noCast: true }));
  buddha.add(ball(0.045, BL, 0, 0.27, 0.0, null, 8, 6));
  buddha.add(ball(0.03, B, 0, 0.305, -0.006, null, 7, 5));
  buddha.add(ball(0.012, B, 0, 0.33, -0.006, FLAT));
  for (const s of [-1, 1]) buddha.add(P(G.box(0.012, 0.05, 0.014), BL, s * 0.044, 0.25, 0.0, { r: [0, 0, s * 0.1] }));
  buddha.add(box(0.014, 0.004, 0.006, K.bronzeDark, -0.016, 0.276, 0.042, FLAT));
  buddha.add(box(0.014, 0.004, 0.006, K.bronzeDark, 0.016, 0.276, 0.042, FLAT));
  buddha.add(ball(0.004, gold(), 0, 0.29, 0.044, FLAT));
  // the right hand raised, the left on the lap
  buddha.add(beam([0.06, 0.18, 0.02], [0.08, 0.14, 0.07], 0.024, B));
  buddha.add(beam([0.08, 0.14, 0.07], [0.08, 0.2, 0.08], 0.018, BL));
  buddha.add(box(0.026, 0.034, 0.01, BL, 0.08, 0.218, 0.08));
  buddha.add(beam([-0.06, 0.18, 0.02], [-0.05, 0.12, 0.08], 0.024, B));
  buddha.add(box(0.034, 0.01, 0.03, BL, -0.04, 0.115, 0.085));
  // the halo: a gold ring with flames about it
  const halo = group(0, 0.26, -0.07);
  halo.add(P(G.cyl(0.16, 0.16, 0.006, 16), gold(), 0, 0, 0, { r: [RIGHT, 0, 0] }));
  halo.add(P(G.cyl(0.075, 0.075, 0.008, 14), K.bronzeDark, 0, 0.0, 0.002, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * Math.PI * 1.1;
    halo.add(P(G.cone(0.016, 0.04, 4), gold(), Math.sin(a) * 0.165, Math.cos(a) * 0.165, 0, { r: [0, 0, -a], noCast: true }));
  }
  buddha.add(halo);
  g.add(buddha);
  for (const s of [-1, 1]) {
    g.add(cyl(0.008, 0.012, 0.06, 6, gold(), s * 0.17, PH, 0.12));
    g.add(box(0.01, 0.018, 0.01, glow('#ffe39a', '#ffb43a', 1.1), s * 0.17, PH + 0.07, 0.12, FLAT));
    g.add(P(G.sph(1, 6, 4), gold(), s * 0.13, PH + 0.03, 0.06, { s: [0.03, 0.03, 0.02] }));
  }
  return g;
}

/** A guardian king (Nio): legs braced, bare chest, a scarf flying round his head. */
function guardianParts(open) {
  const skin = '#b0653f';
  const s = open ? 1 : -1;
  return [
    beam([-0.03, 0, 0.004], [-0.012, 0.07, 0], 0.024, skin),
    beam([0.03, 0, -0.004], [0.012, 0.07, 0], 0.024, skin),
    P(G.cone(0.05, 0.06, 7), '#3f5a8a', 0, 0.075, 0, { r: [Math.PI, 0, 0] }),
    P(frustumish(), skin, 0, 0.1, 0),
    ball(0.024, skin, 0, 0.165, 0.004, null, 7, 5),
    ball(0.014, K.ink, 0, 0.188, -0.006, FLAT),
    box(0.018, open ? 0.01 : 0.004, 0.006, K.red, 0, 0.155, 0.024, FLAT),
    ...[-1, 1].map((k) => box(0.006, 0.004, 0.004, '#fff6d8', k * 0.009, 0.17, 0.025, FLAT)),
    beam([s * 0.034, 0.13, 0], [s * 0.06, 0.18, 0.01], 0.018, skin),
    ball(0.014, skin, s * 0.064, 0.19, 0.012, FLAT),
    beam([-s * 0.034, 0.13, 0], [-s * 0.05, 0.08, 0.02], 0.018, skin),
    P(bar([[-0.05, 0.1, -0.01], [-0.06, 0.19, -0.02], [0, 0.22, -0.03], [0.06, 0.19, -0.02], [0.05, 0.1, -0.01]], 0.004, { sides: 3 }), '#e8c24a', 0, 0, 0, FLAT),
  ];
}
function frustumish() {
  return turned([[0.03, 0], [0.042, 0.03], [0.046, 0.05], [0.03, 0.058], [0, 0.058]], 6);
}

/**
 * The great south gate: a two-storey gate of bare timber the road passes through, its middle bay
 * open, the two outer bays holding the guardian kings behind low railings, a skirt roof and a
 * wide upper roof. Along X, the road along Z.
 */
export function kzGreatGate() {
  const g = group();
  const W = 0.5;
  g.add(blk(W + 0.04, 0.016, 0.2, K.stone, 0, 0, 0));
  const xs = [-0.24, -0.085, 0.085, 0.24];
  for (const x of xs) {
    for (const z of [-0.07, 0.07]) {
      g.add(P(G.cyl(0.012, 0.014, 0.2, 6), K.hall, x, 0.016 + 0.1, z));
      g.add(blk(0.032, 0.012, 0.032, K.stoneDark, x, 0.016, z, FLAT));
      // stacked brackets under the eaves
      g.add(blk(0.036, 0.01, 0.036, K.hallDark, x, 0.212, z));
      g.add(blk(0.05, 0.01, 0.05, K.hall, x, 0.222, z));
    }
  }
  for (const z of [-0.07, 0.07]) g.add(box(W, 0.016, 0.016, K.hall, 0, 0.2, z));
  for (const x of xs) g.add(box(0.016, 0.016, 0.16, K.hall, x, 0.2, 0));
  // the guardians and their railings
  for (const s of [-1, 1]) {
    const nio = group(s * 0.163, 0.016, 0.0);
    nio.rotation.y = -s * 0.35;
    nio.add(...guardianParts(s < 0).map((m) => m));
    g.add(nio);
    g.add(blk(0.15, 0.03, 0.006, K.hallDark, s * 0.163, 0.016, 0.07));
    for (const x of [-0.05, 0, 0.05]) g.add(blk(0.006, 0.04, 0.006, K.hall, s * 0.163 + x, 0.016, 0.07, FLAT));
    g.add(blk(0.15, 0.18, 0.008, K.hallDark, s * 0.163, 0.016, -0.066));
  }
  // the skirt roof, the upper storey with its balcony, the upper roof
  g.add(P(jroof(0.6, 0.3, 0.06, { ridge: 0.2, lift: 0.015, t: 0.01, vmax: 0.55, N: 2, M: 6 }), K.hallTile, 0, 0.24, 0));
  g.add(...storey(0.44, 0.15, 0.11, K.hall, K.hallDark, windows(0.44, 5, 0.02, 0.05, 0.06), windows(0.13, 2, 0.02, 0.04, 0.06), 0.008, 0.26));
  for (const z of [-0.09, 0.09]) g.add(...[box(0.48, 0.006, 0.006, K.hall, 0, 0.29, z, FLAT)]);
  for (const x of [-0.24, 0.24]) g.add(box(0.006, 0.006, 0.18, K.hall, x, 0.29, 0, FLAT));
  g.add(blk(0.48, 0.008, 0.19, K.hallDark, 0, 0.255, 0));
  g.add(P(jroof(0.62, 0.32, 0.16, { ridge: 0.2, lift: 0.03, t: 0.012, flare: 0.016, N: 3, M: 6 }), K.hallTile, 0, 0.38, 0));
  g.add(box(0.44, 0.018, 0.022, K.hallTileDark, 0, 0.545, 0));
  for (const s of [-1, 1]) g.add(box(0.02, 0.03, 0.026, K.hallTileDark, s * 0.22, 0.55, 0));
  return g;
}

/** The bronze lantern before the hall: octagonal, on a stepped stone base, its panels lit. */
export function kzOctLantern() {
  const g = group();
  const B = K.bronze;
  g.add(cyl(0.07, 0.075, 0.016, 8, K.stoneDark, 0, 0, 0));
  g.add(cyl(0.05, 0.056, 0.016, 8, K.stone, 0, 0.016, 0));
  g.add(P(turned([[0.04, 0], [0.026, 0.02], [0.02, 0.1], [0.024, 0.12], [0.05, 0.13], [0, 0.132]], 8), B, 0, 0.032, 0));
  // the firebox: eight bronze posts round a lit core, a lattice on each side
  const yb = 0.164;
  g.add(cyl(0.03, 0.03, 0.07, 8, glow('#ffe39a', '#ffb43a', 0.9), 0, yb, 0, FLAT));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    g.add(blk(0.008, 0.07, 0.008, B, Math.sin(a) * 0.04, yb, Math.cos(a) * 0.04, FLAT));
    const b = (i / 8) * TAU;
    g.add(blk(0.026, 0.004, 0.004, K.bronzeDark, Math.sin(b) * 0.036, yb + 0.035, Math.cos(b) * 0.036, { r: [0, b, 0], noCast: true }));
  }
  g.add(P(turned([[0.05, 0], [0.06, 0.006], [0.045, 0.02], [0.016, 0.04], [0.008, 0.05], [0, 0.05]], 8), B, 0, yb + 0.07, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(P(G.cone(0.006, 0.016, 4), B, Math.sin(a) * 0.058, yb + 0.08, Math.cos(a) * 0.058, { r: [Math.cos(a) * 0.8, 0, -Math.sin(a) * 0.8], noCast: true }));
  }
  g.add(P(turned([[0, 0], [0.012, 0.006], [0.014, 0.016], [0.006, 0.028], [0, 0.036]], 7), gold(), 0, yb + 0.12, 0));
  return g;
}

/**
 * The incense burner: a bronze cauldron on lion feet, sticks smouldering in it, smoke rising, and
 * two visitors wafting the smoke over their heads for luck.
 */
export function kzIncense({ seed = 0 } = {}) {
  const g = group();
  const B = K.bronze;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    g.add(beam([Math.sin(a) * 0.04, 0, Math.cos(a) * 0.04], [Math.sin(a) * 0.03, 0.035, Math.cos(a) * 0.03], 0.012, K.bronzeDark));
  }
  g.add(P(turned([[0.03, 0], [0.052, 0.012], [0.058, 0.04], [0.054, 0.05], [0.06, 0.054], [0.05, 0.056], [0, 0.05]], 10), B, 0, 0.03, 0));
  g.add(cyl(0.048, 0.048, 0.004, 10, '#cfc6b8', 0, 0.082, 0, FLAT));
  for (let i = 0; i < 6; i++) g.add(box(0.002, 0.03, 0.002, '#a8553c', (dice(i) - 0.5) * 0.05, 0.095, (dice(i + 9) - 0.5) * 0.05, FLAT));
  for (const s of [-1, 1]) g.add(P(G.tor(0.012, 0.003, 4, 8), K.bronzeDark, s * 0.06, 0.07, 0, { r: [0, RIGHT, 0], noCast: true }));
  // the smoke: soft puffs that rise, swell and fade in turn
  const puffs = [0, 1, 2, 3].map((i) => {
    const p = ghost(live(P(G.ico(0.02, 0), '#f2eff6', 0, 0, 0, FLAT)));
    g.add(p);
    return p;
  });
  // the visitors
  const folk = [[-0.1, 0.04, 0.9, '#7ab3e8', SKIN[0]], [0.09, 0.07, -1.1, '#f29a6a', SKIN[1]]].map(([x, z, ry, shirt, head], i) => {
    const f = ghost(fuse(`kzWafter${i}`, () => personParts(shirt, { head })));
    f.position.set(x, 0, z);
    f.rotation.y = ry;
    g.add(f);
    const arm = live(group(0.024, 0.09, 0));
    arm.add(box(0.008, 0.045, 0.008, shirt, 0, 0.022, 0, FLAT));
    f.add(arm);
    return arm;
  });
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed;
    puffs.forEach((p, i) => {
      const k = (t * 0.3 + i / puffs.length) % 1;
      p.position.set(Math.sin(t * 0.7 + i) * 0.012 + k * 0.03, 0.11 + k * 0.22, Math.cos(t * 0.5 + i) * 0.01);
      p.scale.setScalar(0.5 + k * 1.6);
      p.visible = k < 0.92;
    });
    folk.forEach((arm, i) => {
      arm.rotation.x = -1.2 - Math.abs(Math.sin(t * 2.2 + i * 1.3)) * 0.9;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The cracker stall: a little wooden stand with a green awning, stacks of round crackers tied with
 * paper bands, a board with a deer painted on it, and the old lady who sells them. A deer has its
 * head over the counter already. Front toward +z.
 */
export function kzCrackerStall() {
  const g = group();
  // the stand
  g.add(blk(0.17, 0.06, 0.07, K.woodLight, 0, 0, 0));
  g.add(blk(0.18, 0.008, 0.08, K.wood, 0, 0.06, 0));
  for (const x of [-0.06, 0, 0.06]) g.add(box(0.002, 0.056, 0.072, K.wood, x, 0.03, 0, FLAT));
  for (const [x, z] of [[-0.085, 0.035], [0.085, 0.035], [-0.085, -0.035], [0.085, -0.035]]) g.add(blk(0.008, z > 0 ? 0.15 : 0.17, 0.008, K.woodDark, x, 0, z));
  g.add(P(G.box(0.21, 0.006, 0.12), '#3fa66a', 0, 0.165, 0.01, { r: [0.2, 0, 0] }));
  for (let i = 0; i < 7; i++) g.add(box(0.03, 0.02, 0.003, i % 2 ? '#3fa66a' : K.white, -0.09 + i * 0.03, 0.15, 0.072, FLAT));
  // the crackers: stacks with a paper band, one fanned out
  const cr = '#e0b46e';
  for (const [x, z, n] of [[-0.055, 0.01, 6], [-0.02, -0.01, 8], [0.015, 0.012, 5], [0.05, -0.008, 7]]) {
    for (let i = 0; i < n; i++) g.add(cyl(0.016, 0.016, 0.003, 9, i % 2 ? cr : '#d6a560', x, 0.068 + i * 0.003, z, FLAT));
    g.add(cyl(0.0165, 0.0165, 0.006, 9, K.white, x, 0.068 + n * 0.0015, z, FLAT));
  }
  for (let i = 0; i < 4; i++) g.add(P(G.cyl(0.016, 0.016, 0.003, 9), cr, 0.07 + i * 0.006, 0.07, 0.025, { r: [0, 0, 0.3], noCast: true }));
  // the board with a deer on it (a picture, no words)
  g.add(blk(0.005, 0.07, 0.05, K.white, 0.095, 0.0, 0.05));
  g.add(P(G.sph(1, 5, 4), K.deer, 0.098, 0.04, 0.05, { s: [0.003, 0.01, 0.016] }));
  g.add(box(0.003, 0.018, 0.004, K.deer, 0.098, 0.052, 0.062, FLAT));
  g.add(box(0.003, 0.006, 0.01, K.deer, 0.098, 0.062, 0.066, FLAT));
  // the old lady, a scarf over her hair
  const lady = group(0, 0, -0.06);
  lady.add(...personParts('#7f5aa8', { head: SKIN[0] }));
  lady.add(P(G.dome(0.033, 7, 3), '#e6eef8', 0, 0.126, -0.004));
  lady.add(box(0.05, 0.03, 0.006, K.white, 0, 0.065, 0.026, FLAT));
  g.add(lady);
  // the deer that cannot wait
  const deer = deerFigure('stall', { k: 3 });
  deer.position.set(-0.12, 0, 0.075);
  deer.rotation.y = 0.4;
  g.add(deer);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    deer.userData.bow(0.35 + Math.abs(Math.sin(t * 1.4)) * 0.4);
    deer.position.x = -0.12 + Math.sin(t * 0.5) * 0.004;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The mochi shop: a dark timber shop front with an indigo curtain, a red bench under a red
 * parasol, and before it the wooden mortar where two men pound rice cake at speed, one swinging
 * the mallet, the other turning the dough between blows. Front toward +z.
 */
export function kzMochi() {
  const g = group();
  // the shop
  g.add(blk(0.32, 0.17, 0.12, K.hallPlaster, 0, 0, -0.04));
  g.add(blk(0.3, 0.12, 0.004, K.hallDark, 0, 0, 0.022, FLAT));
  for (const x of [-0.15, -0.05, 0.05, 0.15]) g.add(blk(0.012, 0.17, 0.012, K.woodDark, x, 0, 0.024));
  for (let i = 0; i < 9; i++) g.add(blk(0.004, 0.1, 0.004, K.wood, -0.13 + i * 0.012, 0.01, 0.026, FLAT));
  // the curtain: three panels, a white circle on each
  for (const x of [-0.04, 0.0, 0.04]) {
    g.add(box(0.036, 0.05, 0.003, '#2d4a8a', x, 0.1, 0.03));
    g.add(P(G.cyl(0.008, 0.008, 0.004, 8), K.white, x, 0.11, 0.032, { r: [RIGHT, 0, 0], noCast: true }));
  }
  g.add(box(0.13, 0.004, 0.004, K.woodDark, 0, 0.126, 0.03, FLAT));
  g.add(P(jroof(0.38, 0.2, 0.06, { ridge: 0.12, lift: 0.01, t: 0.008, N: 2 }), K.hallTile, 0, 0.175, -0.03));
  g.add(P(G.box(0.34, 0.006, 0.06), K.hallTile, 0, 0.13, 0.05, { r: [0.35, 0, 0] }));
  // the red bench, the parasol, a plate of green rice cakes and a cup
  g.add(blk(0.1, 0.006, 0.04, K.red, 0.1, 0.035, 0.1));
  g.add(blk(0.1, 0.006, 0.04, '#d02e2e', 0.1, 0.03, 0.1));
  for (const x of [0.06, 0.14]) for (const z of [0.085, 0.115]) g.add(blk(0.006, 0.03, 0.006, K.woodDark, x, 0, z, FLAT));
  g.add(cyl(0.016, 0.014, 0.004, 8, K.white, 0.085, 0.041, 0.1, FLAT));
  for (const dx of [-0.006, 0.006]) g.add(ball(0.007, '#7fb04a', 0.085 + dx, 0.048, 0.1, FLAT));
  g.add(cyl(0.006, 0.005, 0.01, 6, '#8fb35a', 0.115, 0.041, 0.1, FLAT));
  g.add(cyl(0.002, 0.002, 0.2, 4, K.woodDark, 0.15, 0, 0.1, FLAT));
  g.add(P(G.cone(0.08, 0.035, 12), K.red, 0.15, 0.2, 0.1));
  g.add(P(G.cone(0.04, 0.02, 12), '#ff6a5a', 0.15, 0.21, 0.1, FLAT));
  // the mortar and the dough
  const MX = -0.06;
  const MZ = 0.1;
  g.add(P(turned([[0.03, 0], [0.034, 0.01], [0.032, 0.035], [0.036, 0.042], [0.026, 0.044], [0, 0.034]], 9), K.woodLight, MX, 0, MZ));
  const dough = live(P(G.sph(1, 8, 5), '#fffaf0', MX, 0.044, MZ, { s: [0.024, 0.012, 0.024] }));
  g.add(dough);
  // the pounder: happi coat, headband; the mallet swings from his hands
  const pounder = group(MX + 0.09, 0, MZ);
  pounder.rotation.y = -RIGHT;
  pounder.add(fuse('kzPounder', () => [
    ...personParts('#3a62c4', { head: SKIN[1] }),
    box(0.064, 0.008, 0.064, K.white, 0, 0.142, 0, FLAT),
    box(0.06, 0.01, 0.05, K.red, 0, 0.06, 0, FLAT),
  ]));
  const mallet = live(group(0, 0.085, 0.02));
  mallet.add(box(0.006, 0.006, 0.1, K.woodLight, 0, 0, 0.05, FLAT));
  mallet.add(P(G.cyl(0.016, 0.016, 0.04, 8), K.wood, 0, 0, 0.1, FLAT));
  pounder.add(mallet);
  g.add(pounder);
  // the turner, kneeling, his hand darting in
  const turner = group(MX - 0.07, 0, MZ + 0.02);
  turner.rotation.y = RIGHT - 0.3;
  turner.add(fuse('kzTurner', () => [
    P(G.cyl(0.02, 0.03, 0.06, 6), K.white, 0, 0.03, 0),
    ball(0.028, SKIN[0], 0, 0.085, 0, null, 7, 5),
    box(0.06, 0.008, 0.06, K.red, 0, 0.1, 0, FLAT),
  ]));
  const hand = live(group(0, 0.05, 0.02));
  hand.add(box(0.008, 0.008, 0.04, SKIN[0], 0, 0, 0.02, FLAT));
  turner.add(hand);
  g.add(turner);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t * 2.4 + ph;
    const k = t % 1;
    // up slowly, down hard; the hand goes in only while the mallet is high
    const swing = k < 0.7 ? smooth(k / 0.7) : 1 - easeOut((k - 0.7) / 0.3);
    mallet.rotation.x = -0.25 - swing * 1.7;
    const handIn = hump(k, 0.15, 0.6);
    hand.position.z = 0.02 + handIn * 0.018;
    hand.rotation.x = handIn * 0.4;
    dough.scale.set(0.024 + (k > 0.95 ? 0.004 : 0), 0.012 - (k > 0.95 ? 0.003 : 0), 0.024);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A passenger on the platform, as parts: a shirt, and a case or a bag or a child's cap. */
function passengerParts(shirt, head, extra) {
  const p = personParts(shirt, { head });
  if (extra === 'case') p.push(blk(0.04, 0.05, 0.02, '#e8572f', 0.04, 0, 0.0), box(0.004, 0.02, 0.004, K.ink, 0.04, 0.06, 0, FLAT));
  if (extra === 'bag') p.push(box(0.03, 0.03, 0.014, '#ffd23f', -0.03, 0.07, 0, FLAT));
  if (extra === 'cap') p.push(cyl(0.034, 0.034, 0.014, 8, '#ffd23f', 0, 0.152, 0), box(0.03, 0.004, 0.02, '#ffd23f', 0, 0.152, 0.03, FLAT));
  return p;
}

/**
 * The platform where the bullet train ends, along X, the track on its +z side: a raised platform
 * with a yellow guide line, a long canopy on slender posts, a hanging clock with no numbers,
 * benches, a lunch-box cart, passengers waiting, and the buffer stop at the -x end of the track.
 */
export function kzPlatform({ length = 1.42 } = {}) {
  const g = group();
  const L = length;
  const D = 0.11;
  const H = 0.03;
  g.add(blk(L, H, D, '#e6e2ea', 0, 0, 0));
  g.add(blk(L, 0.004, 0.012, K.yellow, 0, H, D / 2 - 0.016, FLAT));
  g.add(blk(L + 0.002, 0.01, 0.006, '#c9c4d2', 0, H - 0.01, D / 2 - 0.002, FLAT));
  // the canopy: posts down the middle, a wing roof in two tones
  const n = Math.round(L / 0.2);
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + 0.04 + (i / n) * (L - 0.08);
    g.add(blk(0.008, 0.13, 0.008, '#8a8fa3', x, H, -0.01));
    g.add(beam([x, H + 0.12, -0.01], [x, H + 0.13, 0.05], 0.005, '#8a8fa3', FLAT));
  }
  g.add(P(G.box(L - 0.02, 0.008, 0.15), '#f4f1f6', 0, H + 0.14, 0.0, { r: [-0.08, 0, 0] }));
  g.add(box(L - 0.02, 0.012, 0.01, '#3a6fd8', 0, H + 0.137, 0.075, FLAT));
  // the clock: a white face in a dark ring, two hands
  const cx = -0.2;
  g.add(box(0.004, 0.03, 0.004, '#55596a', cx, H + 0.11, 0.02, FLAT));
  g.add(P(G.cyl(0.02, 0.02, 0.008, 12), '#3a3542', cx, H + 0.085, 0.02, { r: [RIGHT, 0, 0] }));
  g.add(P(G.cyl(0.016, 0.016, 0.01, 12), K.white, cx, H + 0.085, 0.02, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.002, 0.012, 0.012, K.ink, cx, H + 0.09, 0.02, FLAT));
  g.add(box(0.009, 0.002, 0.012, K.ink, cx + 0.004, H + 0.085, 0.02, FLAT));
  // benches, the lunch cart, the passengers
  for (const x of [-0.45, 0.1, 0.5]) {
    g.add(blk(0.08, 0.005, 0.024, '#3a6fd8', x, H + 0.022, -0.03));
    g.add(blk(0.08, 0.02, 0.004, '#3a6fd8', x, H + 0.027, -0.042));
    for (const s of [-1, 1]) g.add(blk(0.004, 0.022, 0.02, '#55596a', x + s * 0.034, H, -0.03, FLAT));
  }
  g.add(blk(0.07, 0.04, 0.04, '#e8572f', 0.3, H + 0.012, -0.02));
  for (const s of [-1, 1]) g.add(P(G.cyl(0.008, 0.008, 0.004, 8), K.ink, 0.3 + s * 0.026, H + 0.008, 0.0, { r: [RIGHT, 0, 0], noCast: true }));
  const boxes = ['#ffd23f', '#3fae5a', '#ff8fa8', '#ffffff', '#3a6fd8', '#ffd23f'];
  boxes.forEach((c, i) => g.add(blk(0.018, 0.008, 0.014, c, 0.3 - 0.022 + (i % 3) * 0.022, H + 0.052 + Math.floor(i / 3) * 0.008, -0.02 + (i % 2 ? 0.004 : -0.004), FLAT)));
  g.add(...personParts('#2f8a6a', { head: SKIN[1], hat: '#e8e2d0', x: 0.3, y: H, z: -0.065 }));
  const folk = [
    ['#e8572f', SKIN[0], 'case', -0.3, 0.012],
    ['#6a5ad8', SKIN[2], 'bag', -0.08, 0.0],
    ['#ffb347', SKIN[0], 'cap', 0.42, 0.01],
    ['#3fa6d9', SKIN[1], null, 0.62, -0.01],
  ];
  folk.forEach(([shirt, head, extra, x, z], i) => {
    const s = extra === 'cap' ? 0.7 : 1;
    const parts = passengerParts(shirt, head, extra);
    const p = group(x, H, z);
    p.scale.setScalar(s);
    p.rotation.y = (dice(i + 4) - 0.5) * 1.2;
    p.add(...parts);
    g.add(p);
  });
  // the buffer stop at the end of the track
  const bx = -L / 2 + 0.01;
  const tz = 0.13;
  g.add(blk(0.03, 0.04, 0.1, '#ffd23f', bx, -0.0, tz));
  for (let i = 0; i < 3; i++) g.add(box(0.032, 0.008, 0.02, K.ink, bx, 0.012 + i * 0.012, tz - 0.03 + i * 0.03, { r: [0.6, 0, 0], noCast: true }));
  for (const s of [-1, 1]) g.add(P(G.cyl(0.01, 0.01, 0.014, 8), '#d02e2e', bx + 0.019, 0.028, tz + s * 0.03, { r: [0, 0, RIGHT] }));
  return g;
}

/**
 * The station building at the end of the line: a low hall under a big tiled roof with a glass
 * front, a round clock in the gable, a row of ticket gates, a taxi waiting. Front toward +z.
 */
export function kzStationHall() {
  const g = group();
  g.add(blk(0.36, 0.012, 0.28, '#d9d4de', 0, 0, 0));
  g.add(blk(0.3, 0.13, 0.2, K.hallPlaster, 0, 0.012, -0.02));
  // the glass front with its mullions
  g.add(blk(0.24, 0.1, 0.004, '#8fd3ec', 0, 0.012, 0.081, FLAT));
  for (let i = 0; i <= 6; i++) g.add(blk(0.006, 0.1, 0.006, K.hallDark, -0.12 + i * 0.04, 0.012, 0.083, FLAT));
  g.add(box(0.25, 0.008, 0.008, K.hallDark, 0, 0.075, 0.084, FLAT));
  // a canopy over the door
  g.add(P(G.box(0.28, 0.006, 0.07), K.hallTile, 0, 0.11, 0.11, { r: [0.25, 0, 0] }));
  for (const s of [-1, 1]) g.add(blk(0.006, 0.1, 0.006, K.hallDark, s * 0.13, 0.012, 0.14, FLAT));
  // the roof and its gable, the clock
  g.add(P(jroof(0.4, 0.3, 0.12, { ridge: 0.08, lift: 0.02, t: 0.01, N: 3 }), K.hallTile, 0, 0.15, -0.02));
  g.add(P(pierced(0.14, 0.002, 0.008, [], [[0, 0.07]]), K.hallPlaster, 0, 0.2, 0.05));
  g.add(P(G.cyl(0.022, 0.022, 0.006, 12), K.white, 0, 0.225, 0.06, { r: [RIGHT, 0, 0] }));
  g.add(P(G.tor(0.022, 0.003, 4, 12), K.hallDark, 0, 0.225, 0.063, { noCast: true }));
  g.add(box(0.002, 0.014, 0.004, K.ink, 0, 0.23, 0.064, FLAT));
  g.add(box(0.01, 0.002, 0.004, K.ink, 0.005, 0.225, 0.064, FLAT));
  g.add(box(0.12, 0.016, 0.02, K.hallTileDark, 0, 0.27, -0.02));
  // the taxi: small, round-shouldered, a lamp on the roof
  const taxi = group(0.06, 0.012, 0.19);
  taxi.rotation.y = RIGHT;
  taxi.add(blk(0.1, 0.03, 0.05, '#ffd23f', 0, 0.01, 0));
  taxi.add(blk(0.06, 0.022, 0.046, '#ffd23f', -0.006, 0.04, 0));
  taxi.add(blk(0.058, 0.016, 0.048, '#8fd3ec', -0.006, 0.043, 0, FLAT));
  taxi.add(blk(0.016, 0.008, 0.01, '#ff8a3c', -0.006, 0.062, 0, FLAT));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) taxi.add(P(G.cyl(0.011, 0.011, 0.008, 8), K.ink, sx * 0.032, 0.011, sz * 0.025, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(taxi);
  return g;
}

/**
 * The Deer of Nara, the little scene (stand it at the face centre; the cracker stall stands at
 * (0.55, -0.5)). A visitor in a sun hat buys a stack of crackers and walks out to four deer that
 * wait in a row; she holds the crackers up high to tease them. A fifth deer creeps up behind her,
 * plucks the whole stack from her hand and trots off munching. She jumps round; then she laughs
 * and bows to the row, and the row bows back to her, one after another, and the thief bows too,
 * crackers in its mouth. Then now and again the row bows and she bows back.
 */
export function kzDeerScene() {
  const g = group();
  // ---- the visitor
  const girl = ghost(fuse('kzCrackerGirl', () => [
    ...personParts('#ff7aa2', { head: SKIN[0] }),
    cyl(0.044, 0.044, 0.004, 12, '#fff2a8', 0, 0.146, 0, FLAT),
    cyl(0.025, 0.027, 0.018, 8, '#fff2a8', 0, 0.15, 0),
    cyl(0.026, 0.026, 0.005, 8, K.red, 0, 0.152, 0, FLAT),
    box(0.02, 0.026, 0.01, '#ffd23f', -0.026, 0.07, 0.0, FLAT),
  ]));
  girl.rotation.order = 'YXZ';
  g.add(girl);
  const arm = live(group(0.024, 0.09, 0));
  arm.add(box(0.008, 0.045, 0.008, '#ff7aa2', 0, -0.0225, 0, FLAT));
  girl.add(arm);
  const stack = ghost(fuse('kzStack', () => [
    ...[0, 1, 2, 3, 4].map((i) => cyl(0.015, 0.015, 0.003, 9, i % 2 ? '#e0b46e' : '#d6a560', 0, i * 0.003, 0, FLAT)),
    cyl(0.0155, 0.0155, 0.006, 9, K.white, 0, 0.005, 0, FLAT),
  ]));
  g.add(stack);
  // ---- the row of four, and the thief
  const ROW = [[0.3, 0.2, false, 1], [0.46, 0.21, true, 1], [0.63, 0.19, false, 0.78], [0.8, 0.2, false, 1]];
  const row = ROW.map(([x, z, stag, s], i) => {
    const d = deerFigure(`row${i}`, { stag, k: i });
    d.position.set(x, 0, z);
    d.rotation.y = RIGHT + (dice(i + 2) - 0.5) * 0.3;
    d.scale.setScalar(s);
    g.add(d);
    return d;
  });
  const thief = deerFigure('thief', { k: 9, coat: '#b87442' });
  g.add(thief);
  span(g, [[0.22, 0.2, -0.5], [0.95, 0.2, 0.3]]);

  const START = [0.56, -0.38];
  const WALK = [[0.56, -0.38], [0.56, -0.24], [0.56, -0.02]];
  const SPOT = WALK[WALK.length - 1];
  const SNEAK = [[0.9, -0.22], [0.84, -0.13], [0.76, -0.06], [0.735, -0.04]];
  const AWAY = [[0.735, -0.04], [0.83, -0.07], [0.91, -0.11]];
  const BUY = 1.4;
  const GO = 1.8;
  const WALKED = 3.6;
  const CREEP = 3.0;
  const GRAB = 4.6;
  const FLED = 6.0;
  const BOW = 6.6;
  const at = { x: 0, z: 0, y: 0, heading: 0 };
  const hand = new THREE.Vector3();
  const mouth = new THREE.Vector3();
  const handOf = (raise) => {
    // the arm hangs from the shoulder; raised outward by `raise` radians
    hand.set(0.024 + Math.sin(raise) * 0.045, 0.09 - Math.cos(raise) * 0.045 + 0.006, 0);
    hand.applyAxisAngle(UP, girl.rotation.y);
    hand.x += girl.position.x;
    hand.y += girl.position.y;
    hand.z += girl.position.z;
    return hand;
  };
  const mouthOf = (d) => {
    const b = d.userData.neck.rotation.z;
    const mx = 0.058;
    const my = 0.044;
    mouth.set(0.042 + mx * Math.cos(b) - my * Math.sin(b), 0.082 + mx * Math.sin(b) + my * Math.cos(b), 0);
    mouth.multiplyScalar(d.scale.x);
    mouth.applyAxisAngle(UP, d.rotation.y);
    mouth.add(d.position);
    return mouth;
  };

  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t + ph;
    // ---- the girl
    let raise = 0.15;
    girl.rotation.set(0, 0, 0);
    girl.position.y = 0;
    if (s < GO) {
      girl.position.set(START[0], 0, START[1]);
      girl.rotation.y = Math.PI;
      raise = s < 0 ? 0.15 : 0.15 + hump(s, 0.2, BUY) * 1.3;
    } else if (s < WALKED) {
      const len = pathLength(WALK);
      along(WALK, ((s - GO) / (WALKED - GO)) * len, at);
      const turn = smooth((s - GO) / 0.4);
      girl.position.set(at.x, Math.abs(Math.sin((s - GO) * 9)) * 0.008, at.z);
      girl.rotation.y = lerp(Math.PI, 0, turn) ;
      raise = 2.2;
    } else {
      girl.position.set(SPOT[0], 0, SPOT[1]);
      // teasing the row, then robbed: jump, spin to the thief, back to the row, bow
      const jump = hump(s, GRAB, GRAB + 0.4);
      girl.position.y = jump * 0.035;
      const toThief = smooth((s - GRAB) / 0.35) * (1 - smooth((s - FLED + 0.2) / 0.5));
      girl.rotation.y = toThief * RIGHT + Math.sin(t * 2) * 0.05 * (s < GRAB ? 1 : 0);
      raise = s < GRAB ? 2.2 + Math.sin(t * 5) * 0.2 : 2.6 * (1 - smooth((s - GRAB - 0.6) / 0.5)) + 0.15;
      const bowNow = s < 9 ? hump(s, BOW, BOW + 1.4) : hump(cycle(s, 9, 8), 1.4, 2.6);
      girl.rotation.x = bowNow * 0.55;
    }
    arm.rotation.z = raise;
    girl.updateMatrix();
    // ---- the thief: grazing, creeping, grabbing, trotting off, munching
    let thiefHas = false;
    thief.rotation.set(0, 0, 0);
    if (s < CREEP) {
      thief.position.set(SNEAK[0][0], 0, SNEAK[0][1]);
      thief.rotation.y = Math.PI * 0.8;
      thief.userData.bow(0.9 + Math.sin(t * 1.3) * 0.1);
    } else if (s < GRAB) {
      const len = pathLength(SNEAK);
      const d = Math.min(len, ((s - CREEP) / (GRAB - 0.25 - CREEP)) * len);
      along(SNEAK, d, at);
      thief.position.set(at.x, Math.abs(Math.sin(d * 60)) * 0.004, at.z);
      thief.rotation.y = at.heading - RIGHT;
      thief.userData.bow(0.2 - smooth((s - GRAB + 0.4) / 0.3) * 0.25);
    } else if (s < FLED) {
      thiefHas = true;
      const len = pathLength(AWAY);
      const d = Math.min(len, ((s - GRAB - 0.15) / (FLED - GRAB - 0.15)) * len);
      along(AWAY, Math.max(0, d), at);
      thief.position.set(at.x, d > 0 && d < len ? Math.abs(Math.sin(d * 50)) * 0.012 : 0, at.z);
      thief.rotation.y = d > 0 ? at.heading - RIGHT : Math.PI;
      thief.userData.bow(0.1);
    } else {
      thiefHas = s < 14;
      const end = AWAY[AWAY.length - 1];
      thief.position.set(end[0], 0, end[1]);
      const face = smooth((s - FLED) / 0.6);
      thief.rotation.y = lerp(0.3, Math.PI * 1.05, face);
      const bowNow = s < 9 ? hump(s, BOW + 0.9, BOW + 2.0) : hump(cycle(s, 9, 8), 2.0, 3.0);
      thief.userData.bow(Math.max(0.05 + Math.abs(Math.sin(t * 6)) * 0.08, bowNow));
    }
    // ---- the crackers: in her hand, then in the thief's mouth, then eaten
    thief.updateMatrix();
    if (s < 0.6) stack.visible = false;
    else if (!thiefHas && s < GRAB) {
      stack.visible = true;
      const p = handOf(raise);
      stack.position.copy(p);
      stack.rotation.set(0, 0, 0);
    } else if (thiefHas) {
      stack.visible = true;
      const p = mouthOf(thief);
      stack.position.set(p.x, p.y - 0.006, p.z);
      stack.rotation.set(RIGHT * 0.9, thief.rotation.y, 0);
      const eaten = clamp01((s - FLED) / 7);
      stack.scale.set(1, 1 - eaten * 0.8, 1);
    } else stack.visible = false;
    // ---- the row: heads up for the crackers, then the bow running down the line
    row.forEach((d, i) => {
      let b = 0.15 + Math.sin(t * 0.9 + i * 1.7) * 0.1;
      if (s > GO && s < GRAB) b = 0.0;
      if (s > 0) {
        const wave = s < 9 ? hump(s, BOW + 0.2 + i * 0.25, BOW + 1.2 + i * 0.25) : hump(cycle(s, 9, 8), 0.2 + i * 0.25, 1.2 + i * 0.25);
        b = Math.max(b, wave);
      }
      d.userData.bow(b);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A deer lying down, legs tucked, as parts, nose toward +X. */
function deerLying(coat, k) {
  return [
    P(G.sph(1, 7, 5), coat, 0, 0.034, 0, { s: [0.058, 0.03, 0.032] }),
    P(G.sph(1, 6, 4), K.deerLight, -0.054, 0.04, 0, { s: [0.01, 0.016, 0.016], noCast: true }),
    box(0.03, 0.01, 0.012, coat, 0.04, 0.006, 0.022, FLAT),
    box(0.03, 0.01, 0.012, coat, 0.03, 0.006, -0.024, FLAT),
    ...[0, 1, 2, 3, 4].map((i) => box(0.006, 0.003, 0.006, K.deerLight, -0.03 + i * 0.014, 0.062, (i % 2 ? 1 : -1) * (0.01 + dice(i + k) * 0.006), FLAT)),
    beam([0.04, 0.04, 0], [0.06, 0.09, 0], 0.02, coat),
    P(G.sph(1, 6, 5), coat, 0.074, 0.1, 0, { s: [0.024, 0.016, 0.015], r: [0, 0, -0.2] }),
    box(0.01, 0.01, 0.012, K.nose, 0.097, 0.095, 0, FLAT),
    ...[-1, 1].map((s) => P(G.sph(1, 5, 4), coat, 0.06, 0.115, s * 0.018, { s: [0.006, 0.014, 0.01], r: [s * 0.7, 0, 0], noCast: true })),
  ];
}

/**
 * A few deer of the park, no two alike: by `seed` a doe grazing, a stag looking about, one lying
 * down chewing, a fawn at its mother's side. `n` 2 to 4. Heads move a little.
 */
export function kzDeerGroup({ n = 3, seed = 0 } = {}) {
  const g = group();
  const heads = [];
  for (let i = 0; i < Math.max(1, Math.min(4, n)); i++) {
    const kind = (i + seed) % 4;
    const a = (i / n) * TAU + seed;
    const x = Math.cos(a) * 0.07 * (i ? 1 : 0.3);
    const z = Math.sin(a) * 0.06 * (i ? 1 : 0.3);
    const ry = dice(i * 5 + seed) * TAU;
    if (kind === 2) {
      const d = fuse(`kzDeerLying|${seed}`, () => deerLying(K.deer, seed + i));
      d.position.set(x, 0, z);
      d.rotation.y = ry;
      g.add(d);
      continue;
    }
    const d = deerFigure(`grp${seed}|${i}`, { stag: kind === 1, k: seed * 4 + i, coat: kind === 3 ? '#c99057' : K.deer });
    d.position.set(x, 0, z);
    d.rotation.y = ry;
    if (kind === 3) d.scale.setScalar(0.7);
    g.add(d);
    heads.push([d, kind, i]);
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed;
    for (const [d, kind, i] of heads) {
      if (kind === 0) d.userData.bow(0.8 + Math.sin(t * 0.8 + i) * 0.15);
      else if (kind === 1) {
        d.userData.bow(0.1);
        d.userData.neck.rotation.y = Math.sin(t * 0.4 + i) * 0.5;
      } else d.userData.bow(0.3 + Math.sin(t * 1.1 + i) * 0.3);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: Tea and Sweets
//
// A still life on tatami, everything far larger than life: the lacquer tray is 1.1 across.

/** Where the tray lies on the face, and its turn: the tea scene works in the tray's frame. */
const TRAY = { x: 0.02, z: -0.08, ry: -8 * (Math.PI / 180), top: 0.035 };
/** Where the dango plate lies on the face, and its turn. */
const DANGO = { x: 0.12, z: 0.66, ry: -8 * (Math.PI / 180), top: 0.022 };
/** Tray-frame (u, v) to face coordinates. */
function onTray(u, v, frame = TRAY) {
  const c = Math.cos(frame.ry);
  const s = Math.sin(frame.ry);
  return [frame.x + u * c + v * s, frame.z - u * s + v * c];
}

/** The teapot with its side handle, as parts about its foot; spout toward +x, handle toward -z. */
function teapotParts() {
  const body = '#b8562f';
  const dark = '#8a3d22';
  return [
    P(turned([[0.06, 0], [0.095, 0.02], [0.11, 0.06], [0.104, 0.1], [0.08, 0.125], [0.06, 0.13], [0, 0.13]], 14), body, 0, 0, 0),
    P(turned([[0.064, 0], [0.066, 0.01], [0.05, 0.022], [0.016, 0.03], [0.014, 0.04], [0.02, 0.046], [0, 0.05]], 12), dark, 0, 0.126, 0),
    P(G.tor(0.105, 0.005, 4, 16), '#f2e6cc', 0, 0.07, 0, { r: [RIGHT, 0, 0], noCast: true }),
    // the spout, rising
    P(bar([[0.09, 0.05, 0], [0.13, 0.08, 0], [0.16, 0.12, 0], [0.172, 0.145, 0]], 0.016, { sides: 6, seg: 8 }), body, 0, 0, 0),
    P(G.cyl(0.012, 0.012, 0.008, 6), dark, 0.172, 0.148, 0, { noCast: true }),
    // the straight side handle, a little upturned
    P(G.cyl(0.022, 0.018, 0.13, 7), dark, 0, 0.085, -0.15, { r: [RIGHT - 0.25, 0, 0] }),
    P(G.cyl(0.024, 0.024, 0.008, 7), '#f2e6cc', 0, 0.098, -0.205, { r: [RIGHT - 0.25, 0, 0], noCast: true }),
  ];
}

/**
 * The tray of tea things: black lacquer with a red bed, gilt maple leaves on the rim; on it two
 * cups of green tea, the dark tea bowl with its gold-mended crack, the whisk's white stand, the
 * lacquer caddy with the bamboo scoop across it, a purple silk cloth folded, and a celadon plate
 * of sweets shaped like the season: a cherry flower, a rabbit, a chestnut, a maple leaf, a rice
 * cake in its leaf. The teapot, the whisk and the foam in the bowl are the scene's.
 */
export function kzTeaTray() {
  const g = group();
  const W = 1.1;
  const D = 0.68;
  const H = TRAY.top;
  // ---- the tray
  g.add(P(slabRect(W, D, 0.08), K.lacquer, 0, 0, 0));
  g.add(P(slabRect(W - 0.06, D - 0.06, 0.06, 0.008), K.lacquerRed, 0, 0, 0));
  for (const s of [-1, 1]) {
    g.add(blk(W - 0.08, 0.05, 0.022, K.lacquer, 0, 0, s * (D / 2 - 0.011)));
    g.add(blk(0.022, 0.05, D - 0.08, K.lacquer, s * (W / 2 - 0.011), 0, 0));
    g.add(box(W - 0.1, 0.004, 0.006, gold(), 0, 0.05, s * (D / 2 - 0.011), FLAT));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.04, 0.04, 0.05, 10, K.lacquer, sx * (W / 2 - 0.04), 0, sz * (D / 2 - 0.04)));
  for (const [x, z, a] of [[-0.42, -0.31, 0.3], [0.45, 0.31, 2.1], [0.2, -0.31, 1.2]]) g.add(...mapleLeaf(0.028, gold(), x, 0.052, z, a));
  const y = H;
  // ---- the cups: one white with a blue band, one celadon with running glaze
  const cup = (x, z, glaze, band) => {
    const [cx, cz] = [x, z];
    g.add(P(turned([[0.036, 0], [0.04, 0.004], [0.046, 0.04], [0.05, 0.085], [0.044, 0.085], [0.04, 0.012], [0, 0.012]], 12), glaze, cx, y, cz));
    g.add(cyl(0.044, 0.044, 0.004, 12, '#c9c25a', cx, y + 0.07, cz, FLAT));
    g.add(P(G.tor(0.047, 0.004, 4, 14), band, cx, y + 0.05, cz, { r: [RIGHT, 0, 0], noCast: true }));
  };
  cup(-0.05, 0.15, '#fbf7ee', '#3a5fb0');
  cup(0.09, 0.2, '#a9cdb0', '#6f9e7a');
  // ---- the tea bowl: black, a gold seam where it was mended, foam inside (the scene's)
  g.add(P(turned([[0.06, 0], [0.064, 0.012], [0.09, 0.03], [0.1, 0.07], [0.096, 0.082], [0.088, 0.075], [0.08, 0.03], [0, 0.026]], 14), '#2e2629', 0.24, y, -0.06));
  g.add(P(bar([[0.24 + 0.098, y + 0.07, -0.06 + 0.012], [0.24 + 0.094, y + 0.05, -0.06 + 0.03], [0.24 + 0.088, y + 0.035, -0.06 + 0.02], [0.24 + 0.08, y + 0.02, -0.06 + 0.04]], 0.0035, { sides: 3 }), gold(), 0, 0, 0, FLAT));
  // ---- the whisk's stand
  g.add(P(turned([[0.03, 0], [0.032, 0.01], [0.02, 0.03], [0.022, 0.05], [0.014, 0.056], [0, 0.056]], 10), '#f6f2ea', 0.42, y, 0.14));
  // ---- the caddy and the scoop
  g.add(P(turned([[0.04, 0], [0.046, 0.01], [0.048, 0.05], [0.044, 0.068], [0.03, 0.074], [0, 0.075]], 14), K.lacquer, 0.42, y, -0.17));
  g.add(...mapleLeaf(0.02, gold(), 0.42, y + 0.075, -0.17, 0.4));
  g.add(P(bar([[0.36, y + 0.08, -0.2], [0.44, y + 0.083, -0.165], [0.5, y + 0.082, -0.15], [0.505, y + 0.088, -0.148]], 0.006, { sides: 4 }), K.bamboo, 0, 0, 0, FLAT));
  // ---- the silk cloth, folded
  g.add(blk(0.12, 0.012, 0.09, '#7a3f9a', 0.06, y, -0.2));
  g.add(P(G.box(0.12, 0.006, 0.045), '#8f52b0', 0.06, y + 0.015, -0.222, { r: [0.12, 0, 0] }));
  // ---- the plate of sweets
  const px = -0.3;
  const pz = 0.16;
  g.add(P(turned([[0.15, 0], [0.17, 0.02], [0.18, 0.026], [0, 0.026]], 4, TAU, Math.PI / 4), '#9cc9b4', px, y, pz));
  g.add(blk(0.21, 0.002, 0.21, '#b5dccb', px, y + 0.026, pz, FLAT));
  const top = y + 0.028;
  // a cherry flower: five petals round a yellow heart
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    g.add(P(G.sph(1, 6, 4), '#ffb3cc', px - 0.05 + Math.sin(a) * 0.022, top + 0.014, pz - 0.05 + Math.cos(a) * 0.022, { s: [0.02, 0.014, 0.016], r: [0, a, 0] }));
  }
  g.add(ball(0.009, '#ffd23f', px - 0.05, top + 0.024, pz - 0.05, FLAT));
  // a white rabbit: red eyes, pink ears
  g.add(P(G.sph(1, 8, 5), '#fffaf2', px + 0.05, top + 0.018, pz - 0.045, { s: [0.04, 0.022, 0.028] }));
  for (const s of [-1, 1]) {
    g.add(P(G.sph(1, 5, 4), '#ffb3c6', px + 0.075, top + 0.036, pz - 0.045 + s * 0.01, { s: [0.016, 0.005, 0.007], r: [0, 0, 0.5], noCast: true }));
    g.add(ball(0.0035, K.red, px + 0.083, top + 0.026, pz - 0.045 + s * 0.012, FLAT));
  }
  // a chestnut, its pale foot
  g.add(P(turned([[0.026, 0], [0.03, 0.012], [0.02, 0.03], [0.004, 0.04], [0, 0.042]], 8), '#8a4a2a', px - 0.045, top, pz + 0.05));
  g.add(cyl(0.027, 0.026, 0.01, 8, '#f0d9a6', px - 0.045, top, pz + 0.05, FLAT));
  // a maple leaf in orange
  g.add(...mapleLeaf(0.04, '#ff8a2c', px + 0.05, top + 0.01, pz + 0.05, 0.6));
  // a rice cake in its oak leaf
  g.add(P(G.sph(1, 7, 5), '#5fa84a', px, top + 0.012, pz + 0.002, { s: [0.04, 0.012, 0.03], r: [0, 0.4, 0] }));
  g.add(P(G.sph(1, 7, 5), '#fff4f6', px + 0.004, top + 0.02, pz, { s: [0.03, 0.016, 0.024], r: [0, 0.4, 0] }));
  // the wooden pick
  g.add(box(0.15, 0.004, 0.006, '#c99a5e', px + 0.02, top + 0.002, pz + 0.098, { r: [0, 0.1, 0], noCast: true }));
  return g;
}

/** A rounded-corner slab `w` x `d`, `h` high, standing on y0. */
function slabRect(w, d, r, y0 = 0, h = 0.02) {
  return geo(`kzSlabRect|${mm(w)}|${mm(d)}|${mm(r)}|${mm(y0)}|${mm(h)}`, () => {
    const s = new THREE.Shape();
    const hx = w / 2;
    const hz = d / 2;
    s.moveTo(-hx + r, -hz);
    s.lineTo(hx - r, -hz);
    s.quadraticCurveTo(hx, -hz, hx, -hz + r);
    s.lineTo(hx, hz - r);
    s.quadraticCurveTo(hx, hz, hx - r, hz);
    s.lineTo(-hx + r, hz);
    s.quadraticCurveTo(-hx, hz, -hx, hz - r);
    s.lineTo(-hx, -hz + r);
    s.quadraticCurveTo(-hx, -hz, -hx + r, -hz);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 4 });
    g.rotateX(-RIGHT);
    g.translate(0, y0, 0);
    return g;
  });
}

/** A maple leaf lying flat: five pointed lobes and a stalk. Returns the meshes. */
function mapleLeaf(r, color, x, y, z, a = 0) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const b = a + (i - 2) * 0.62;
    const len = i === 2 ? r : i === 0 || i === 4 ? r * 0.62 : r * 0.88;
    out.push(P(G.cone(len * 0.28, len, 4), color, x + Math.sin(b) * len * 0.5, y, z + Math.cos(b) * len * 0.5, { r: [RIGHT, b, 0], s: [1, 1, 0.3], noCast: true }));
  }
  out.push(box(0.003, 0.003, r * 0.5, color, x - Math.sin(a) * r * 0.25, y, z - Math.cos(a) * r * 0.25, { r: [0, a, 0], noCast: true }));
  return out;
}

/** Three dumplings on a bamboo skewer lying along X (top end toward +x), as parts. */
function skewerParts(bite = false) {
  const p = [box(0.26, 0.006, 0.006, K.bamboo, -0.02, 0.0, 0, FLAT)];
  const tints = ['#8fd06a', '#fffaf0', '#ffa3c4'];
  tints.forEach((c, i) => {
    if (bite && i === 2) return;
    p.push(P(G.sph(0.034, 8, 6), c, -0.06 + i * 0.07, 0.03, 0));
  });
  return p;
}

/**
 * The dumplings: a long blue-and-white plate with two skewers of three (green, white, pink) and a
 * brush of sweet sauce in a little dish; the third skewer is the scene's (a sparrow comes for it).
 */
export function kzDango() {
  const g = group();
  g.add(P(slabRect(0.52, 0.17, 0.03, 0, 0.018), '#f6f4ee', 0, 0, 0));
  g.add(P(slabRect(0.5, 0.15, 0.025, 0.018, 0.004), '#3a5fb0', 0, 0, 0));
  g.add(P(slabRect(0.44, 0.11, 0.02, 0.0185, 0.004), '#f6f4ee', 0, 0, 0));
  for (const [i, z] of [[0, -0.045], [1, 0.0]]) {
    const s = group(0, DANGO.top + 0.004, z);
    s.rotation.y = (i - 0.5) * 0.06;
    s.add(...skewerParts(false));
    g.add(s);
  }
  // a little dish of glossy sauce with a brush
  g.add(P(turned([[0.03, 0], [0.04, 0.016], [0.034, 0.016], [0, 0.006]], 10), '#f6f4ee', 0.3, 0, -0.04));
  g.add(cyl(0.032, 0.032, 0.003, 10, '#a8552a', 0.3, 0.012, -0.04, FLAT));
  g.add(beam([0.29, 0.016, -0.04], [0.36, 0.05, -0.08], 0.006, K.bamboo, FLAT));
  return g;
}

/**
 * An open folding fan lying on the mat: bamboo ribs, pleated paper, a red sun and a band of
 * waves along its edge, a tassel at the pivot.
 */
export function kzFan({ r = 0.34, spread = 2.6 } = {}) {
  const g = group();
  const n = 14;
  const r0 = 0.11;
  for (let i = 0; i < n; i++) {
    const a0 = -spread / 2 + (i / n) * spread;
    const a1 = -spread / 2 + ((i + 1) / n) * spread;
    const am = (a0 + a1) / 2;
    const tilt = i % 2 ? 0.1 : -0.1;
    const panel = (ra, rb, color, y) => {
      const ra2 = ra;
      const w = (rb - ra2);
      const wide = 2 * Math.sin((a1 - a0) / 2) * (ra2 + rb) / 2;
      const m = P(G.box(mm(wide + 0.004), 0.003, mm(w)), color, Math.sin(am) * (ra2 + w / 2), y, Math.cos(am) * (ra2 + w / 2), { r: [0, am, tilt], noCast: true });
      return m;
    };
    g.add(panel(r0, r * 0.78, '#fff4dc', 0.014));
    g.add(panel(r * 0.78, r * 0.86, '#2f5fa8', 0.014));
    g.add(panel(r * 0.86, r * 0.9, '#fffaf2', 0.014));
    g.add(panel(r * 0.9, r, '#2f5fa8', 0.014));
    // the rib under each fold
    g.add(P(G.box(0.006, 0.006, mm(r - 0.01)), K.bambooDark, Math.sin(a0) * (r / 2), 0.008, Math.cos(a0) * (r / 2), { r: [0, a0, 0], noCast: true }));
  }
  g.add(P(G.box(0.012, 0.008, mm(r)), K.bambooDark, Math.sin(spread / 2) * (r / 2), 0.012, Math.cos(spread / 2) * (r / 2), { r: [0, spread / 2, 0] }));
  g.add(P(G.box(0.012, 0.008, mm(r)), K.bambooDark, Math.sin(-spread / 2) * (r / 2), 0.012, Math.cos(-spread / 2) * (r / 2), { r: [0, -spread / 2, 0] }));
  // the red sun
  g.add(cyl(0.055, 0.055, 0.004, 14, K.red, 0, 0.016, r * 0.5, FLAT));
  // the pivot and its tassel
  g.add(cyl(0.012, 0.012, 0.02, 8, K.bambooDark, 0, 0, 0));
  g.add(cyl(0.006, 0.006, 0.004, 6, gold(), 0, 0.02, 0, FLAT));
  g.add(P(bar([[0, 0.01, -0.01], [-0.02, 0.006, -0.05], [-0.01, 0.004, -0.09]], 0.004, { sides: 4 }), '#e8452f', 0, 0, 0, FLAT));
  g.add(P(G.cone(0.014, 0.04, 6), '#e8452f', -0.01, 0.01, -0.11, { r: [RIGHT, 0, 0], noCast: true }));
  return g;
}

/** A paper crane, as parts: pointed body, wings raised in a V, neck and tail up, the head bent. */
function craneParts(paper, inner, k = 1, lift = 0.5) {
  const s = (v) => v * k;
  const p = [
    P(G.cone(s(0.03), s(0.14), 4), paper, 0, s(0.03), 0, { r: [0, 0, RIGHT], s: [1, 1, 0.55] }),
    P(G.cone(s(0.03), s(0.14), 4), paper, 0, s(0.03), 0, { r: [0, 0, -RIGHT], s: [1, 1, 0.55] }),
    P(G.cone(s(0.012), s(0.12), 3), paper, s(0.1), s(0.08), 0, { r: [0, 0, -0.75] }),
    P(G.cone(s(0.012), s(0.11), 3), paper, s(-0.1), s(0.08), 0, { r: [0, 0, 0.75] }),
    P(G.cone(s(0.008), s(0.03), 3), paper, s(0.15), s(0.125), 0, { r: [0, 0, -2.2], noCast: true }),
  ];
  for (const side of [-1, 1]) {
    p.push(P(G.box(s(0.12), s(0.004), s(0.1)), side > 0 ? paper : inner, 0, s(0.05) + Math.sin(lift) * s(0.045), side * Math.cos(lift) * s(0.05), { r: [side * lift, 0, 0], noCast: true }));
  }
  return p;
}

/** Two folded paper cranes on the mat, an indigo one with white dots and a small gold one. */
export function kzCranes() {
  const g = group();
  const a = group(0, 0, 0);
  a.rotation.y = 0.5;
  a.add(...craneParts('#2f4f9a', '#e8ecf6', 1.2, 0.6));
  for (let i = 0; i < 6; i++) a.add(ball(0.006, '#ffffff', -0.05 + i * 0.02, 0.06 + (i % 2) * 0.01, (i % 2 ? 1 : -1) * 0.05, FLAT));
  g.add(a);
  const b = group(0.1, 0, 0.12);
  b.rotation.y = 2.4;
  b.add(...craneParts(gold(), '#fff2c0', 0.8, 0.35));
  g.add(b);
  return g;
}

/**
 * The iron kettle on its brazier: a blue-and-white porcelain fire bowl, grey ash, glowing coals,
 * a three-pronged stand, and the kettle with its rows of little bumps, its spout and its arched
 * handle; steam comes and goes from the spout.
 */
export function kzKettle() {
  const g = group();
  g.add(P(turned([[0.1, 0], [0.13, 0.03], [0.14, 0.09], [0.13, 0.12], [0.12, 0.12], [0.11, 0.1], [0, 0.1]], 14), '#f6f4ee', 0, 0, 0));
  for (const y of [0.025, 0.1]) g.add(P(G.tor(0.135, 0.006, 4, 16), '#2f4f9a', 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.add(box(0.03, 0.03, 0.004, '#2f4f9a', Math.sin(a) * 0.139, 0.063, Math.cos(a) * 0.139, { r: [0, a, Math.PI / 4], noCast: true }));
  }
  g.add(cyl(0.11, 0.11, 0.004, 14, '#cfc9c2', 0, 0.1, 0, FLAT));
  for (let i = 0; i < 5; i++) g.add(P(G.box(0.03, 0.02, 0.026), ember(), (dice(i) - 0.5) * 0.08, 0.108, (dice(i + 4) - 0.5) * 0.08, { r: [0, i, 0], noCast: true }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    g.add(beam([Math.sin(a) * 0.09, 0.1, Math.cos(a) * 0.09], [Math.sin(a) * 0.06, 0.16, Math.cos(a) * 0.06], 0.008, K.iron, FLAT));
  }
  // the kettle
  const ky = 0.15;
  const iron = '#3d3a46';
  g.add(P(turned([[0.04, 0], [0.085, 0.02], [0.1, 0.06], [0.092, 0.1], [0.06, 0.12], [0.03, 0.125], [0, 0.125]], 12), iron, 0, ky, 0));
  for (let row = 0; row < 3; row++) {
    const yy = ky + 0.04 + row * 0.025;
    const rr = row === 1 ? 0.101 : 0.096;
    for (let i = 0; i < 12; i++) {
      const a = ((i + row * 0.5) / 12) * TAU;
      g.add(P(G.sph(0.006, 4, 3), '#4a4654', Math.sin(a) * rr, yy, Math.cos(a) * rr, { noCast: true }));
    }
  }
  g.add(P(turned([[0.032, 0], [0.034, 0.008], [0.02, 0.014], [0.006, 0.016], [0.008, 0.024], [0, 0.026]], 10), '#2b2833', 0, ky + 0.12, 0));
  g.add(P(bar([[0.08, ky + 0.05, 0], [0.12, ky + 0.08, 0], [0.14, ky + 0.11, 0]], 0.014, { sides: 6 }), iron, 0, 0, 0));
  g.add(P(bar([[-0.07, ky + 0.1, 0], [-0.075, ky + 0.2, 0], [0, ky + 0.235, 0], [0.075, ky + 0.2, 0], [0.07, ky + 0.1, 0]], 0.007, { sides: 5 }), '#2b2833', 0, 0, 0, FLAT));
  // steam from the spout
  const puffs = [0, 1, 2].map((i) => {
    const p = ghost(live(P(G.ico(0.022, 0), '#ffffff', 0, 0, 0, FLAT)));
    g.add(p);
    return p;
  });
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    puffs.forEach((p, i) => {
      const k = (t * 0.45 + i / 3) % 1;
      p.position.set(0.15 + k * 0.06, ky + 0.12 + k * 0.2, Math.sin(t + i) * 0.02);
      p.scale.setScalar(0.5 + k * 1.5);
      p.visible = k < 0.9;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A tall vase with a camellia branch: dark leaves, two red flowers, one fallen on the mat. */
export function kzVase() {
  const g = group();
  g.add(P(turned([[0.05, 0], [0.07, 0.04], [0.065, 0.12], [0.035, 0.2], [0.03, 0.24], [0.04, 0.26], [0, 0.26]], 12), '#c7b48a', 0, 0, 0));
  g.add(P(G.tor(0.066, 0.005, 4, 14), '#6b4a3a', 0, 0.08, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(bar([[0, 0.24, 0], [0.04, 0.34, 0.01], [0.1, 0.4, -0.02], [0.16, 0.42, 0.0]], 0.006, { sides: 4 }), '#5a3a2a', 0, 0, 0, FLAT));
  g.add(P(bar([[0.03, 0.31, 0.0], [-0.03, 0.38, 0.03], [-0.07, 0.44, 0.02]], 0.005, { sides: 4 }), '#5a3a2a', 0, 0, 0, FLAT));
  const leaves = [[0.06, 0.36, 0.03, 0.4], [0.12, 0.41, -0.03, 1.2], [-0.04, 0.4, 0.05, 2.2], [0.16, 0.43, 0.02, 0.3], [-0.06, 0.43, -0.02, 2.9], [0.09, 0.39, 0.03, 1.8]];
  for (const [x, y, z, a] of leaves) g.add(P(G.sph(1, 5, 3), '#2f7a4a', x, y, z, { s: [0.026, 0.008, 0.014], r: [0.3, a, 0.3] }));
  const flower = (x, y, z, k = 1) => {
    const out = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      out.push(P(G.sph(1, 5, 4), '#d81f3a', x + Math.sin(a) * 0.02 * k, y, z + Math.cos(a) * 0.02 * k, { s: [0.02 * k, 0.012 * k, 0.016 * k], r: [0, a, 0.4] }));
    }
    out.push(ball(0.01 * k, '#ffd23f', x, y + 0.008 * k, z, FLAT));
    return out;
  };
  g.add(...flower(0.1, 0.42, 0.0));
  g.add(...flower(-0.07, 0.45, 0.02, 0.85));
  g.add(...flower(0.16, 0.012, 0.1, 0.9));
  return g;
}

/** A tiered lacquer box, its lid off and leaning, the top tier full of little star candies. */
export function kzSweetsBox() {
  const g = group();
  g.add(blk(0.2, 0.06, 0.2, K.lacquer, 0, 0, 0));
  g.add(blk(0.204, 0.004, 0.204, gold(), 0, 0.058, 0, FLAT));
  g.add(blk(0.2, 0.06, 0.2, K.lacquer, 0, 0.062, 0));
  g.add(blk(0.18, 0.002, 0.18, K.lacquerRed, 0, 0.11, 0, FLAT));
  const tints = ['#ffb3cc', '#fffaf0', '#b5dcff', '#fff2a8', '#c9f0b4', '#ffd0a8'];
  for (let i = 0; i < 26; i++) g.add(P(G.ico(0.011, 0), tints[i % tints.length], (dice(i) - 0.5) * 0.15, 0.116 + dice(i + 40) * 0.008, (dice(i + 20) - 0.5) * 0.15, { r: [i, i * 2, 0], noCast: true }));
  const lid = group(-0.13, 0, 0);
  lid.rotation.z = 1.25;
  lid.add(blk(0.02, 0.21, 0.21, K.lacquer, 0, 0, 0));
  lid.add(...mapleLeaf(0.05, gold(), -0.011, 0.11, 0, 0.3).map((m) => {
    m.rotation.x += 0;
    return m;
  }));
  g.add(lid);
  return g;
}

/** A sparrow, nose toward +x, as parts: brown back, cream belly, a black bib, a chestnut cap. */
function sparrowParts() {
  return [
    P(G.sph(1, 7, 5), '#a8743f', 0, 0.045, 0, { s: [0.05, 0.035, 0.033] }),
    P(G.sph(1, 6, 4), '#f2e6cf', 0.01, 0.035, 0, { s: [0.038, 0.024, 0.028], noCast: true }),
    ball(0.026, '#8a4f2a', 0.045, 0.075, 0, null, 7, 5),
    P(G.sph(1, 5, 4), '#f6efe2', 0.05, 0.068, 0, { s: [0.018, 0.016, 0.027], noCast: true }),
    box(0.012, 0.014, 0.012, K.ink, 0.062, 0.058, 0, FLAT),
    ...[-1, 1].map((s) => ball(0.006, K.ink, 0.06, 0.08, s * 0.02, FLAT)),
    P(G.cone(0.008, 0.02, 4), '#3a3036', 0.08, 0.074, 0, { r: [0, 0, -RIGHT], noCast: true }),
    box(0.045, 0.006, 0.026, '#7a4f2a', -0.06, 0.055, 0, { r: [0, 0, 0.25] }),
    ...[-1, 1].map((s) => P(G.box(0.05, 0.01, 0.012), '#6e4630', -0.01, 0.055, s * 0.03, { r: [0, s * 0.1, 0.1], noCast: true })),
    ...[-1, 1].map((s) => box(0.004, 0.02, 0.004, '#c98a5a', 0.0, 0.01, s * 0.012, FLAT)),
  ];
}

/**
 * Tea and Sweets, the little scene (stand it at the face centre). The kettle sighs; the teapot
 * lifts itself off the tray, pours a thread of tea into one cup and then the other, and sets
 * itself down. The whisk hops off its stand into the black bowl, whisks the tea into a green
 * foam and hops back. A sparrow hops in across the mat to the dumplings, plucks the pink one off
 * the last skewer and hops away with it; the red paper crane flutters up after it, circles the
 * tray and settles again. Then now and again the crane stirs, and the sparrow comes back to look.
 */
export function kzTeaScene() {
  const g = group();
  const Y = TRAY.top;
  const ry = TRAY.ry;
  // ---- the teapot and its thread of tea
  const pot = ghost(live(group()));
  pot.add(fuse('kzTeapot', teapotParts));
  pot.rotation.order = 'YXZ';
  g.add(pot);
  const stream = ghost(live(P(G.cyl(0.006, 0.006, 1, 5), glow('#d8cf6a', '#7a6a10', 0.2), 0, 0, 0, FLAT)));
  g.add(stream);
  const HOME = [-0.36, -0.1];
  const CUPS = [[-0.05, 0.15], [0.09, 0.2]];
  // ---- the whisk and the foam
  const whisk = ghost(live(group()));
  whisk.add(fuse('kzWhisk', () => {
    const p = [cyl(0.012, 0.012, 0.06, 8, K.bamboo, 0, 0.055, 0), P(G.tor(0.013, 0.003, 3, 8), K.bambooDark, 0, 0.07, 0, { r: [RIGHT, 0, 0], noCast: true })];
    p.push(P(turned([[0.004, 0], [0.024, 0.01], [0.03, 0.03], [0.016, 0.055], [0.0, 0.056]], 14), '#f2dc9e', 0, 0, 0));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      p.push(P(bar([[Math.sin(a) * 0.004, 0.0, Math.cos(a) * 0.004], [Math.sin(a) * 0.028, 0.02, Math.cos(a) * 0.028], [Math.sin(a) * 0.014, 0.055, Math.cos(a) * 0.014]], 0.0018, { sides: 3 }), K.bambooDark, 0, 0, 0, FLAT));
    }
    return p;
  }));
  g.add(whisk);
  const BOWL = [0.24, -0.06];
  const STAND = [0.42, 0.14];
  const foam = live(P(G.cyl(0.08, 0.08, 0.006, 14), '#8fc84a', 0, 0, 0, FLAT));
  g.add(foam);
  const froth = live(P(G.cyl(0.05, 0.05, 0.004, 12), '#c3e27a', 0, 0, 0, FLAT));
  g.add(froth);
  // ---- the last skewer of dumplings, the sparrow, the red crane
  const skewer = ghost(live(group()));
  skewer.add(fuse('kzSkewer|bite', () => skewerParts(true)));
  g.add(skewer);
  const pink = ghost(live(P(G.sph(0.034, 8, 6), '#ffa3c4', 0, 0, 0)));
  g.add(pink);
  const bird = ghost(fuse('kzSparrow', sparrowParts));
  bird.rotation.order = 'YXZ';
  g.add(bird);
  const crane = ghost(live(group()));
  const craneUp = fuse('kzCraneRed|up', () => craneParts('#e2392f', '#fff1e6', 1.0, 0.9));
  const craneDown = fuse('kzCraneRed|down', () => craneParts('#e2392f', '#fff1e6', 1.0, -0.2));
  crane.add(craneUp, craneDown);
  crane.scale.setScalar(1.3);
  g.add(crane);
  const CRANE = [0.66, 0.36];
  const burstSteam = burst('kzKettleSigh', ['#ffffff', '#f4f2f8', '#ffffff', '#e8e6f0', '#ffffff'], 0.4);
  g.add(burstSteam);
  span(g, [[-0.6, 0.5, -0.5], [1, 0.5, 1], [-0.6, 0.1, 0.9]]);

  const face = (u, v) => onTray(u, v);
  const skewerAt = onTray(0.0, 0.045, DANGO);
  const pinkHome = onTray(0.08, 0.045, DANGO);
  const BIRD_IN = [[1.05, 0.98], [0.82, 0.88], [0.6, 0.82], pinkHome.slice()];
  BIRD_IN[3] = [pinkHome[0] + 0.1, pinkHome[1] + 0.07];
  const BIRD_OUT = [BIRD_IN[3], [0.7, 0.9], [0.92, 1.0], [1.12, 1.05]];
  const at = { x: 0, z: 0, y: 0, heading: 0 };

  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t + ph;
    // ---- the kettle's sigh
    burstPose(burstSteam, s < 0.2 ? -1 : (s - 0.2) / 1.0, 0.66 + 0.18, 0.5, -0.66, { size: 0.12, height: 0.1 });
    // ---- the teapot: lift, carry, tilt, pour; twice
    const POUR = [[1.0, 2.6], [2.6, 4.2]];
    let px = HOME[0];
    let pz = HOME[1];
    let lift = 0;
    let tilt = 0;
    let pouring = -1;
    const SPOUT = 0.17;
    const potAim = (c) => [c[0] - SPOUT, c[1]];
    if (s >= 1.0 && s < 5.0) {
      const goTo = (from, to, k) => [lerp(from[0], to[0], k), lerp(from[1], to[1], k)];
      const c1 = potAim(CUPS[0]);
      const c2 = potAim(CUPS[1]);
      let p;
      if (s < 1.5) {
        lift = smooth((s - 1.0) / 0.5);
        p = HOME;
      } else if (s < 2.0) {
        lift = 1;
        p = goTo(HOME, c1, smooth((s - 1.5) / 0.5));
      } else if (s < 3.0) {
        lift = 1;
        p = c1;
        tilt = hump(s, 2.0, 3.0);
        if (s > 2.25 && s < 2.75) pouring = 0;
      } else if (s < 3.4) {
        lift = 1;
        p = goTo(c1, c2, smooth((s - 3.0) / 0.4));
      } else if (s < 4.4) {
        lift = 1;
        p = c2;
        tilt = hump(s, 3.4, 4.4);
        if (s > 3.65 && s < 4.15) pouring = 1;
      } else {
        const k = smooth((s - 4.4) / 0.5);
        p = goTo(c2, HOME, k);
        lift = s < 4.75 ? 1 : 1 - smooth((s - 4.75) / 0.25);
      }
      [px, pz] = p;
    }
    const [wx, wz] = face(px, pz);
    pot.position.set(wx, Y + lift * 0.17, wz);
    pot.rotation.set(0, ry, -tilt * 0.75);
    stream.visible = pouring >= 0;
    if (pouring >= 0) {
      const [cx, cz] = face(CUPS[pouring][0], CUPS[pouring][1]);
      const top = Y + 0.17 + 0.11;
      const bottom = Y + 0.072;
      stream.position.set(cx, (top + bottom) / 2, cz);
      stream.scale.set(1, top - bottom, 1);
    }
    // ---- the whisk: hop into the bowl, whisk, hop back
    let wu = STAND[0];
    let wv = STAND[1];
    let wy = Y + 0.05;
    let whisking = 0;
    if (s >= 4.8 && s < 7.6) {
      if (s < 5.3) {
        const k = smooth((s - 4.8) / 0.5);
        wu = lerp(STAND[0], BOWL[0], k);
        wv = lerp(STAND[1], BOWL[1], k);
        wy = lerp(Y + 0.05, Y + 0.035, k) + Math.sin(k * Math.PI) * 0.12;
      } else if (s < 7.1) {
        wu = BOWL[0];
        wv = BOWL[1];
        wy = Y + 0.035;
        whisking = 1;
      } else {
        const k = smooth((s - 7.1) / 0.5);
        wu = lerp(BOWL[0], STAND[0], k);
        wv = lerp(BOWL[1], STAND[1], k);
        wy = lerp(Y + 0.035, Y + 0.05, k) + Math.sin(k * Math.PI) * 0.12;
      }
    }
    const zig = whisking ? Math.sin(t * 22) * 0.035 : 0;
    const [whx, whz] = face(wu + zig, wv);
    whisk.position.set(whx, wy, whz);
    whisk.rotation.set(0, 0, whisking ? Math.sin(t * 22) * 0.2 : 0);
    const frothed = s < 0 ? 1 : clamp01((s - 5.3) / 1.6);
    const [bx, bz] = face(BOWL[0], BOWL[1]);
    foam.position.set(bx, Y + 0.058 + frothed * 0.008, bz);
    froth.position.set(bx + Math.sin(t * 0.5) * 0.01, Y + 0.063 + frothed * 0.008, bz);
    froth.scale.setScalar(0.3 + frothed * 0.9);
    // ---- the skewer, and the pink dumpling the sparrow takes
    skewer.position.set(skewerAt[0], DANGO.top + 0.004, skewerAt[1]);
    skewer.rotation.y = DANGO.ry + 0.04;
    // the first visit takes the dumpling; later visits (every 14 s from 16) only look
    const first = s < 16;
    const r = first ? s - 7.4 : (s - 16) % 14;
    const IN = 1.8;
    const PECK = 0.8;
    const OUT = 1.6;
    let bird_x = BIRD_IN[0][0];
    let bird_z = BIRD_IN[0][1];
    let bird_y = 0;
    let heading = -RIGHT;
    let shown = s >= 0 && r >= 0 && r < IN + PECK + OUT;
    if (shown && r < IN) {
      const len = pathLength(BIRD_IN);
      const d = Math.min(len, (r / (IN - 0.2)) * len);
      along(BIRD_IN, d, at);
      bird_x = at.x;
      bird_z = at.z;
      bird_y = Math.abs(Math.sin(d * 28)) * 0.025 * (d < len ? 1 : 0);
      heading = at.heading - RIGHT;
    } else if (shown && r < IN + PECK) {
      [bird_x, bird_z] = BIRD_IN[3];
      heading = Math.atan2(pinkHome[0] - bird_x, pinkHome[1] - bird_z) - RIGHT;
    } else if (shown) {
      const len = pathLength(BIRD_OUT);
      const d = Math.min(len, ((r - IN - PECK) / OUT) * len);
      along(BIRD_OUT, d, at);
      bird_x = at.x;
      bird_z = at.z;
      bird_y = Math.abs(Math.sin(d * 28)) * 0.03 + smooth(d / len) * 0.1;
      heading = at.heading - RIGHT;
    }
    bird.visible = shown;
    bird.position.set(bird_x, bird_y, bird_z);
    bird.rotation.set(0, heading, shown && r >= IN && r < IN + PECK ? -hump(r, IN, IN + 0.5) * 0.5 : 0);
    // the dumpling: on the skewer, then in the beak, then gone for good
    const taken = s >= 0 && first && r >= IN + 0.35;
    const eaten = s >= 0 && (!first || r >= IN + PECK + OUT);
    pink.visible = !eaten;
    if (taken && !eaten) {
      const c = Math.cos(heading);
      const sn = Math.sin(heading);
      pink.position.set(bird_x + 0.1 * c, bird_y + 0.07, bird_z - 0.1 * sn);
      pink.scale.setScalar(0.55);
    } else {
      pink.position.set(pinkHome[0], DANGO.top + 0.004 + 0.03, pinkHome[1]);
      pink.scale.setScalar(1);
    }
    // ---- the red crane: rests, flutters up after the sparrow, circles the tray, settles
    let cx = CRANE[0];
    let cz = CRANE[1];
    let cy = 0;
    let cr = -2.2;
    let flying = false;
    const FLY = 9.6;
    if (s >= FLY && s < FLY + 3.4) {
      flying = true;
      const k = (s - FLY) / 3.4;
      const a = k * TAU;
      cx = CRANE[0] - 0.45 + 0.45 * Math.cos(a);
      cz = CRANE[1] - 0.3 * Math.sin(a);
      cy = Math.sin(k * Math.PI) * 0.45;
      cr = Math.atan2(-0.45 * Math.sin(a), -0.3 * Math.cos(a)) - RIGHT;
    }
    const stir = s >= 14 ? hump(cycle(s, 14, 9), 0, 1.4) : 0;
    crane.position.set(cx, cy + stir * 0.04, cz);
    crane.rotation.set(0, cr, 0);
    const beat = (flying || stir > 0) && Math.floor(t * 8) % 2 === 0;
    craneUp.visible = beat;
    craneDown.visible = !beat;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A low fence of split bamboo along X, tied at its posts: the line's south side. */
export function kzTrackFence({ length = 1.2 } = {}) {
  const g = group();
  const n = Math.max(2, Math.round(length / 0.12));
  for (let i = 0; i <= n; i++) {
    const x = -length / 2 + (i / n) * length;
    g.add(blk(0.01, 0.05, 0.01, K.bambooDark, x, 0, 0, FLAT));
    g.add(box(0.014, 0.004, 0.014, K.ink, x, 0.04, 0, FLAT));
  }
  for (const y of [0.018, 0.036]) g.add(box(length, 0.006, 0.006, K.bamboo, 0, y, 0, FLAT));
  // little blue-and-white hydrangea bushes along the foot, each its own size
  for (let i = 0; i < n; i += 2) {
    const x = -length / 2 + ((i + 0.5) / n) * length;
    const r = 0.028 + dice(i) * 0.014;
    g.add(P(G.ico(r, 0), '#4aa45a', x, r * 0.6, 0.03, { s: [1.2, 0.8, 1] }));
    const c = ['#7a8ff0', '#b08af0', '#f0a0d0', '#9ad0f8'][i % 4];
    for (let k = 0; k < 3; k++) g.add(ball(0.012, c, x + (k - 1) * r * 0.6, r * 1.0 + dice(i + k) * 0.01, 0.03 + (dice(i * 3 + k) - 0.5) * 0.02, FLAT));
  }
  return g;
}

/**
 * A bench under the line where an old man sits feeding a deer from a stack of crackers; the deer
 * bows for each one, and a fawn waits its turn.
 */
export function kzDeerBench() {
  const g = group();
  g.add(blk(0.14, 0.006, 0.04, K.woodLight, 0, 0.03, -0.02));
  g.add(blk(0.14, 0.03, 0.006, K.woodLight, 0, 0.045, -0.04));
  for (const s of [-1, 1]) g.add(blk(0.006, 0.03, 0.036, K.ink, s * 0.06, 0, -0.02, FLAT));
  const man = group(-0.03, 0.03, -0.02);
  man.add(P(G.sph(1, 6, 4), '#6a7f5a', 0, 0.012, 0.018, { s: [0.024, 0.012, 0.03] }));
  man.add(P(G.cyl(0.018, 0.024, 0.055, 6), '#6a7f5a', 0, 0.04, -0.004));
  man.add(ball(0.024, SKIN[0], 0, 0.09, -0.004, null, 7, 5));
  man.add(P(G.cyl(0.03, 0.03, 0.004, 10), '#e8e2d0', 0, 0.108, -0.004, FLAT));
  man.add(cyl(0.018, 0.02, 0.014, 8, '#e8e2d0', 0, 0.108, -0.004));
  man.add(box(0.006, 0.006, 0.04, '#6a7f5a', 0.018, 0.05, 0.02, FLAT));
  man.add(cyl(0.012, 0.012, 0.012, 8, '#e0b46e', 0.018, 0.05, 0.042, FLAT));
  g.add(man);
  const deer = deerFigure('bench', { k: 5 });
  deer.position.set(-0.04, 0, 0.12);
  deer.rotation.y = RIGHT;
  g.add(deer);
  const fawn = deerFigure('benchFawn', { k: 7, coat: '#c99057' });
  fawn.scale.setScalar(0.68);
  fawn.position.set(0.07, 0, 0.1);
  fawn.rotation.y = 2.2;
  g.add(fawn);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    deer.userData.bow(Math.max(0.1, hump(t % 3, 0.3, 1.3)));
    fawn.userData.bow(0.2 + Math.sin(t * 1.7) * 0.15);
  };
  g.userData.tick(STILL, 0);
  return g;
}
