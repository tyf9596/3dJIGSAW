// Tokyo: the Sumo Ring, Mount Fuji, the Sushi Counter (faces B L D). Kinds start with tz.
// Props are built the way docs/modelling.md says; docs/japan.md is the plan and the faces module
// is tools/city/japan_faces/tz.py.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z. The little scenes are written in their face's own coordinates (placed at the face centre).
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, turned, bar, ridgeRoof, roundedRect, slab } from '../../kit.js';
import {
  live, ghost, fuse, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, lerp, cycle, flight, burst, burstPose, STILL, dice,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 7, h = 5) => P(G.sph(mm(r), w, h), c, x, y, z, o);
/** An ellipsoid: a unit sphere scaled to half-sizes rx, ry, rz. */
const egg = (rx, ry, rz, c, x = 0, y = 0, z = 0, r = null, w = 8, h = 6) => P(G.sph(1, w, h), c, x, y, z, { s: [mm(rx), mm(ry), mm(rz)], r: r || [0, 0, 0] });

/** The three faces' colours. */
const Z = {
  // the sumo hall
  clay: '#d58f52', clayTop: '#ecbe84', sand: '#f6dcaa', straw: '#ecd27a', strawDark: '#c7a74f',
  floor: '#c98d58', floorDark: '#a8703f', tatami: '#dccf86', tatamiDark: '#bfae62',
  roof: '#474d6b', roofEdge: '#2f3349', beam: '#b9774a', purple: '#6c3fa6', purpleDark: '#4c2a7e',
  green: '#2fb86a', red: '#e8352f', white: '#fffaf0', black: '#2b2733', gold: '#ffc93c', hair: '#1d1a26',
  // Mount Fuji
  snow: '#fbfdff', rock: '#5b6cc4', rockDark: '#4756a6', forest: '#2f9b5a', forestDark: '#1f7f48', forestLight: '#4fbf64',
  verm: '#e8442f', vermDark: '#b8302a', tile: '#3d4660', plaster: '#fbf4e6', stone: '#cfc9d6', stoneDark: '#aaa3b8',
  tea: '#3fb150', teaDark: '#2b8f43', teaLight: '#8fe36c', soil: '#b9875a', indigo: '#2f4a8a',
  // the sushi counter
  steel: '#d3dae6', steelDark: '#9ca7ba', belt: '#f4f6fa', rice: '#fffdf4', nori: '#22352c',
  salmon: '#ff8a5c', fat: '#ffe2d2', tuna: '#e2384a', toro: '#ff98a6', egg: '#ffd447', shrimp: '#ff7650',
  roe: '#ff6a1f', cucumber: '#5ccf55', wasabi: '#9fd65a', ginger: '#ffbfc8', soy: '#3a1f14', eel: '#8a4a26',
  lacquer: '#c8262c', lacquerDark: '#2b1d22', wood: '#c98a52', woodLight: '#e3b27a', woodDark: '#8e5632',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.4);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.6);
const DS = (c) => mat(c, { side: THREE.DoubleSide });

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

/** A round rod `r` thick from point a to point b. */
function rod(a, b, r, color, seg = 5, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(mm(r), mm(r), mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A small seeded random source. */
function rng(seed) {
  let s = (Math.abs(seed | 0) * 9301 + 49297) % 233280 || 1;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** A geometry from a flat list of triangle corners (flat-shaded). */
function tris(list) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * The skirt of a Japanese roof over a w × d rectangle: four sheets from the eaves up to an opening
 * `top` of the size, sagging (steep near the top, flat at the eaves), the corners swept up by
 * `lift`. Seen from below too, so give it a double-sided material.
 */
function sweptRoof(w, d, h, top = 0.3, lift = 0.02, seg = 6, rows = 4) {
  return geo(`tzRoof|${w}|${d}|${h}|${top}|${lift}|${seg}|${rows}`, () => {
    const pos = [];
    const pt = (side, s, i) => {
      const t = i / rows;
      const r = 1 - (1 - top) * t;
      const y = h * t ** 1.6 + lift * Math.abs(s) ** 2.6 * (1 - t) ** 1.2;
      const a = s * r;
      if (side === 0) return [a * w / 2, y, r * d / 2];
      if (side === 1) return [r * w / 2, y, -a * d / 2];
      if (side === 2) return [-a * w / 2, y, -r * d / 2];
      return [-r * w / 2, y, a * d / 2];
    };
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < seg; j++) {
          const s0 = -1 + (2 * j) / seg;
          const s1 = -1 + (2 * (j + 1)) / seg;
          const a = pt(side, s0, i);
          const b = pt(side, s1, i);
          const c = pt(side, s1, i + 1);
          const e = pt(side, s0, i + 1);
          pos.push(...a, ...b, ...c, ...a, ...c, ...e);
        }
      }
    }
    return tris(pos);
  });
}

/** A kneeling spectator (or judge), facing +z: lap, body, head, hair. About 0.11 tall. */
function kneeler(body, { head = SKIN[0], hair = '#1d1a26', x = 0, z = 0, ry = 0, y = 0, lean = 0, bald = false } = {}) {
  const g = group(x, y, z);
  g.rotation.y = ry;
  g.add(blk(0.05, 0.02, 0.054, body, 0, 0, 0.008));
  const torso = group(0, 0.018, -0.004);
  torso.rotation.x = lean;
  torso.add(cyl(0.017, 0.025, 0.056, 7, body, 0, 0, 0));
  torso.add(ball(0.024, head, 0, 0.078, 0.002, null, 7, 5));
  if (!bald) torso.add(P(G.dome(0.025, 7, 3), hair, 0, 0.082, -0.004, { r: [-0.35, 0, 0], noCast: true }));
  g.add(torso);
  return g;
}

// ================================================================ B: THE SUMO RING

const TOPY = 0.124;    // the top of the ring's clay mound
const LEG = 0.062;     // a wrestler's hip height, standing

/**
 * A sumo wrestler, front +z, feet on y = 0, about 0.23 tall: a great round body on short thick
 * legs, the belt with its fringe, a topknot. `rope` gives the grand champion's white rope with its
 * zigzag papers. The legs swing at the hips, the body pitches on its hips, the arms at the shoulders.
 */
function wrestler(key, { belt = '#2c2547', beltDark = '#1b1630', skin = SKIN[0], rope = false } = {}) {
  const root = group();
  const legs = [-1, 1].map((sd) => {
    const leg = live(group(sd * 0.036, LEG, 0));
    leg.add(fuse(`tzLeg|${skin}`, () => [
      cyl(0.02, 0.025, LEG - 0.008, 7, skin, 0, -LEG + 0.008, 0),
      egg(0.019, 0.009, 0.027, skin, 0, -LEG + 0.009, 0.008),
    ]));
    root.add(leg);
    return leg;
  });
  const body = live(group(0, LEG, 0));
  root.add(body);
  body.add(fuse(`tzBody|${key}|${belt}|${skin}|${rope}`, () => {
    const p = [
      egg(0.072, 0.074, 0.064, skin, 0, 0.066, 0.006, null, 10, 8),
      egg(0.068, 0.034, 0.05, skin, 0, 0.118, -0.006),
      egg(0.03, 0.022, 0.016, skin, -0.026, 0.1, 0.05),
      egg(0.03, 0.022, 0.016, skin, 0.026, 0.1, 0.05),
      cyl(0.072, 0.075, 0.032, 12, belt, 0, -0.012, 0),
      box(0.034, 0.034, 0.02, beltDark, 0, 0.004, -0.07),
      box(0.012, 0.03, 0.02, beltDark, 0, -0.03, -0.062),
      // the head: round, small ears, a calm face, the oiled hair and the topknot
      ball(0.031, skin, 0, 0.166, 0.012, null, 8, 6),
      ball(0.008, skin, -0.031, 0.165, 0.008, FLAT, 5, 4),
      ball(0.008, skin, 0.031, 0.165, 0.008, FLAT, 5, 4),
      P(G.dome(0.033, 8, 3), Z.hair, 0, 0.17, 0.004, { r: [-0.55, 0, 0] }),
      box(0.006, 0.004, 0.002, Z.hair, -0.011, 0.172, 0.042, FLAT),
      box(0.006, 0.004, 0.002, Z.hair, 0.011, 0.172, 0.042, FLAT),
      box(0.012, 0.003, 0.002, '#c9604a', 0, 0.152, 0.042, FLAT),
      rope ? box(0.036, 0.007, 0.022, Z.hair, 0, 0.2, 0.0, { r: [0.25, 0, 0] }) : ball(0.011, Z.hair, 0, 0.2, -0.004, FLAT, 6, 4),
    ];
    // The fringe of stiff cords that hangs from the front of the belt.
    for (let i = -3; i <= 3; i++) p.push(box(0.004, 0.034, 0.004, beltDark, i * 0.011, -0.04, 0.07, FLAT));
    if (rope) {
      p.push(P(G.tor(0.078, 0.012, 5, 16), Z.white, 0, 0.004, 0, { r: [RIGHT, 0, 0] }));
      for (let i = -2; i <= 2; i++) {
        const zz = 0.078 + 0.012 - Math.abs(i) * 0.005;
        const xx = i * 0.026;
        p.push(box(0.012, 0.012, 0.003, Z.white, xx, -0.012, zz, FLAT));
        p.push(box(0.012, 0.012, 0.003, Z.white, xx + 0.005, -0.024, zz, FLAT));
        p.push(box(0.012, 0.012, 0.003, Z.white, xx, -0.036, zz, FLAT));
      }
    }
    return p;
  }));
  const arms = [-1, 1].map((sd) => {
    const arm = live(group(sd * 0.074, 0.112, -0.004));
    arm.add(fuse(`tzArm|${skin}`, () => [
      cyl(0.017, 0.02, 0.08, 6, skin, 0, -0.085, 0),
      ball(0.018, skin, 0, -0.09, 0.002, null, 6, 4),
    ]));
    body.add(arm);
    return arm;
  });
  return { root, body, arms, legs };
}

/**
 * Poses a wrestler: `spread` the legs apart (radians), `pitch` the body forward, `fwd` and `out`
 * the arms (each [right, left]: index 0 is at -x), `lift` a leg up sideways, `sit` 0..1 from
 * standing to sitting with the legs out in front (the hips then stay at standing height in the
 * wrestler's frame: whoever places him lowers him). Returns the hips' height.
 */
function poseWrestler(w, { spread = 0.2, pitch = 0, fwd = [0, 0], out = [0.1, 0.1], lift = [0, 0], sit = 0 } = {}) {
  const hip = LEG * Math.cos(spread);
  w.body.position.y = lerp(hip, LEG, sit);
  w.body.rotation.x = pitch;
  w.legs.forEach((leg, i) => {
    const sd = i === 0 ? -1 : 1;
    leg.position.y = w.body.position.y;
    leg.rotation.set(-1.45 * sit, 0, sd * (spread * (1 - sit) + lift[i]));
  });
  w.arms.forEach((arm, i) => {
    const sd = i === 0 ? -1 : 1;
    arm.rotation.set(-fwd[i], 0, sd * out[i]);
  });
  return w.body.position.y;
}

/** The referee, front +z: a stiff silk robe, a black lacquer cap, his war fan in one hand. */
function referee() {
  const root = group();
  root.add(fuse('tzGyoji', () => [
    P(frustum(0.07, 0.05, 0.05, 0.036, 0.06), '#7b3fb0', 0, 0, 0),
    P(frustum(0.052, 0.038, 0.06, 0.042, 0.05), '#ffc93c', 0, 0.06, 0),
    box(0.064, 0.01, 0.044, '#7b3fb0', 0, 0.064, 0),
    // the wide sleeves and the tassels on them
    box(0.022, 0.048, 0.04, '#ffc93c', -0.042, 0.072, 0),
    box(0.022, 0.048, 0.04, '#ffc93c', 0.042, 0.072, 0),
    ball(0.007, Z.red, -0.042, 0.05, 0.02, FLAT, 5, 4),
    ball(0.007, Z.red, 0.042, 0.05, 0.02, FLAT, 5, 4),
    box(0.03, 0.012, 0.008, Z.white, 0, 0.1, 0.02, FLAT),
    ball(0.024, SKIN[0], 0, 0.13, 0.004, null, 7, 5),
    box(0.006, 0.003, 0.002, Z.hair, -0.009, 0.134, 0.027, FLAT),
    box(0.006, 0.003, 0.002, Z.hair, 0.009, 0.134, 0.027, FLAT),
    // the tall black cap, tied under the chin
    P(frustum(0.03, 0.03, 0.026, 0.014, 0.05), '#1d1a26', 0, 0.142, -0.004, { r: [-0.2, 0, 0] }),
    box(0.003, 0.03, 0.003, Z.white, -0.02, 0.12, 0.008, FLAT),
    box(0.003, 0.03, 0.003, Z.white, 0.02, 0.12, 0.008, FLAT),
    // white socks and straw sandals
    box(0.02, 0.008, 0.03, Z.white, -0.014, 0.004, 0.012, FLAT),
    box(0.02, 0.008, 0.03, Z.white, 0.014, 0.004, 0.012, FLAT),
  ]));
  // The fan arm: the war fan, a gourd-shaped paddle of black lacquer with a gold sun.
  const arm = live(group(0.046, 0.09, 0.004));
  arm.add(fuse('tzGyojiFan', () => [
    box(0.014, 0.05, 0.014, '#ffc93c', 0, -0.022, 0),
    box(0.004, 0.004, 0.05, Z.woodDark, 0, -0.05, 0.022),
    P(G.cyl(0.03, 0.03, 0.004, 12), Z.black, 0, -0.05, 0.072, { r: [0, 0, RIGHT] }),
    P(G.cyl(0.018, 0.018, 0.005, 10), Z.black, 0, -0.05, 0.042, { r: [0, 0, RIGHT] }),
    P(G.cyl(0.013, 0.013, 0.006, 10), gold(), 0, -0.05, 0.074, { r: [0, 0, RIGHT], noCast: true }),
    ball(0.006, Z.red, 0, -0.05, 0.106, FLAT, 5, 4),
  ]));
  root.add(arm);
  return { root, arm };
}

/** A straw bale ring: an arc of a torus with ties, laid flat. */
function baleArc(R, a0, a1, y, ties) {
  const p = [P(G.tor(mm(R), 0.014, 5, 10, mm(a1 - a0)), Z.straw, 0, y, 0, { r: [RIGHT, 0, a0] })];
  for (let i = 1; i < ties; i++) {
    const a = a0 + ((a1 - a0) * i) / ties;
    p.push(P(G.tor(0.0155, 0.0022, 3, 8), Z.strawDark, Math.cos(a) * R, y, Math.sin(a) * R, { r: [0, -a, 0], noCast: true }));
  }
  return p;
}

/**
 * The ring: a square mound of clay with steps cut in its sides, the straw-bale circle on top with
 * its four gaps, the starting lines and salt baskets (no roof over it: the user found a roof
 * hanging on nothing strange, 2026-12-08). Round it on the floor: the judges in
 * black, two wrestlers waiting, the timekeeper, the water buckets. About 1.0 across, 0.2 tall.
 */
export function tzDohyo() {
  const g = group();
  // ---- the mound
  g.add(P(frustum(0.94, 0.94, 0.8, 0.8, TOPY - 0.004), Z.clay, 0, 0, 0));
  g.add(blk(0.79, 0.004, 0.79, Z.clayTop, 0, TOPY - 0.004, 0));
  g.add(cyl(0.29, 0.29, 0.003, 28, Z.sand, 0, TOPY, 0, FLAT));
  // the circle of bales, with a gap at each point of the compass and its bale set outward
  const gap = 0.16;
  for (let q = 0; q < 4; q++) {
    const a0 = q * RIGHT + gap / 2;
    g.add(...baleArc(0.3, a0, a0 + RIGHT - gap, TOPY + 0.008, 5));
    const a = q * RIGHT;
    g.add(P(G.cyl(0.014, 0.014, 0.07, 6), Z.straw, Math.cos(a) * 0.318, TOPY + 0.008, Math.sin(a) * 0.318, { r: [RIGHT, 0, a] }));
  }
  // the square of bales along the mound's top edge
  for (let q = 0; q < 4; q++) {
    const a = q * RIGHT;
    const c = Math.cos(a);
    const s = Math.sin(a);
    g.add(P(G.cyl(0.013, 0.013, 0.74, 6), Z.straw, c * 0.38, TOPY + 0.006, s * 0.38, { r: [RIGHT, 0, a] }));
    for (let i = -3; i <= 3; i++) g.add(P(G.cyl(0.0145, 0.0145, 0.005, 6), Z.strawDark, c * 0.38 - s * i * 0.1, TOPY + 0.006, s * 0.38 + c * i * 0.1, { r: [RIGHT, 0, a], noCast: true }));
  }
  // the two white starting lines
  for (const sx of [-1, 1]) g.add(box(0.008, 0.003, 0.085, Z.white, sx * 0.07, TOPY + 0.002, 0, FLAT));
  // steps cut into the sides, off the middle
  for (const [x, z, ry] of [[0.25, 0.47, 0], [-0.25, -0.47, Math.PI], [0.47, 0.25, RIGHT], [-0.47, -0.25, -RIGHT]]) {
    const st = group(x, 0, z);
    st.rotation.y = ry;
    st.add(blk(0.1, 0.044, 0.04, Z.clay, 0, 0, 0.004));
    st.add(blk(0.1, 0.088, 0.04, Z.clay, 0, 0, -0.036));
    st.add(P(G.cyl(0.012, 0.012, 0.1, 6), Z.straw, 0, 0.046, 0.016, { r: [0, 0, RIGHT] }));
    st.add(P(G.cyl(0.012, 0.012, 0.1, 6), Z.straw, 0, 0.09, -0.024, { r: [0, 0, RIGHT] }));
    g.add(st);
  }
  // salt baskets on the mound, beside two pillars
  for (const [x, z] of [[0.31, 0.27], [-0.31, -0.27]]) {
    g.add(P(turned([[0, 0], [0.022, 0], [0.03, 0.024], [0.028, 0.026], [0, 0.026]], 9), '#c99a4e', x, TOPY, z));
    g.add(P(G.cone(0.026, 0.022, 8), Z.white, x, TOPY + 0.034, z));
  }
  // ---- on the floor: four judges in black, two wrestlers waiting, the timekeeper, water buckets
  const judges = [[0, 0.62, Math.PI, Z.hair], [-0.62, -0.25, RIGHT, '#9a96a8'], [0.62, 0.27, -RIGHT, Z.hair], [0.25, -0.62, 0, '#9a96a8']];
  for (const [x, z, ry, hair] of judges) {
    g.add(P(G.box(0.07, 0.012, 0.07), '#7b3fb0', x, 0.006, z, { r: [0, ry, 0] }));
    g.add(kneeler('#2b2733', { x, z, y: 0.012, ry, hair }));
  }
  for (const [x, z, ry, belt] of [[-0.62, 0.22, RIGHT, '#e8352f'], [0.62, -0.32, -RIGHT, '#ffb43a']]) {
    const sit = group(x, 0.012, z);
    sit.rotation.y = ry;
    sit.add(P(G.box(0.1, 0.014, 0.1), '#d8344a', 0, -0.005, 0));
    sit.add(egg(0.06, 0.06, 0.052, SKIN[1], 0, 0.07, 0, null, 8, 6));
    sit.add(cyl(0.06, 0.062, 0.028, 10, belt, 0, 0.02, 0));
    sit.add(egg(0.05, 0.02, 0.04, SKIN[1], 0, 0.012, 0.03));
    sit.add(ball(0.028, SKIN[1], 0, 0.15, 0.006, null, 7, 5));
    sit.add(P(G.dome(0.03, 7, 3), Z.hair, 0, 0.154, 0, { r: [-0.55, 0, 0] }));
    sit.add(ball(0.01, Z.hair, 0, 0.18, -0.004, FLAT, 5, 4));
    sit.add(ball(0.016, SKIN[1], -0.05, 0.07, 0.03, FLAT, 5, 4));
    sit.add(ball(0.016, SKIN[1], 0.05, 0.07, 0.03, FLAT, 5, 4));
    // a towel over one shoulder
    sit.add(box(0.03, 0.05, 0.004, Z.white, 0.03, 0.1, 0.05, { r: [0.3, 0, 0.2], noCast: true }));
    g.add(sit);
  }
  g.add(blk(0.09, 0.03, 0.05, Z.woodDark, -0.3, 0, 0.6));
  g.add(cyl(0.008, 0.012, 0.012, 8, gold(), -0.32, 0.03, 0.6));
  g.add(kneeler('#4a5a8a', { x: -0.3, z: 0.67, ry: Math.PI }));
  for (const [x, z] of [[0.56, -0.18], [-0.56, 0.06]]) {
    g.add(P(turned([[0, 0], [0.024, 0], [0.028, 0.05], [0.025, 0.05], [0.021, 0.004], [0, 0.004]], 10), Z.wood, x, 0, z));
    g.add(cyl(0.024, 0.024, 0.004, 10, '#7fd0ee', x, 0.04, z, FLAT));
    g.add(beam([x, 0.03, z], [x + 0.03, 0.09, z - 0.02], 0.004, Z.woodDark));
  }
  return g;
}

/**
 * The Sumo Ring, the little scene (stand it at the face centre). The grand champion (the white
 * rope, west) and a small quick challenger (teal belt, east) crouch at their lines under the
 * referee's fan; they charge and lock together; the champion drives the small one back to the
 * straw; at the last moment the small one slips aside and the champion, pushing on nothing,
 * tumbles head over heels off the clay into the aisle and sits there seeing stars. The referee
 * points his fan at the winner, and cushions come flying out of the boxes, as they do when a
 * champion falls. Then: the winner stamps the ring now and then, and the champion gets up and bows.
 */
export function tzSumoScene() {
  const g = group();
  const SA = 1.08;
  const SB = 0.86;
  const CEN = 0.11;
  const A = wrestler('champ', { belt: '#2c2547', beltDark: '#1b1630', rope: true, skin: SKIN[0] });
  const B = wrestler('kid', { belt: '#19b3a6', beltDark: '#0f8a80', skin: '#eab48a' });
  const holdA = live(group());
  holdA.rotation.order = 'YXZ';
  A.root.scale.setScalar(SA);
  A.root.position.y = -CEN * SA;
  holdA.add(A.root);
  g.add(ghost(holdA));
  B.root.scale.setScalar(SB);
  B.root.rotation.order = 'YXZ';
  g.add(ghost(live(B.root)));
  const R = referee();
  R.root.scale.setScalar(1.1);
  g.add(ghost(live(R.root)));
  // the cushions that fly when the champion loses, and the stars round his head
  const CUSH = [
    [-0.4, -0.84, -0.34, -0.58, '#d8344a', 0.0], [0.02, -0.84, 0.06, -0.57, '#7b4fb8', 0.25],
    [-0.36, 0.84, -0.46, 0.57, '#ff8a3c', 0.1], [0.06, 0.84, 0.2, 0.58, '#d8344a', 0.35],
    [0.22, 0.84, 0.4, 0.58, '#3a72d8', 0.5], [-0.84, 0.4, -0.62, 0.44, '#7b4fb8', 0.2],
  ];
  const cushions = CUSH.map(([, , , , c]) => {
    const m = ghost(fuse(`tzCushion|${c}`, () => [
      box(0.064, 0.012, 0.064, c, 0, 0, 0),
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ball(0.006, Z.gold, a * 0.03, 0, b * 0.03, FLAT, 4, 3)),
    ]));
    m.visible = false;
    g.add(m);
    return m;
  });
  const stars = ghost(fuse('tzStars', () => [0, 1, 2].map((i) => {
    const a = (i / 3) * TAU;
    return P(G.ico(0.012, 0), glow('#ffe066', '#ffcc00', 0.6), Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05, { noCast: true });
  })));
  stars.visible = false;
  g.add(stars);
  const dust = burst('tzDust', ['#ecbe84', '#f6dcaa', '#d58f52', '#ecbe84', '#f6dcaa', '#ffffff'], 0.16);
  g.add(dust);
  span(g, [[-0.9, 0, -0.9], [0.9, 0.5, 0.9]]);

  const LAND = [0.66, -0.04];
  const FLOOR = 0.008;                  // the arena floor's boards stand this high
  const FLOOR_SIT = FLOOR + 0.026 - LEG * SA;   // where A's feet-origin lies while he sits on the floor
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    const breathe = Math.sin(t * 2.2 + ph) * 0.02;
    // ---------------- the bout
    let xA = -0.19;
    let xB = 0.17;
    let zB = 0;
    let hB = -RIGHT;
    let crouch = 1;
    let pushA = 0;
    let pushB = 0;
    let tumble = -1;
    if (s >= 1.2 && s < 4.2) {
      // the charge, then locked together
      const k = easeOut((s - 1.2) / 0.25);
      let c = 0;
      if (s < 2.4) c = 0.02 * Math.sin((s - 1.45) * 6) * clamp01((s - 1.45) * 4);
      else if (s < 3.4) c = 0.12 * smooth(s - 2.4) + 0.006 * Math.sin(s * 11);
      else c = 0.12 + 0.008 * Math.sin((s - 3.4) * 9);
      xA = lerp(-0.19, c - 0.14, k);
      xB = lerp(0.17, c + 0.115, k);
      crouch = 1 - k * 0.4;
      pushA = k;
      pushB = k;
    } else if (s >= 4.2) {
      // the slip: B springs aside; A lurches on and over
      const kb = smooth((s - 4.3) / 0.25);
      xB = lerp(0.235, 0.26, kb);
      zB = lerp(0, 0.2, kb);
      hB = lerp(-RIGHT, -Math.PI, kb);
      crouch = 0.6 * (1 - kb);
      pushB = 1 - kb;
      xA = lerp(-0.02, 0.07, smooth((s - 4.2) / 0.35));
      pushA = 1;
      if (s >= 4.55) tumble = clamp01((s - 4.55) / 1.0);
    }
    const drop = clamp01((s - 4.2) / 0.12);
    if (tumble < 0) {
      const reach = lerp(0.2 + crouch * 0.3, 1.0, pushA * (1 - drop));
      poseWrestler(A, {
        spread: 0.55 - 0.15 * pushA,
        pitch: 0.5 * crouch + 0.35 * pushA * (1 - crouch * 0.5) + breathe * (1 - pushA) + 0.25 * drop,
        fwd: [reach, reach], out: [0.42 * pushA * (1 - drop) + 0.12, 0.42 * pushA * (1 - drop) + 0.12],
      });
      holdA.position.set(xA, TOPY + CEN * SA, 0);
      holdA.rotation.set(0, RIGHT, 0);
    } else if (s < 9) {
      // over the edge in a full somersault, and down to sit in the aisle
      const k = tumble;
      const roll = TAU * smooth(Math.min(1, k * 1.08));
      const yEnd = FLOOR_SIT + CEN * SA;
      holdA.position.set(lerp(0.07, LAND[0], k), lerp(TOPY + CEN * SA, yEnd, k ** 1.4) + 0.2 * Math.sin(Math.PI * k), lerp(0, LAND[1], k));
      holdA.rotation.set(roll, RIGHT, 0);
      const sitK = smooth((k - 0.55) / 0.4);
      const rub = s > 5.8 ? Math.sin(t * 6) * 0.15 : 0;
      poseWrestler(A, {
        spread: 0.3, pitch: lerp(0.7, -0.12, sitK), sit: sitK,
        fwd: [lerp(0.4, -0.5, sitK), lerp(0.4, 2.7 + rub, smooth((s - 5.7) / 0.4))],
        out: [0.35, 0.15],
      });
    } else {
      // up again, turned to the ring; a sheepish bow now and then
      const up = smooth((s - 9) / 0.6);
      const turn = smooth((s - 9.6) / 0.8);
      const c = cycle(s, 10.6, 6);
      const bow = c < 0 ? 0 : hump(c, 0, 1.6);
      holdA.position.set(LAND[0], lerp(FLOOR_SIT, FLOOR, up) + CEN * SA, LAND[1]);
      holdA.rotation.set(0, lerp(RIGHT, -RIGHT, turn), 0);
      poseWrestler(A, { spread: 0.2, pitch: lerp(-0.12, 0.05, up) + 0.55 * bow, sit: 1 - up, fwd: [lerp(-0.5, 0.1, up), lerp(2.6, 0.1, up)], out: [0.12, 0.12] });
    }
    // B
    let win = 0;
    let stomp = 0;
    let lift = 0;
    if (s >= 4.55) {
      win = smooth((s - 5.4) / 0.4) * (1 - smooth((s - 7.0) / 0.4));
      if (s >= 7.4) {
        const k = smooth((s - 7.4) / 1.2);
        xB = lerp(0.26, 0.1, k);
        zB = lerp(0.2, 0.06, k);
        hB = lerp(-Math.PI, -RIGHT * 3, k);
        const c = cycle(s, 9, 5);
        if (c >= 0 && c < 1.2) {
          lift = Math.sin(clamp01(c / 1.0) * Math.PI) * 1.05;
          stomp = hump(c, 0, 1.0);
        }
      }
    }
    if (s >= 4.55) {
      poseWrestler(B, {
        spread: 0.35 + stomp * 0.2, pitch: 0.1 + stomp * 0.15 + breathe,
        fwd: [0.3 + stomp * 1.2, 0.3 + win * 2.7 + stomp * 1.2], out: [0.25 + stomp * 0.4, 0.25 + stomp * 0.4], lift: [lift, 0],
      });
    } else {
      const reach = lerp(0.2 + crouch * 0.3, 1.1, pushB);
      poseWrestler(B, {
        spread: 0.55 - 0.15 * pushB, pitch: 0.55 * crouch + 0.45 * pushB * (1 - crouch * 0.5) + breathe * (1 - pushB),
        fwd: [reach, reach], out: [0.6 * pushB + 0.12, 0.6 * pushB + 0.12],
      });
    }
    // with a leg up he leans over the other one, so that its foot stays put
    B.root.position.set(xB + Math.cos(hB) * lift * 0.012, TOPY, zB - Math.sin(hB) * lift * 0.012);
    B.root.rotation.set(0, hB, -lift * 0.16);
    // ---------------- the referee
    const point = smooth((s - 5.0) / 0.4) * (1 - smooth((s - 7.0) / 0.5));
    const ready = s < 0 ? 0 : hump(s, 0.3, 1.4);
    R.root.position.set(-0.03, TOPY, -0.24);
    R.root.rotation.y = lerp(Math.sin(t * 0.8 + ph) * 0.15, RIGHT, point);
    R.arm.rotation.set(-lerp(0.5 + ready * 0.9 + Math.sin(t * 1.3) * 0.05, 1.55, point), 0, 0.15);
    // ---------------- cushions, stars, dust
    cushions.forEach((m, i) => {
      const [sx, sz, lx, lz, , delay] = CUSH[i];
      const k = (s - 5.6 - delay) / 0.9;
      m.visible = k > 0;
      if (!m.visible) return;
      const c = clamp01(k);
      m.position.set(lerp(sx, lx, c), lerp(0.19, FLOOR + 0.007, c) + Math.sin(c * Math.PI) * 0.26, lerp(sz, lz, c));
      m.rotation.set(Math.sin(c * Math.PI) * 0.6, i * 1.3 + c * 5, Math.sin(c * Math.PI) * 0.4);
    });
    stars.visible = s > 5.6 && s < 9;
    if (stars.visible) {
      stars.position.set(LAND[0] + 0.02, FLOOR_SIT + 0.3 * SA, LAND[1]);
      stars.rotation.y = t * 4;
    }
    burstPose(dust, (s - 5.45) / 0.7, LAND[0] + 0.02, 0.02, LAND[1], { size: 0.16, height: 0.06 });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- B: the smaller things

const SHIRTS = ['#3a72d8', '#ff8a3c', '#33b56a', '#e8352f', '#ffd23f', '#7b4fb8', '#ff8fb5', '#fffaf0', '#2fb8a8', '#5a6a9a'];
const HAIRS = ['#1d1a26', '#5a3a2a', '#9a96a8', '#1d1a26', '#7a4a2a'];

/**
 * A pair of box seats round the ring, along x, fronts to +z: tatami floors fenced with low rails,
 * cushions, two or three people in each box and what they brought. No two boxes the same: a lunch
 * box shared, a teapot, a child holding up a toy wrestler, a man asleep, someone fanning herself,
 * binoculars, a cheering towel held up, a camera.
 */
export function tzMasu({ seed = 1 } = {}) {
  const g = group();
  const r = rng(seed * 7 + 3);
  const cushion = ['#d8344a', '#7b4fb8', '#ff8a3c', '#3a72d8'][seed % 4];
  g.add(blk(0.38, 0.014, 0.2, Z.tatami, 0, 0, 0));
  for (const z of [-0.06, 0, 0.06]) g.add(box(0.37, 0.001, 0.004, Z.tatamiDark, 0, 0.0145, z, FLAT));
  // the rails: round the pair and between them
  const RW = '#b0703c';
  g.add(blk(0.38, 0.024, 0.008, RW, 0, 0.014, -0.096));
  g.add(blk(0.38, 0.024, 0.008, RW, 0, 0.014, 0.096));
  for (const x of [-0.186, 0, 0.186]) g.add(blk(0.008, 0.024, 0.2, RW, x, 0.014, 0));
  let fan = null;
  for (let b = 0; b < 2; b++) {
    const cx = b === 0 ? -0.094 : 0.094;
    const moment = (seed * 2 + b * 3) % 8;
    const pick = () => SHIRTS[Math.floor(r() * SHIRTS.length)];
    const hair = () => HAIRS[Math.floor(r() * HAIRS.length)];
    const head = () => SKIN[r() < 0.7 ? 0 : 1];
    const seat = (x, z, o = {}) => {
      g.add(P(G.box(0.056, 0.01, 0.056), cushion, cx + x, 0.019, z, { r: [0, (r() - 0.5) * 0.3, 0] }));
      const k = kneeler(o.body || pick(), { head: head(), hair: hair(), x: cx + x, z, y: 0.024, ry: o.ry || 0, lean: o.lean || 0 });
      if (o.s) k.scale.setScalar(o.s);
      g.add(k);
      return k;
    };
    if (moment === 0) {
      // a lunch box shared between two
      seat(-0.04, -0.03, { ry: 0.3 });
      seat(0.04, -0.03, { ry: -0.3 });
      g.add(blk(0.05, 0.016, 0.036, Z.lacquer, cx, 0.014, 0.04));
      g.add(blk(0.044, 0.004, 0.03, '#1d1a26', cx, 0.03, 0.04, FLAT));
      g.add(blk(0.018, 0.005, 0.026, Z.rice, cx - 0.01, 0.031, 0.04, FLAT));
      g.add(blk(0.014, 0.006, 0.012, Z.salmon, cx + 0.012, 0.031, 0.034, FLAT));
      g.add(blk(0.014, 0.006, 0.012, Z.cucumber, cx + 0.012, 0.031, 0.048, FLAT));
    } else if (moment === 1) {
      // three with a teapot and cups
      seat(-0.05, -0.035);
      seat(0.0, -0.045);
      seat(0.05, -0.035);
      g.add(P(turned([[0, 0], [0.014, 0], [0.018, 0.012], [0.012, 0.022], [0.004, 0.024], [0, 0.026]], 8), '#5f8f6a', cx, 0.014, 0.045));
      g.add(box(0.012, 0.004, 0.004, '#5f8f6a', cx + 0.02, 0.028, 0.045, FLAT));
      for (const dx of [-0.035, 0.035]) g.add(cyl(0.007, 0.006, 0.012, 7, '#f6efe2', cx + dx, 0.014, 0.05));
    } else if (moment === 2) {
      // a child holding up a toy wrestler, a parent beside
      seat(-0.04, -0.03);
      const kid = seat(0.04, -0.01, { s: 0.75, body: '#ffd23f' });
      kid.add(beam([-0.02, 0.07, 0.0], [-0.016, 0.13, 0.01], 0.008, '#ffd23f'));
      kid.add(beam([0.02, 0.07, 0.0], [0.016, 0.13, 0.01], 0.008, '#ffd23f'));
      kid.add(egg(0.018, 0.02, 0.016, SKIN[0], 0, 0.145, 0.012));
      kid.add(cyl(0.018, 0.018, 0.008, 8, '#19b3a6', 0, 0.128, 0.012));
      kid.add(ball(0.009, SKIN[0], 0, 0.17, 0.012, FLAT, 5, 4));
      kid.add(ball(0.004, Z.hair, 0, 0.18, 0.01, FLAT, 4, 3));
    } else if (moment === 3) {
      // a man asleep, slumped forward, his bottle tipped over
      seat(-0.035, -0.03, { lean: 0.55, body: '#5a6a9a' });
      seat(0.045, -0.025, { ry: -0.5 });
      g.add(P(G.cyl(0.008, 0.01, 0.034, 7), '#f6efe2', cx - 0.01, 0.024, 0.045, { r: [0, 0.6, RIGHT] }));
      g.add(cyl(0.006, 0.005, 0.008, 6, '#f6efe2', cx + 0.03, 0.014, 0.05));
    } else if (moment === 4) {
      // someone fanning herself
      seat(-0.04, -0.03, { body: '#ff8fb5' });
      seat(0.04, -0.03);
      fan = live(group(cx - 0.04 + 0.03, 0.1, -0.005));
      fan.add(P(G.cyl(0.03, 0.03, 0.003, 8, Math.PI * 0.9), '#ff5a7a', 0, 0.02, 0, { r: [RIGHT, 0, 0] }));
      fan.add(box(0.004, 0.024, 0.004, Z.woodDark, 0, 0.008, 0, FLAT));
      g.add(fan);
    } else if (moment === 5) {
      // binoculars on the ring
      const k = seat(-0.03, -0.03, { body: '#33b56a' });
      k.add(P(G.cyl(0.007, 0.007, 0.02, 6), Z.black, -0.008, 0.1, 0.032, { r: [RIGHT, 0, 0] }));
      k.add(P(G.cyl(0.007, 0.007, 0.02, 6), Z.black, 0.008, 0.1, 0.032, { r: [RIGHT, 0, 0] }));
      seat(0.05, -0.035);
      g.add(blk(0.03, 0.012, 0.02, '#f2d3a6', cx + 0.0, 0.014, 0.05));
    } else if (moment === 6) {
      // a cheering towel held up between two
      const a = seat(-0.045, -0.02, { body: '#fffaf0' });
      const c = seat(0.045, -0.02, { body: '#3a72d8' });
      g.add(box(0.12, 0.034, 0.004, '#2c2547', cx, 0.165, -0.005));
      g.add(box(0.12, 0.006, 0.005, Z.white, cx, 0.165, -0.005, FLAT));
      a.add(beam([0.015, 0.1, 0.0], [0.03, 0.14, -0.004], 0.008, '#fffaf0'));
      c.add(beam([-0.015, 0.1, 0.0], [-0.03, 0.14, -0.004], 0.008, '#3a72d8'));
    } else {
      // a camera held up
      const k = seat(-0.04, -0.03, { body: '#e8352f' });
      k.add(box(0.026, 0.016, 0.012, Z.black, 0, 0.11, 0.03));
      k.add(cyl(0.006, 0.006, 0.01, 6, '#8fa0b8', 0, 0.104, 0.04, { r: [RIGHT, 0, 0] }));
      seat(0.045, -0.03);
      g.add(blk(0.034, 0.02, 0.022, '#e9dcc4', cx + 0.0, 0.014, 0.05));
    }
  }
  if (fan) {
    g.userData.tick = (env, ph = 0) => {
      fan.rotation.set(0, Math.sin(env.t * 9 + ph) * 0.5, 0.3);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

/**
 * The drum tower: a tall tower of lashed poles with a ladder up one side, the drum on its platform
 * and the drummer beating it, a bamboo pole of paper streamers at one corner. About 0.16 square
 * and 0.95 tall.
 */
export function tzDrumTower() {
  const g = group();
  const H = 0.66;
  const W = '#a8703f';
  const at = (sx, sz, y) => {
    const k = y / H;
    const h = lerp(0.068, 0.046, k);
    return [sx * h, y, sz * h];
  };
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.add(beam(at(sx, sz, -0.01), at(sx, sz, H), 0.012, W));
    g.add(blk(0.026, 0.012, 0.026, Z.stoneDark, at(sx, sz, 0)[0], 0, at(sx, sz, 0)[2]));
  }
  for (const y of [0.16, 0.32, 0.48]) {
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      g.add(beam(at(a[0], a[1], y), at(b[0], b[1], y), 0.008, W));
    }
  }
  // cross bracing on the east and west faces, lashed with rope
  for (const sx of [-1, 1]) {
    for (const [y0, y1] of [[0.0, 0.16], [0.16, 0.32], [0.32, 0.48], [0.48, H]]) {
      g.add(beam(at(sx, -1, y0), at(sx, 1, y1), 0.006, W));
      g.add(beam(at(sx, 1, y0), at(sx, -1, y1), 0.006, W));
    }
  }
  // the ladder up the south face
  for (const dx of [-0.022, 0.022]) g.add(beam([dx, 0, 0.09], [dx, H, 0.05], 0.006, '#c98a52'));
  for (let i = 1; i < 14; i++) {
    const k = i / 14;
    g.add(box(0.044, 0.004, 0.005, '#c98a52', 0, H * k, lerp(0.09, 0.05, k), FLAT));
  }
  // the platform, its rail, the drum on its stand
  g.add(blk(0.15, 0.014, 0.15, W, 0, H, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(blk(0.006, 0.05, 0.006, W, sx * 0.07, H + 0.014, sz * 0.07));
  for (const z of [-0.07, 0.07]) g.add(box(0.146, 0.005, 0.005, W, 0, H + 0.06, z, FLAT));
  g.add(box(0.005, 0.005, 0.146, W, -0.07, H + 0.06, 0, FLAT));
  g.add(blk(0.05, 0.02, 0.03, Z.woodDark, 0.03, H + 0.014, -0.02));
  const drumAt = [0.03, H + 0.06, -0.02];
  g.add(P(turned([[0.028, -0.026], [0.033, -0.012], [0.034, 0], [0.033, 0.012], [0.028, 0.026]], 10), '#b8302a', drumAt[0], drumAt[1], drumAt[2], { r: [0, 0, RIGHT] }));
  for (const sx of [-1, 1]) {
    g.add(P(G.cyl(0.029, 0.029, 0.004, 10), '#f6ead2', drumAt[0] + sx * 0.026, drumAt[1], drumAt[2], { r: [0, 0, RIGHT] }));
    g.add(P(G.tor(0.028, 0.002, 3, 10), gold(), drumAt[0] + sx * 0.024, drumAt[1], drumAt[2], { r: [0, RIGHT, 0], noCast: true }));
  }
  // the drummer, in a short dark coat, facing the drum's skin
  const man = group(-0.025, H + 0.014, -0.02);
  man.rotation.y = RIGHT;
  man.add(cyl(0.016, 0.022, 0.07, 7, '#2f4a8a', 0, 0, 0));
  man.add(box(0.03, 0.008, 0.032, Z.white, 0, 0.05, 0.004, FLAT));
  man.add(ball(0.02, SKIN[0], 0, 0.09, 0, null, 7, 5));
  man.add(P(G.dome(0.021, 7, 3), Z.hair, 0, 0.094, -0.004, { r: [-0.4, 0, 0], noCast: true }));
  g.add(man);
  const sticks = [-1, 1].map((sd) => {
    const arm = live(group(sd * 0.022, 0.06, 0));
    arm.add(box(0.008, 0.036, 0.008, '#2f4a8a', 0, -0.016, 0, FLAT));
    arm.add(box(0.004, 0.004, 0.04, '#e9d6b0', 0, -0.032, 0.018, FLAT));
    man.add(arm);
    return [arm, sd];
  });
  // a bamboo pole with paper streamers at the north-west corner, a line of pennants to the platform
  g.add(beam([-0.07, H, -0.07], [-0.08, H + 0.32, -0.08], 0.006, '#8fbf5a'));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.add(box(0.006, 0.07, 0.002, i % 2 ? Z.white : Z.red, -0.08 + Math.cos(a) * 0.01, H + 0.27, -0.08 + Math.sin(a) * 0.01, { r: [0, -a, 0.15], noCast: true }));
  }
  g.add(P(bar([[-0.08, H + 0.3, -0.08], [-0.02, H + 0.2, -0.04], [0.07, H + 0.07, 0.07]], 0.0015, { sides: 3 }), '#6b4231', 0, 0, 0, FLAT));
  for (let i = 0; i < 6; i++) {
    const k = (i + 0.5) / 6;
    const p = [lerp(-0.08, 0.07, k), H + 0.3 - 0.23 * k - Math.sin(k * Math.PI) * 0.03, lerp(-0.08, 0.07, k)];
    g.add(P(G.cone(0.01, 0.024, 3), ['#e8352f', '#ffd23f', '#3a72d8', '#33b56a', '#fffaf0', '#7b4fb8'][i], p[0], p[1] - 0.014, p[2], { r: [Math.PI, 0.78, 0], noCast: true }));
  }
  g.userData.tick = (env, ph = 0) => {
    for (const [arm, sd] of sticks) {
      const beat = Math.abs(Math.sin(env.t * 5 + ph + (sd > 0 ? 0 : 1.57)));
      arm.rotation.set(-0.7 - beat * 1.1, 0, sd * -0.15);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A row of tall wrestlers' banners along x: each pole carries a long cloth hung from a short arm,
 * in its own colours with a border and a crest (a disc, a diamond, three bars, a ring, a fan); they
 * stir in the draught. No letters: the crests and colours tell them apart.
 */
export function tzNobori({ n = 5, length = 0.6, seed = 1 } = {}) {
  const g = group();
  const PAIRS = [['#e8352f', '#fffaf0'], ['#3a72d8', '#ffd23f'], ['#33b56a', '#fffaf0'], ['#7b3fb0', '#ffc93c'],
    ['#ff8a3c', '#2b2733'], ['#fffaf0', '#e8352f'], ['#2fb8a8', '#fffaf0'], ['#2c2547', '#ffc93c']];
  const flags = [];
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? -length / 2 + (length * i) / (n - 1) : 0;
    const [c, d] = PAIRS[(seed * 3 + i * 5) % PAIRS.length];
    const crest = (seed + i * 2) % 5;
    const H = 0.4 + ((seed + i) % 3) * 0.03;
    g.add(blk(0.024, 0.016, 0.024, Z.stone, x, 0, 0));
    g.add(cyl(0.004, 0.005, H, 5, '#6b4231', x, 0.016, 0));
    g.add(box(0.07, 0.005, 0.005, '#6b4231', x + 0.03, 0.016 + H - 0.004, 0, FLAT));
    const flag = live(group(x + 0.032, 0.016 + H - 0.008, 0));
    flag.add(fuse(`tzNobori|${c}|${d}|${crest}|${H}`, () => {
      const L = H - 0.11;
      const p = [
        box(0.056, L, 0.004, c, 0, -L / 2, 0),
        box(0.007, L, 0.005, d, -0.025, -L / 2, 0, FLAT),
        box(0.056, 0.012, 0.005, d, 0, -0.006, 0, FLAT),
      ];
      const cy = -0.06;
      if (crest === 0) p.push(P(G.cyl(0.016, 0.016, 0.006, 10), d, 0.004, cy, 0, { r: [RIGHT, 0, 0], noCast: true }));
      if (crest === 1) p.push(box(0.024, 0.024, 0.006, d, 0.004, cy, 0, { r: [0, 0, Math.PI / 4], noCast: true }));
      if (crest === 2) for (let j = -1; j <= 1; j++) p.push(box(0.03, 0.005, 0.006, d, 0.004, cy + j * 0.01, 0, FLAT));
      if (crest === 3) p.push(P(G.tor(0.013, 0.004, 4, 10), d, 0.004, cy, 0, FLAT));
      if (crest === 4) p.push(P(G.cyl(0.018, 0.018, 0.006, 8, Math.PI), d, 0.004, cy - 0.008, 0, { r: [RIGHT, 0, 0], noCast: true }));
      // a second, smaller motif lower down
      p.push(box(0.03, 0.03, 0.006, d, 0.004, -L + 0.05, 0, { r: [0, 0, Math.PI / 4], noCast: true }));
      p.push(box(0.018, 0.018, 0.007, c, 0.004, -L + 0.05, 0, { r: [0, 0, Math.PI / 4], noCast: true }));
      return p;
    }));
    g.add(flag);
    flags.push(flag);
  }
  g.userData.tick = (env, ph = 0) => {
    flags.forEach((f, i) => {
      f.rotation.set(Math.sin(env.t * 1.6 + i * 1.3 + ph) * 0.04, Math.sin(env.t * 1.2 + i * 0.9 + ph) * 0.35, 0);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The stable's hot pot: a young wrestler in an indigo cotton robe stirs a big clay pot of stew on a
 * low table, steam rising; bowls stacked, a board of cabbage and carrots, a crate of greens. About
 * 0.26 across, fronts to +z.
 */
export function tzChanko() {
  const g = group();
  // the low table on its legs
  g.add(blk(0.24, 0.012, 0.14, Z.woodLight, 0, 0.04, 0.02));
  for (const [x, z] of [[-0.11, -0.04], [0.11, -0.04], [0.11, 0.08], [-0.11, 0.08]]) g.add(blk(0.012, 0.04, 0.012, Z.woodDark, x, 0, z));
  // the burner and the pot
  const T0 = 0.052;
  g.add(cyl(0.038, 0.042, 0.014, 10, '#3d3a48', -0.02, T0, 0.02));
  g.add(P(G.tor(0.026, 0.004, 3, 12), glow('#5ab4ff', '#3a8cff', 0.8), -0.02, T0 + 0.016, 0.02, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(turned([[0, 0], [0.036, 0], [0.056, 0.022], [0.06, 0.044], [0.064, 0.05], [0.06, 0.052], [0.052, 0.046], [0, 0.046]], 12), '#b5512f', -0.02, T0 + 0.016, 0.02));
  g.add(P(G.tor(0.058, 0.004, 4, 14), '#fbf4e6', -0.02, T0 + 0.066, 0.02, { r: [RIGHT, 0, 0], noCast: true }));
  const S = T0 + 0.016 + 0.047;
  g.add(cyl(0.054, 0.054, 0.004, 14, '#f3c35a', -0.02, S - 0.004, 0.02, FLAT));
  // what is in it: tofu, leek, a carrot flower, mushrooms, fish cake, a chicken ball
  const bits = [
    () => blk(0.016, 0.01, 0.016, '#fffaf0', -0.04, S - 0.004, 0.0),
    () => blk(0.014, 0.01, 0.014, '#fffaf0', 0.0, S - 0.004, 0.044),
    () => P(G.cyl(0.008, 0.008, 0.006, 7), '#8fe36c', -0.006, S, 0.006, { r: [0.4, 0, 0.3] }),
    () => P(G.cyl(0.007, 0.007, 0.006, 7), '#8fe36c', 0.01, S, 0.02, { r: [-0.3, 0, 0.2] }),
    () => P(G.cyl(0.011, 0.011, 0.004, 5), '#ff8a3c', -0.05, S, 0.03),
    () => P(G.dome(0.012, 7, 3), '#8a5a3c', -0.026, S - 0.002, 0.048),
    () => P(G.dome(0.011, 7, 3), '#8a5a3c', 0.01, S - 0.002, -0.014),
    () => P(G.cyl(0.012, 0.012, 0.005, 9), '#ff9fc4', -0.05, S, 0.0, { r: [0, 0, 0.2] }),
    () => ball(0.01, '#c9925e', -0.03, S + 0.002, 0.026, null, 6, 4),
  ];
  for (const b of bits) g.add(b());
  // the lid set aside, the bowls, the board
  g.add(P(G.dome(0.05, 10, 3), '#b5512f', 0.086, T0 + 0.004, 0.0, { r: [0, 0, 1.3], s: [1, 0.5, 1] }));
  for (let i = 0; i < 3; i++) g.add(P(turned([[0, 0], [0.012, 0], [0.02, 0.012], [0.019, 0.013], [0, 0.004]], 8), '#f6efe2', 0.07, T0 + i * 0.009, 0.06));
  g.add(blk(0.07, 0.008, 0.04, '#e3c08a', 0.06, 0, 0.14));
  g.add(P(G.dome(0.022, 8, 3), '#a8e07a', 0.05, 0.008, 0.14, { r: [0, 0, 0] }));
  g.add(P(G.cone(0.006, 0.04, 5), '#ff8a3c', 0.08, 0.014, 0.135, { r: [0, 0.3, RIGHT] }));
  g.add(P(G.cone(0.006, 0.036, 5), '#ff8a3c', 0.082, 0.014, 0.148, { r: [0, -0.2, RIGHT] }));
  // a crate of greens on the floor
  g.add(blk(0.07, 0.04, 0.05, '#c98a52', -0.12, 0, 0.13));
  for (let i = 0; i < 4; i++) g.add(ball(0.016, i % 2 ? '#7fd36a' : '#4fbf64', -0.14 + (i % 2) * 0.034, 0.046, 0.12 + (i > 1 ? 0.02 : 0), null, 6, 4));
  // the cook: a young wrestler in his robe, behind the table
  const cook = group(-0.02, 0, -0.1);
  cook.add(P(frustum(0.08, 0.06, 0.07, 0.052, 0.13), '#2f4a8a', 0, 0, 0));
  for (let i = 0; i < 4; i++) cook.add(box(0.004, 0.11, 0.002, '#fbf4e6', -0.03 + i * 0.02, 0.06, 0.031, FLAT));
  cook.add(box(0.084, 0.016, 0.064, '#fbf4e6', 0, 0.07, 0, FLAT));
  cook.add(ball(0.028, SKIN[0], 0, 0.16, 0.004, null, 7, 5));
  cook.add(P(G.dome(0.03, 7, 3), Z.hair, 0, 0.164, 0, { r: [-0.55, 0, 0] }));
  cook.add(ball(0.009, Z.hair, 0, 0.19, -0.006, FLAT, 5, 4));
  cook.add(box(0.006, 0.003, 0.002, Z.hair, -0.009, 0.165, 0.031, FLAT));
  cook.add(box(0.006, 0.003, 0.002, Z.hair, 0.009, 0.165, 0.031, FLAT));
  g.add(cook);
  const arm = live(group(0.03, 0.12, 0.0));
  arm.add(box(0.016, 0.016, 0.07, '#2f4a8a', 0, 0, 0.035));
  arm.add(ball(0.01, SKIN[0], 0, 0, 0.074, FLAT, 5, 4));
  arm.add(beam([0, 0.004, 0.072], [-0.03, 0.002, 0.118], 0.004, Z.woodDark));
  arm.add(P(G.dome(0.011, 6, 3), '#9ca7ba', -0.03, 0.002, 0.12, { r: [Math.PI, 0, 0] }));
  cook.add(arm);
  // steam, three puffs taking turns
  const puffs = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(0.016, 1), glow('#ffffff', '#ffffff', 0.15), 0, 0, 0, FLAT)));
    g.add(m);
    return m;
  });
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    arm.rotation.set(Math.sin(t * 3) * 0.06, Math.cos(t * 3) * 0.22, 0);
    puffs.forEach((m, i) => {
      const k = (t * 0.45 + i / 3) % 1;
      m.position.set(-0.02 + Math.sin(k * 5 + i) * 0.015, S + 0.02 + k * 0.16, 0.02 + Math.cos(k * 4 + i) * 0.01);
      m.scale.setScalar(0.4 + k * 1.1);
      m.visible = k < 0.92;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ L: MOUNT FUJI

/**
 * The mountain, in the face's coordinates: its centre, base radius and height (the crater rim
 * stands at about 0.9). tz.py places `tzFuji` at (FUJI.x, FUJI.z); the scene uses the same
 * numbers to keep its walker on the slope.
 */
const FUJI = { x: -0.16, z: -0.33, R: 0.66, H: 1.08, rim: 0.075 };

/** The mountain's height at r, a (polar about its centre; a = 0 east, a = π/2 south). */
function fujiH(r, a) {
  const { R, H, rim } = FUJI;
  if (r >= R) return 0;
  const u = r / R;
  const rimH = H * (1 - rim / R) ** 1.5;
  let h = r < rim ? rimH - 0.045 * (1 - (r / rim) ** 2) : H * (1 - u) ** 1.5;
  // ridges and gullies, strongest on the middle slopes
  h += 0.022 * Math.sin(Math.PI * Math.min(1, u)) * (Math.sin(7 * a + 0.6) + 0.5 * Math.sin(13 * a + 2.1));
  // the side crater's cone on the south-east flank
  const bx = Math.cos(0.75) * 0.3 - r * Math.cos(a);
  const bz = Math.sin(0.75) * 0.3 - r * Math.sin(a);
  h += 0.05 * Math.exp(-(bx * bx + bz * bz) / 0.004);
  return Math.max(0, h);
}
const fujiAt = (x, z) => fujiH(Math.hypot(x, z), Math.atan2(z, x));

/** The pilgrims' trail up the south face, zigzagging to the rim: dense [x, y, z] points. */
function fujiTrail() {
  const { R, rim } = FUJI;
  const corners = [];
  const n = 9;
  for (let k = 0; k <= n; k++) {
    const u = lerp(0.97, (rim / R) * 1.06, k / n);
    const a = Math.PI / 2 + (k === n ? 0.05 : (k % 2 ? 0.17 : -0.17) * (1 - k / (n + 3)));
    corners.push([u, a]);
  }
  const pts = [];
  for (let k = 0; k < n; k++) {
    const [u0, a0] = corners[k];
    const [u1, a1] = corners[k + 1];
    for (let i = 0; i < 6; i++) {
      const f = i / 6;
      const r = lerp(u0, u1, f) * R;
      const a = lerp(a0, a1, f);
      pts.push([r * Math.cos(a), fujiH(r, a) + 0.005, r * Math.sin(a)]);
    }
  }
  const [ue, ae] = corners[n];
  pts.push([ue * R * Math.cos(ae), fujiH(ue * R, ae) + 0.005, ue * R * Math.sin(ae)]);
  return pts.map((p) => p.map(mm));
}

/**
 * Mount Fuji, the face's one subject: a tall concave cone with ridges and gullies, its snow cap
 * reaching down the gullies in fingers, blue-violet rock below it and a dark forest skirt round the
 * foot; the side crater's bump on the south-east flank, a zigzag pilgrims' trail up the south face
 * with three huts, and a little gate on the rim. About 1.3 across and 0.9 tall.
 */
export function tzFuji() {
  const g = group();
  const { R, rim } = FUJI;
  const NS = 48;
  const rings = [0, rim * 0.55, rim];
  const NR = 18;
  for (let i = 1; i <= NR - 2; i++) rings.push(rim + ((R - rim) * i) / (NR - 2));
  const V = (i, j) => {
    const r = rings[i];
    const a = ((j % NS) / NS) * TAU + (i % 2) * (Math.PI / NS);
    return [r * Math.cos(a), fujiH(r, a), r * Math.sin(a)];
  };
  const snowU = (a) => 0.37 + 0.07 * Math.sin(5 * a + 1) + 0.05 * Math.sin(11 * a + 0.3) + 0.03 * Math.sin(17 * a + 2);
  const woodU = (a) => 0.75 + 0.05 * Math.sin(4 * a + 2) + 0.03 * Math.sin(9 * a);
  const bands = { snow: [], rock: [], rockDark: [], forest: [] };
  const add = (a, b, c) => {
    // face up
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const ny = uz * vx - ux * vz;
    const tri = ny >= 0 ? [a, b, c] : [a, c, b];
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    const u = Math.hypot(cx, cz) / R;
    const an = Math.atan2(cz, cx);
    let band = 'rock';
    if (u < snowU(an)) band = 'snow';
    else if (u > woodU(an)) band = 'forest';
    else if (Math.sin(7 * an + 0.6) > 0.35) band = 'rockDark';
    bands[band].push(...tri[0], ...tri[1], ...tri[2]);
  };
  const top = [0, fujiH(0, 0), 0];
  for (let j = 0; j < NS; j++) add(top, V(1, j), V(1, j + 1));
  for (let i = 1; i < rings.length - 1; i++) {
    for (let j = 0; j < NS; j++) {
      add(V(i, j), V(i + 1, j), V(i + 1, j + 1));
      add(V(i, j), V(i + 1, j + 1), V(i, j + 1));
    }
  }
  // the underside, to close it
  const last = rings.length - 1;
  for (let j = 0; j < NS; j++) bands.forest.push(0, 0, 0, ...V(last, j), ...V(last, j + 1));
  g.add(P(geo('tzFuji|snow', () => tris(bands.snow)), Z.snow, 0, 0, 0));
  g.add(P(geo('tzFuji|rock', () => tris(bands.rock)), Z.rock, 0, 0, 0));
  g.add(P(geo('tzFuji|rockDark', () => tris(bands.rockDark)), Z.rockDark, 0, 0, 0));
  g.add(P(geo('tzFuji|forest', () => tris(bands.forest)), Z.forest, 0, 0, 0));
  // the forest skirt: dark firs, thickest on the north side, none on the trail
  const r = rng(5);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU;
    if (Math.abs(a - Math.PI / 2) < 0.28) continue;
    const u = 0.78 + r() * 0.18;
    const h = 0.04 + r() * 0.035;
    const x = Math.cos(a) * u * R;
    const z = Math.sin(a) * u * R;
    const c = [Z.forestDark, '#2a8f5a', Z.forestLight][i % 3];
    g.add(P(G.cone(mm(0.016 + r() * 0.01), mm(h), 5), c, x, fujiAt(x, z) + h / 2 - 0.008, z));
  }
  // the trail, its huts, the gate on the rim
  const trail = fujiTrail();
  g.add(P(bar(trail, 0.0035, { sides: 3, seg: trail.length + 6 }), '#e9cf98', 0, 0, 0, FLAT));
  for (const k of [12, 24, 36]) {
    const [x, , z] = trail[k];
    const a = Math.atan2(z, x);
    const hut = group(x * 0.985, 0, z * 0.985);
    hut.position.y = fujiAt(x * 0.96, z * 0.96) - 0.004;
    hut.rotation.y = RIGHT - a;
    hut.add(blk(0.03, 0.03, 0.022, '#8e5632', 0, -0.012, 0));
    hut.add(P(ridgeRoof(0.036, 0.03, 0.014, 0), '#d8344a', 0, 0.018, 0, { r: [0, RIGHT, 0] }));
    hut.add(box(0.008, 0.008, 0.002, lit(), 0.006, 0.006, 0.012, FLAT));
    g.add(hut);
  }
  const ga = Math.PI / 2 + 0.32;
  const gx = Math.cos(ga) * rim * 1.05;
  const gz = Math.sin(ga) * rim * 1.05;
  const gate = group(gx, fujiAt(gx, gz) - 0.004, gz);
  gate.rotation.y = RIGHT - ga;
  for (const sx of [-1, 1]) gate.add(cyl(0.003, 0.003, 0.036, 5, Z.verm, sx * 0.014, 0, 0));
  gate.add(box(0.042, 0.005, 0.006, Z.black, 0, 0.037, 0, FLAT));
  gate.add(box(0.034, 0.004, 0.005, Z.verm, 0, 0.028, 0, FLAT));
  g.add(gate);
  return g;
}

/**
 * A red five-storey pagoda on a round green hill, a stone stair climbing to it from the south: each
 * storey a little narrower, white panels between vermilion posts, deep swept roofs with a wind
 * bell at every corner, a bronze spire of nine rings. About 0.52 across and 0.68 tall.
 */
export function tzPagoda() {
  const g = group();
  const hill = [[0, 0], [0.26, 0], [0.24, 0.02], [0.19, 0.058], [0.12, 0.094], [0.06, 0.11], [0, 0.114]];
  g.add(P(turned(hill, 16), '#7cc95a', 0, 0, 0));
  const hillY = (r) => {
    for (let i = 0; i < hill.length - 1; i++) {
      const [r0, y0] = hill[i + 1];
      const [r1, y1] = hill[i];
      if (r >= r0 && r <= r1) return lerp(y0, y1, (r - r0) / (r1 - r0));
    }
    return r < 0.06 ? 0.114 : 0;
  };
  // the stair up the south side
  for (let i = 0; i < 9; i++) {
    const z = 0.255 - i * 0.022;
    const y = hillY(z) + 0.006;
    g.add(blk(0.05, y, 0.024, Z.stone, 0, 0, z));
  }
  for (const sx of [-1, 1]) g.add(P(bar([[sx * 0.028, 0.012, 0.26], [sx * 0.028, hillY(0.15) + 0.012, 0.15], [sx * 0.028, hillY(0.07) + 0.012, 0.07]], 0.002, { sides: 3 }), Z.vermDark, 0, 0, 0, FLAT));
  // the plinth
  const Y0 = 0.108;
  g.add(blk(0.13, 0.022, 0.13, Z.stone, 0, Y0, 0));
  g.add(blk(0.118, 0.008, 0.118, Z.stoneDark, 0, Y0 + 0.022, 0));
  let y = Y0 + 0.03;
  const bells = gold();
  for (let i = 0; i < 5; i++) {
    const w = mm(0.1 - i * 0.011);
    const h = i === 0 ? 0.054 : 0.046;
    g.add(blk(w, h, w, Z.verm, 0, y, 0));
    for (let q = 0; q < 4; q++) {
      const a = q * RIGHT;
      const face = group(Math.sin(a) * (w / 2), y, Math.cos(a) * (w / 2));
      face.rotation.y = a;
      face.add(blk(w * 0.62, h * 0.66, 0.004, Z.plaster, 0, h * 0.14, 0.001));
      face.add(blk(w * 0.2, h * 0.5, 0.005, i === 0 ? '#4a2c22' : Z.vermDark, 0, h * 0.14, 0.002));
      face.add(blk(w * 1.02, 0.006, 0.006, Z.vermDark, 0, h - 0.004, 0.0));
      g.add(face);
    }
    if (i === 0) {
      // a balcony round the first storey
      g.add(blk(w + 0.03, 0.004, w + 0.03, Z.vermDark, 0, y + 0.012, 0));
      for (let q = 0; q < 4; q++) {
        const a = q * RIGHT;
        const rail = group(Math.sin(a) * (w / 2 + 0.014), y + 0.016, Math.cos(a) * (w / 2 + 0.014));
        rail.rotation.y = a;
        rail.add(box(w + 0.03, 0.003, 0.003, Z.verm, 0, 0.012, 0, FLAT));
        for (let k = -2; k <= 2; k++) rail.add(box(0.003, 0.012, 0.003, Z.verm, k * (w + 0.02) / 5, 0.006, 0, FLAT));
        g.add(rail);
      }
    }
    y += h;
    // brackets, then the swept roof with its bells
    const RW = mm(w + 0.08);
    g.add(blk(w + 0.022, 0.01, w + 0.022, Z.vermDark, 0, y, 0));
    g.add(P(sweptRoof(RW, RW, 0.032, 0.32, 0.02, 6, 4), DS(Z.tile), 0, y + 0.006, 0));
    g.add(P(frustum(RW * 0.34, RW * 0.34, RW * 0.2, RW * 0.2, 0.012), Z.tile, 0, y + 0.034, 0));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.add(P(G.cone(0.005, 0.012, 5), bells, sx * RW * 0.49, y + 0.012, sz * RW * 0.49, { r: [Math.PI, 0, 0], noCast: true }));
    }
    y += 0.03;
  }
  // the spire
  g.add(blk(0.026, 0.016, 0.026, Z.tile, 0, y + 0.012, 0));
  g.add(cyl(0.0035, 0.0035, 0.14, 5, '#9a7a3a', 0, y + 0.02, 0));
  for (let k = 0; k < 9; k++) g.add(P(G.tor(0.011 - k * 0.0004, 0.0024, 3, 8), '#b8954a', 0, y + 0.03 + k * 0.009, 0, { r: [RIGHT, 0, 0] }));
  g.add(P(G.ico(0.01, 0), gold(), 0, y + 0.124, 0, FLAT));
  g.add(P(G.cone(0.006, 0.026, 5), gold(), 0, y + 0.145, 0, FLAT));
  return g;
}

/** A hedge row: an arched section swept along x with a gentle wiggle in z. */
function hedgeGeo(len, w, h, wig, phase, lump = 0.08, y0 = 0) {
  return geo(`tzHedge|${len}|${w}|${h}|${wig}|${phase}|${lump}|${y0}`, () => {
    const steps = Math.max(6, Math.round(len / 0.03));
    const prof = 7;
    const pos = [];
    const ring = (i) => {
      const x = -len / 2 + (len * i) / steps;
      const z = wig * Math.sin(x * 4.2 + phase);
      const dz = wig * 4.2 * Math.cos(x * 4.2 + phase);
      const n = Math.hypot(1, dz);
      const nx = -dz / n;
      const nz = 1 / n;
      const hh = h * (1 + lump * Math.sin(x * 37 + phase * 3) + lump * 0.6 * Math.sin(x * 71 + phase));
      const out = [];
      for (let k = 0; k <= prof; k++) {
        const th = (k / prof) * Math.PI;
        const s = (w / 2) * Math.cos(th);
        out.push([x + nx * s, y0 + hh * Math.sin(th), z + nz * s]);
      }
      return out;
    };
    let prev = ring(0);
    const cap = (r, flip) => {
      const c = [r.reduce((a, p) => a + p[0], 0) / r.length, y0, r.reduce((a, p) => a + p[2], 0) / r.length];
      for (let k = 0; k < prof; k++) {
        if (flip) pos.push(...c, ...r[k + 1], ...r[k]);
        else pos.push(...c, ...r[k], ...r[k + 1]);
      }
    };
    cap(prev, true);
    for (let i = 1; i <= steps; i++) {
      const cur = ring(i);
      for (let k = 0; k < prof; k++) pos.push(...prev[k], ...cur[k + 1], ...cur[k], ...prev[k], ...prev[k + 1], ...cur[k + 1]);
      prev = cur;
    }
    cap(prev, false);
    return tris(pos);
  });
}

/**
 * Tea fields: `rows` long rounded hedges of tea along x, each crowned with a strip of bright new
 * leaves, broken here and there; two pickers in indigo with straw hats and baskets on their backs,
 * and the tall frost fans on poles that turn slowly over the rows. About `length` by 0.3.
 */
export function tzTeaRows({ length = 1.8, rows = 3, pitch = 0.1, seed = 1 } = {}) {
  const g = group();
  const r = rng(seed * 11 + 1);
  const gaps = [];
  for (let i = 0; i < rows; i++) {
    const z = (i - (rows - 1) / 2) * pitch;
    // each row in two or three runs
    const cut1 = -length / 2 + length * (0.25 + r() * 0.15);
    const cut2 = -length / 2 + length * (0.6 + r() * 0.15);
    const cuts = i === 1 ? [[-length / 2, cut1 - 0.04], [cut1 + 0.04, length / 2]] : [[-length / 2, cut2 - 0.04], [cut2 + 0.04, length / 2]];
    gaps.push([i === 1 ? cut1 : cut2, z]);
    cuts.forEach(([a, b], k) => {
      const L = mm(b - a);
      const ph = mm(i * 1.7 + k * 0.9 + seed);
      g.add(P(hedgeGeo(L, 0.066, 0.05, 0.012, ph), Z.tea, (a + b) / 2, 0, z));
      g.add(P(hedgeGeo(L - 0.01, 0.046, 0.056, 0.012, ph, 0.1), Z.teaLight, (a + b) / 2, 0, z, FLAT));
    });
  }
  // the pickers in two of the breaks
  const pickers = [];
  gaps.slice(0, 2).forEach(([x, z], k) => {
    const p = group(x, 0, z + (k ? 0.012 : -0.01));
    p.rotation.y = k ? -0.5 : 0.6;
    p.add(P(frustum(0.05, 0.04, 0.036, 0.03, 0.06), Z.indigo, 0, 0, 0));
    for (let i = 0; i < 5; i++) p.add(ball(0.004, Z.white, -0.016 + i * 0.008, 0.03 + (i % 2) * 0.012, 0.019, FLAT, 4, 3));
    p.add(box(0.044, 0.01, 0.036, '#e8352f', 0, 0.064, 0, FLAT));
    p.add(cyl(0.014, 0.018, 0.04, 6, Z.indigo, 0, 0.06, 0));
    p.add(ball(0.018, SKIN[0], 0, 0.118, 0.004, null, 7, 5));
    p.add(P(G.cone(0.04, 0.026, 10), '#e9cf7a', 0, 0.14, 0, FLAT));
    p.add(P(G.cyl(0.02, 0.016, 0.042, 8), '#c99a4e', 0, 0.08, -0.03, { r: [-0.2, 0, 0] }));
    p.add(ball(0.014, Z.teaLight, 0, 0.1, -0.034, FLAT, 6, 4));
    const arm = live(group(0, 0.09, 0.012));
    arm.add(box(0.01, 0.01, 0.05, Z.white, 0, 0, 0.022));
    p.add(arm);
    pickers.push(arm);
    g.add(p);
  });
  // two frost fans in the other breaks
  const fans = [];
  gaps.slice(1, 3).forEach(([x, z], k) => {
    const fx = x + (k ? 0.02 : -0.02);
    g.add(cyl(0.004, 0.005, 0.3, 5, '#d3dae6', fx, 0, z));
    g.add(box(0.03, 0.022, 0.02, '#d3dae6', fx, 0.3, z));
    const fan = live(group(fx, 0.3, z + 0.016));
    fan.rotation.x = 0.5;
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * TAU;
      fan.add(box(0.012, 0.05, 0.003, '#8f9bb0', Math.sin(a) * 0.025, Math.cos(a) * 0.025, 0, { r: [0, 0.3, -a], noCast: true }));
    }
    fan.add(cyl(0.008, 0.008, 0.012, 6, '#3a3a48', 0, 0, 0, { r: [RIGHT, 0, 0] }));
    g.add(fan);
    fans.push(fan);
  });
  g.userData.tick = (env, ph = 0) => {
    pickers.forEach((arm, i) => arm.rotation.set(0.5 + Math.abs(Math.sin(env.t * 2.2 + i * 1.7 + ph)) * 0.5, Math.sin(env.t * 1.1 + i) * 0.3, 0));
    fans.forEach((f, i) => { f.rotation.z = env.t * (0.8 + i * 0.3) + ph; });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * An angler at the end of a little plank pier, legs over the water, rod out, a red float bobbing;
 * a bucket and a tackle box beside him; now and then a fish jumps clear of the water near his
 * float and is gone. The pier runs from the shore at the origin out toward +z; the water is 0.08
 * below the bank.
 */
export function tzAngler() {
  const g = group();
  const WY = -0.08;
  // the pier: planks on posts
  for (let i = 0; i < 9; i++) g.add(blk(0.07, 0.008, 0.02, i % 2 ? Z.woodLight : '#d9a76a', 0, -0.004, 0.012 + i * 0.022));
  for (const z of [0.05, 0.19]) for (const sx of [-1, 1]) g.add(cyl(0.006, 0.006, 0.1, 6, Z.woodDark, sx * 0.03, WY - 0.02, z));
  // the angler, sitting at the end, legs hanging
  const man = group(0, 0.004, 0.17);
  man.add(blk(0.05, 0.014, 0.04, '#5a6a9a', 0, 0, -0.004));
  man.add(box(0.016, 0.04, 0.016, '#5a6a9a', -0.012, -0.012, 0.024, { r: [0.3, 0, 0] }));
  man.add(box(0.016, 0.04, 0.016, '#5a6a9a', 0.012, -0.012, 0.024, { r: [-0.2, 0, 0] }));
  man.add(cyl(0.017, 0.024, 0.05, 7, '#7a9a5a', 0, 0.012, -0.008));
  man.add(box(0.044, 0.03, 0.03, '#a8c07a', 0, 0.035, -0.008, FLAT));
  man.add(ball(0.02, SKIN[1], 0, 0.085, -0.006, null, 7, 5));
  man.add(cyl(0.024, 0.024, 0.004, 9, '#e9cf7a', 0, 0.096, -0.006, FLAT));
  man.add(cyl(0.014, 0.017, 0.016, 8, '#e9cf7a', 0, 0.098, -0.006));
  g.add(man);
  // the rod and its line
  const tip = [-0.07, 0.12, 0.3];
  g.add(beam([-0.012, 0.05, 0.18], tip, 0.004, '#3a2a22'));
  const float = live(group(tip[0], WY, tip[2] + 0.02));
  float.add(ball(0.007, '#e8352f', 0, 0.004, 0, FLAT, 6, 4));
  float.add(cyl(0.0015, 0.0015, 0.012, 3, Z.white, 0, 0.008, 0, FLAT));
  g.add(float);
  const line = live(P(G.box(0.001, 1, 0.001), '#ffffff', 0, 0, 0, FLAT));
  g.add(line);
  // bucket and tackle box
  g.add(P(turned([[0, 0], [0.016, 0], [0.02, 0.03], [0.018, 0.03], [0, 0.004]], 8), '#3a72d8', -0.026, 0.004, 0.12));
  g.add(blk(0.03, 0.016, 0.02, '#33b56a', 0.028, 0.004, 0.12));
  // the fish and its ring of ripples
  const fish = ghost(fuse('tzJumpFish', () => [
    egg(0.022, 0.008, 0.007, '#9fb6c8', 0, 0, 0),
    box(0.012, 0.012, 0.002, '#9fb6c8', -0.024, 0, 0, { r: [0, 0, Math.PI / 4] }),
    ball(0.002, Z.black, 0.014, 0.003, 0.005, FLAT, 3, 2),
  ]));
  g.add(fish);
  const ripple = ghost(live(P(G.tor(1, 0.06, 3, 16), '#e8f8ff', 0, WY + 0.002, 0, { r: [RIGHT, 0, 0], noCast: true })));
  g.add(ripple);
  const FX = -0.04;
  const FZ = 0.26;
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const bob = Math.sin(t * 2.4) * 0.003 + (Math.sin(t * 0.7) > 0.93 ? -0.004 : 0);
    float.position.y = WY + bob;
    const top = tip[1];
    const len = top - (WY + bob + 0.012);
    line.scale.set(1, len, 1);
    line.position.set(tip[0], WY + bob + 0.012 + len / 2, tip[2] + 0.01);
    const c = (t % 7) / 7;
    const k = (c - 0.55) / 0.12;
    fish.visible = k > 0 && k < 1;
    if (fish.visible) {
      fish.position.set(FX + (k - 0.5) * 0.08, WY + Math.sin(k * Math.PI) * 0.07 - 0.004, FZ);
      fish.rotation.set(0, 0, (0.5 - k) * 2.4);
    }
    const rk = (c - 0.55) / 0.3;
    ripple.visible = rk > 0 && rk < 1;
    if (ripple.visible) {
      const rr = 0.01 + rk * 0.05;
      ripple.scale.set(rr, rr, rr);
      ripple.position.set(rk < 0.4 ? FX - 0.04 : FX + 0.04, WY + 0.002, FZ);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A hot-spring inn: a two-storey timber house with a swept tiled roof, lit paper windows and a blue
 * door curtain; beside it a rock pool fenced with bamboo where a bather sits to the chin, a folded
 * towel on his head and a little tray with a bottle floating by him; steam curls off the water.
 * About 0.42 by 0.3, fronts to +z.
 */
export function tzOnsen() {
  const g = group();
  // the inn, at the back left
  const ix = -0.1;
  const iz = -0.05;
  g.add(blk(0.2, 0.012, 0.15, Z.stone, ix, 0, iz));
  g.add(blk(0.18, 0.08, 0.13, Z.plaster, ix, 0.012, iz));
  g.add(blk(0.16, 0.07, 0.11, Z.plaster, ix, 0.12, iz));
  for (const sx of [-1, 0, 1]) {
    g.add(blk(0.008, 0.08, 0.006, '#4a2c22', ix + sx * 0.086, 0.012, iz + 0.066));
    g.add(blk(0.008, 0.07, 0.006, '#4a2c22', ix + sx * 0.076, 0.12, iz + 0.056));
  }
  g.add(blk(0.184, 0.008, 0.134, '#4a2c22', ix, 0.088, iz));
  // the lower roof skirt and the top roof
  g.add(P(sweptRoof(0.23, 0.18, 0.03, 0.72, 0.012, 6, 3), DS('#5a6a8a'), ix, 0.094, iz));
  g.add(P(sweptRoof(0.21, 0.16, 0.07, 0.25, 0.016, 6, 4), DS('#5a6a8a'), ix, 0.19, iz));
  g.add(box(0.07, 0.012, 0.02, '#3e4a66', ix, 0.262, iz));
  // paper windows, lit, and the door with its curtain
  for (const sx of [-1, 1]) {
    g.add(box(0.044, 0.03, 0.004, lit(), ix + sx * 0.04, 0.155, iz + 0.056, FLAT));
    for (let k = -1; k <= 1; k++) g.add(box(0.002, 0.03, 0.005, '#4a2c22', ix + sx * 0.04 + k * 0.012, 0.155, iz + 0.057, FLAT));
  }
  g.add(box(0.05, 0.05, 0.004, '#4a2c22', ix - 0.04, 0.037, iz + 0.066, FLAT));
  g.add(box(0.05, 0.028, 0.005, '#2f4a8a', ix - 0.04, 0.05, iz + 0.068));
  g.add(box(0.002, 0.028, 0.006, '#fbf4e6', ix - 0.04, 0.05, iz + 0.068, FLAT));
  g.add(P(G.tor(0.009, 0.0025, 3, 8, Math.PI), '#fbf4e6', ix - 0.04, 0.052, iz + 0.071, { noCast: true }));
  g.add(box(0.04, 0.03, 0.004, lit(), ix + 0.04, 0.045, iz + 0.066, FLAT));
  // a red lantern by the door
  g.add(cyl(0.012, 0.012, 0.024, 8, glow('#ff5a3c', '#ff5a3c', 0.5), ix - 0.075, 0.055, iz + 0.08));
  g.add(cyl(0.013, 0.013, 0.004, 8, Z.black, ix - 0.075, 0.08, iz + 0.08, FLAT));
  // the pool: a ring of rocks round warm water
  const px = 0.11;
  const pz = 0.06;
  g.add(cyl(0.085, 0.085, 0.006, 14, '#7fe0dc', px, 0.004, pz, FLAT));
  const rr = rng(4);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU;
    const s = 0.018 + rr() * 0.012;
    g.add(P(G.dod(mm(s)), i % 3 ? '#9c95b3' : '#b8b0c8', px + Math.cos(a) * 0.092, s * 0.5, pz + Math.sin(a) * 0.075, { r: [rr(), rr(), rr()] }));
  }
  // a bamboo fence behind the pool
  for (let i = 0; i < 12; i++) g.add(cyl(0.005, 0.005, 0.08 + (i % 3) * 0.008, 5, '#9fc65a', 0.04 + i * 0.013, 0, -0.06));
  g.add(box(0.16, 0.006, 0.006, '#7a5a3a', 0.11, 0.05, -0.055, FLAT));
  // the bather, the towel on his head, the floating tray
  const bather = live(group(px + 0.02, 0.008, pz - 0.02));
  bather.add(egg(0.03, 0.012, 0.022, '#f2c9a0', 0, 0, 0));
  bather.add(ball(0.019, '#f2c9a0', 0, 0.022, 0, null, 7, 5));
  bather.add(box(0.026, 0.008, 0.02, Z.white, 0, 0.044, 0, FLAT));
  bather.add(box(0.008, 0.003, 0.002, '#e8685a', -0.008, 0.02, 0.019, FLAT));
  bather.add(box(0.008, 0.003, 0.002, '#e8685a', 0.008, 0.02, 0.019, FLAT));
  g.add(bather);
  const tray = live(group(px - 0.03, 0.009, pz + 0.025));
  tray.add(blk(0.034, 0.005, 0.024, Z.woodLight, 0, 0, 0));
  tray.add(cyl(0.006, 0.008, 0.026, 7, '#fbf4e6', -0.008, 0.005, 0));
  tray.add(cyl(0.005, 0.004, 0.008, 6, '#fbf4e6', 0.01, 0.005, 0.004));
  g.add(tray);
  const steam = [0, 1, 2, 3].map(() => {
    const m = ghost(live(P(G.ico(0.018, 1), glow('#ffffff', '#ffffff', 0.15), 0, 0, 0, FLAT)));
    g.add(m);
    return m;
  });
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    bather.rotation.y = Math.sin(t * 0.5) * 0.3;
    bather.position.y = 0.008 + Math.sin(t * 1.3) * 0.002;
    const a = t * 0.25;
    tray.position.set(px - 0.01 + Math.cos(a) * 0.035, 0.009 + Math.sin(t * 2) * 0.001, pz + 0.01 + Math.sin(a) * 0.03);
    tray.rotation.y = a;
    steam.forEach((m, i) => {
      const k = (t * 0.3 + i / 4) % 1;
      m.position.set(px + Math.sin(i * 2.1) * 0.05 + Math.sin(k * 4) * 0.01, 0.02 + k * 0.14, pz + Math.cos(i * 1.7) * 0.04);
      m.scale.setScalar(0.5 + k * 1.2);
      m.visible = k < 0.9;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Mount Fuji, the little scene (stand it at the face centre). A pilgrim with a stick climbs the
 * last zigzags of the trail to the crater rim and stops there; a round lens of cloud gathers over
 * the summit like a hat; and when the pilgrim waves up at the mountain, the cloud lifts and tips,
 * the way a man doffs his hat, and settles again. Two cranes fly across the slope. Then: the
 * pilgrim sits on the rim, the cloud breathes, and the cranes come back now and then.
 */
export function tzFujiScene() {
  const g = group();
  const trail = fujiTrail().map(([x, , z]) => [x + FUJI.x, z + FUJI.z]);
  const legs = [];
  for (let i = 1; i < trail.length; i++) legs.push(Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]));
  const total = legs.reduce((a, b) => a + b, 0);
  const at = (d, out) => {
    let left = Math.max(0, Math.min(total, d));
    for (let i = 0; i < legs.length; i++) {
      if (left <= legs[i] || i === legs.length - 1) {
        const k = Math.min(1, left / legs[i]);
        out.x = lerp(trail[i][0], trail[i + 1][0], k);
        out.z = lerp(trail[i][1], trail[i + 1][1], k);
        out.h = Math.atan2(trail[i + 1][0] - trail[i][0], trail[i + 1][1] - trail[i][1]);
        return out;
      }
      left -= legs[i];
    }
    return out;
  };
  /** The ground under a walker: the highest of five points round his feet. */
  const feet = (x, z) => {
    let y = 0;
    for (const [dx, dz] of [[0, 0], [0.012, 0], [-0.012, 0], [0, 0.012], [0, -0.012]]) y = Math.max(y, fujiAt(x + dx - FUJI.x, z + dz - FUJI.z));
    return y;
  };
  // the pilgrim: white robe, straw hat, a staff
  const S = 0.62;
  const walker = live(group());
  walker.add(fuse('tzPilgrim', () => [
    P(frustum(0.05, 0.04, 0.036, 0.03, 0.09), '#fffaf0', 0, 0, 0),
    box(0.04, 0.01, 0.032, '#e8352f', 0, 0.06, 0, FLAT),
    ball(0.024, SKIN[0], 0, 0.115, 0.002, null, 7, 5),
    P(G.cone(0.046, 0.026, 10), '#e9cf7a', 0, 0.142, 0, FLAT),
    P(G.cyl(0.018, 0.02, 0.04, 7), '#c99a4e', 0, 0.07, -0.026),
  ]));
  walker.scale.setScalar(S);
  const arm = live(group(0.028, 0.09, 0));
  arm.add(box(0.012, 0.05, 0.012, '#fffaf0', 0, -0.022, 0));
  arm.add(box(0.004, 0.13, 0.004, '#8e5632', 0, -0.04, 0.012));
  walker.add(arm);
  const wave = live(group(-0.028, 0.09, 0));
  wave.add(box(0.012, 0.05, 0.012, '#fffaf0', 0, -0.022, 0));
  walker.add(wave);
  g.add(ghost(walker));
  // the cloud cap: three stacked lenses
  const cloud = ghost(fuse('tzCapCloud', () => [
    P(turned([[0, -0.016], [0.1, -0.012], [0.16, 0], [0.1, 0.014], [0, 0.02]], 14), '#ffffff', 0, 0, 0),
    P(turned([[0, -0.012], [0.08, -0.009], [0.12, 0], [0.08, 0.012], [0, 0.016]], 12), '#f3f6ff', 0.01, 0.03, 0.006),
    P(turned([[0, -0.01], [0.05, -0.008], [0.075, 0], [0.05, 0.01], [0, 0.014]], 10), '#ffffff', -0.008, 0.055, 0),
  ]));
  g.add(cloud);
  const cranes = flight({ key: 'tzCranes', n: 2, spread: 0.05, body: '#fffaf0', wing: '#f6f1e6', size: 1.6 });
  g.add(cranes);
  span(g, [[-0.9, 0, -0.9], [0.9, 1.2, 0.5]]);
  const here = { x: 0, z: 0, h: 0 };
  const SUMMIT = [FUJI.x, FUJI.H * (1 - FUJI.rim / FUJI.R) ** 1.5 + 0.16, FUJI.z];
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- the pilgrim
    const climb = s < 0 ? 0 : smooth(s / 3.2);
    const d = lerp(total * 0.62, total, climb);
    at(d, here);
    const walking = s >= 0 && s < 3.2;
    walker.position.set(here.x, feet(here.x, here.z) + (walking ? Math.abs(Math.sin(t * 9)) * 0.004 : 0), here.z);
    const face = walking ? here.h : lerp(here.h, Math.PI * 0.35, smooth((s - 3.2) / 0.6));
    walker.rotation.set(0, face, 0);
    arm.rotation.set(walking ? -0.3 + Math.sin(t * 9) * 0.2 : -0.3, 0, 0);
    const greet = s < 0 ? 0 : hump(s, 5.2, 7.4);
    wave.rotation.set(-greet * 2.8, 0, Math.sin(t * 10) * 0.3 * greet);
    // ---- the cloud: gathers from the west, sits, doffs, settles; breathes after
    const come = s < 0 ? 0 : smooth((s - 2.2) / 2.6);
    const doff = s < 0 ? 0 : hump(s, 5.6, 7.6);
    cloud.visible = come > 0.02;
    cloud.position.set(SUMMIT[0] - (1 - come) * 0.7, SUMMIT[1] + doff * 0.12 + Math.sin(t * 0.6) * 0.006, SUMMIT[2] - (1 - come) * 0.1);
    cloud.rotation.set(0, t * 0.05, -doff * 0.35);
    cloud.scale.setScalar((0.35 + 0.65 * come) * (1 + Math.sin(t * 0.8 + ph) * 0.03));
    // ---- the cranes: across from the east at 3, and every 14 seconds after
    const c = s < 0 ? -1 : cycle(s, 3, 14);
    const k = c < 0 ? -1 : c / 6;
    cranes.visible = k >= 0 && k <= 1;
    if (cranes.visible) {
      cranes.position.set(lerp(0.95, -0.95, k), 0.6 + Math.sin(k * Math.PI) * 0.06, lerp(0.08, -0.06, k));
      cranes.rotation.set(0, -RIGHT, 0);
      cranes.userData.flap(t * 0.45);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: THE SUSHI COUNTER

/** A slice laid over a rice ball: a box bent down at its ends and narrowed toward them. */
function drape(w, t, d, sag) {
  return geo(`tzDrape|${w}|${t}|${d}|${sag}`, () => {
    const g = new THREE.BoxGeometry(w, t, d, 8, 1, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = (2 * p.getX(i)) / w;
      p.setY(i, p.getY(i) - sag * k * k);
      p.setZ(i, p.getZ(i) * (1 - 0.3 * k ** 4));
    }
    g.computeVertexNormals();
    return g;
  });
}

/**
 * One piece of sushi, its long side along x, standing on y = 0. Returns { base, top }: `top` is
 * what a thief would take (the fish off a nigiri, one roll of three).
 */
function sushiPiece(kind, x = 0, z = 0, ry = 0) {
  const base = [];
  const top = [];
  const at = (m) => {
    // turn the part about the piece's centre, then move it there
    const v = new THREE.Vector3(m.position.x, m.position.y, m.position.z).applyAxisAngle(UP, ry);
    m.position.set(v.x + x, v.y, v.z + z);
    m.rotation.y += ry;
    return m;
  };
  const rice = () => base.push(at(egg(0.031, 0.016, 0.018, Z.rice, 0, 0.016, 0)));
  const slice = (c, stripes = 0, sc = Z.fat) => {
    top.push(at(P(drape(0.074, 0.009, 0.042, 0.012), c, 0, 0.036, 0)));
    for (let i = 0; i < stripes; i++) {
      const sx = (i - (stripes - 1) / 2) * (0.056 / Math.max(1, stripes));
      const sy = 0.036 - 0.012 * ((2 * sx) / 0.074) ** 2;
      top.push(at(box(0.0035, 0.0098, 0.038, sc, sx, sy, 0, { r: [0, 0.45, -8 * 0.012 * sx / (0.074 * 0.074)], noCast: true })));
    }
  };
  if (['salmon', 'tuna', 'toro', 'eel', 'shrimp', 'octopus', 'squid'].includes(kind)) {
    rice();
    if (kind === 'salmon') slice(Z.salmon, 4);
    if (kind === 'tuna') slice(Z.tuna, 0);
    if (kind === 'toro') slice(Z.toro, 6, '#fff3ef');
    if (kind === 'squid') {
      base.push(at(box(0.07, 0.002, 0.04, '#4fbf64', 0.004, 0.024, 0.006, { r: [0, 0, 0.1], noCast: true })));
      slice('#f6f2ea', 5, '#e3ddd4');
    }
    if (kind === 'octopus') {
      slice('#d94f6a', 0);
      for (let i = 0; i < 4; i++) top.push(at(ball(0.004, '#fbe9ec', -0.024 + i * 0.016, 0.04 - 0.012 * ((-0.024 + i * 0.016) / 0.037) ** 2, 0.018, FLAT, 4, 3)));
    }
    if (kind === 'shrimp') {
      slice(Z.shrimp, 4, '#fff4ee');
      top.push(at(box(0.012, 0.004, 0.016, '#e8352f', 0.042, 0.024, -0.006, { r: [0, 0.5, -0.4] })));
      top.push(at(box(0.012, 0.004, 0.016, '#e8352f', 0.042, 0.024, 0.006, { r: [0, -0.5, -0.4] })));
    }
    if (kind === 'eel') {
      slice(Z.eel, 2, '#5a2a14');
      top.push(at(box(0.012, 0.05, 0.046, Z.nori, 0, 0.022, 0)));
      for (const [sx, sz] of [[-0.02, 0.006], [0.018, -0.008], [0.026, 0.01]]) top.push(at(ball(0.0025, '#fff8e0', sx, 0.041, sz, FLAT, 3, 2)));
    }
  } else if (kind === 'egg') {
    rice();
    top.push(at(box(0.07, 0.022, 0.04, Z.egg, 0, 0.042, 0)));
    top.push(at(box(0.014, 0.052, 0.046, Z.nori, 0, 0.028, 0)));
    top.push(at(box(0.07, 0.002, 0.04, '#ffe27a', 0, 0.0535, 0, FLAT)));
  } else if (kind === 'roe') {
    base.push(at(cyl(0.024, 0.024, 0.032, 10, Z.nori, 0, 0, 0)));
    base.push(at(cyl(0.021, 0.021, 0.002, 10, Z.rice, 0, 0.031, 0, FLAT)));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const rr = i === 0 ? 0 : 0.008 + (i % 3) * 0.004;
      top.push(at(ball(0.0058, Z.roe, Math.cos(a) * rr, 0.036 + (i === 0 ? 0.006 : 0.002), Math.sin(a) * rr, FLAT, 5, 4)));
    }
  } else if (kind === 'cucumber' || kind === 'tunaroll') {
    for (let i = -1; i <= 1; i++) {
      const list = i === 1 ? top : base;
      list.push(at(cyl(0.017, 0.017, 0.026, 9, Z.nori, i * 0.036, 0, 0)));
      list.push(at(cyl(0.0145, 0.0145, 0.002, 9, Z.rice, i * 0.036, 0.026, 0, FLAT)));
      list.push(at(cyl(0.006, 0.006, 0.0024, 6, kind === 'cucumber' ? Z.cucumber : Z.tuna, i * 0.036, 0.027, 0, FLAT)));
    }
  } else if (kind === 'inari') {
    base.push(at(egg(0.034, 0.02, 0.022, '#d89a4a', 0, 0.02, 0)));
    top.push(at(egg(0.022, 0.008, 0.016, Z.rice, 0.012, 0.036, 0)));
    top.push(at(ball(0.004, '#ff8a3c', 0.016, 0.044, 0.004, FLAT, 4, 3)));
  } else if (kind === 'pudding') {
    base.push(at(P(turned([[0, 0], [0.024, 0], [0.03, 0.036], [0.028, 0.038], [0, 0.038]], 10), '#fff6e6', 0, 0, 0)));
    base.push(at(cyl(0.028, 0.028, 0.003, 10, '#b5622a', 0, 0.037, 0, FLAT)));
    top.push(at(P(G.cone(0.016, 0.018, 8), '#ffffff', 0, 0.048, 0)));
    top.push(at(ball(0.008, '#e8152f', 0, 0.062, 0, null, 6, 5)));
  } else {
    // edamame in a little bowl
    base.push(at(P(turned([[0, 0], [0.018, 0], [0.034, 0.018], [0.036, 0.024], [0.032, 0.024], [0, 0.008]], 10), '#3a72d8', 0, 0, 0)));
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3;
      (i === 0 ? top : base).push(at(egg(0.016, 0.006, 0.007, '#7fd36a', Math.cos(a) * 0.012, 0.024 + (i % 2) * 0.006, Math.sin(a) * 0.01, [0, a, 0.2])));
    }
  }
  return { base, top };
}

/**
 * The great sushi boat, the face's one subject: a wooden boat platter, its bow curling high, a
 * little roofed cabin at the stern with a red lantern; on its deck a row of nigiri, a row of rolls
 * and cups of roe, a fan of tuna slices on white radish with a shiso leaf, wasabi and lemon, and a
 * heap of pink ginger. Along x, the bow at +x; about 1.1 long and 0.34 wide.
 */
export function tzSushiBoat() {
  const g = group();
  const outline = [];
  const half = [[0.5, 0.0], [0.45, 0.065], [0.33, 0.12], [0.15, 0.15], [-0.1, 0.152], [-0.3, 0.142], [-0.42, 0.12], [-0.465, 0.1]];
  for (const [x, z] of half) outline.push([x, z]);
  for (let i = half.length - 1; i >= 1; i--) outline.push([half[i][0], -half[i][1]]);
  outline.splice(half.length, 0, [-0.47, 0.0]);
  g.add(P(geo('tzBoatHull', () => {
    const s = new THREE.Shape();
    const pts = outline.map(([x, z]) => new THREE.Vector2(x, -z));
    s.moveTo(pts[0].x, pts[0].y);
    s.splineThru(pts.slice(1).concat([pts[0]]));
    return slab(s, 0, 0.06);
  }), Z.wood, 0, 0, 0));
  g.add(P(geo('tzBoatDeck', () => {
    const s = new THREE.Shape();
    const pts = outline.map(([x, z]) => new THREE.Vector2(x * 0.93 - 0.01, -z * 0.84));
    s.moveTo(pts[0].x, pts[0].y);
    s.splineThru(pts.slice(1).concat([pts[0]]));
    return slab(s, 0.06, 0.003);
  }), Z.woodLight, 0, 0, 0));
  // the gunwale and the planking lines
  const rim = [];
  for (let i = 0; i <= 40; i++) {
    const k = i / 40;
    const idx = k * outline.length;
    const a = outline[Math.floor(idx) % outline.length];
    const b = outline[(Math.floor(idx) + 1) % outline.length];
    const f = idx - Math.floor(idx);
    rim.push([lerp(a[0], b[0], f), 0.064, lerp(a[1], b[1], f)]);
  }
  g.add(P(bar(rim.map((p) => p.map(mm)), 0.008, { closed: true, sides: 4, seg: 60 }), Z.woodDark, 0, 0, 0));
  for (const z of [-0.07, -0.025, 0.025, 0.07]) g.add(box(0.74, 0.001, 0.003, '#c98a52', -0.03, 0.0635, z, FLAT));
  for (const y of [0.018, 0.04]) g.add(P(bar(rim.slice(5, 16).map(([x, , z]) => [mm(x * 1.002), y, mm(z * 1.012)]), 0.003, { sides: 3 }), Z.woodDark, 0, 0, 0, FLAT));
  for (const y of [0.018, 0.04]) g.add(P(bar(rim.slice(25, 36).map(([x, , z]) => [mm(x * 1.002), y, mm(z * 1.012)]), 0.003, { sides: 3 }), Z.woodDark, 0, 0, 0, FLAT));
  // the bow, curling up, with a red-and-white cord
  g.add(P(bar([[0.47, 0.04, 0], [0.54, 0.09, 0], [0.585, 0.17, 0], [0.575, 0.23, 0], [0.545, 0.24, 0], [0.53, 0.22, 0]], 0.014, { sides: 6, seg: 24 }), Z.woodDark, 0, 0, 0));
  g.add(P(G.tor(0.016, 0.004, 3, 10), Z.red, 0.56, 0.12, 0, { r: [0, RIGHT, 0.5] }));
  g.add(P(bar([[0.56, 0.12, 0], [0.57, 0.07, 0.01], [0.565, 0.03, 0.006]], 0.003, { sides: 3 }), Z.white, 0, 0, 0, FLAT));
  g.add(P(G.cone(0.009, 0.026, 6), Z.red, 0.565, 0.02, 0.006, { r: [Math.PI, 0, 0] }));
  // the cabin at the stern
  const cx = -0.36;
  for (const [x, z] of [[-0.42, -0.07], [-0.3, -0.07], [-0.3, 0.07], [-0.42, 0.07]]) g.add(cyl(0.006, 0.006, 0.12, 6, '#4a2c22', x, 0.063, z));
  g.add(blk(0.14, 0.01, 0.16, '#4a2c22', cx, 0.18, 0));
  g.add(P(ridgeRoof(0.2, 0.18, 0.06, 0.02), Z.lacquer, cx, 0.19, 0, { r: [0, RIGHT, 0] }));
  g.add(box(0.2, 0.012, 0.016, Z.lacquerDark, cx, 0.252, 0));
  g.add(P(G.cyl(0.016, 0.016, 0.028, 8), glow('#ff5a3c', '#ff5a3c', 0.5), cx + 0.064, 0.15, 0.072));
  g.add(cyl(0.017, 0.017, 0.004, 8, Z.black, cx + 0.064, 0.165, 0.072, FLAT));
  g.add(cyl(0.017, 0.017, 0.004, 8, Z.black, cx + 0.064, 0.132, 0.072, FLAT));
  // under the cabin: ginger heaped on a leaf, a stack of soy dishes
  g.add(egg(0.05, 0.004, 0.03, '#4fbf64', cx, 0.064, -0.02));
  for (let i = 0; i < 9; i++) {
    const a = i * 1.9;
    g.add(P(G.cyl(0.012, 0.012, 0.002, 8), Z.ginger, cx + Math.cos(a) * 0.016, 0.07 + (i % 3) * 0.004, -0.02 + Math.sin(a) * 0.012, { r: [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5], noCast: true }));
  }
  // the deck: a row of nigiri, a row of rolls, cups of roe
  const D = 0.064;
  const nig = ['salmon', 'tuna', 'egg', 'shrimp', 'eel', 'toro', 'squid', 'octopus'];
  nig.forEach((k, i) => {
    const { base, top } = sushiPiece(k, -0.24 + i * 0.056, 0.06, RIGHT);
    for (const m of [...base, ...top]) { m.position.y += D; g.add(m); }
  });
  ['cucumber', 'tunaroll', 'roe', 'roe', 'inari'].forEach((k, i) => {
    const { base, top } = sushiPiece(k, -0.2 + i * 0.075 + (k === 'roe' ? 0.012 : 0), -0.062, k === 'roe' || k === 'inari' ? 0 : RIGHT * 0.0);
    for (const m of [...base, ...top]) { m.position.y += D; g.add(m); }
  });
  // the sashimi at the bow: radish, a shiso leaf, a fan of tuna, wasabi, a lemon
  g.add(egg(0.06, 0.02, 0.05, '#fbfbf6', 0.32, D + 0.004, 0));
  for (let i = 0; i < 10; i++) g.add(box(0.05, 0.004, 0.003, '#ffffff', 0.32 + (dice(i) - 0.5) * 0.05, D + 0.02 + dice(i + 3) * 0.008, (dice(i + 7) - 0.5) * 0.07, { r: [0, dice(i + 1) * 3, 0.2], noCast: true }));
  g.add(P(drape(0.09, 0.003, 0.06, 0.01), '#3fae4a', 0.33, D + 0.028, 0.03, { r: [0, 0.4, 0.15] }));
  for (let i = 0; i < 5; i++) {
    const a = -0.7 + i * 0.35;
    g.add(P(drape(0.07, 0.01, 0.03, 0.008), Z.tuna, 0.33 + Math.cos(a) * 0.02, D + 0.03 + i * 0.004, -0.02 + Math.sin(a) * 0.03, { r: [0, a, 0.25] }));
  }
  g.add(P(G.cone(0.016, 0.022, 7), Z.wasabi, 0.39, D + 0.012, 0.05));
  g.add(P(G.cyl(0.02, 0.02, 0.004, 10), '#ffe15a', 0.25, D + 0.03, 0.06, { r: [0.9, 0.3, 0] }));
  g.add(P(G.cyl(0.016, 0.016, 0.0045, 10), '#fff6c2', 0.25, D + 0.03, 0.06, { r: [0.9, 0.3, 0], noCast: true }));
  // a carrot cut into a flower
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    g.add(ball(0.007, '#ff8a3c', 0.42 + Math.cos(a) * 0.008, D + 0.03, -0.035 + Math.sin(a) * 0.008, FLAT, 5, 3));
  }
  return g;
}

/**
 * The beckoning cat: a white cat with orange and black patches sitting on a red cushion, a red
 * collar and gold bell, eyes shut in a smile, a plain gold coin held to her chest; her raised paw
 * beckons, slowly, all day. About 0.36 tall.
 */
export function tzLuckyCat() {
  const g = group();
  const W = '#fffaf2';
  g.add(blk(0.2, 0.03, 0.2, '#d8344a', 0, 0, 0));
  g.add(box(0.204, 0.006, 0.204, '#ffc93c', 0, 0.026, 0, FLAT));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(P(G.cone(0.012, 0.03, 6), '#ffc93c', sx * 0.1, 0.012, sz * 0.1, { r: [Math.PI, 0, 0] }));
  const B = 0.03;
  g.add(egg(0.085, 0.09, 0.075, W, 0, B + 0.085, 0, null, 12, 9));
  g.add(egg(0.06, 0.03, 0.05, W, -0.035, B + 0.022, 0.03));
  g.add(egg(0.06, 0.03, 0.05, W, 0.035, B + 0.022, 0.03));
  g.add(egg(0.045, 0.03, 0.036, '#ff9a3c', 0.05, B + 0.12, -0.04, [0.2, 0.4, 0]));
  // collar and bell
  g.add(P(G.tor(0.066, 0.01, 5, 16), Z.lacquer, 0, B + 0.165, 0.004, { r: [RIGHT + 0.15, 0, 0] }));
  g.add(ball(0.018, gold(), 0, B + 0.146, 0.07, null, 8, 6));
  g.add(box(0.026, 0.003, 0.004, '#b8862a', 0, B + 0.146, 0.087, FLAT));
  // the coin in the right paw
  g.add(egg(0.036, 0.05, 0.008, gold(), -0.03, B + 0.1, 0.08, [-0.2, 0.2, 0.1]));
  g.add(P(G.tor(0.03, 0.0025, 3, 12), '#e0a82a', -0.03, B + 0.1, 0.087, { r: [-0.2, 0.2, 0.1], s: [1, 1.4, 1], noCast: true }));
  g.add(egg(0.024, 0.02, 0.024, W, -0.045, B + 0.075, 0.072));
  // the head
  const H = B + 0.25;
  g.add(egg(0.09, 0.074, 0.074, W, 0, H, 0.006, null, 12, 8));
  g.add(egg(0.036, 0.016, 0.03, '#ff9a3c', -0.04, H + 0.06, 0.0, [0, 0, 0.3]));
  g.add(egg(0.026, 0.012, 0.022, '#2b2733', 0.05, H + 0.058, -0.01, [0, 0, -0.4]));
  for (const sx of [-1, 1]) {
    g.add(P(G.cone(0.032, 0.05, 4), W, sx * 0.052, H + 0.07, -0.004, { r: [0, Math.PI / 4, sx * -0.35] }));
    g.add(P(G.cone(0.018, 0.03, 4), '#ffb3c6', sx * 0.051, H + 0.067, 0.008, { r: [0, Math.PI / 4, sx * -0.35], noCast: true }));
    // shut, smiling eyes; pink cheeks; whiskers
    g.add(P(G.tor(0.012, 0.0032, 3, 6, Math.PI), '#2b2733', sx * 0.034, H + 0.008, 0.072, FLAT));
    g.add(P(G.cyl(0.012, 0.012, 0.003, 8), '#ffb3c6', sx * 0.054, H - 0.014, 0.063, { r: [RIGHT, 0, sx * 0.5], noCast: true }));
    for (const k of [-1, 0, 1]) g.add(box(0.05, 0.0024, 0.0024, '#9a96a8', sx * 0.094, H - 0.01 + k * 0.009, 0.048, { r: [0, sx * 0.3, sx * k * 0.15], noCast: true }));
  }
  g.add(egg(0.01, 0.007, 0.006, '#ff8fb0', 0, H - 0.008, 0.08));
  for (const sx of [-1, 1]) g.add(P(G.tor(0.006, 0.002, 3, 6, Math.PI), '#2b2733', sx * 0.006, H - 0.022, 0.077, { r: [0, 0, Math.PI], noCast: true }));
  // the tail, curled round behind
  g.add(P(bar([[0.04, B + 0.02, -0.07], [0.08, B + 0.03, -0.05], [0.09, B + 0.06, -0.01], [0.075, B + 0.08, 0.02]], 0.014, { sides: 6 }), W, 0, 0, 0));
  g.add(ball(0.016, '#ff9a3c', 0.075, B + 0.082, 0.022, FLAT, 6, 4));
  // the beckoning paw
  const paw = live(group(0.068, B + 0.17, 0.03));
  paw.add(egg(0.026, 0.05, 0.026, W, 0.0, 0.04, 0));
  paw.add(ball(0.028, W, 0, 0.088, 0.004, null, 8, 6));
  paw.add(ball(0.01, '#ff9fc4', 0, 0.086, 0.03, FLAT, 5, 4));
  for (const [dx, dy] of [[-0.012, 0.102], [0, 0.108], [0.012, 0.102]]) paw.add(ball(0.0055, '#ff9fc4', dx, dy, 0.026, FLAT, 4, 3));
  g.add(paw);
  g.userData.tick = (env, ph = 0) => {
    const k = Math.sin(env.t * 2.2 + ph);
    paw.rotation.set(Math.max(0, k) * 0.9, 0, -0.08);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The soy things: a small white dish with a dark pool of soy and a dab of wasabi, the dispenser
 * with its red cap, a pair of chopsticks laid on a blue fish-shaped rest, a rolled hot towel on a
 * bamboo tray. About 0.32 by 0.22.
 */
export function tzSoySet() {
  const g = group();
  g.add(P(turned([[0, 0], [0.036, 0], [0.05, 0.012], [0.054, 0.016], [0.05, 0.016], [0.04, 0.008], [0, 0.006]], 14), '#fbfaf6', 0, 0, 0));
  g.add(P(G.tor(0.052, 0.0025, 3, 16), '#3a72d8', 0, 0.016, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.04, 0.04, 0.003, 14, Z.soy, 0, 0.006, 0, FLAT));
  g.add(P(G.cone(0.008, 0.008, 6), Z.wasabi, 0.018, 0.012, -0.012, FLAT));
  // the dispenser
  g.add(P(turned([[0, 0], [0.024, 0], [0.032, 0.03], [0.026, 0.06], [0.014, 0.07], [0, 0.07]], 12), '#5a2a1a', 0.1, 0, -0.05));
  g.add(P(turned([[0, 0], [0.016, 0], [0.016, 0.016], [0.006, 0.026], [0, 0.026]], 10), Z.red, 0.1, 0.068, -0.05));
  g.add(P(G.cyl(0.003, 0.004, 0.026, 5), Z.red, 0.112, 0.088, -0.05, { r: [0, 0, -1.0] }));
  g.add(box(0.016, 0.03, 0.002, '#e8d6b8', 0.1, 0.035, -0.022, FLAT));
  // chopsticks on the fish rest
  const rx = -0.06;
  g.add(egg(0.03, 0.011, 0.012, '#3a72d8', rx, 0.01, 0.08));
  g.add(P(G.cone(0.012, 0.018, 4), '#3a72d8', rx - 0.036, 0.012, 0.08, { r: [0, 0, RIGHT] }));
  g.add(ball(0.003, '#fbfaf6', rx + 0.02, 0.014, 0.091, FLAT, 4, 3));
  for (const dz of [-0.008, 0.008]) {
    g.add(P(frustum(0.009, 0.009, 0.004, 0.004, 0.27), '#c9925e', rx - 0.03, 0.022, 0.08 + dz, { r: [0, 0, -RIGHT - 0.06] }));
    g.add(P(frustum(0.009, 0.009, 0.0085, 0.0085, 0.06), Z.lacquer, rx - 0.03, 0.022, 0.08 + dz, { r: [0, 0, RIGHT - 0.06] }));
  }
  // the hot towel on its little tray
  g.add(blk(0.09, 0.006, 0.05, '#c9a65a', -0.1, 0, -0.06));
  for (let i = -3; i <= 3; i++) g.add(box(0.09, 0.001, 0.002, '#a88a44', -0.1, 0.0062, -0.06 + i * 0.007, FLAT));
  g.add(P(G.cyl(0.016, 0.016, 0.075, 10), '#ffffff', -0.1, 0.022, -0.06, { r: [0, 0, RIGHT] }));
  g.add(P(G.tor(0.016, 0.0018, 3, 10), '#d9e8f4', -0.1, 0.022, -0.06, { r: [0, RIGHT, 0], noCast: true }));
  return g;
}

/** A side-handled clay teapot on a bamboo mat, a wisp of steam from its spout. About 0.2 across. */
export function tzTeapot() {
  const g = group();
  for (let i = -5; i <= 5; i++) g.add(box(0.2, 0.004, 0.012, i % 2 ? '#d9c07a' : '#c9ac5a', 0, 0.002, i * 0.013));
  const C = '#b5512f';
  g.add(P(turned([[0, 0], [0.05, 0], [0.066, 0.03], [0.064, 0.056], [0.05, 0.074], [0.036, 0.078], [0, 0.078]], 14), C, 0, 0.004, 0));
  g.add(P(turned([[0, 0], [0.038, 0], [0.034, 0.008], [0.02, 0.016], [0.008, 0.018], [0.008, 0.028], [0, 0.03]], 12), '#9a4026', 0, 0.08, 0));
  g.add(P(G.tor(0.037, 0.003, 3, 14), '#9a4026', 0, 0.081, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // the spout, out to +z and up, and the handle out to +x
  g.add(P(G.cyl(0.008, 0.016, 0.06, 8), C, 0, 0.05, 0.08, { r: [1.0, 0, 0] }));
  g.add(P(G.cyl(0.012, 0.01, 0.09, 8), C, 0.1, 0.05, 0, { r: [0, 0, RIGHT + 0.2] }));
  g.add(P(G.cyl(0.013, 0.013, 0.006, 8), '#3a2a22', 0.144, 0.04, 0, { r: [0, 0, RIGHT + 0.2], noCast: true }));
  // a plain band of white glaze drips round the shoulder
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    g.add(egg(0.01, 0.014, 0.004, '#fbf4e6', Math.cos(a) * 0.064, 0.052, Math.sin(a) * 0.064, [0, -a + RIGHT, 0], 5, 4));
  }
  const steam = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(0.012, 1), glow('#ffffff', '#ffffff', 0.15), 0, 0, 0, FLAT)));
    g.add(m);
    return m;
  });
  g.userData.tick = (env, ph = 0) => {
    steam.forEach((m, i) => {
      const k = (env.t * 0.4 + ph + i / 3) % 1;
      m.position.set(Math.sin(k * 6 + i) * 0.012, 0.09 + k * 0.14, 0.11 + k * 0.03);
      m.scale.setScalar(0.4 + k * 1.2);
      m.visible = k < 0.9;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A tall teacup of green glaze with dark bands, full of tea, steaming, on a wooden saucer. */
export function tzTeacup() {
  const g = group();
  g.add(P(turned([[0, 0], [0.058, 0], [0.06, 0.008], [0.052, 0.012], [0, 0.012]], 14), Z.woodDark, 0, 0, 0));
  g.add(P(turned([[0, 0], [0.034, 0], [0.036, 0.006], [0.044, 0.016], [0.048, 0.12], [0.044, 0.12], [0.04, 0.02], [0, 0.02]], 14), '#7fbf9a', 0, 0.012, 0));
  for (const y of [0.05, 0.1]) g.add(P(G.tor(0.047, 0.0035, 3, 16), '#2f4a8a', 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.add(egg(0.006, 0.016, 0.003, '#fbf4e6', Math.cos(a) * 0.049, 0.115, Math.sin(a) * 0.049, [0, -a + RIGHT, 0], 5, 4));
  }
  g.add(cyl(0.043, 0.043, 0.002, 14, '#8fd03a', 0, 0.115, 0, FLAT));
  const steam = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(0.014, 1), glow('#ffffff', '#ffffff', 0.15), 0, 0, 0, FLAT)));
    g.add(m);
    return m;
  });
  g.userData.tick = (env, ph = 0) => {
    steam.forEach((m, i) => {
      const k = (env.t * 0.35 + ph + i / 3) % 1;
      const a = k * 7 + i * 2;
      m.position.set(Math.cos(a) * 0.016 * (1 - k), 0.14 + k * 0.16, Math.sin(a) * 0.016 * (1 - k));
      m.scale.setScalar(0.5 + k * 1.1);
      m.visible = k < 0.9;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A lacquered soup bowl with its lid on: every few seconds the lid rattles up, a puff of steam
 * escapes, a glimpse of the soup (tofu, spring onion, seaweed), and it drops back.
 */
export function tzMisoBowl() {
  const g = group();
  const BK = '#2b1d22';
  g.add(P(turned([[0, 0], [0.026, 0], [0.028, 0.008], [0.048, 0.03], [0.055, 0.062], [0.05, 0.062], [0.047, 0.05], [0, 0.05]], 16), BK, 0, 0, 0));
  g.add(P(G.tor(0.053, 0.003, 3, 16), Z.lacquer, 0, 0.062, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.047, 0.047, 0.003, 16, '#c98a3a', 0, 0.05, 0, FLAT));
  for (const [x, z] of [[-0.016, 0.01], [0.012, -0.016], [0.02, 0.016]]) g.add(blk(0.012, 0.006, 0.012, '#fffaf0', x, 0.05, z));
  for (const [x, z] of [[0.0, 0.0], [-0.02, -0.02], [0.028, 0.0]]) g.add(P(G.tor(0.004, 0.0018, 3, 6), '#8fe36c', x, 0.054, z, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(egg(0.012, 0.002, 0.008, '#2f6a3a', -0.026, 0.054, 0.014));
  const lid = live(group(0, 0.062, 0));
  lid.add(P(turned([[0, 0], [0.058, 0], [0.052, 0.016], [0.032, 0.028], [0.02, 0.029], [0.02, 0.036], [0, 0.036]], 16), BK, 0, 0, 0));
  lid.add(P(G.tor(0.02, 0.003, 3, 12), Z.lacquer, 0, 0.034, 0, { r: [RIGHT, 0, 0], noCast: true }));
  lid.add(P(G.tor(0.044, 0.002, 3, 14), '#ffc93c', 0, 0.018, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(lid);
  const puff = ghost(live(P(G.ico(0.018, 1), glow('#ffffff', '#ffffff', 0.15), 0, 0, 0, FLAT)));
  g.add(puff);
  g.userData.tick = (env, ph = 0) => {
    const c = (env.t + ph * 3) % 6;
    const up = hump(c, 0, 1.2);
    const rattle = up > 0 ? Math.sin(c * 40) * 0.08 * up : 0;
    lid.position.set(0.008 * up, 0.062 + up * 0.03, 0);
    lid.rotation.set(rattle, 0, -up * 0.35);
    const k = (c - 0.3) / 1.6;
    puff.visible = k > 0 && k < 1;
    if (puff.visible) {
      puff.position.set(-0.04 - k * 0.02, 0.07 + k * 0.12, 0);
      puff.scale.setScalar(0.4 + k * 1.3);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Ginger and wasabi: a little cypress board with a heap of pink pickled ginger, a whole wasabi root
 * with its leaf stalks, and the grater of sharkskin on its paddle with a green mound beside it.
 */
export function tzCondiments() {
  const g = group();
  g.add(blk(0.22, 0.012, 0.12, Z.woodLight, 0, 0, 0));
  g.add(box(0.22, 0.001, 0.002, '#c98a52', 0, 0.0125, 0.02, FLAT));
  for (let i = 0; i < 12; i++) {
    const a = i * 2.2;
    const rr = 0.008 + (i % 4) * 0.007;
    g.add(P(G.cyl(0.013, 0.013, 0.002, 8), Z.ginger, -0.06 + Math.cos(a) * rr, 0.016 + (3 - (i % 4)) * 0.004, Math.sin(a) * rr, { r: [Math.sin(a) * 0.7, a, Math.cos(a) * 0.6], noCast: true }));
  }
  // the grater: a paddle with a rough grey face
  g.add(blk(0.07, 0.006, 0.05, Z.woodDark, 0.05, 0.012, -0.012));
  g.add(blk(0.06, 0.002, 0.042, '#c9c3cf', 0.05, 0.018, -0.012));
  for (let i = 0; i < 12; i++) g.add(ball(0.0025, '#a9a3b2', 0.03 + (i % 4) * 0.013, 0.02, -0.026 + Math.floor(i / 4) * 0.013, FLAT, 3, 2));
  g.add(box(0.04, 0.006, 0.014, Z.woodDark, 0.1, 0.015, -0.012));
  g.add(P(G.cone(0.014, 0.016, 7), Z.wasabi, 0.04, 0.026, -0.006));
  // the root, bumpy, its stalks
  for (let i = 0; i < 5; i++) g.add(ball(0.012 - i * 0.001, i % 2 ? '#7fb85a' : '#8fc86a', 0.0 + i * 0.016, 0.024, 0.04, null, 6, 4));
  for (let i = 0; i < 3; i++) g.add(beam([-0.008, 0.026, 0.04], [-0.05 - i * 0.008, 0.03 + i * 0.006, 0.03 + i * 0.012], 0.003, '#5fae58'));
  g.add(egg(0.016, 0.003, 0.012, '#4fbf64', -0.06, 0.036, 0.046, [0.3, 0.5, 0]));
  return g;
}

/** A stack of empty plates in five colours, not quite straight: someone has been busy. */
export function tzPlateStack({ n = 7 } = {}) {
  const g = group();
  const cols = ['#e8352f', '#ffc93c', '#3a72d8', '#33b56a', '#2b2733', '#ff8fb5', '#fffaf2', '#e8352f', '#3a72d8'];
  for (let i = 0; i < n; i++) {
    const x = (dice(i + 2) - 0.5) * 0.008;
    const z = (dice(i + 9) - 0.5) * 0.008;
    g.add(P(plateGeo(), cols[i % cols.length], x, i * 0.0125, z, { r: [0, i, 0] }));
  }
  g.add(beam([-0.04, n * 0.0125 + 0.004, 0.0], [0.07, n * 0.0125 + 0.006, 0.02], 0.005, '#c9925e'));
  return g;
}

function plateGeo() {
  return turned([[0, 0], [0.03, 0], [0.032, 0.004], [0.05, 0.008], [0.056, 0.0125], [0.052, 0.0125], [0.046, 0.0095], [0, 0.0085]], 12);
}

// ---------------------------------------------------------------- the conveyor and its scene

const BELT = { a: 0.8, rc: 0.22, v: 0.15, n: 14, top: 0.054 };
const BELT_LEN = 4 * 2 * (BELT.a - BELT.rc) + TAU * BELT.rc;

/** Where along the loop: x, z and the way it heads (clockwise seen from above, from the north-west). */
function beltAt(u, out) {
  const { a, rc } = BELT;
  const S = 2 * (a - rc);
  const A = RIGHT * rc;
  let d = ((u % BELT_LEN) + BELT_LEN) % BELT_LEN;
  const segs = [
    ['line', [-a + rc, -a], [1, 0]], ['arc', [a - rc, -a + rc], -RIGHT],
    ['line', [a, -a + rc], [0, 1]], ['arc', [a - rc, a - rc], 0],
    ['line', [a - rc, a], [-1, 0]], ['arc', [-a + rc, a - rc], RIGHT],
    ['line', [-a, a - rc], [0, -1]], ['arc', [-a + rc, -a + rc], Math.PI],
  ];
  for (const [kind, p, q] of segs) {
    const L = kind === 'line' ? S : A;
    if (d <= L) {
      if (kind === 'line') {
        out.x = p[0] + q[0] * d;
        out.z = p[1] + q[1] * d;
        out.h = Math.atan2(q[0], q[1]);
      } else {
        const th = q + d / rc;
        out.x = p[0] + Math.cos(th) * rc;
        out.z = p[1] + Math.sin(th) * rc;
        out.h = Math.atan2(-Math.sin(th), Math.cos(th));
      }
      return out;
    }
    d -= L;
  }
  return out;
}

/** A ring of rounded square between two outlines (half-size and corner radius each), y0 up by h. */
function ringSlab(oh, or, ih, ir, y0, h) {
  return geo(`tzRing|${oh}|${or}|${ih}|${ir}|${y0}|${h}`, () => {
    const s = roundedRect(oh * 2, oh * 2, or);
    s.holes.push(roundedRect(ih * 2, ih * 2, ir, new THREE.Path()));
    return slab(s, y0, h);
  });
}

const PLATES = [
  ['salmon', 2, '#e8352f'], ['tuna', 2, '#ffc93c'], ['egg', 2, '#3a72d8'], ['cucumber', 1, '#33b56a'],
  ['shrimp', 2, '#fffaf2'], ['roe', 2, '#2b2733'], ['eel', 2, '#ffc93c'], ['pudding', 1, '#ff8fb5'],
  ['octopus', 2, '#3a72d8'], ['tunaroll', 1, '#e8352f'], ['inari', 2, '#33b56a'], ['toro', 2, '#2b2733'],
  ['squid', 2, '#fffaf2'], ['edamame', 1, '#3a72d8'],
];

/** The cat's three looks: curled asleep, walking, sitting up (front +z each, about 0.1 tall). */
const CAT = '#f2a24a';
const CAT_DARK = '#d9822e';
function catHead(p, x, y, z) {
  p.push(ball(0.026, CAT, x, y, z, null, 8, 6));
  p.push(egg(0.014, 0.009, 0.01, '#fff3e0', x, y - 0.008, z + 0.02));
  p.push(ball(0.004, '#ff8fb0', x, y - 0.002, z + 0.027, FLAT, 4, 3));
  for (const sx of [-1, 1]) {
    p.push(P(G.cone(0.011, 0.02, 4), CAT, x + sx * 0.016, y + 0.022, z - 0.002, { r: [0, Math.PI / 4, sx * -0.3] }));
    p.push(box(0.006, 0.006, 0.002, '#2b2733', x + sx * 0.01, y + 0.005, z + 0.024, FLAT));
  }
  p.push(box(0.012, 0.004, 0.02, CAT_DARK, x, y + 0.02, z + 0.004, FLAT));
}

/**
 * The Sushi Counter, the little scene (stand it at the face centre). The conveyor runs right round
 * the face with fourteen plates on it, no two alike. A ginger cat asleep by the teapot wakes,
 * pads to the belt, sits and watches the plates go by, and when the next one comes past hooks the
 * topping off it with one paw: it flies in an arc into her mouth. That plate goes round bare from
 * then on, just rice. She licks her paw, walks back and curls up again. Plates keep coming.
 */
export function tzConveyorScene(_args, rect) {
  const g = group();
  // ---- the conveyor: a steel base, the belt, a lip either side
  g.add(P(ringSlab(0.9, 0.32, 0.7, 0.12, 0, 0.046), Z.steel, 0, 0, 0));
  g.add(P(ringSlab(0.88, 0.3, 0.72, 0.14, 0.046, 0.008), Z.belt, 0, 0, 0));
  g.add(P(ringSlab(0.9, 0.32, 0.88, 0.3, 0.046, 0.024), Z.steelDark, 0, 0, 0));
  g.add(P(ringSlab(0.72, 0.14, 0.7, 0.12, 0.046, 0.024), Z.steelDark, 0, 0, 0));
  g.add(P(ringSlab(0.905, 0.325, 0.695, 0.115, 0.0, 0.008), '#8c96aa', 0, 0, 0));
  // little taps of hot water for tea along the inside, a box of tea powder by each
  for (const [x, z, ry] of [[-0.68, -0.3, RIGHT], [0.68, 0.3, -RIGHT], [-0.3, 0.68, Math.PI]]) {
    const tap = group(x, 0, z);
    tap.rotation.y = ry;
    tap.add(blk(0.03, 0.05, 0.022, '#9ca7ba', 0, 0, -0.01));
    tap.add(box(0.008, 0.008, 0.024, '#9ca7ba', 0, 0.046, 0.012));
    tap.add(blk(0.01, 0.008, 0.01, '#3a72d8', 0, 0.05, -0.01));
    tap.add(blk(0.03, 0.03, 0.022, '#33b56a', 0.04, 0, 0.0));
    tap.add(blk(0.032, 0.004, 0.024, '#2b8f43', 0.04, 0.03, 0.0));
    g.add(tap);
  }
  // ---- the plates
  const plates = PLATES.map(([kind, n, color], i) => {
    const pg = live(group());
    const parts = [P(plateGeo(), color, 0, 0, 0), cyl(0.04, 0.04, 0.0012, 12, '#fffaf2', 0, 0.0085, 0, FLAT)];
    let prize = null;
    const pieces = [];
    for (let k = 0; k < n; k++) {
      const off = n === 2 ? (k === 0 ? -0.022 : 0.022) : 0;
      pieces.push(sushiPiece(kind, 0, off, 0));
    }
    pg.add(fuse(`tzPlate|${kind}|${color}`, () => [...parts, ...pieces.flatMap((p, k) => [...p.base, ...(k < pieces.length - 1 ? p.top : [])]).map((m) => { m.position.y += 0.0095; return m; })]));
    const last = pieces[pieces.length - 1];
    prize = live(group(0, 0.0095, 0));
    prize.add(fuse(`tzPrize|${kind}`, () => sushiPiece(kind, 0, 0, 0).top));
    // the prize's own place on the plate
    if (n === 2) prize.position.z = 0.022;
    pg.add(prize);
    g.add(ghost(pg));
    void last;
    return { pg, prize, rest: prize.position.clone() };
  });
  // ---- the cat
  const curl = ghost(fuse('tzCatCurl', () => {
    const p = [egg(0.05, 0.026, 0.044, CAT, 0, 0.024, 0, null, 9, 6)];
    for (let i = 0; i < 3; i++) p.push(box(0.008, 0.004, 0.05, CAT_DARK, -0.024 + i * 0.016, 0.049, 0, { r: [0.1, 0, 0], noCast: true }));
    p.push(P(bar([[-0.045, 0.012, -0.02], [-0.04, 0.012, 0.03], [0.0, 0.012, 0.05], [0.035, 0.012, 0.04]], 0.009, { sides: 5 }), CAT, 0, 0, 0));
    p.push(ball(0.022, CAT, 0.03, 0.028, 0.028, null, 7, 5));
    for (const sx of [-1, 1]) p.push(P(G.cone(0.009, 0.016, 4), CAT, 0.03 + sx * 0.012, 0.046, 0.024, { r: [0, Math.PI / 4, sx * -0.3] }));
    p.push(box(0.012, 0.002, 0.003, '#2b2733', 0.036, 0.03, 0.05, FLAT));
    return p;
  }));
  const walk = ghost(fuse('tzCatWalk', () => {
    const p = [egg(0.026, 0.024, 0.05, CAT, 0, 0.05, 0, null, 9, 6)];
    for (let i = 0; i < 3; i++) p.push(box(0.04, 0.004, 0.008, CAT_DARK, 0, 0.073, -0.024 + i * 0.016, FLAT));
    for (const [x, z] of [[-0.014, 0.03], [0.014, 0.03], [-0.014, -0.032], [0.014, -0.032]]) p.push(cyl(0.007, 0.008, 0.04, 5, CAT, x, 0, z));
    catHead(p, 0, 0.074, 0.054);
    p.push(P(bar([[0, 0.06, -0.045], [0, 0.09, -0.07], [0, 0.12, -0.06], [0, 0.13, -0.045]], 0.007, { sides: 5 }), CAT, 0, 0, 0));
    return p;
  }));
  const sit = ghost(live(group()));
  sit.add(fuse('tzCatSit', () => {
    const p = [
      egg(0.032, 0.042, 0.034, CAT, 0, 0.042, -0.004, [-0.25, 0, 0], 9, 6),
      egg(0.022, 0.03, 0.012, '#fff3e0', 0, 0.05, 0.026, [-0.25, 0, 0]),
      egg(0.022, 0.016, 0.03, CAT, -0.022, 0.016, -0.004),
      egg(0.022, 0.016, 0.03, CAT, 0.022, 0.016, -0.004),
      cyl(0.0075, 0.008, 0.05, 5, CAT, 0.012, 0, 0.026),
    ];
    for (let i = 0; i < 3; i++) p.push(box(0.05, 0.004, 0.008, CAT_DARK, 0, 0.058 + i * 0.012, -0.03, { r: [-0.3, 0, 0], noCast: true }));
    catHead(p, 0, 0.094, 0.012);
    return p;
  }));
  const paw = live(group(-0.012, 0.05, 0.026));
  paw.add(cyl(0.0075, 0.008, 0.052, 5, CAT, 0, -0.05, 0));
  paw.add(ball(0.009, '#fff3e0', 0, -0.05, 0.002, FLAT, 5, 4));
  sit.add(paw);
  const tail = live(group(0, 0.012, -0.034));
  tail.add(P(bar([[0, 0, 0], [0.03, -0.004, -0.02], [0.06, 0.0, -0.01], [0.07, 0.004, 0.02]], 0.0075, { sides: 5 }), CAT, 0, 0, 0));
  sit.add(tail);
  g.add(curl, walk, sit);
  span(g, [[-0.92, 0, -0.92], [0.92, 0.3, 0.92]]);

  const SP = BELT_LEN / BELT.n;
  const UC = BELT.a - BELT.rc;   // the north straight's middle (x = 0)
  const SLEEP = [-0.2, -0.5];
  const SPOT = [0, -0.638];
  const where = { x: 0, z: 0, h: 0 };
  const W0 = new THREE.Vector3();
  const MOUTH = new THREE.Vector3(SPOT[0], 0.094, SPOT[1] - 0.034);
  const margin = 0.07;
  const shown = (x, z) => !rect || (x > rect.x0 - margin && x < rect.x1 + margin && z > rect.z0 - margin && z < rect.z1 + margin);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- which plate the cat robs, and when: the first to pass her spot after she has sat down
    let sStar = Infinity;
    let victim = -1;
    if (s >= 0) {
      const ready = t - s + 3.4;
      const q = (((BELT.v * ready - UC) % SP) + SP) % SP;
      const wait = ((SP - q) % SP) / BELT.v;
      sStar = 3.4 + wait;
      const tStar = t - s + sStar;
      victim = Math.round(((((UC - BELT.v * tStar) % BELT_LEN) + BELT_LEN) % BELT_LEN) / SP) % BELT.n;
    }
    plates.forEach(({ pg, prize, rest }, i) => {
      beltAt(i * SP + BELT.v * t, where);
      pg.visible = shown(where.x, where.z);
      pg.position.set(where.x, BELT.top, where.z);
      pg.rotation.y = where.h;
      if (i !== victim) {
        prize.visible = true;
        prize.position.copy(rest);
        prize.rotation.set(0, 0, 0);
        prize.scale.setScalar(1);
        return;
      }
      const k = (s - sStar) / 0.55;
      prize.visible = k < 1;
      if (k <= 0) {
        prize.position.copy(rest);
        prize.rotation.set(0, 0, 0);
        prize.scale.setScalar(1);
        return;
      }
      // the arc from where it lay (at the moment of the swipe) to her mouth, in the plate's frame
      const hx = Math.sin(where.h);
      const hz = Math.cos(where.h);
      const sx0 = (where.x - BELT.v * (s - sStar) * hx) + rest.z * hx + rest.x * hz;
      const sz0 = (where.z - BELT.v * (s - sStar) * hz) + rest.z * hz - rest.x * hx;
      W0.set(lerp(sx0, MOUTH.x, k), lerp(BELT.top + 0.01, MOUTH.y - 0.01, k) + Math.sin(k * Math.PI) * 0.12, lerp(sz0, MOUTH.z, k));
      const dx = W0.x - where.x;
      const dz = W0.z - where.z;
      // world offset to the plate's frame (turned by where.h about y)
      prize.position.set(dx * hz - dz * hx, W0.y - BELT.top, dx * hx + dz * hz);
      prize.rotation.set(k * 5, k * 3, 0);
      prize.scale.setScalar(1 - k * 0.3);
    });
    // ---- the cat
    let mode = 'curl';
    let cx = SLEEP[0];
    let cz = SLEEP[1];
    let ch = 0.6;
    let swipe = 0;
    let lick = 0;
    if (s >= 0.8 && s < sStar + 3.4) {
      if (s < 1.3) {
        mode = 'walk';
        ch = 0.6;
      } else if (s < 2.6) {
        mode = 'walk';
        const k = smooth((s - 1.3) / 1.3);
        cx = lerp(SLEEP[0], SPOT[0], k);
        cz = lerp(SLEEP[1], SPOT[1], k);
        ch = lerp(0.6, Math.atan2(SPOT[0] - SLEEP[0], SPOT[1] - SLEEP[1]), smooth((s - 1.3) / 0.3));
      } else if (s < sStar + 1.7) {
        mode = 'sit';
        cx = SPOT[0];
        cz = SPOT[1];
        ch = lerp(Math.atan2(SPOT[0] - SLEEP[0], SPOT[1] - SLEEP[1]), Math.PI, smooth((s - 2.6) / 0.4));
        swipe = hump(s, sStar - 0.35, sStar + 0.25);
        lick = s > sStar + 0.7 ? hump(s, sStar + 0.7, sStar + 1.6) : 0;
      } else {
        mode = 'walk';
        const k = smooth((s - sStar - 2.0) / 1.3);
        cx = lerp(SPOT[0], SLEEP[0], k);
        cz = lerp(SPOT[1], SLEEP[1], k);
        ch = lerp(Math.PI, Math.atan2(SLEEP[0] - SPOT[0], SLEEP[1] - SPOT[1]), smooth((s - sStar - 1.7) / 0.3));
      }
    }
    curl.visible = mode === 'curl';
    walk.visible = mode === 'walk';
    sit.visible = mode === 'sit';
    const moving = mode === 'walk' && ((s > 1.3 && s < 2.6) || s > sStar + 2.0);
    const fig = mode === 'curl' ? curl : mode === 'walk' ? walk : sit;
    fig.position.set(cx, moving ? Math.abs(Math.sin(t * 14)) * 0.004 : 0, cz);
    fig.rotation.set(0, ch, 0);
    if (mode === 'curl') fig.scale.set(1, 1 + Math.sin(t * 1.6 + ph) * 0.04, 1);
    if (mode === 'sit') {
      paw.rotation.set(-swipe * 2.3 - lick * 2.4, 0, lick * 0.3);
      tail.rotation.set(0, Math.sin(t * 3 + ph) * 0.4, 0);
      sit.position.y = s > sStar + 0.6 && s < sStar + 1.6 ? Math.abs(Math.sin(t * 12)) * 0.002 : 0;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}
