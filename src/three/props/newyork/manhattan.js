// New York: Midtown, Central Park, Times Square (faces T B L of level 1, "New York"). Kinds start
// with ny. Props are built the way docs/modelling.md says; docs/newyork.md is the plan.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z. The little scenes are written in their face's own coordinates (placed at the face centre,
// reach 1); where they act on a landmark they use the landmark's place on the face, written below
// beside the scene and in tools/city/newyork_faces/ny.py.
import * as THREE from 'three';
import { G, P, group, glow, geo, frustum, turned, bar, pierced, openings, column, railing } from '../../kit.js';
import {
  live, ghost, fuse, person, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, lerp,
  burst, burstPose, STILL, dice, heartGeo, crowdRows,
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
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
/** An ellipsoid: a unit sphere scaled. */
const egg = (rx, ry, rz, c, x = 0, y = 0, z = 0, o = {}) => P(G.sph(1, 7, 5), c, x, y, z, { ...o, s: [mm(rx), mm(ry), mm(rz)] });

/** The colours of Manhattan. */
const N = {
  // Midtown stone, deco aluminium, glass
  esb: '#f1e5c9', esbShade: '#dccaa6', esbDark: '#b9a47f', granite: '#8f8274',
  shaft: '#5d78a6', window: '#3f5580', windowDeep: '#2c3a5c', alum: '#9aa8c4', steel: '#c9d3e6', steelDark: '#8e9bb8',
  marble: '#f8f3e8', marbleShade: '#e6dcc9', marbleDark: '#c8baa0',
  beaux: '#f0dfbf', beauxShade: '#dcc59c', copper: '#5fbf9d', copperDark: '#3f9a7c',
  brick: '#c8664a', brickDark: '#a24d38',
  // people and things
  red: '#e2443a', redDark: '#b02e2a', yellow: '#ffcb2e', blue: '#2f5fd0', navy: '#1f2f6a', white: '#fffaf0',
  black: '#26252e', night: '#232234', wood: '#b9794a', woodDark: '#8a5533', iron: '#3d3a48',
  leaf: '#3fbf5a', leafDark: '#2a9a4c', lawn: '#62cc63', water: '#7fd0ee',
  // Kong
  fur: '#3d2e2b', furLight: '#5c4742', kongFace: '#8d6f62',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lit = () => glow('#fff0b8', '#ffc24a', 0.75);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each). */
function beam(a, b, t, color, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(t, mm(length), t), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out from the centre. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/**
 * A block w x d from y up by h with real openings on its four sides: a dark core set just inside
 * the walls, and a pierced skin `t` thick on each side (the sides a little narrower so that the
 * corners do not fight). `front` and `side` are hole lists for walls w and d - 2t wide.
 */
function walled(g, { x = 0, z = 0, w, d, y = 0, h, color, dark = N.window, t = 0.008, front = [], side = null, back = null }) {
  g.add(blk(w - t * 1.2, h - 0.002, d - t * 1.2, dark, x, y + 0.001, z));
  const sides = [[front, w, d / 2], [side || [], d - t * 2, w / 2], [back || front, w, d / 2], [side || [], d - t * 2, w / 2]];
  sides.forEach(([holes, width, half], k) => {
    const s = sideOf(x, z, half, k, y);
    s.add(P(pierced(mm(width), mm(h), t, holes), color, 0, 0, -t));
    g.add(s);
  });
}

/** A flag of the stars and stripes, `w` by `h`, on its hoist at the origin, flying toward +x. */
function starFlag(w, h) {
  return fuse(`nyFlag|${w}|${h}`, () => {
    const parts = [];
    for (let i = 0; i < 7; i++) parts.push(box(w, h / 7, 0.003, i % 2 ? N.white : N.red, w / 2 + 0.002, h / 2 - (i + 0.5) * (h / 7), 0, FLAT));
    parts.push(box(w * 0.42, h * 0.54, 0.005, N.navy, w * 0.21 + 0.002, h * 0.23, 0, FLAT));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) parts.push(box(0.004, 0.004, 0.006, N.white, 0.008 + i * w * 0.13, h * 0.12 + j * h * 0.2, 0, FLAT));
    return parts;
  });
}

/** A flag on a short pole leaning out from a wall at (x, y, z), toward +z. Returns the moving flag. */
function wallFlag(g, x, y, z, w = 0.05, h = 0.032, phase = 0) {
  g.add(beam([x, y, z], [x, y + 0.03, z + 0.05], 0.004, N.steelDark, FLAT));
  const f = starFlag(w, h);
  f.position.set(x, y + 0.03 - h / 2 + 0.002, z + 0.05);
  f.rotation.y = -RIGHT;
  f.userData.wave = phase;
  g.add(f);
  return f;
}

// ---------------------------------------------------------------- the Empire State Building

/** The place of the Empire State on face T (panel coordinates), for the scene that climbs it. */
const ESB = { x: -0.44, z: 0.46 };
const LEDGE = 0.95; // the roof of the shaft, where Kong stands
const SHAFT_FRONT = 0.11; // the shaft's front face (z, in the tower's own frame)

/** Vertical piers along a wall face: `n` of them across `w`, from y up by h, standing out toward +z. */
function piers(s, w, y, h, n, color, depth = 0.006, wide = 0.0095) {
  for (let i = 0; i < n; i++) {
    const x = mm(-w / 2 + wide / 2 + (i / (n - 1)) * (w - wide));
    s.add(box(wide, h, depth, color, x, y + h / 2, depth / 2 - 0.001, FLAT));
  }
}

/** One stage of the cross-plan shaft (a wide block crossed with a deep one), with piers and spandrels. */
function crossStage(g, { wA, dA, wB, dB, y, h, piersA, piersB, spandrel = 0 }) {
  g.add(blk(wA, h, dA, N.shaft, 0, y, 0));
  g.add(blk(wB, h, dB, N.shaft, 0, y, 0));
  for (let k = 0; k < 4; k++) {
    const broad = k % 2 === 0;
    // The broad face of the deep block (front and back), the long face of the wide block (sides).
    const s = sideOf(0, 0, broad ? dB / 2 : wA / 2, k, 0);
    const w = broad ? wB : dA;
    piers(s, w, y, h, broad ? piersB : piersA, N.esb);
    if (spandrel) {
      for (let v = y + spandrel; v < y + h - 0.01; v += spandrel) s.add(box(w - 0.004, 0.003, 0.003, N.alum, 0, mm(v), 0.0005, FLAT));
    }
    g.add(s);
    // The corner wings: a pier at the outer edge of the wide block's front, and one up the set-back corner.
    if (broad) {
      const sz = k === 0 ? 1 : -1;
      for (const sx of [-1, 1]) {
        g.add(box(0.008, h, 0.008, N.esbShade, sx * (wA / 2 - 0.004), y + h / 2, sz * (dA / 2 - 0.002)));
        g.add(box(0.006, h, 0.006, N.esb, sx * (wB / 2 - 0.001), y + h / 2, sz * (dA / 2 + 0.003)));
      }
    }
  }
  g.add(blk(wA + 0.006, 0.007, dA + 0.006, N.esbShade, 0, y + h - 0.004, 0));
  g.add(blk(wB + 0.006, 0.007, dB + 0.006, N.esbShade, 0, y + h - 0.004, 0));
}

/**
 * The Empire State Building, pushed tall: a granite plinth, the five-storey podium with its
 * shopfronts and awnings, the Fifth Avenue portal (a gilt mast over the doors) and two flags, a
 * set-back terrace, the long cross-plan shaft ribbed with limestone piers and aluminium spandrels,
 * a broad ledge at the top of the shaft (Kong's), two more set-backs, the observation deck with its
 * railing and a visitor, and the art-deco crown: four stepped wings, three lit lantern bands, the
 * drum, the mooring mast and the needle with its red light. When its face is finished the crown
 * bands light red, white and blue and then run through the colours. Footprint 0.52 x 0.48; the
 * needle at about 1.5.
 */
export function nyEmpireState() {
  const g = group();
  const S = N.esb;
  const SH = N.esbShade;
  // The plinth and the podium.
  g.add(blk(0.52, 0.014, 0.48, N.granite, 0, 0, 0));
  const podH = 0.1;
  const pod = (w) => openings(w, Math.round(w / 0.034), 3, { y: 0.036, pitch: 0.021, wide: 0.014, tall: 0.012, margin: 0.018 });
  const front = pod(0.46).filter(([x]) => Math.abs(x) > 0.05);
  walled(g, { w: 0.46, d: 0.44, y: 0.014, h: podH, color: S, front, side: pod(0.424) });
  // The shop storey: a dark band of shopfronts with stone piers, awnings over some.
  for (let k = 0; k < 4; k++) {
    const half = k % 2 ? 0.23 : 0.22;
    const w = k % 2 ? 0.44 : 0.46;
    const s = sideOf(0, 0, half, k, 0.014);
    s.add(box(w - 0.01, 0.022, 0.003, N.windowDeep, 0, 0.013, 0.0005, FLAT));
    const n = Math.round(w / 0.045);
    for (let i = 0; i <= n; i++) s.add(box(0.008, 0.026, 0.006, SH, mm(-w / 2 + 0.004 + (i / n) * (w - 0.008)), 0.013, 0.002, FLAT));
    for (let i = 0; i < n; i += 2) {
      const x = mm(-w / 2 + ((i + 0.5) / n) * w);
      if (k === 0 && Math.abs(x) < 0.07) continue;
      s.add(box(w / n - 0.012, 0.004, 0.014, i % 4 ? N.red : N.copperDark, x, 0.026, 0.007, { r: [0.35, 0, 0], noCast: true }));
    }
    g.add(s);
  }
  // The Fifth Avenue portal: a tall recess, the doors, a gilt mast relief over them, a canopy.
  g.add(box(0.08, 0.084, 0.012, SH, 0, 0.014 + 0.042, 0.216));
  g.add(box(0.06, 0.07, 0.006, N.windowDeep, 0, 0.014 + 0.035, 0.221, FLAT));
  g.add(box(0.05, 0.03, 0.004, gold(), 0, 0.014 + 0.016, 0.224, FLAT));
  g.add(P(G.cone(0.012, 0.03, 4), gold(), 0, 0.072, 0.224, { s: [1, 1, 0.2], noCast: true }));
  g.add(box(0.004, 0.02, 0.003, gold(), 0, 0.094, 0.224, FLAT));
  for (const sx of [-1, 1]) g.add(box(0.018, 0.008, 0.004, gold(), sx * 0.015, 0.06, 0.224, { r: [0, 0, sx * 0.5], noCast: true }));
  g.add(box(0.1, 0.006, 0.03, N.steelDark, 0, 0.044, 0.235));
  const flags = [wallFlag(g, -0.075, 0.07, 0.222, 0.05, 0.03, 0), wallFlag(g, 0.075, 0.07, 0.222, 0.05, 0.03, 1.7)];
  g.add(blk(0.47, 0.008, 0.45, SH, 0, 0.014 + podH, 0));

  // The first set-back: a terrace two storeys high.
  const t1 = 0.122;
  const row = (w) => openings(w, Math.round(w / 0.034), 1, { y: 0.012, wide: 0.014, tall: 0.016, margin: 0.02 });
  walled(g, { w: 0.38, d: 0.3, y: t1, h: 0.04, color: S, front: row(0.38), side: row(0.284) });
  g.add(blk(0.386, 0.006, 0.306, SH, 0, t1 + 0.04, 0));

  // The shaft: a wide block crossed with a deep one, ribbed all the way up.
  const y0 = t1 + 0.046;
  crossStage(g, { wA: 0.26, dA: 0.16, wB: 0.2, dB: SHAFT_FRONT * 2, y: y0, h: LEDGE - y0, piersA: 9, piersB: 11, spandrel: 0.055 });
  // The coping of the ledge.
  g.add(blk(0.205, 0.005, 0.226, SH, 0, LEDGE - 0.001, 0));
  // The upper set-backs.
  crossStage(g, { wA: 0.17, dA: 0.1, wB: 0.13, dB: 0.12, y: LEDGE, h: 0.06, piersA: 6, piersB: 7 });
  const t3 = LEDGE + 0.06;
  crossStage(g, { wA: 0.13, dA: 0.085, wB: 0.1, dB: 0.1, y: t3, h: 0.045, piersA: 4, piersB: 5 });
  // The observation deck: a slab, its railing, a visitor at the rail.
  const deck = t3 + 0.045;
  g.add(blk(0.122, 0.006, 0.112, SH, 0, deck, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, k % 2 ? 0.058 : 0.053, k, deck + 0.006);
    s.add(...railing(k % 2 ? 0.104 : 0.114, 0.014, N.steelDark, { pitch: 0.012, bar: 0.0025 }));
    g.add(s);
  }
  const visitor = group(0.045, deck + 0.006, 0.042);
  visitor.add(...personParts(N.red, { head: SKIN[1] }));
  visitor.scale.setScalar(0.24);
  g.add(visitor);

  // The crown: four stepped wings round the foot of the lantern.
  const c0 = deck + 0.006;
  g.add(blk(0.07, 0.05, 0.07, S, 0, c0, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.035, k, c0);
    s.add(blk(0.03, 0.038, 0.018, SH, 0, 0, 0.009));
    s.add(blk(0.018, 0.024, 0.012, S, 0, 0.038, 0.004));
    s.add(blk(0.01, 0.05, 0.004, N.alum, 0, 0, 0.019, FLAT));
    g.add(s);
  }
  // The lantern: three octagons of lit glass between aluminium ribs, each with its colour lights.
  const l0 = c0 + 0.05;
  const bands = [];
  const colours = [['#ff5a4e', '#ff2a1a'], ['#fff6e8', '#ffe2b0'], ['#6fa0ff', '#3f6fff']];
  for (let b = 0; b < 3; b++) {
    const r = mm(0.04 - b * 0.006);
    const y = l0 + b * 0.028;
    g.add(P(G.cyl(r, r + 0.003, 0.026, 8), lit(), 0, y + 0.013, 0));
    const tints = colours.map(([c, e]) => {
      const m = live(P(G.cyl(mm(r + 0.0015), mm(r + 0.0045), 0.0262, 8), glow(c, e, 1.1), 0, y + 0.013, 0, FLAT));
      m.visible = false;
      g.add(m);
      return m;
    });
    bands.push(tints);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16;
      g.add(box(0.005, 0.028, 0.005, N.alum, mm(Math.sin(a) * (r + 0.004)), y + 0.013, mm(Math.cos(a) * (r + 0.004)), { r: [0, a, 0], noCast: true }));
    }
    g.add(cyl(r + 0.006, r + 0.006, 0.003, 8, N.alum, 0, y + 0.026, 0, FLAT));
  }
  // The drum, the dome of the mast, the needle and its light.
  const m0 = l0 + 0.084;
  g.add(cyl(0.02, 0.026, 0.028, 8, S, 0, m0, 0));
  g.add(P(turned([[0.02, 0], [0.019, 0.012], [0.012, 0.024], [0.006, 0.03], [0, 0.032]], 8), N.alum, 0, m0 + 0.028, 0));
  g.add(cyl(0.004, 0.008, 0.1, 6, N.steel, 0, m0 + 0.055, 0));
  g.add(cyl(0.0015, 0.003, 0.11, 5, N.steelDark, 0, m0 + 0.155, 0));
  const beacon = live(ball(0.006, glow('#ff6a5a', '#ff2010', 1.2), 0, m0 + 0.268, 0, FLAT));
  g.add(beacon);

  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    // Before the face is done the crown is warm white; then red, white and blue climb the bands,
    // and from four seconds on each band runs through the colours.
    bands.forEach((tints, b) => {
      const on = s >= 0.5 + b * 0.35;
      const k = Math.floor((env.t * 0.8 + b * 0.34 + ph) % 3);
      tints.forEach((m, i) => {
        m.visible = on && (s < 4 ? i === b : i === k);
      });
    });
    beacon.visible = Math.floor(env.t * 1.5 + ph) % 2 === 0;
    for (const f of flags) f.rotation.y = -RIGHT + Math.sin(env.t * 3 + f.userData.wave) * 0.25;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Kong and the biplanes

/**
 * The great ape, about 0.15 tall, facing +z, feet on its origin: a fused body (torso, chest,
 * shoulders, head and face) and arms and legs that move, each pivoting at its joint.
 */
function kongFigure() {
  const k = live(group());
  const body = fuse('nyKongBody', () => [
    egg(0.04, 0.042, 0.03, N.fur, 0, 0.078, 0),
    egg(0.027, 0.028, 0.012, N.furLight, 0, 0.078, 0.022),
    egg(0.047, 0.022, 0.03, N.fur, 0, 0.104, -0.004),
    egg(0.022, 0.024, 0.022, N.fur, 0, 0.13, 0.008),
    egg(0.012, 0.012, 0.012, N.fur, 0, 0.152, 0.0),
    egg(0.017, 0.013, 0.011, N.kongFace, 0, 0.12, 0.024),
    box(0.034, 0.008, 0.01, N.fur, 0, 0.136, 0.024, FLAT),
    ball(0.0045, N.white, -0.009, 0.13, 0.029, FLAT),
    ball(0.0045, N.white, 0.009, 0.13, 0.029, FLAT),
    ball(0.0024, N.black, -0.009, 0.13, 0.033, FLAT),
    ball(0.0024, N.black, 0.009, 0.13, 0.033, FLAT),
    box(0.014, 0.003, 0.003, N.night, 0, 0.113, 0.034, FLAT),
    egg(0.008, 0.009, 0.005, N.kongFace, -0.023, 0.13, 0.006),
    egg(0.008, 0.009, 0.005, N.kongFace, 0.023, 0.13, 0.006),
  ]);
  k.add(body);
  const limb = (key, x, y, len, thick) => {
    const pivot = live(group(x, y, 0));
    pivot.add(fuse(key, () => [
      egg(thick, len / 2, thick, N.fur, 0, -len / 2, 0),
      egg(thick * 0.95, thick * 0.8, thick * 1.2, N.kongFace, 0, -len, 0.003),
    ]));
    k.add(pivot);
    return pivot;
  };
  const arms = [limb('nyKongArm', -0.046, 0.108, 0.072, 0.012), limb('nyKongArm', 0.046, 0.108, 0.072, 0.012)];
  const legs = [limb('nyKongLeg', -0.022, 0.046, 0.042, 0.016), limb('nyKongLeg', 0.022, 0.046, 0.042, 0.016)];
  k.userData.parts = { body, arms, legs };
  return k;
}

/** A biplane about 0.11 across, nose toward +z, with a pilot in goggles; its propeller turns. */
function biplane(color, trim) {
  const p = ghost(live(group()));
  p.add(fuse(`nyBiplane|${color}`, () => {
    const parts = [
      egg(0.012, 0.012, 0.042, color, 0, 0, 0),
      cyl(0.013, 0.012, 0.012, 8, N.steelDark, 0, -0.006, 0.036, { r: [RIGHT, 0, 0] }),
      box(0.112, 0.004, 0.024, trim, 0, -0.01, 0.012),
      box(0.124, 0.004, 0.026, trim, 0, 0.018, 0.014),
      box(0.042, 0.003, 0.014, trim, 0, 0.004, -0.036),
      box(0.003, 0.018, 0.014, color, 0, 0.012, -0.036),
      ball(0.007, '#f2c9a0', 0, 0.014, -0.006, FLAT),
      box(0.012, 0.004, 0.004, N.black, 0, 0.016, -0.0, FLAT),
      box(0.004, 0.012, 0.004, N.white, 0, 0.008, -0.012, FLAT),
    ];
    for (const x of [-0.04, 0.04]) parts.push(box(0.003, 0.028, 0.003, N.iron, x, 0.004, 0.012, FLAT), box(0.003, 0.028, 0.003, N.iron, x, 0.004, 0.0, FLAT));
    for (const x of [-0.012, 0.012]) parts.push(box(0.003, 0.016, 0.003, N.iron, x, -0.016, 0.02, FLAT));
    return parts;
  }));
  const prop = live(group(0, -0.0, 0.044));
  prop.add(box(0.05, 0.005, 0.002, N.woodDark, 0, 0, 0, FLAT));
  p.add(prop);
  p.userData.prop = prop;
  p.rotation.order = 'YXZ';
  return p;
}

/**
 * Midtown, the little scene (stand it at the face centre). While the face is being solved a great
 * ape sleeps curled on the Empire State's podium roof, breathing. When the face is finished he
 * wakes, stretches, hops up onto the terrace and climbs the shaft hand over hand to the broad ledge
 * at its top; turns, beats his chest; two biplanes come spiralling down round the crown, and he
 * takes a swipe at one as it passes (a miss: it rolls away and climbs). Then he sits on the ledge
 * with his legs over the edge, and every few seconds beats his chest again as they circle.
 */
export function nyKongScene() {
  const g = group();
  const kong = kongFigure();
  const { body, arms, legs } = kong.userData.parts;
  g.add(ghost(kong));
  const planes = [biplane('#e2443a', '#fff1d6'), biplane('#ffcb2e', '#3f6fd0')];
  for (const p of planes) g.add(p);
  span(g, [[-1, 1.6, -1], [1, 1.6, 1]]);
  const X = ESB.x;
  const Z = ESB.z;
  const ROOF = 0.122; // podium roof
  const TERR = 0.169; // terrace roof
  const WALL = 0.165; // his centre while he climbs, facing the wall
  const SIT = 0.103; // his centre on the ledge
  const TOP = LEDGE + 0.005;

  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    let z = 0.188;
    let y = ROOF;
    let turn = 0; // 0 facing out, 1 facing the wall
    let crouch = 0; // 0 standing, 1 sitting
    let armL = 0.2;
    let armR = 0.2;
    let armOutR = 0;
    let legL = 0;
    let legR = 0;
    let bow = 0;
    if (s < 0) {
      crouch = 1;
      bow = 1;
      armL = 0.45;
      armR = 0.4;
      body.scale.y = 1 + Math.sin(t * 1.6) * 0.03;
    } else {
      body.scale.y = 1;
      if (s < 0.9) {
        // wakes and stretches
        crouch = 1 - smooth(s / 0.6);
        bow = 1 - smooth(s / 0.4);
        const up = hump(s, 0.2, 0.9);
        armL = 0.2 + up * 2.8;
        armR = 0.2 + up * 2.8;
      } else if (s < 1.6) {
        // hops up onto the terrace, turning to face the wall in the air
        const k = (s - 0.9) / 0.7;
        y = k < 0.5 ? lerp(ROOF, TERR + 0.03, smooth(k * 2)) : lerp(TERR + 0.03, TERR, smooth((k - 0.5) * 2));
        z = k < 0.5 ? 0.188 : lerp(0.188, WALL, smooth((k - 0.5) * 2));
        turn = smooth(k * 1.4);
        armL = armR = 1.2;
      } else if (s < 4.8) {
        // climbs, hand over hand
        const k = (s - 1.6) / 3.2;
        turn = 1;
        z = WALL;
        y = lerp(TERR, TOP + 0.012, k);
        const step = Math.sin((s - 1.6) * 7);
        armL = 2.95 + step * 0.15;
        armR = 2.95 - step * 0.15;
        legL = 0.3 + step * 0.3;
        legR = 0.3 - step * 0.3;
      } else if (s < 5.5) {
        // over the top: turns round above the ledge, then steps back onto it
        const k = (s - 4.8) / 0.7;
        y = TOP + 0.012 * (1 - smooth((k - 0.5) * 2));
        turn = 1 - smooth(k * 2);
        z = k < 0.5 ? WALL : lerp(WALL, SIT, smooth((k - 0.5) * 2));
        armL = armR = 1.0;
      } else {
        y = TOP;
        z = SIT;
        // chest beats at 5.6 and every 8 s after 9.5; the swipe at 6.8; sits from 8.2
        const beat = Math.max(hump(s, 5.6, 6.6), s > 9.5 ? hump((s - 9.5) % 8, 0, 1.2) : 0);
        const pound = Math.sin(t * 18);
        const swipe = hump(s, 6.7, 7.6);
        crouch = smooth((s - 8.2) / 0.6);
        armL = beat > 0 ? 1.0 + beat * (0.5 + pound * 0.5) : 0.25 + crouch * 0.6;
        armR = beat > 0 ? 1.0 + beat * (0.5 - pound * 0.5) : 0.25 + crouch * 0.6 + swipe * 2.2;
        armOutR = swipe * 1.1;
        if (s > 9 && beat === 0) armL = 0.85 + Math.max(0, Math.sin(t * 4 + ph)) * 0.3 * hump((s - 9) % 5, 0, 2);
      }
    }
    // Sitting: the hips drop and the legs reach forward (on the ledge, over its edge).
    const sitDrop = crouch * 0.026;
    kong.position.set(X, y - sitDrop + 0.002, Z + z);
    kong.rotation.set(0, turn * Math.PI, 0);
    body.rotation.x = bow * 0.35;
    body.position.set(0, 0, bow * 0.004);
    arms[0].rotation.set(-armL, 0, -0.12);
    arms[1].rotation.set(-armR, 0, 0.12 + armOutR);
    legs[0].rotation.x = -(legL + crouch * 1.45);
    legs[1].rotation.x = -(legR + crouch * 1.45);
    for (const leg of legs) leg.position.y = 0.046 - crouch * 0.004;

    // ---- the biplanes: spiral down from high above, then circle the crown
    const on = s >= 4.2;
    planes.forEach((p, i) => {
      p.visible = on;
      if (!on) return;
      const k = smooth((s - 4.2) / 2.6);
      const r = lerp(0.62, 0.3 + i * 0.05, k);
      const h = lerp(2.0, 1.17 + i * 0.12, k);
      // Plane 0 passes in front of Kong (angle 0) at 7.1 s, as he swipes.
      const a = (s - 7.1) * (0.95 - i * 0.12) + i * Math.PI;
      const roll = i === 0 ? hump(s, 7.1, 8.4) * TAU : 0;
      const climb = i === 0 ? hump(s, 7.1, 8.6) * 0.08 : 0;
      p.position.set(X + Math.sin(a) * r, h + climb + Math.sin(t * 2 + i) * 0.01, Z + Math.cos(a) * r);
      p.rotation.set(-climb * 2, a + RIGHT, -0.35 + roll);
      p.userData.prop.rotation.z = t * 40;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Grand Central, the Chrysler, the Library

/** A half disc `r` across its flat foot, standing in XY, `t` thick about z = 0: arches, fans, sunbursts. */
function fan(r, t) {
  return geo(`nyFan|${r}|${t}`, () => {
    const s = new THREE.Shape();
    s.moveTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, false);
    s.lineTo(r, 0);
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -t / 2);
  });
}

/** A statue of a figure on its own, `h` tall, in one stone: a body, a head, arms by `pose`. */
function statueParts(h, color, x, y, z, pose = 0) {
  const k = h / 0.16;
  const parts = [
    cyl(0.018 * k, 0.026 * k, 0.1 * k, 6, color, x, y, z),
    ball(0.022 * k, color, x, y + 0.12 * k, z),
  ];
  if (pose === 1) parts.push(box(0.008 * k, 0.07 * k, 0.008 * k, color, x + 0.024 * k, y + 0.13 * k, z, { r: [0, 0, -0.3] }));
  if (pose === 2) parts.push(box(0.07 * k, 0.012 * k, 0.03 * k, color, x, y + 0.01 * k, z + 0.02 * k));
  return parts;
}

/**
 * Grand Central Terminal, its 42nd Street front toward +z: a Beaux-Arts block with three great
 * arched windows between paired columns, a deep cornice, the attic carrying the round clock with
 * the winged messenger and his two companions above it, low wings at either end with their own
 * windows, a copper-green roof with skylights, a lamp at each corner, pigeons along the cornice
 * and travellers at the doors. The clock keeps time; when the face is finished its hands spin on
 * to noon and a chime of gold rings goes out. Footprint 0.46 x 0.28, the top at about 0.34.
 */
export function nyGrandCentral() {
  const g = group();
  const S = N.beaux;
  const SH = N.beauxShade;
  g.add(blk(0.46, 0.012, 0.28, N.granite, 0, 0, 0));
  // The main block with its arches; the wings lower at either end.
  const H = 0.17;
  const arches = [-0.105, 0, 0.105].map((x) => [x, 0.036, 0.07, 0.07, 1]);
  const sideWin = openings(0.244, 6, 3, { y: 0.03, pitch: 0.042, wide: 0.016, tall: 0.022, margin: 0.025, kinds: [1, 0, 0] });
  walled(g, { w: 0.3, d: 0.26, y: 0.012, h: H, color: S, front: arches, back: arches, side: sideWin, dark: N.windowDeep });
  for (const sx of [-1, 1]) {
    const wing = openings(0.08, 2, 3, { y: 0.03, pitch: 0.036, wide: 0.016, tall: 0.02, margin: 0.018, kinds: [1, 0, 0] });
    walled(g, { x: sx * 0.19, w: 0.08, d: 0.24, y: 0.012, h: 0.13, color: SH, front: wing, side: openings(0.224, 5, 3, { y: 0.03, pitch: 0.036, wide: 0.016, tall: 0.02, margin: 0.02 }) });
    g.add(blk(0.09, 0.01, 0.25, S, sx * 0.19, 0.142, 0));
    g.add(blk(0.084, 0.012, 0.236, N.copper, sx * 0.19, 0.152, 0));
  }
  // The window tracery in the arches: a mullion and two transoms each.
  for (const x of [-0.105, 0, 0.105]) {
    g.add(box(0.004, 0.1, 0.004, SH, x, 0.012 + 0.036 + 0.05, 0.125, FLAT));
    for (const y of [0.075, 0.105]) g.add(box(0.07, 0.004, 0.004, SH, x, 0.012 + y, 0.125, FLAT));
    g.add(box(0.05, 0.03, 0.004, N.windowDeep, x, 0.027, 0.131, FLAT));
  }
  // Paired columns on pedestals between and beside the arches, an entablature over them.
  for (const cx of [-0.158, -0.052, 0.052, 0.158]) {
    for (const dx of [-0.012, 0.012]) {
      g.add(blk(0.016, 0.022, 0.016, SH, cx + dx, 0.012, 0.136));
      g.add(column(0.13, 0.0065, S, { x: cx + dx, y: 0.034, z: 0.136 }));
    }
  }
  g.add(blk(0.33, 0.016, 0.03, SH, 0, 0.164, 0.134));
  g.add(blk(0.34, 0.008, 0.034, S, 0, 0.18, 0.134));
  g.add(blk(0.31, 0.01, 0.27, SH, 0, 0.012 + H, 0));
  // The attic and its sculpture: the round clock, the messenger on top with his winged hat,
  // his two companions reclining against it.
  g.add(blk(0.16, 0.05, 0.05, S, 0, 0.192, 0.105));
  g.add(P(fan(0.06, 0.03), S, 0, 0.242, 0.105));
  g.add(P(G.cyl(0.03, 0.03, 0.012, 16), gold(), 0, 0.225, 0.13, { r: [RIGHT, 0, 0] }));
  g.add(P(G.cyl(0.024, 0.024, 0.006, 16), glow('#fff6dc', '#ffe1a0', 0.5), 0, 0.225, 0.137, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.add(box(0.003, i % 3 ? 0.004 : 0.007, 0.002, N.night, mm(Math.sin(a) * 0.02), mm(0.225 + Math.cos(a) * 0.02), 0.141, { r: [0, 0, -a], noCast: true }));
  }
  const hourHand = live(group(0, 0.225, 0.142));
  hourHand.add(box(0.004, 0.012, 0.002, N.night, 0, 0.005, 0, FLAT));
  const minuteHand = live(group(0, 0.225, 0.143));
  minuteHand.add(box(0.003, 0.019, 0.002, N.night, 0, 0.008, 0, FLAT));
  g.add(hourHand, minuteHand);
  g.add(...statueParts(0.075, '#d8c9a8', 0, 0.3, 0.1, 1));
  for (const sx of [-1, 1]) g.add(box(0.03, 0.006, 0.006, '#d8c9a8', sx * 0.018, 0.374, 0.1, { r: [0, 0, sx * 0.4], noCast: true }));
  for (const sx of [-1, 1]) {
    const lean = group(sx * 0.07, 0.242, 0.11);
    lean.add(...statueParts(0.07, '#d8c9a8', 0, 0, 0, 2));
    lean.rotation.z = -sx * 0.9;
    g.add(lean);
  }
  // An eagle on each front corner of the cornice: a body, spread wings.
  for (const sx of [-1, 1]) {
    g.add(egg(0.008, 0.012, 0.01, N.alum, sx * 0.145, 0.2, 0.13));
    g.add(box(0.04, 0.004, 0.012, N.alum, sx * 0.145, 0.208, 0.13, { r: [0, 0, sx * 0.4], noCast: true }));
  }
  // The roof: copper, low, with three long skylights.
  g.add(P(frustum(0.3, 0.26, 0.22, 0.16, 0.035), N.copper, 0, 0.192, -0.005));
  for (const x of [-0.06, 0, 0.06]) g.add(P(frustum(0.03, 0.14, 0.004, 0.13, 0.016), glow('#cfeaff', '#9fd0ff', 0.25), x, 0.227, -0.005));
  // Corner lamps, travellers, a porter with a trolley, pigeons on the cornice.
  for (const sx of [-1, 1]) {
    g.add(cyl(0.004, 0.006, 0.06, 6, N.iron, sx * 0.23, 0.012, 0.135));
    g.add(ball(0.012, lit(), sx * 0.23, 0.08, 0.135, FLAT));
  }
  g.add(...personParts('#ffb84d', { x: -0.08, y: 0.012, z: 0.15, head: SKIN[2] }).map((m) => (m.scale.setScalar(0.5), m.position.set(-0.08, 0.012 + (m.position.y - 0.012) * 0.5, 0.15), m)));
  g.add(...personParts('#3f6fd0', { x: 0.03, y: 0.012, z: 0.16, head: SKIN[0], hat: N.night }).map((m) => (m.scale.setScalar(0.5), m.position.set(0.03, 0.012 + (m.position.y - 0.012) * 0.5, 0.16), m)));
  g.add(blk(0.03, 0.016, 0.02, N.red, 0.06, 0.016, 0.158), blk(0.022, 0.012, 0.016, N.yellow, 0.062, 0.032, 0.158));
  g.add(box(0.03, 0.003, 0.003, N.iron, 0.06, 0.016, 0.168, FLAT));
  g.add(...[-0.12, -0.03, 0.08, 0.13].map((x, i) => egg(0.008, 0.008, 0.012, i % 2 ? '#8d93a8' : '#a9afc2', x, 0.196, 0.14)));
  // The chime: gold rings out of the clock when the face is finished.
  const rings = [0, 1, 2].map(() => {
    const ring = ghost(live(P(G.tor(0.03, 0.003, 4, 20), glow('#ffe27a', '#ffb300', 0.9), 0, 0.225, 0.15, FLAT)));
    ring.visible = false;
    g.add(ring);
    return ring;
  });
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const turns = s < 0 ? env.t * 0.01 + ph : (env.t - s) * 0.01 + smooth(s / 2.5) * 3 + Math.max(0, s - 2.5) * 0.01;
    minuteHand.rotation.z = -turns * TAU;
    hourHand.rotation.z = -(turns / 12) * TAU;
    rings.forEach((ring, k) => {
      const v = s - 2.6 - k * 0.35;
      ring.visible = v > 0 && v < 1.4;
      if (ring.visible) {
        ring.scale.setScalar(1 + v * 3);
        ring.position.z = 0.15 + v * 0.05;
      }
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Chrysler Building, slim and silver-crowned, front toward +z: a podium, two set-backs, the
 * shaft striped with dark window bands, steel eagles leaning out from the corners, the crown of
 * terraced sunburst arches with their triangular windows, and the needle. Footprint 0.18 square,
 * the needle at about 0.9.
 */
export function nyChrysler() {
  const g = group();
  const B = '#eceaf2';
  const BS = '#d3d0de';
  const steel = '#dfe6f2';
  const stripes = (w, y, h, n) => {
    for (let k = 0; k < 4; k++) {
      const s = sideOf(0, 0, w / 2, k, y);
      for (let i = 0; i < n; i++) s.add(box(0.008, h - 0.01, 0.003, N.windowDeep, mm(-w / 2 + ((i + 0.5) / n) * w), (h - 0.01) / 2 + 0.005, 0.0005, FLAT));
      g.add(s);
    }
  };
  g.add(blk(0.18, 0.012, 0.18, N.granite, 0, 0, 0));
  g.add(blk(0.17, 0.12, 0.17, B, 0, 0.012, 0));
  stripes(0.17, 0.012, 0.12, 7);
  g.add(blk(0.176, 0.006, 0.176, BS, 0, 0.13, 0));
  g.add(blk(0.135, 0.07, 0.135, B, 0, 0.136, 0));
  stripes(0.135, 0.136, 0.07, 5);
  g.add(blk(0.14, 0.006, 0.14, BS, 0, 0.206, 0));
  g.add(blk(0.105, 0.34, 0.105, B, 0, 0.212, 0));
  stripes(0.105, 0.212, 0.34, 4);
  // The dark corner bands and the steel eagles leaning out at the top of the shaft.
  const top = 0.552;
  g.add(blk(0.112, 0.012, 0.112, N.night, 0, top - 0.02, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const e = group(sx * 0.052, top - 0.014, sz * 0.052);
    e.rotation.y = Math.atan2(sx, sz);
    e.add(P(frustum(0.014, 0.012, 0.006, 0.004, 0.034, 0, 0), steel, 0, 0, 0.014, { r: [1.2, 0, 0] }));
    e.add(P(G.cone(0.006, 0.012, 4), '#ffcb47', 0, 0.016, 0.046, { r: [RIGHT, 0, 0], noCast: true }));
    g.add(e);
  }
  g.add(blk(0.108, 0.008, 0.108, BS, 0, top, 0));
  // The crown: six terraces of steel arches, each with dark triangular windows like rays.
  let y = top + 0.008;
  for (let i = 0; i < 6; i++) {
    const r = mm(0.05 - i * 0.0072);
    g.add(blk(r * 2 - 0.004, r * 0.62, r * 2 - 0.004, steel, 0, y, 0));
    for (let k = 0; k < 4; k++) {
      const s = sideOf(0, 0, r - 0.002, k, y);
      s.add(P(fan(r, 0.006), steel, 0, 0, 0.001));
      for (let j = 0; j < 5; j++) {
        const a = (j / 4 - 0.5) * 2.3;
        s.add(P(G.cone(0.0055, 0.014, 3), N.night, mm(Math.sin(a) * r * 0.62), mm(Math.cos(a) * r * 0.62), 0.0045, { r: [0, 0, -a], s: [1, 1, 0.35], noCast: true }));
      }
      g.add(s);
    }
    y += r * 0.62;
  }
  g.add(P(G.cone(0.012, 0.06, 4), steel, 0, y + 0.03, 0, { r: [0, Math.PI / 4, 0] }));
  g.add(cyl(0.0015, 0.005, 0.17, 5, steel, 0, y + 0.05, 0));
  return g;
}

/** A library lion, reclining on its plinth, facing +z, with a holiday wreath round its neck. */
function lionParts(x, z, stone) {
  const y = 0.05;
  return [
    blk(0.05, 0.05, 0.09, N.marbleShade, x, 0, z),
    blk(0.056, 0.006, 0.096, N.marble, x, 0.05, z),
    egg(0.016, 0.017, 0.036, stone, x, y + 0.016, z - 0.004),
    egg(0.019, 0.019, 0.016, stone, x, y + 0.032, z + 0.024),
    P(G.dod(0.017), stone, x, y + 0.036, z + 0.027),
    egg(0.01, 0.009, 0.01, stone, x, y + 0.032, z + 0.044),
    box(0.008, 0.008, 0.02, stone, x - 0.009, y + 0.004, z + 0.04),
    box(0.008, 0.008, 0.02, stone, x + 0.009, y + 0.004, z + 0.04),
    box(0.004, 0.004, 0.03, stone, x + 0.012, y + 0.008, z - 0.045, { r: [0.4, 0.3, 0] }),
    P(G.tor(0.017, 0.004, 4, 12), '#2f9a55', x, y + 0.022, z + 0.03, { r: [1.2, 0, 0] }),
    box(0.012, 0.008, 0.004, N.red, x, y + 0.012, z + 0.046, FLAT),
  ];
}

/**
 * The Library on Fifth Avenue, its front toward +z: a white marble palace, the central portico of
 * three arches behind six paired columns with statues standing on the attic over them, wings with
 * two storeys of windows, end pavilions with arched niches, a grey roof with a long skylight; the
 * broad steps with the two lions on their plinths (wreaths round their necks, a pigeon on one
 * head), readers on the steps and two flagpoles. Footprint 0.5 x 0.38.
 */
export function nyLibrary() {
  const g = group();
  const S = N.marble;
  const SH = N.marbleShade;
  const D = N.marbleDark;
  g.add(blk(0.5, 0.014, 0.24, D, 0, 0, -0.06));
  // The terrace in front and the steps down from it.
  g.add(blk(0.5, 0.014, 0.08, SH, 0, 0, 0.1));
  for (let i = 0; i < 4; i++) g.add(blk(0.22, 0.0035 * (4 - i), 0.016, i % 2 ? S : SH, 0, 0, 0.148 + i * 0.012));
  // The main block: wings with windows, the portico's three arches.
  const H = 0.1;
  const wingWin = (w) => openings(w, 5, 2, { y: 0.02, pitch: 0.042, wide: 0.016, tall: 0.024, margin: 0.018, kinds: [1, 0] });
  const front = [
    ...wingWin(0.13).map(([x, ...r]) => [mm(x - 0.135), ...r]),
    ...wingWin(0.13).map(([x, ...r]) => [mm(x + 0.135), ...r]),
    ...[-0.042, 0, 0.042].map((x) => [x, 0.018, 0.028, 0.045, 1]),
  ];
  walled(g, { z: -0.06, w: 0.46, d: 0.2, y: 0.014, h: H, color: S, front, back: openings(0.46, 12, 2, { y: 0.02, pitch: 0.042, wide: 0.016, tall: 0.024, margin: 0.02 }), side: openings(0.184, 5, 2, { y: 0.02, pitch: 0.042, wide: 0.016, tall: 0.024, margin: 0.02 }) });
  g.add(blk(0.47, 0.01, 0.21, SH, 0, 0.014 + H, -0.06));
  g.add(blk(0.464, 0.008, 0.204, S, 0, 0.124 + 0.002, -0.06));
  // The end pavilions stand forward, each with an arched niche and a figure in it.
  for (const sx of [-1, 1]) {
    g.add(blk(0.06, 0.122, 0.028, SH, sx * 0.22, 0.014, 0.05));
    g.add(P(pierced(0.05, 0.08, 0.004, [[0, 0.02, 0.026, 0.035, 1]]), S, sx * 0.22, 0.03, 0.064));
    g.add(blk(0.04, 0.06, 0.003, N.windowDeep, sx * 0.22, 0.034, 0.063, FLAT));
    g.add(...statueParts(0.045, D, sx * 0.22, 0.034, 0.058, 1));
    g.add(blk(0.066, 0.01, 0.034, S, sx * 0.22, 0.136, 0.05));
  }
  // The portico: six columns in pairs, the entablature, the attic and its six statues.
  for (const cx of [-0.075, -0.0, 0.075]) {
    for (const dx of [-0.012, 0.012]) g.add(column(0.1, 0.006, S, { x: mm(cx + dx), y: 0.014, z: 0.054 }));
  }
  g.add(blk(0.19, 0.016, 0.026, SH, 0, 0.114, 0.052));
  g.add(blk(0.18, 0.026, 0.02, S, 0, 0.13, 0.05));
  for (const cx of [-0.075, -0.0, 0.075]) for (const dx of [-0.012, 0.012]) g.add(...statueParts(0.04, D, mm(cx + dx), 0.156, 0.05, 0));
  // The roof: grey, low, with a long glass lantern over the reading room.
  g.add(P(frustum(0.44, 0.18, 0.38, 0.12, 0.03), '#9aa3b8', 0, 0.134, -0.06));
  g.add(P(frustum(0.3, 0.05, 0.28, 0.02, 0.022), glow('#cfeaff', '#9fd0ff', 0.25), 0, 0.164, -0.06));
  // The lions, and a pigeon on one of them.
  g.add(...lionParts(-0.14, 0.15, '#ead7bd'));
  g.add(...lionParts(0.14, 0.15, '#ead7bd'));
  g.add(egg(0.008, 0.008, 0.011, '#8d93a8', 0.14, 0.107, 0.176), ball(0.005, '#a9afc2', 0.14, 0.118, 0.184, FLAT));
  // Readers on the steps, and the flagpoles.
  const reader = (x, z, c, head) => {
    const r = group(x, 0.012, z);
    r.add(...personParts(c, { head }));
    r.add(box(0.026, 0.018, 0.006, N.red, 0, 0.09, 0.024, FLAT));
    r.scale.setScalar(0.5);
    return r;
  };
  g.add(reader(-0.05, 0.16, '#7a5cd0', SKIN[1]), reader(0.06, 0.172, '#ff8f4d', SKIN[0]));
  const flags = [];
  for (const sx of [-1, 1]) {
    g.add(cyl(0.006, 0.01, 0.02, 8, '#c9a64a', sx * 0.22, 0.014, 0.13));
    g.add(cyl(0.0025, 0.0035, 0.26, 5, '#d9dee8', sx * 0.22, 0.034, 0.13));
    g.add(ball(0.005, gold(), sx * 0.22, 0.296, 0.13, FLAT));
    const f = starFlag(0.07, 0.044);
    f.position.set(sx * 0.22, 0.27, 0.13);
    g.add(f);
    flags.push(f);
  }
  g.userData.tick = (env, ph = 0) => {
    flags.forEach((f, i) => {
      f.rotation.y = Math.sin(env.t * 2.2 + i * 1.3 + ph) * 0.35 - 0.3;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Central Park

/** The pond's surface below the paths, as the game draws water. */
const WY = -0.076;

const ELM_GREENS = [['#3fbf5a', '#2a9a4c', '#7fd65a'], ['#4cc463', '#33a352', '#9be06a'], ['#36b257', '#258a46', '#6fcf5c'], ['#f2a73b', '#e07b2c', '#ffd25a']];

/**
 * An American elm, the tree of the Mall: a short trunk that splits into four or five limbs
 * fanning up and out like a vase, and a broad umbrella crown made of several clumps. By seed it
 * leans, spreads and changes its green (seed 3 is in autumn gold). About 0.38 tall.
 */
export function nyElm({ seed = 0 } = {}) {
  const g = group();
  const r = (i) => dice(seed * 7.3 + i);
  const [leaf, dark, light] = ELM_GREENS[seed % ELM_GREENS.length];
  const H = 0.16 + r(1) * 0.04;
  g.add(cyl(0.012, 0.018, 0.08, 6, '#7c5a44', 0, 0, 0));
  g.add(P(G.cyl(0.026, 0.026, 0.008, 6), '#6b8a4a', 0, 0.004, 0, FLAT));
  const n = 4 + (seed % 2);
  const tips = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r(i + 2) * 0.8;
    const out = 0.07 + r(i + 9) * 0.03;
    const tip = [mm(Math.sin(a) * out), mm(H + r(i + 4) * 0.04), mm(Math.cos(a) * out)];
    g.add(beam([0, 0.075, 0], tip, 0.009, '#7c5a44'));
    tips.push(tip);
  }
  // The crown: one broad flattened dome and a clump over each limb.
  g.add(egg(0.13 + r(5) * 0.02, 0.07, 0.12 + r(6) * 0.02, leaf, 0, H + 0.075, 0));
  tips.forEach(([x, y, z], i) => {
    g.add(P(G.ico(mm(0.055 + r(i + 11) * 0.02), 0), i % 2 ? dark : leaf, x * 1.15, y + 0.05, z * 1.15, { r: [i, i * 2, 0] }));
  });
  g.add(P(G.ico(0.06, 0), light, 0.02, H + 0.12, -0.01, { r: [0.3, 0.5, 0] }));
  return g;
}

/** The Bow Bridge's deck height at x along it (length L), over the banks at the ends. */
const bowDeck = (x, L) => 0.012 + 0.036 * (1 - (2 * x / L) ** 2);

/**
 * The Bow Bridge, along X: a low cast-iron arch the colour of cream, its deck rising gently to the
 * middle, the arch ribs below springing from stone abutments at the water, railings of
 * interlocking hoops under a curved top rail, and a planted urn at each corner. The deck is
 * 0.07 wide, at bank level at the ends.
 */
export function nyBowBridge({ length = 0.44 } = {}) {
  const g = group();
  const L = length;
  const CREAM = '#fbf1da';
  const CREAM2 = '#eadbb7';
  const n = 10;
  // The deck in short planks following the bow.
  for (let i = 0; i < n; i++) {
    const x0 = -L / 2 + (i / n) * L;
    const x1 = -L / 2 + ((i + 1) / n) * L;
    const y0 = bowDeck(x0, L);
    const y1 = bowDeck(x1, L);
    const m = box(Math.hypot(x1 - x0, y1 - y0) + 0.002, 0.008, 0.07, '#d9b98f', (x0 + x1) / 2, (y0 + y1) / 2 - 0.004, 0);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    g.add(m);
  }
  // The arch ribs, and the spandrel posts between rib and deck.
  for (const z of [-0.033, 0.033]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const x = -L / 2 + 0.03 + (i / 8) * (L - 0.06);
      pts.push([mm(x), mm(WY + 0.004 + (bowDeck(x, L) - 0.012 - WY) * Math.sin((i / 8) * Math.PI) * 0.92), z]);
    }
    g.add(P(bar(pts, 0.006, { sides: 4 }), CREAM2, 0, 0, 0));
    for (let i = 1; i < 8; i++) {
      const [x, y] = pts[i];
      const top = bowDeck(x, L) - 0.008;
      if (top - y > 0.008) g.add(box(0.004, top - y, 0.004, CREAM2, x, (top + y) / 2, z, FLAT));
    }
    // The railing: a top rail, a foot rail, and hoops between them.
    const rail = [];
    const foot = [];
    for (let i = 0; i <= 8; i++) {
      const x = -L / 2 + (i / 8) * L;
      rail.push([mm(x), mm(bowDeck(x, L) + 0.03), z * 1.03]);
      foot.push([mm(x), mm(bowDeck(x, L) + 0.004), z * 1.03]);
    }
    g.add(P(bar(rail, 0.0035, { sides: 4 }), CREAM, 0, 0, 0));
    g.add(P(bar(foot, 0.0025, { sides: 4 }), CREAM, 0, 0, 0));
    for (let i = 0; i < 15; i++) {
      const x = -L / 2 + ((i + 0.5) / 15) * L;
      g.add(P(G.tor(0.0105, 0.0016, 3, 8), CREAM, mm(x), mm(bowDeck(x, L) + 0.0165), z * 1.03, FLAT));
    }
  }
  // The abutments and the urns.
  for (const sx of [-1, 1]) {
    g.add(blk(0.05, 0.012 - WY + 0.004, 0.1, '#c9bfae', sx * (L / 2 + 0.005), WY - 0.004, 0));
    g.add(blk(0.054, 0.006, 0.104, '#ddd3c2', sx * (L / 2 + 0.005), 0.012, 0));
    for (const z of [-0.042, 0.042]) {
      g.add(blk(0.016, 0.03, 0.016, CREAM2, sx * (L / 2 + 0.01), 0.018, z));
      g.add(P(turned([[0.004, 0], [0.012, 0.006], [0.016, 0.018], [0.014, 0.024], [0, 0.024]], 8), CREAM, sx * (L / 2 + 0.01), 0.048, z));
      g.add(P(G.ico(0.013, 0), sx > 0 ? '#ff7fb0' : '#ff9a3c', sx * (L / 2 + 0.01), 0.078, z));
      g.add(P(G.ico(0.008, 0), '#4cbf5a', sx * (L / 2 + 0.01) + 0.006, 0.072, z + 0.006, FLAT));
    }
  }
  return g;
}

/**
 * Bethesda Terrace and its fountain, the front (+z) toward the Mall: the upper terrace with its
 * balustrade over the arcade of three arches, the two stairs down to the lower plaza paved in
 * warm brick with a ring round the fountain, the balustrade along the lake with a landing in the
 * middle, and the fountain: a broad basin, two tiers with veils of falling water, and the bronze
 * angel on top, wings spread, a lily in her hand. A man blows giant soap bubbles that drift over
 * the water. Footprint 0.56 x 0.32; the angel's wings at about 0.3.
 */
export function nyBethesda() {
  const g = group();
  const STONE = '#e8d5b5';
  const STONE2 = '#d4bc96';
  const BRONZE = '#4fa48a';
  const WATER = glow('#9fe0f5', '#5fc6ef', 0.35);
  // The lower plaza.
  g.add(blk(0.56, 0.006, 0.24, '#e7b996', 0, 0, -0.03));
  g.add(P(G.cyl(0.13, 0.13, 0.003, 20), '#f3dcc0', 0, 0.0075, -0.04, FLAT));
  // The upper terrace and its arcade facing the plaza.
  g.add(blk(0.56, 0.05, 0.07, STONE2, 0, 0, 0.125));
  const arcade = group(0, 0, 0.09);
  arcade.rotation.y = Math.PI;
  arcade.add(P(pierced(0.2, 0.05, 0.008, [[-0.06, 0, 0.04, 0.02, 1], [0, 0, 0.04, 0.02, 1], [0.06, 0, 0.04, 0.02, 1]]), STONE, 0, 0, -0.008));
  arcade.add(box(0.19, 0.045, 0.004, N.night, 0, 0.022, -0.018, FLAT));
  g.add(arcade);
  g.add(blk(0.56, 0.006, 0.074, STONE, 0, 0.05, 0.125));
  for (const sx of [-1, 1]) {
    const s = group(sx * 0.18, 0.056, 0.092);
    s.add(...railing(0.16, 0.018, STONE, { pitch: 0.012, bar: 0.004 }));
    g.add(s);
    // The stair down from the terrace to the plaza.
    for (let i = 0; i < 5; i++) g.add(blk(0.07, 0.05 - i * 0.01, 0.014, i % 2 ? STONE : STONE2, sx * 0.235, 0, mm(0.083 - i * 0.014)));
  }
  // The balustrade along the lake, with a landing in the middle.
  for (const sx of [-1, 1]) {
    const s = group(sx * 0.17, 0.006, -0.148);
    s.add(...railing(0.2, 0.02, STONE, { pitch: 0.012, bar: 0.004 }));
    g.add(s);
    g.add(blk(0.016, 0.03, 0.016, STONE2, sx * 0.07, 0.006, -0.148));
    g.add(P(G.ico(0.01, 0), '#ff7fb0', sx * 0.07, 0.044, -0.148));
  }
  // The fountain.
  const F = -0.04;
  g.add(P(G.tor(0.1, 0.008, 4, 24), STONE, 0, 0.016, F, { r: [RIGHT, 0, 0] }));
  g.add(P(G.cyl(0.1, 0.1, 0.012, 24), STONE2, 0, 0.012, F));
  g.add(P(G.cyl(0.094, 0.094, 0.004, 24), WATER, 0, 0.019, F, FLAT));
  g.add(P(turned([[0.03, 0], [0.022, 0.01], [0.018, 0.05], [0.024, 0.06], [0, 0.06]], 10), STONE, 0, 0.016, F));
  g.add(P(turned([[0, 0], [0.02, 0.002], [0.05, 0.012], [0.056, 0.02], [0.052, 0.022], [0, 0.018]], 14), STONE, 0, 0.072, F));
  g.add(P(turned([[0.04, 0], [0.05, 0.058], [0.044, 0.058], [0.036, 0]], 14), WATER, 0, 0.018, F, FLAT));
  g.add(P(turned([[0.014, 0], [0.012, 0.03], [0.016, 0.036], [0, 0.036]], 8), STONE, 0, 0.092, F));
  g.add(P(turned([[0, 0], [0.012, 0.002], [0.028, 0.008], [0.03, 0.014], [0, 0.01]], 12), STONE, 0, 0.124, F));
  g.add(P(turned([[0.022, 0], [0.028, 0.034], [0.024, 0.034], [0.019, 0]], 12), WATER, 0, 0.094, F, FLAT));
  // The angel: robe, body, head, two wings swept up and back, an arm out with a lily.
  const A = 0.138;
  g.add(P(G.cone(0.018, 0.06, 7), BRONZE, 0, A + 0.03, F));
  g.add(cyl(0.008, 0.01, 0.03, 6, BRONZE, 0, A + 0.05, F));
  g.add(ball(0.009, BRONZE, 0, A + 0.088, F + 0.002));
  for (const sx of [-1, 1]) {
    const w = group(sx * 0.008, A + 0.072, F - 0.006);
    w.rotation.set(-0.35, sx * 0.5, sx * -0.35);
    w.add(P(fan(0.04, 0.004), BRONZE, sx * 0.035, -0.012, 0, { r: [0, 0, sx * 0.5] }));
    w.add(box(0.05, 0.012, 0.005, '#3f8a72', sx * 0.03, 0.018, 0, { r: [0, 0, sx * 0.6], noCast: true }));
    g.add(w);
  }
  g.add(beam([0.006, A + 0.07, F + 0.004], [0.03, A + 0.08, F + 0.02], 0.005, BRONZE));
  g.add(cyl(0.001, 0.0015, 0.02, 4, BRONZE, 0.03, A + 0.08, F + 0.02), P(G.cone(0.006, 0.012, 5), '#fff6dc', 0.03, A + 0.104, F + 0.02, { r: [Math.PI, 0, 0], noCast: true }));
  // Visitors: a woman on the landing, a man with his bubble wand, the bubbles.
  const man = group(0.15, 0.006, -0.1);
  man.add(...personParts('#2fb8a8', { head: SKIN[1], hat: '#ff7f50' }));
  man.add(beam([0.026, 0.09, 0], [0.04, 0.12, -0.05], 0.004, N.woodDark, FLAT));
  man.add(P(G.tor(0.014, 0.002, 3, 10), N.steelDark, 0.04, 0.12, -0.06, FLAT));
  man.scale.setScalar(0.55);
  man.rotation.y = Math.PI * 0.85;
  g.add(man);
  const lady = group(-0.12, 0.006, 0.0);
  lady.add(...personParts('#ff8fb0', { head: SKIN[0] }));
  lady.scale.setScalar(0.55);
  lady.rotation.y = 2.6;
  g.add(lady);
  const bubbles = [0, 1, 2].map((i) => {
    const b = ghost(live(P(G.sph(mm(0.008 + i * 0.003), 8, 6), glow('#d4f2ff', '#8fd8ff', 0.3), 0, 0, 0, FLAT)));
    g.add(b);
    return b;
  });
  span(g, [[0.2, 0.2, -0.36]]);
  g.userData.tick = (env, ph = 0) => {
    bubbles.forEach((b, i) => {
      const k = ((env.t * 0.22 + i / 3 + ph) % 1);
      b.visible = k < 0.92;
      b.position.set(0.14 + k * 0.08 + Math.sin(k * 9 + i) * 0.01, 0.07 + k * 0.14, -0.14 - k * 0.2);
      b.scale.set(1 + Math.sin(env.t * 5 + i) * 0.08, 1 - Math.sin(env.t * 5 + i) * 0.08, 1);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Belvedere Castle on its rock: an outcrop of grey schist boulders, the terrace wall with
 * battlements round the top of it, the square keep with arched windows, battlements and a flag,
 * a round turret with a slate cone, an open timber pavilion at the terrace's end, the weather
 * instruments (a spinning anemometer) and two visitors with binoculars. Footprint 0.36 x 0.3;
 * the flag at about 0.5.
 */
export function nyBelvedere() {
  const g = group();
  const ST = '#b9b2c8';
  const SH = '#9d95b0';
  const SLATE = '#5a6d8c';
  // The rock.
  const rocks = [[-0.1, 0.04, 0.06, 0.08], [0.06, 0.03, 0.08, 0.09], [0.12, 0.02, -0.06, 0.07], [-0.08, 0.03, -0.08, 0.09], [0.0, 0.07, 0.0, 0.11], [-0.15, 0.02, -0.0, 0.06], [0.16, 0.0, 0.08, 0.05]];
  rocks.forEach(([x, y, z, r], i) => g.add(P(G.dod(r), i % 2 ? '#a9a3b8' : '#968fa8', x, y, z, { r: [i, i * 1.7, i * 0.3], s: [1, 0.8, 1] })));
  g.add(P(G.ico(0.03, 0), '#4cbf5a', -0.15, 0.06, 0.1), P(G.ico(0.024, 0), '#3fa85a', 0.17, 0.04, -0.03));
  const T = 0.13;
  // The terrace and its battlemented wall.
  g.add(blk(0.3, 0.03, 0.22, SH, 0, T - 0.03, 0));
  g.add(blk(0.31, 0.006, 0.23, ST, 0, T, 0));
  for (let k = 0; k < 4; k++) {
    const len = k % 2 ? 0.23 : 0.31;
    const s = sideOf(0, 0, k % 2 ? 0.152 : 0.112, k, T + 0.006);
    s.add(box(len, 0.012, 0.008, ST, 0, 0.006, 0));
    const m = Math.round(len / 0.03);
    for (let i = 0; i < m; i++) s.add(box(0.012, 0.01, 0.008, ST, mm(-len / 2 + ((i + 0.5) / m) * len), 0.017, 0, FLAT));
    g.add(s);
  }
  // The keep.
  const kx = -0.05;
  const kz = -0.03;
  walled(g, { x: kx, z: kz, w: 0.1, d: 0.1, y: T, h: 0.2, color: ST, dark: N.night, t: 0.008,
    front: [[0, 0.02, 0.026, 0.03, 1], [-0.025, 0.1, 0.014, 0.02, 1], [0.025, 0.1, 0.014, 0.02, 1], [0, 0.15, 0.014, 0.018, 1]],
    side: [[0, 0.1, 0.014, 0.02, 1], [0, 0.15, 0.014, 0.018, 1]] });
  g.add(blk(0.11, 0.008, 0.11, SH, kx, T + 0.2, kz));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(kx, kz, 0.051, k, T + 0.208);
    for (let i = 0; i < 4; i++) s.add(box(0.016, 0.018, 0.01, ST, mm(-0.039 + i * 0.026), 0.009, 0));
    g.add(s);
  }
  g.add(cyl(0.0025, 0.003, 0.12, 5, N.iron, kx, T + 0.208, kz));
  const flag = live(group(kx, T + 0.31, kz));
  flag.add(...[0, 1, 2].map((i) => box(0.05, 0.01, 0.003, ['#4f7fe0', '#fffaf0', '#4caf6a'][i], 0.027, -i * 0.01, 0, FLAT)));
  g.add(flag);
  // The round turret with its slate cone.
  const tx = 0.05;
  const tz = -0.06;
  g.add(cyl(0.036, 0.04, 0.14, 10, ST, tx, T, tz));
  g.add(P(G.cone(0.046, 0.09, 10), SLATE, tx, T + 0.185, tz));
  g.add(ball(0.006, gold(), tx, T + 0.234, tz, FLAT));
  for (const a of [0.4, 1.6, 2.9]) g.add(box(0.012, 0.022, 0.004, N.night, tx + Math.sin(a) * 0.037, T + 0.09, tz + Math.cos(a) * 0.037, { r: [0, a, 0], noCast: true }));
  // The pavilion on the terrace.
  const px = 0.09;
  const pz = 0.05;
  for (const [dx, dz] of [[-0.03, -0.025], [0.03, -0.025], [0.03, 0.025], [-0.03, 0.025]]) g.add(blk(0.006, 0.05, 0.006, N.woodDark, px + dx, T + 0.006, pz + dz));
  g.add(P(frustum(0.08, 0.066, 0.01, 0.008, 0.04), SLATE, px, T + 0.056, pz));
  // The weather instruments: a mast with spinning cups.
  g.add(cyl(0.002, 0.002, 0.06, 4, N.iron, 0.12, T + 0.006, -0.06));
  const cups = live(group(0.12, T + 0.066, -0.06));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    cups.add(box(0.022, 0.002, 0.002, N.iron, Math.sin(a) * 0.011, 0, Math.cos(a) * 0.011, { r: [0, a + RIGHT, 0], noCast: true }));
    cups.add(ball(0.005, N.white, Math.sin(a) * 0.022, 0, Math.cos(a) * 0.022, FLAT));
  }
  g.add(cups);
  // Two visitors with binoculars.
  for (const [x, z, c, a] of [[0.0, 0.08, '#ffb84d', 0], [-0.1, 0.07, '#7a5cd0', 0.4]]) {
    const v = group(x, T + 0.006, z);
    v.add(...personParts(c, { head: SKIN[(x * 100) & 1] }));
    v.add(box(0.03, 0.012, 0.012, N.black, 0, 0.122, 0.03, FLAT));
    v.scale.setScalar(0.5);
    v.rotation.y = a;
    g.add(v);
  }
  g.userData.tick = (env, ph = 0) => {
    cups.rotation.y = env.t * 6 + ph;
    flag.rotation.y = Math.sin(env.t * 2.4 + ph) * 0.4 - 0.4;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A carousel horse, nose toward +x, about 0.06 long, by colour. */
function horseParts(coat, mane, saddle) {
  return [
    egg(0.026, 0.014, 0.012, coat, 0, 0, 0),
    beam([0.018, 0.004, 0], [0.032, 0.026, 0], 0.012, coat),
    egg(0.014, 0.008, 0.008, coat, 0.038, 0.028, 0, { r: [0, 0, -0.4] }),
    box(0.024, 0.006, 0.004, mane, 0.026, 0.026, 0, { r: [0, 0, 0.9], noCast: true }),
    box(0.02, 0.004, 0.018, saddle, -0.004, 0.012, 0, FLAT),
    beam([0.018, -0.006, 0.006], [0.03, -0.02, 0.006], 0.005, coat),
    beam([0.018, -0.006, -0.006], [0.026, -0.024, -0.006], 0.005, coat),
    beam([-0.018, -0.006, 0.006], [-0.03, -0.022, 0.006], 0.005, coat),
    beam([-0.018, -0.006, -0.006], [-0.028, -0.024, -0.006], 0.005, coat),
    beam([-0.024, 0.004, 0], [-0.038, -0.01, 0], 0.006, mane),
  ];
}

/**
 * The Central Park carousel: a round platform under a striped canopy with a scalloped, bulb-lit
 * valance and a gilt crown, a mirrored centre column, and painted horses on brass poles going
 * round and up and down (two with children on them); a ticket booth and a father with a balloon
 * waiting. Footprint about 0.3 across, 0.24 tall.
 */
export function nyCarousel() {
  const g = group();
  const R = 0.12;
  g.add(P(G.cyl(R + 0.012, R + 0.018, 0.012, 16), '#c9583e', 0, 0.006, 0));
  g.add(P(G.cyl(0.028, 0.028, 0.11, 10), glow('#ffe7a8', '#ffc24a', 0.35), 0, 0.068, 0));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    g.add(blk(0.004, 0.11, 0.004, gold(), mm(Math.sin(a) * 0.029), 0.012, mm(Math.cos(a) * 0.029), FLAT));
  }
  // The canopy: striped gores, the valance with bulbs, the crown on top.
  const Y = 0.124;
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * TAU;
    g.add(P(geo(`nyGore|${i}`, () => new THREE.ConeGeometry(R + 0.02, 0.07, 2, 1, true, a0, TAU / 12)), i % 2 ? '#fffaf0' : '#e2443a', 0, Y + 0.035, 0));
  }
  g.add(P(G.cyl(R + 0.02, R + 0.02, 0.016, 24, ), '#ffcb2e', 0, Y - 0.004, 0));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    g.add(ball(0.006, i % 2 ? lit() : '#e2443a', mm(Math.sin(a) * (R + 0.02)), Y - 0.016, mm(Math.cos(a) * (R + 0.02)), FLAT, 5, 3));
  }
  g.add(P(turned([[0.016, 0], [0.012, 0.012], [0.004, 0.022], [0.006, 0.03], [0, 0.034]], 8), gold(), 0, Y + 0.068, 0));
  // The turning part: the floor, the poles, the horses.
  const turn = live(group());
  turn.add(P(G.cyl(R, R, 0.006, 16), '#8a5533', 0, 0.015, 0));
  const horses = [];
  const coats = [['#fffaf0', '#ffcb2e', '#e2443a'], ['#2f2a36', '#fffaf0', '#4f7fe0'], ['#c98d5a', '#5a3a28', '#3fb85a'], ['#fffaf0', '#7a5cd0', '#ffcb2e'], ['#9fb6c8', '#fffaf0', '#e2443a'], ['#ffe9c2', '#c8664a', '#2fb8a8']];
  coats.forEach(([coat, mane, saddle], i) => {
    const a = (i / 6) * TAU;
    const x = Math.sin(a) * 0.085;
    const z = Math.cos(a) * 0.085;
    turn.add(box(0.003, Y - 0.02 - 0.018, 0.003, gold(), mm(x), 0.018 + (Y - 0.038) / 2, mm(z), FLAT));
    const h = fuse(`nyCarHorse|${i}`, () => {
      const parts = horseParts(coat, mane, saddle);
      if (i % 3 === 0) parts.push(...personParts(['#ff8fb0', '#4f7fe0'][i / 3], { head: SKIN[i % 3], y: 0.0 }).map((m) => (m.scale.setScalar(0.42), m.position.y = 0.008 + m.position.y * 0.42, m)));
      return parts;
    });
    h.position.set(x, 0.06, z);
    h.rotation.y = a + Math.PI;
    turn.add(h);
    horses.push(h);
  });
  g.add(turn);
  // The ticket booth and the father with a balloon.
  g.add(blk(0.04, 0.05, 0.04, '#e2443a', 0.17, 0, 0.1), P(G.cone(0.034, 0.03, 4), '#fffaf0', 0.17, 0.065, 0.1, { r: [0, Math.PI / 4, 0] }));
  g.add(box(0.024, 0.016, 0.004, N.night, 0.17, 0.03, 0.121, FLAT));
  const dad = group(0.14, 0, 0.17);
  dad.add(...personParts('#3fa85a', { head: SKIN[2] }));
  dad.add(box(0.002, 0.12, 0.002, N.white, 0.03, 0.15, 0, FLAT));
  dad.scale.setScalar(0.62);
  g.add(dad);
  const balloon = live(egg(0.018, 0.022, 0.018, glow('#ff5d8f', '#ff2a6a', 0.25), 0.14 + 0.03 * 0.62, 0.21 * 0.62 + 0.02, 0.17));
  g.add(balloon);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const speed = 0.6 + (s >= 0 ? 0.4 * hump(s, 0, 6) : 0);
    const a = env.t * speed + ph;
    turn.rotation.y = a;
    horses.forEach((h, i) => {
      h.position.y = 0.055 + Math.sin(a * 3 + i * 2.1) * 0.012;
    });
    balloon.position.x = 0.14 + 0.03 * 0.62 + Math.sin(env.t * 1.3) * 0.004;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A skater as parts: a body, a scarf, a head, a bobble hat, arms out. Facing +z. */
function skaterParts(coat, scarf, hat, head) {
  return [
    cyl(0.016, 0.022, 0.07, 6, coat, 0, 0.022, 0),
    box(0.008, 0.024, 0.008, N.navy, -0.008, 0.01, 0, FLAT),
    box(0.008, 0.024, 0.008, N.navy, 0.008, 0.01, 0, FLAT),
    box(0.012, 0.004, 0.022, N.white, -0.008, 0.002, 0.004, FLAT),
    box(0.012, 0.004, 0.022, N.white, 0.008, 0.002, 0.004, FLAT),
    P(G.tor(0.016, 0.005, 4, 8), scarf, 0, 0.09, 0, { r: [RIGHT, 0, 0], noCast: true }),
    box(0.006, 0.02, 0.004, scarf, 0.008, 0.08, -0.016, FLAT),
    ball(0.022, head, 0, 0.11, 0),
    P(G.dome(0.022, 8, 3), hat, 0, 0.116, 0),
    ball(0.007, N.white, 0, 0.14, 0, FLAT),
    box(0.1, 0.008, 0.008, coat, 0, 0.075, 0, FLAT),
  ];
}

/**
 * Wollman Rink: an oval of ice inside white boards with a blue cap, skaters circling on two
 * rings (one with a child holding a penguin skate-helper), a skater who spins in the middle, a
 * warming hut with a red roof, the resurfacing machine parked by its gate, and posts of string
 * lights along the far side. Footprint 0.5 x 0.36.
 */
export function nyRink() {
  const g = group();
  const A = 0.22;
  const B = 0.14;
  const ice = geo('nyRinkIce', () => {
    const s = new THREE.Shape();
    s.absellipse(0, 0, A, B, 0, TAU, false);
    const gm = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 16 });
    gm.rotateX(-RIGHT);
    return gm;
  });
  g.add(P(ice, '#eaf8ff', 0, 0, 0));
  g.add(P(G.tor(1, 0.06, 4, 28), '#fffaf0', 0, 0.012, 0, { r: [RIGHT, 0, 0], s: [A + 0.004, B + 0.004, 0.18] }));
  g.add(P(G.tor(1, 0.03, 4, 28), '#2f5fd0', 0, 0.024, 0, { r: [RIGHT, 0, 0], s: [A + 0.004, B + 0.004, 0.12] }));
  // Skate marks on the ice: two faint rings.
  g.add(P(G.tor(1, 0.006, 3, 28), '#d3ecf8', 0, 0.0105, 0, { r: [RIGHT, 0, 0], s: [0.16, 0.095, 0.2], noCast: true }));
  // The warming hut and the machine.
  g.add(blk(0.09, 0.05, 0.05, '#fff1d6', -0.12, 0, B + 0.06));
  g.add(P(frustum(0.1, 0.06, 0.02, 0.06, 0.03), '#e2443a', -0.12, 0.05, B + 0.06));
  g.add(box(0.05, 0.022, 0.004, glow('#ffe9a8', '#ffc24a', 0.6), -0.12, 0.028, B + 0.034, FLAT));
  g.add(blk(0.05, 0.03, 0.03, '#4f7fe0', 0.1, 0, B + 0.05), blk(0.018, 0.024, 0.026, '#9fd0ff', 0.08, 0.03, B + 0.05), box(0.03, 0.008, 0.034, N.iron, 0.12, 0.006, B + 0.05));
  for (const x of [0.088, 0.112]) g.add(P(G.cyl(0.008, 0.008, 0.034, 8), N.black, x, 0.008, B + 0.05, { r: [RIGHT, 0, 0] }));
  // The string lights on posts along the north side.
  const posts = [-0.18, -0.06, 0.06, 0.18];
  posts.forEach((x) => g.add(cyl(0.002, 0.003, 0.1, 4, N.iron, x, 0, -B - 0.03)));
  for (let i = 0; i < 3; i++) {
    const x0 = posts[i];
    const x1 = posts[i + 1];
    const pts = [0, 1, 2, 3, 4].map((j) => [mm(x0 + ((x1 - x0) * j) / 4), mm(0.1 - Math.sin((j / 4) * Math.PI) * 0.02), -B - 0.03]);
    g.add(P(bar(pts, 0.001, { sides: 3 }), N.iron, 0, 0, 0));
    for (let j = 1; j < 4; j++) g.add(ball(0.0045, glow(['#ffe27a', '#ff7f9a', '#8fd0ff'][(i + j) % 3], ['#ffb300', '#ff3a6a', '#3fa0ff'][(i + j) % 3], 0.9), pts[j][0], pts[j][1] - 0.006, pts[j][2], FLAT, 5, 3));
  }
  // The skaters: four on the outer ring, three on the inner ring, one spinning in the middle.
  const outer = [['#e2443a', '#fffaf0', '#2f5fd0'], ['#7a5cd0', '#ffcb2e', '#e2443a'], ['#2fb8a8', '#ff7f9a', '#fffaf0'], ['#ffb84d', '#2f5fd0', '#3fa85a']];
  const inner = [['#3fa85a', '#e2443a', '#ffcb2e'], ['#ff7f9a', '#fffaf0', '#7a5cd0'], ['#4f7fe0', '#ffcb2e', '#e2443a']];
  const skaters = [];
  const add = (list, ring) => list.forEach(([coat, scarf, hat], i) => {
    const f = fuse(`nySkater|${coat}|${scarf}`, () => skaterParts(coat, scarf, hat, SKIN[i % 3]));
    f.scale.setScalar(ring === 'inner' && i === 2 ? 0.42 : 0.55);
    g.add(f);
    skaters.push({ f, ring, i, n: list.length });
  });
  add(outer, 'outer');
  add(inner, 'inner');
  // The penguin the child pushes along, in front of the small skater.
  const penguin = fuse('nyPenguin', () => [
    egg(0.012, 0.018, 0.01, N.black, 0, 0.022, 0),
    egg(0.008, 0.013, 0.004, N.white, 0, 0.02, 0.008),
    ball(0.008, N.black, 0, 0.044, 0),
    box(0.006, 0.003, 0.006, '#ff9a3c', 0, 0.042, 0.009, FLAT),
    box(0.004, 0.03, 0.004, N.iron, 0, 0.05, -0.01, FLAT),
    box(0.024, 0.004, 0.004, N.iron, 0, 0.064, -0.012, FLAT),
  ]);
  g.add(penguin);
  const spinner = fuse('nySpinner', () => skaterParts('#ff5d8f', '#fffaf0', '#fffaf0', SKIN[0]));
  spinner.scale.setScalar(0.55);
  spinner.position.set(0.02, 0.01, 0);
  g.add(spinner);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    for (const { f, ring, i, n } of skaters) {
      const a = (ring === 'outer' ? t * 0.45 : -t * 0.0 + t * 0.32) + (i / n) * TAU;
      const ra = ring === 'outer' ? 0.18 : 0.1;
      const rb = ring === 'outer' ? 0.105 : 0.055;
      const x = Math.sin(a) * ra;
      const z = Math.cos(a) * rb;
      f.position.set(x, 0.01, z);
      // heading along the ellipse, a lean into the turn, and a stride sway
      f.rotation.set(0, Math.atan2(Math.cos(a) * ra, -Math.sin(a) * rb), -0.15 + Math.sin(t * 4 + i) * 0.08);
      if (ring === 'inner' && i === 2) {
        const b = a + 0.38;
        penguin.position.set(Math.sin(b) * ra, 0.01, Math.cos(b) * rb);
        penguin.rotation.y = f.rotation.y;
      }
    }
    // The spinner: spins fast, slows, glides a little, spins again.
    spinner.rotation.y = t * 9 * (0.6 + 0.4 * Math.sin(t * 0.5));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** Moves along a closed loop of [x, z] points at distance d; writes x, z and heading into out. */
function loopAt(points, d, out) {
  let total = 0;
  const lens = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    total += l;
    return l;
  });
  let left = ((d % total) + total) % total;
  for (let i = 0; i < points.length; i++) {
    if (left <= lens[i]) {
      const p = points[i];
      const q = points[(i + 1) % points.length];
      const k = left / lens[i];
      out.x = p[0] + (q[0] - p[0]) * k;
      out.z = p[1] + (q[1] - p[1]) * k;
      out.heading = Math.atan2(q[0] - p[0], q[1] - p[1]);
      return out;
    }
    left -= lens[i];
  }
  return out;
}

/** A closed loop with its corners rounded: points along each corner's arc. */
function rounded(points, r = 0.06, steps = 4) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[(i + n - 1) % n];
    const c = points[i];
    const q = points[(i + 1) % n];
    const la = Math.hypot(c[0] - p[0], c[1] - p[1]);
    const lb = Math.hypot(q[0] - c[0], q[1] - c[1]);
    const ra = Math.min(r, la / 2, lb / 2);
    const a = [c[0] + ((p[0] - c[0]) / la) * ra, c[1] + ((p[1] - c[1]) / la) * ra];
    const b = [c[0] + ((q[0] - c[0]) / lb) * ra, c[1] + ((q[1] - c[1]) / lb) * ra];
    for (let j = 0; j <= steps; j++) {
      const k = j / steps;
      out.push([(1 - k) ** 2 * a[0] + 2 * (1 - k) * k * c[0] + k * k * b[0], (1 - k) ** 2 * a[1] + 2 * (1 - k) * k * c[1] + k * k * b[1]]);
    }
  }
  return out;
}

/**
 * A horse carriage of the park: a white horse with a red plume trotting, an open black carriage
 * with red seats and yellow wheels, the driver in a top hat, a couple riding with a tartan rug.
 * With `loop` (closed [x, z] points relative to its origin) it drives round it at a walk. Nose
 * toward +z, 0.26 long.
 */
export function nyCarriage({ loop = null, seed = 0 } = {}) {
  const g = group();
  const rig = live(group());
  const coat = ['#fffaf0', '#c98d5a', '#3d2e2b'][seed % 3];
  const horse = fuse(`nyCarriageHorse|${coat}`, () => [
    egg(0.016, 0.02, 0.04, coat, 0, 0.07, 0.08),
    beam([0, 0.08, 0.11], [0, 0.11, 0.13], 0.016, coat),
    egg(0.01, 0.01, 0.02, coat, 0, 0.115, 0.145, { r: [0.5, 0, 0] }),
    box(0.004, 0.02, 0.014, '#5a3a28', 0, 0.112, 0.118, { r: [0.6, 0, 0], noCast: true }),
    P(G.cone(0.006, 0.026, 5), '#e2443a', 0, 0.138, 0.128, FLAT),
    box(0.03, 0.006, 0.03, N.black, 0, 0.088, 0.08, FLAT),
    beam([0, 0.08, 0.04], [0, 0.04, 0.03], 0.005, coat),
  ]);
  rig.add(horse);
  const legs = [[-0.008, 0.06], [0.008, 0.06], [-0.008, 0.1], [0.008, 0.1]].map(([x, z]) => {
    const l = live(group(x, 0.06, z));
    l.add(box(0.007, 0.06, 0.007, coat, 0, -0.03, 0, FLAT));
    rig.add(l);
    return l;
  });
  rig.add(fuse('nyCarriageBody', () => {
    const parts = [
      blk(0.07, 0.04, 0.1, N.black, 0, 0.03, -0.04),
      blk(0.062, 0.016, 0.03, '#c8303a', 0, 0.07, -0.07),
      blk(0.062, 0.012, 0.026, '#c8303a', 0, 0.07, -0.016),
      P(G.cyl(0.05, 0.05, 0.07, 8, Math.PI), N.black, 0, 0.07, -0.08, { r: [0, 0, RIGHT], s: [1, 0.7, 0.6] }),
      box(0.004, 0.004, 0.08, N.iron, -0.02, 0.06, 0.02, FLAT),
      box(0.004, 0.004, 0.08, N.iron, 0.02, 0.06, 0.02, FLAT),
      blk(0.04, 0.02, 0.02, N.black, 0, 0.07, 0.018),
      ...personParts('#3d2e2b', { head: SKIN[1], hat: N.black, x: 0, y: 0.07, z: 0.016 }).map((m) => (m.scale.setScalar(0.5), m.position.y = 0.09 + (m.position.y - 0.07) * 0.5, m)),
      ...personParts('#ff8fb0', { head: SKIN[0], x: -0.014, y: 0.07, z: -0.07 }).map((m) => (m.scale.setScalar(0.5), m.position.y = 0.07 + (m.position.y - 0.07) * 0.5, m)),
      ...personParts('#4f7fe0', { head: SKIN[2], x: 0.014, y: 0.07, z: -0.07 }).map((m) => (m.scale.setScalar(0.5), m.position.y = 0.07 + (m.position.y - 0.07) * 0.5, m)),
      box(0.064, 0.016, 0.012, '#3fa85a', 0, 0.07, -0.052, FLAT),
      box(0.064, 0.003, 0.013, '#e2443a', 0, 0.072, -0.052, FLAT),
    ];
    for (const [z, r] of [[-0.075, 0.03], [0.0, 0.022]]) {
      for (const sx of [-1, 1]) parts.push(P(G.cyl(r, r, 0.006, 10), '#ffcb2e', sx * 0.042, r, z, { r: [0, 0, RIGHT] }), P(G.cyl(0.006, 0.006, 0.008, 6), N.black, sx * 0.042, r, z, { r: [0, 0, RIGHT], noCast: true }));
    }
    return parts;
  }));
  g.add(ghost(rig));
  const at = { x: 0, z: 0, heading: 0 };
  if (loop) span(g, loop.map(([x, z]) => [x, 0.15, z]));
  g.userData.tick = (env, ph = 0) => {
    const d = env.t * 0.07 + ph + seed;
    if (loop) {
      loopAt(loop, d, at);
      const ahead = loopAt(loop, d + 0.1, { x: 0, z: 0, heading: 0 });
      rig.position.set((at.x + ahead.x) / 2, 0, (at.z + ahead.z) / 2);
      rig.rotation.y = Math.atan2(ahead.x - at.x, ahead.z - at.z);
    }
    legs.forEach((l, i) => {
      l.rotation.x = Math.sin(d * 60 + (i % 2) * Math.PI + (i > 1 ? 1.5 : 0)) * 0.4;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A rowing boat on the lake, a rower pulling at the oars and a passenger trailing a hand, by seed.
 * With `loop` it rows round it. Floats; nose toward +x.
 */
export function nyRowboat({ loop = null, seed = 0 } = {}) {
  const g = group();
  const boat = live(group());
  const hull = ['#3f8a72', '#e2443a', '#2f5fd0', '#ffcb2e'][seed % 4];
  boat.add(fuse(`nyRowHull|${hull}`, () => [
    P(frustum(0.08, 0.036, 0.096, 0.044, 0.022), hull, 0, -0.01, 0),
    box(0.094, 0.004, 0.046, '#e9d6b0', 0, 0.012, 0, FLAT),
    P(G.cone(0.022, 0.03, 4), hull, 0.058, 0.001, 0, { r: [0, 0, -RIGHT], s: [1, 1, 1.05] }),
    box(0.012, 0.006, 0.04, '#8e5a36', 0.02, 0.016, 0, FLAT),
    box(0.012, 0.006, 0.04, '#8e5a36', -0.03, 0.016, 0, FLAT),
    ...personParts(['#ffb84d', '#7a5cd0', '#fffaf0', '#3fa85a'][seed % 4], { head: SKIN[seed % 3], x: 0.0, y: -0.01, z: 0 }).map((m) => (m.scale.setScalar(0.6), m.position.y = 0.005 + m.position.y * 0.6, m)),
    ...personParts(['#ff8fb0', '#e2443a', '#4f7fe0', '#ffcb2e'][seed % 4], { head: SKIN[(seed + 1) % 3], hat: '#fff1d6', x: -0.034, y: -0.01, z: 0 }).map((m) => (m.scale.setScalar(0.55), m.position.y = 0.005 + m.position.y * 0.55, m)),
  ]));
  const oars = [-1, 1].map((s) => {
    const oar = live(group(0.004, 0.03, s * 0.022));
    oar.add(box(0.08, 0.003, 0.003, '#c9925e', 0.0, 0, s * 0.03, { r: [0, s * 0.35, 0], noCast: true }));
    oar.add(box(0.016, 0.003, 0.01, '#c9925e', 0.006, 0, s * 0.064, { r: [0, s * 0.35, 0], noCast: true }));
    boat.add(oar);
    return [oar, s];
  });
  g.add(ghost(boat));
  const at = { x: 0, z: 0, heading: 0 };
  if (loop) span(g, loop.map(([x, z]) => [x, 0.05, z]));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + seed * 3.1 + ph;
    if (loop) {
      loopAt(loop, t * 0.035, at);
      boat.position.set(at.x, Math.sin(t * 2.1) * 0.003, at.z);
      boat.rotation.set(Math.sin(t * 1.7) * 0.04, at.heading - RIGHT, 0);
    } else {
      boat.position.y = Math.sin(t * 2.1) * 0.003;
      boat.rotation.y = Math.sin(t * 0.2) * 0.3;
    }
    oars.forEach(([oar, s]) => {
      oar.rotation.y = s * Math.sin(t * 4) * 0.45;
      oar.rotation.x = s * (0.12 + Math.cos(t * 4) * 0.1);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
nyRowboat.level = 'water';

// ---------------------------------------------------------------- Times Square: pictures and screens

/** A colour that shines on a screen. */
const neon = (c, k = 0.6) => glow(c, c, k);
/** A flat disc in XY facing +z. */
const dot = (r, c, x, y, z = 0.003) => P(G.cyl(mm(r), mm(r), 0.003, 12), c, x, y, z, { r: [RIGHT, 0, 0], noCast: true });
const tile = (w, h, c, x, y, z = 0.003, a = 0) => P(G.box(mm(w), mm(h), 0.003), c, x, y, z, { r: [0, 0, a], noCast: true });

/**
 * The pictures of the billboards: no letters, no logos, just big bright things. Each is a list
 * of flat parts on the XY plane about the origin, `w` by `h`, facing +z.
 */
const PICTURES = {
  apple: (w, h) => [tile(w, h, neon('#e8f6ff', 0.45), 0, 0, 0), dot(h * 0.27, neon('#ff3b3b'), -h * 0.12, -h * 0.05), dot(h * 0.27, neon('#ff3b3b'), h * 0.12, -h * 0.05), tile(h * 0.04, h * 0.16, neon('#7a4a2a'), 0, h * 0.27, 0.005, -0.2), P(G.sph(1, 6, 4), neon('#3fd060'), h * 0.1, h * 0.3, 0.005, { s: [h * 0.1, h * 0.05, 0.002], r: [0, 0, 0.4], noCast: true })],
  smile: (w, h) => [tile(w, h, neon('#3f7bff', 0.5), 0, 0, 0), dot(h * 0.38, neon('#ffd93f'), 0, 0), dot(h * 0.05, neon('#2a2238'), -h * 0.13, h * 0.1, 0.005), dot(h * 0.05, neon('#2a2238'), h * 0.13, h * 0.1, 0.005), P(G.tor(h * 0.2, h * 0.03, 3, 10, Math.PI), neon('#2a2238'), 0, -h * 0.02, 0.005, { r: [0, 0, Math.PI], noCast: true })],
  burger: (w, h) => [tile(w, h, neon('#ff7a2f', 0.5), 0, 0, 0), P(fan(h * 0.3, 0.003), neon('#ffc06a'), 0, h * 0.04, 0.004, FLAT), tile(h * 0.66, h * 0.07, neon('#4fdc5a'), 0, h * 0.0, 0.005), tile(h * 0.6, h * 0.11, neon('#7a3f22'), 0, -h * 0.1, 0.005), tile(h * 0.5, h * 0.05, neon('#ffe14d'), h * 0.04, -h * 0.03, 0.006, 0.15), tile(h * 0.58, h * 0.1, neon('#ffc06a'), 0, -h * 0.23, 0.005)],
  dancer: (w, h) => [tile(w, h, neon('#8a3cff', 0.5), 0, 0, 0), dot(h * 0.07, neon('#ff8fd0'), h * 0.05, h * 0.3, 0.005), tile(h * 0.1, h * 0.3, neon('#ff8fd0'), h * 0.02, h * 0.08, 0.005, -0.25), tile(h * 0.05, h * 0.3, neon('#ff8fd0'), -h * 0.08, -h * 0.17, 0.005, 0.5), tile(h * 0.05, h * 0.3, neon('#ff8fd0'), h * 0.1, -h * 0.2, 0.005, -0.2), tile(h * 0.04, h * 0.28, neon('#ff8fd0'), -h * 0.1, h * 0.25, 0.005, 0.8), tile(h * 0.04, h * 0.25, neon('#ff8fd0'), h * 0.16, h * 0.18, 0.005, -1.1)],
  heart: (w, h) => [tile(w, h, neon('#ff3f7f', 0.5), 0, 0, 0), P(heartGeo(), neon('#fff3f8', 0.7), 0, 0, 0.004, { s: [h * 0.62, h * 0.62, 0.01], noCast: true })],
  cat: (w, h) => [tile(w, h, neon('#22c79a', 0.5), 0, 0, 0), P(G.cone(h * 0.12, h * 0.2, 3), neon('#fff1d6'), -h * 0.17, h * 0.22, 0.004, { s: [1, 1, 0.05], noCast: true }), P(G.cone(h * 0.12, h * 0.2, 3), neon('#fff1d6'), h * 0.17, h * 0.22, 0.004, { s: [1, 1, 0.05], noCast: true }), dot(h * 0.3, neon('#fff1d6'), 0, -h * 0.04), dot(h * 0.06, neon('#2fae5a'), -h * 0.11, 0.0, 0.006), dot(h * 0.06, neon('#2fae5a'), h * 0.11, 0.0, 0.006), dot(h * 0.035, neon('#ff8fb0'), 0, -h * 0.1, 0.006), tile(h * 0.3, h * 0.012, neon('#5a4a44'), -h * 0.22, -h * 0.1, 0.006, 0.15), tile(h * 0.3, h * 0.012, neon('#5a4a44'), h * 0.22, -h * 0.1, 0.006, -0.15)],
  cup: (w, h) => [tile(w, h, neon('#ffb23f', 0.5), 0, 0, 0), tile(h * 0.34, h * 0.36, neon('#fffaf0'), -h * 0.04, -h * 0.1, 0.004), tile(h * 0.28, h * 0.06, neon('#7a3f22'), -h * 0.04, h * 0.06, 0.005), P(G.tor(h * 0.08, h * 0.025, 3, 8), neon('#fffaf0'), h * 0.15, -h * 0.08, 0.004, FLAT), tile(h * 0.03, h * 0.16, neon('#fffaf0', 0.4), -h * 0.1, h * 0.24, 0.004, 0.3), tile(h * 0.03, h * 0.16, neon('#fffaf0', 0.4), h * 0.02, h * 0.26, 0.004, -0.3)],
  skyline: (w, h, H = h) => [tile(w, h, neon('#22306e', 0.5), 0, 0, 0), dot(h * 0.12, neon('#fff6c8'), w * 0.3, H * 0.3), ...[[-0.38, 0.4], [-0.25, 0.65], [-0.12, 0.5], [0.0, 0.85], [0.12, 0.45], [0.25, 0.6], [0.38, 0.35]].map(([x, k]) => tile(w * 0.1, H * k * 0.8, neon('#ffcf3f'), x * w, -H * 0.5 + (H * k * 0.8) / 2, 0.004))],
  planet: (w, h) => [tile(w, h, neon('#191545', 0.5), 0, 0, 0), dot(h * 0.25, neon('#ff9a3c'), 0, 0), P(G.tor(h * 0.36, h * 0.03, 3, 16), neon('#ffd9a0'), 0, 0, 0.006, { s: [1, 0.35, 1], r: [0, 0, 0.3], noCast: true }), dot(h * 0.03, neon('#ffffff'), -w * 0.35, h * 0.3), dot(h * 0.025, neon('#ffffff'), w * 0.38, -h * 0.3), dot(h * 0.02, neon('#ffffff'), w * 0.3, h * 0.35)],
  sneaker: (w, h) => [tile(w, h, neon('#29d3ff', 0.5), 0, 0, 0), tile(h * 0.8, h * 0.1, neon('#fffaf0'), 0, -h * 0.2, 0.004), P(G.sph(1, 8, 5), neon('#ff4f5a'), -h * 0.05, -h * 0.05, 0.005, { s: [h * 0.36, h * 0.17, 0.002], noCast: true }), tile(h * 0.06, h * 0.22, neon('#ff4f5a'), -h * 0.32, h * 0.08, 0.005, 0.2), ...[-0.1, 0.0, 0.1].map((x) => tile(h * 0.03, h * 0.12, neon('#fffaf0'), x * h, -h * 0.03, 0.007, -0.5))],
  pizza: (w, h) => [tile(w, h, neon('#2f9a55', 0.5), 0, 0, 0), P(G.cone(h * 0.36, h * 0.01, 3), neon('#ffcf5a'), 0, 0, 0.004, { r: [RIGHT, 0, Math.PI], s: [1, 1, 1.25], noCast: true }), tile(h * 0.66, h * 0.07, neon('#d98a3a'), 0, h * 0.21, 0.005), dot(h * 0.05, neon('#e2443a'), -h * 0.06, h * 0.08, 0.007), dot(h * 0.05, neon('#e2443a'), h * 0.07, h * 0.1, 0.007), dot(h * 0.045, neon('#e2443a'), 0, -h * 0.08, 0.007)],
  masks: (w, h) => [tile(w, h, neon('#5a1f6a', 0.5), 0, 0, 0), dot(h * 0.2, neon('#ffd93f'), -h * 0.13, h * 0.03), dot(h * 0.2, neon('#e8f0ff'), h * 0.13, -h * 0.03, 0.004), P(G.tor(h * 0.08, h * 0.02, 3, 8, Math.PI), neon('#5a1f6a'), -h * 0.13, h * 0.0, 0.006, { r: [0, 0, Math.PI], noCast: true }), P(G.tor(h * 0.08, h * 0.02, 3, 8, Math.PI), neon('#5a1f6a'), h * 0.13, -h * 0.1, 0.006, FLAT)],
  lion: (w, h) => [tile(w, h, neon('#c2261f', 0.5), 0, 0, 0), dot(h * 0.32, neon('#ff9a2f'), 0, 0), dot(h * 0.2, neon('#ffd25a'), 0, -h * 0.02, 0.005), dot(h * 0.035, neon('#2a2238'), -h * 0.07, h * 0.04, 0.007), dot(h * 0.035, neon('#2a2238'), h * 0.07, h * 0.04, 0.007), dot(h * 0.04, neon('#5a2a1a'), 0, -h * 0.06, 0.007)],
  mask: (w, h) => [tile(w, h, neon('#141020', 0.3), 0, 0, 0), P(G.sph(1, 8, 5, ), neon('#fbf7ee', 0.8), h * 0.06, h * 0.02, 0.004, { s: [h * 0.18, h * 0.26, 0.003], noCast: true }), tile(h * 0.2, h * 0.5, neon('#141020', 0.3), -h * 0.12, 0, 0.006), dot(h * 0.04, neon('#141020', 0.3), h * 0.1, h * 0.08, 0.007), dot(h * 0.06, neon('#ff2a3a'), -h * 0.2, -h * 0.25, 0.005)],
};

/** A picture as one moving figure (so that a screen can change it). */
const picture = (kind, w, h) => fuse(`nyPic|${kind}|${w}|${h}`, () => {
  // The motif is sized to fit the narrower way; the first part, the background, fills the screen.
  const m = mm(Math.min(h, w * 0.8));
  const parts = PICTURES[kind](w, m, h);
  parts[0].scale.y = h / m;
  return parts;
});

/**
 * A screen on a wall frame at (x, y, z) turned `rot` about Y, showing its pictures in turn:
 * a dark bezel and the pictures just in front. Returns the moving pictures.
 */
function screen(g, kinds, w, h, x, y, z, rot = 0) {
  const s = group(x, y, z);
  s.rotation.y = rot;
  s.add(box(w + 0.008, h + 0.008, 0.006, '#1c1a28', 0, 0, 0));
  const pics = kinds.map((k) => {
    const p = picture(k, mm(w), mm(h));
    p.position.z = 0.0035;
    s.add(p);
    return p;
  });
  g.add(s);
  return pics;
}

/** Shows one picture of each screen at a time, changing every few seconds. */
function cycleScreens(screens, t, ph = 0) {
  screens.forEach((pics, i) => {
    const k = Math.floor((t + ph) / 3.2 + i * 0.37) % pics.length;
    pics.forEach((p, j) => {
      p.visible = j === k;
    });
  });
}

// ---------------------------------------------------------------- One Times Square and the ball

/** Where the ball tower stands on face L (panel coordinates), and how it is turned. */
const TOWER = { x: -0.115, z: -0.4 };
const MAST0 = 0.73; // the mast's foot
const MAST1 = 0.96; // the ball's top place

/**
 * One Times Square, the tower the ball drops from, its front toward +z: a narrow block wrapped in
 * screens on every side, neon strips up the corners, a lit shopfront at its foot, a small crown,
 * and the lattice mast with the crystal ball. The screens change their pictures every few
 * seconds. When its face is finished the front screen shows a bar of ten lights that go out one
 * by one as the ball slides down the mast; at the bottom (six seconds) the ball flashes in
 * colours and every screen goes to hearts and stars; later it climbs back up slowly. Footprint
 * 0.17 square, the mast at about 1.0.
 */
export function nyOneTimesSquare() {
  const g = group();
  g.add(blk(0.17, 0.04, 0.17, glow('#ffe9b8', '#ffc24a', 0.5), 0, 0, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.085, k, 0);
    for (let i = 0; i < 4; i++) s.add(box(0.006, 0.04, 0.006, '#2b2838', mm(-0.075 + i * 0.05), 0.02, 0.0, FLAT));
    s.add(box(0.17, 0.006, 0.02, '#e2443a', 0, 0.042, 0.008, FLAT));
    g.add(s);
  }
  g.add(blk(0.14, 0.64, 0.14, '#2f2b40', 0, 0.044, 0));
  // Neon up the corners.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(box(0.006, 0.64, 0.006, neon(sx * sz > 0 ? '#ff4fd8' : '#3fe0ff', 0.9), sx * 0.071, 0.364, sz * 0.071, FLAT));
  // The screens: the front has four, the other sides two or three.
  const screens = [];
  const F = 0.078;
  screens.push(screen(g, ['skyline', 'apple', 'dancer'], 0.15, 0.2, 0, 0.19, F));
  const countBar = screen(g, ['heart'], 0.15, 0.07, 0, 0.345, F)[0];
  screens.push(screen(g, ['burger', 'cat', 'smile'], 0.15, 0.13, 0, 0.47, F));
  screens.push(screen(g, ['sneaker', 'planet'], 0.15, 0.1, 0, 0.61, F));
  screens.push(screen(g, ['cup', 'heart', 'pizza'], 0.13, 0.24, F, 0.24, 0, RIGHT));
  screens.push(screen(g, ['apple', 'masks'], 0.13, 0.2, F, 0.52, 0, RIGHT));
  screens.push(screen(g, ['smile', 'skyline'], 0.13, 0.24, -F, 0.3, 0, -RIGHT));
  screens.push(screen(g, ['planet', 'burger'], 0.13, 0.16, -F, 0.56, 0, -RIGHT));
  screens.push(screen(g, ['dancer', 'cat'], 0.15, 0.3, 0, 0.28, -F, Math.PI));
  // The ten lights of the countdown, over the front bar.
  const cells = [];
  for (let i = 0; i < 10; i++) {
    const c = live(box(0.011, 0.04, 0.004, neon(i < 3 ? '#ff4f4f' : '#fff0a0', 0.9), mm(-0.0675 + i * 0.015), 0.345, F + 0.009, FLAT));
    c.visible = false;
    cells.push(c);
    g.add(c);
  }
  // The crown and the mast.
  g.add(blk(0.15, 0.012, 0.15, '#5a5670', 0, 0.684, 0));
  g.add(blk(0.11, 0.034, 0.11, '#3a3550', 0, 0.696, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.055, k, 0.696);
    for (let i = 0; i < 5; i++) s.add(ball(0.004, neon('#fff0a0', 0.9), mm(-0.044 + i * 0.022), 0.028, 0.002, FLAT, 4, 3));
    g.add(s);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(box(0.004, MAST1 - MAST0 + 0.03, 0.004, '#c9d3e6', sx * 0.013, (MAST0 + MAST1 + 0.03) / 2, sz * 0.013, FLAT));
  for (let y = MAST0 + 0.02; y < MAST1 + 0.02; y += 0.04) g.add(blk(0.03, 0.003, 0.03, '#c9d3e6', 0, mm(y), 0, FLAT));
  g.add(cyl(0.002, 0.003, 0.05, 4, '#c9d3e6', 0, MAST1 + 0.03, 0));
  // The ball: a faceted crystal, and its flash colours.
  const ballG = live(group(0, MAST1 - 0.034, 0));
  ballG.add(P(G.ico(0.036, 1), glow('#f4fbff', '#a8dcff', 0.9), 0, 0, 0, FLAT));
  const flashes = ['#ff4fd8', '#3fe0ff', '#ffe14d', '#5aff8a'].map((c) => {
    const m = P(G.ico(0.037, 1), glow(c, c, 1.2), 0, 0, 0, FLAT);
    m.visible = false;
    ballG.add(m);
    return m;
  });
  g.add(ghost(ballG));
  // What the screens show at the stroke of midnight: hearts, stars, the apple.
  const party = [['heart', 0.15, 0.2, 0.19], ['apple', 0.15, 0.13, 0.47]].map(([k, w, h, y]) => {
    const p = picture(k, w, h);
    p.position.set(0, y, F + 0.0035);
    p.visible = false;
    g.add(p);
    return p;
  });
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // The drop: six seconds down, three at the bottom, twenty back up.
    let k = 0;
    if (s >= 0) k = s < 6 ? smooth(s / 6) : s < 9 ? 1 : 1 - smooth((s - 9) / 20);
    ballG.position.y = MAST1 - 0.034 - k * (MAST1 - MAST0 - 0.06);
    ballG.rotation.y = t * 0.5;
    const bottom = s >= 6 && s < 12;
    flashes.forEach((m, i) => {
      m.visible = bottom && Math.floor(t * 6) % 4 === i;
    });
    const counting = s >= 0 && s < 6;
    countBar.visible = !counting;
    cells.forEach((c, i) => {
      c.visible = counting && i < 10 - Math.floor(s / 0.6);
    });
    cycleScreens(screens, t, ph);
    for (const p of party) p.visible = bottom;
    if (bottom) {
      screens[0].forEach((p) => (p.visible = false));
      screens[1].forEach((p) => (p.visible = false));
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A Times Square block wrapped in billboards, front toward +z: a glowing shopfront below, two
 * big screens on the front and one round the side, neon edges, and on the roof a classic sign on
 * iron stilts: by seed a giant cup of coffee that puffs real steam rings, a neon flamingo whose
 * head bobs, or a big red apple turning on its stand. Footprint 0.32 x 0.22, about 0.55 tall.
 */
export function nyBillboardBlock({ seed = 0 } = {}) {
  const g = group();
  const H = 0.36 + (seed % 2) * 0.06;
  const wall = ['#c8664a', '#4a5a8a', '#d9c7a8'][seed % 3];
  g.add(blk(0.32, H, 0.22, wall, 0, 0, 0));
  g.add(blk(0.322, 0.05, 0.222, glow('#ffe9b8', '#ffc24a', 0.45), 0, 0, 0));
  for (let i = 0; i < 5; i++) g.add(box(0.008, 0.05, 0.226, '#2b2838', mm(-0.156 + i * 0.078), 0.025, 0, FLAT));
  g.add(blk(0.33, 0.008, 0.05, ['#e2443a', '#2fb8a8', '#ffcb2e'][seed % 3], 0, 0.052, 0.13));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, k % 2 ? 0.16 : 0.11, k, 0.06);
    const w = k % 2 ? 0.22 : 0.32;
    for (let i = 0; i < 3; i++) s.add(box(w - 0.02, 0.004, 0.003, '#2b2838', 0, mm(0.06 + i * 0.1), 0.0005, FLAT));
    g.add(s);
  }
  for (const [sx, sz] of [[-1, 1], [1, 1]]) g.add(box(0.006, H - 0.05, 0.006, neon(seed % 2 ? '#3fe0ff' : '#ff4fd8', 0.9), sx * 0.161, 0.05 + (H - 0.05) / 2, sz * 0.111, FLAT));
  const pick = (list) => list.map((_, i) => list[(i + seed) % list.length]);
  const screens = [
    screen(g, pick(['smile', 'sneaker', 'pizza']), 0.2, 0.16, -0.04, 0.16, 0.114),
    screen(g, pick(['planet', 'cup', 'dancer']), 0.28, 0.12, 0, 0.32, 0.114),
    screen(g, pick(['cat', 'apple']), 0.16, 0.24, 0.164, 0.22, 0.0, RIGHT),
  ];
  g.add(blk(0.326, 0.01, 0.226, '#3a3550', 0, H, 0));
  // The roof sign.
  for (const x of [-0.08, 0.08]) g.add(box(0.006, 0.06, 0.006, N.iron, x, H + 0.03, -0.04, FLAT));
  g.add(box(0.2, 0.004, 0.004, N.iron, 0, H + 0.03, -0.04, FLAT));
  const extra = [];
  const sign = seed % 3;
  if (sign === 2) {
    // the Big Apple, turning slowly on its stand
    const apple = live(group(0, H + 0.13, -0.04));
    apple.add(P(G.sph(0.06, 10, 8), neon('#ff3b3b', 0.35), 0, 0, 0, { s: [1.08, 0.95, 1.05] }));
    apple.add(cyl(0.004, 0.005, 0.03, 5, '#7a4a2a', 0, 0.05, 0), P(G.sph(1, 6, 4), '#3fd060', 0.02, 0.07, 0, { s: [0.024, 0.008, 0.012], r: [0, 0, 0.5] }));
    apple.add(egg(0.014, 0.022, 0.006, neon('#ffd0d0', 0.6), -0.03, 0.02, 0.05, { r: [0, -0.5, 0.3] }));
    g.add(cyl(0.012, 0.02, 0.07, 6, N.iron, 0, H + 0.0, -0.04));
    g.add(apple);
    extra.push(apple);
  } else if (sign === 0) {
    // the coffee cup and its steam rings
    g.add(cyl(0.05, 0.04, 0.09, 12, '#fffaf0', 0, H + 0.04, -0.04));
    g.add(cyl(0.047, 0.047, 0.004, 12, '#7a3f22', 0, H + 0.128, -0.04));
    g.add(P(G.tor(0.026, 0.009, 4, 10), '#fffaf0', 0.052, H + 0.085, -0.04, FLAT));
    g.add(cyl(0.052, 0.052, 0.018, 12, '#e2443a', 0, H + 0.07, -0.04));
    for (let i = 0; i < 3; i++) {
      const ring = ghost(live(P(G.tor(0.02, 0.008, 4, 10), '#f4f4fa', 0, 0, -0.04, { r: [RIGHT, 0, 0], noCast: true })));
      g.add(ring);
      extra.push(ring);
    }
  } else {
    // the neon flamingo
    g.add(blk(0.18, 0.12, 0.012, '#1c1a28', 0, H + 0.04, -0.04));
    g.add(P(G.sph(1, 8, 5), neon('#ff7fbf', 0.9), 0.0, H + 0.1, -0.03, { s: [0.04, 0.025, 0.004], noCast: true }));
    g.add(box(0.004, 0.05, 0.004, neon('#ff7fbf', 0.9), 0.004, H + 0.06, -0.03, FLAT));
    g.add(box(0.004, 0.04, 0.004, neon('#ff7fbf', 0.9), 0.02, H + 0.065, -0.03, { r: [0, 0, 0.6], noCast: true }));
    const neck = live(group(0.03, H + 0.11, -0.03));
    neck.add(box(0.004, 0.05, 0.004, neon('#ff7fbf', 0.9), 0, 0.025, 0, FLAT), ball(0.01, neon('#ff7fbf', 0.9), 0.004, 0.052, 0, FLAT), box(0.012, 0.004, 0.004, neon('#2a2238', 0.4), 0.014, 0.05, 0, { r: [0, 0, -0.5], noCast: true }));
    g.add(neck);
    extra.push(neck);
  }
  g.userData.tick = (env, ph = 0) => {
    cycleScreens(screens, env.t, ph + seed);
    if (sign === 2) {
      extra[0].rotation.y = env.t * 0.6 + ph;
    } else if (sign === 0) {
      extra.forEach((ring, i) => {
        const k = (env.t * 0.35 + i / 3 + ph) % 1;
        ring.position.y = H + 0.15 + k * 0.16;
        ring.scale.setScalar(0.6 + k * 1.2);
        ring.visible = k < 0.9;
      });
    } else {
      extra[0].rotation.z = -0.4 + Math.sin(env.t * 2 + ph) * 0.5;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Broadway theatres

const showColourOf = (seed) => ['#e2443a', '#2f5fd0', '#7a3cff'][seed % 3];

/** A ring of bulbs round a rectangle w x h in XY about (x, y), at z: three sets, for chasing. */
function bulbSets(key, w, h, x, y, z, pitch = 0.012) {
  const spots = [];
  const n = Math.max(2, Math.round(w / pitch));
  const m = Math.max(2, Math.round(h / pitch));
  for (let i = 0; i <= n; i++) spots.push([x - w / 2 + (i / n) * w, y - h / 2], [x - w / 2 + (i / n) * w, y + h / 2]);
  for (let j = 1; j < m; j++) spots.push([x - w / 2, y - h / 2 + (j / m) * h], [x + w / 2, y - h / 2 + (j / m) * h]);
  return [0, 1, 2].map((k) => fuse(`nyBulbs|${key}|${k}`, () => spots.filter((_, i) => i % 3 === k).map(([bx, by]) => ball(0.0032, neon('#fff2b0', 1), mm(bx), mm(by), z, FLAT, 4, 3))));
}

/**
 * A Broadway theatre, its front toward +z: a facade (cream stone or red brick by seed) with tall
 * arched windows, a cornice; the blade sign standing out from the corner, edged with bulbs, its
 * picture by seed (masks, a lion, a white mask); the marquee over the doors with bulbs chasing
 * round its edges and lit show panels, posters beside the doors, a doorman in red and three
 * theatregoers queueing. Footprint 0.3 x 0.22, about 0.3 tall.
 */
export function nyTheatre({ seed = 0 } = {}) {
  const g = group();
  const face = ['#f0dfbf', '#c8664a', '#e8cfc0'][seed % 3];
  const shade = ['#dcc59c', '#a24d38', '#cfae9c'][seed % 3];
  const H = 0.26 + (seed % 2) * 0.04;
  walled(g, { w: 0.3, d: 0.18, y: 0, h: H, color: face, dark: N.windowDeep, z: -0.02,
    front: [[0, 0.005, 0.1, 0.05, 0], ...[-0.09, 0, 0.09].map((x) => [x, 0.12, 0.04, 0.07, 1]), ...[-0.09, 0, 0.09].map((x) => [x, H - 0.06, 0.03, 0.02, 0])],
    side: openings(0.164, 3, 2, { y: 0.12, pitch: 0.07, wide: 0.02, tall: 0.035, kinds: [1, 0] }) });
  g.add(blk(0.31, 0.012, 0.19, shade, 0, H, -0.02), blk(0.316, 0.008, 0.196, face, 0, H + 0.012, -0.02));
  g.add(blk(0.31, 0.01, 0.19, shade, 0, 0.1, -0.02));
  for (const x of [-0.09, 0, 0.09]) g.add(box(0.044, 0.004, 0.008, shade, x, 0.12, 0.072, FLAT));
  // A gable over the middle of the roofline with a round window, gilt urns at its feet.
  g.add(P(pierced(0.14, 0.006, 0.012, [[0, 0.016, 0.022, 0, 2]], [[0.07, 0.006], [0, 0.05], [-0.07, 0.006]]), face, 0, H + 0.02, 0.058));
  g.add(P(G.cyl(0.0105, 0.0105, 0.004, 12), glow('#ffe9a8', '#ffc24a', 0.7), 0, H + 0.047, 0.062, { r: [RIGHT, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) g.add(P(turned([[0.004, 0], [0.009, 0.006], [0.007, 0.016], [0.002, 0.02], [0, 0.022]], 6), gold(), sx * 0.075, H + 0.02, 0.064));
  // Two show banners hanging on the facade between the windows.
  for (const sx of [-1, 1]) {
    g.add(box(0.026, 0.1, 0.003, neon(showColourOf(seed), 0.45), sx * 0.045, 0.17, 0.073, FLAT));
    g.add(box(0.026, 0.012, 0.004, neon('#ffcb2e', 0.6), sx * 0.045, 0.2, 0.074, FLAT));
    g.add(box(0.03, 0.003, 0.006, N.iron, sx * 0.045, 0.221, 0.073, FLAT));
  }
  // The doors behind the marquee, the posters.
  g.add(box(0.096, 0.048, 0.003, glow('#ffd9a0', '#ffb04a', 0.6), 0, 0.03, 0.067, FLAT));
  for (const x of [-0.03, 0, 0.03]) g.add(box(0.003, 0.048, 0.004, N.iron, x, 0.03, 0.069, FLAT));
  const posterKinds = [['masks', 'heart'], ['lion', 'dancer'], ['mask', 'skyline']][seed % 3];
  [-1, 1].forEach((sx, i) => screen(g, [posterKinds[i]], 0.03, 0.05, sx * 0.09, 0.035, 0.074)[0]);
  // The marquee: a deep canopy, its lit front and sides, bulbs chasing round its foot.
  const M = 0.085;
  g.add(blk(0.24, 0.032, 0.07, '#2b2838', 0, M, 0.105));
  g.add(box(0.236, 0.024, 0.003, neon('#fff6dc', 0.7), 0, M + 0.016, 0.141, FLAT));
  const showColour = showColourOf(seed);
  for (let i = 0; i < 6; i++) g.add(box(0.026, 0.012, 0.003, neon(i % 2 ? showColour : '#ffcb2e', 0.8), mm(-0.09 + i * 0.036), M + 0.016, 0.143, FLAT));
  for (const sx of [-1, 1]) g.add(box(0.003, 0.024, 0.066, neon('#fff6dc', 0.6), sx * 0.121, M + 0.016, 0.105, FLAT));
  const chase = bulbSets(`marquee${seed}`, 0.24, 0.032, 0, M + 0.016, 0.142, 0.01);
  for (const c of chase) {
    c.position.set(0, 0, 0);
    g.add(c);
  }
  // The blade sign, standing out from the corner.
  const B = group(0.13, 0.13, 0.1);
  B.rotation.y = RIGHT;
  B.add(box(0.05, 0.17, 0.014, '#1c1a28', 0, 0.085, 0));
  const blade = ['masks', 'lion', 'mask'][seed % 3];
  for (const sz of [-1, 1]) {
    const p = picture(blade, 0.04, 0.06);
    p.position.set(0, 0.13, sz * 0.0085);
    if (sz < 0) p.rotation.y = Math.PI;
    B.add(p);
    for (let i = 0; i < 5; i++) B.add(box(0.03, 0.01, 0.003, neon(i % 2 ? '#ffcb2e' : showColour, 0.8), 0, mm(0.018 + i * 0.016), sz * 0.0085, FLAT));
  }
  const bladeBulbs = bulbSets(`blade${seed}`, 0.052, 0.172, 0, 0.085, 0.008, 0.012);
  for (const c of bladeBulbs) B.add(c);
  g.add(B);
  g.add(box(0.004, 0.004, 0.03, N.iron, 0.13, 0.29, 0.085, FLAT), box(0.004, 0.004, 0.03, N.iron, 0.13, 0.136, 0.085, FLAT));
  // The doorman and the queue.
  const doorman = group(-0.1, 0, 0.12);
  doorman.add(...personParts('#c2261f', { head: SKIN[2], hat: '#2b2838' }));
  doorman.add(box(0.044, 0.006, 0.02, '#ffcb2e', 0, 0.075, 0.0, FLAT));
  doorman.scale.setScalar(0.55);
  g.add(doorman);
  const queue = [['#7a5cd0', SKIN[0]], ['#2fb8a8', SKIN[1]], ['#ffb84d', SKIN[2]]].map(([c, h], i) => {
    const q = group(0.02 + i * 0.035, 0, 0.13 + i * 0.012);
    q.add(...personParts(c, { head: h }));
    q.scale.setScalar(0.52);
    q.rotation.y = -RIGHT * 0.8;
    g.add(q);
    return q;
  });
  queue[1].add(box(0.044, 0.004, 0.012, '#fffaf0', 0.02, 0.1, 0.02, FLAT));
  g.userData.tick = (env, ph = 0) => {
    const k = Math.floor((env.t + ph) * 7) % 3;
    chase.forEach((c, i) => (c.visible = i !== k));
    bladeBulbs.forEach((c, i) => (c.visible = i !== (k + 1) % 3));
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the red steps and the performers

/**
 * The red steps: a broad glowing red staircase rising toward -z over the ticket booth, its glass
 * back wall lit, with people sitting all over it looking out (+z), a couple taking a picture of
 * themselves at the top, and the rails along the sides. Footprint 0.24 x 0.2, the top at 0.11.
 */
export function nyRedSteps() {
  const g = group();
  const n = 8;
  const W = 0.22;
  for (let i = 0; i < n; i++) {
    const z = 0.08 - i * 0.02;
    const h = 0.014 * (i + 1);
    g.add(blk(W, h - 0.003, 0.02, glow('#ff3b30', '#ff1a10', 0.35), 0, 0, z));
    g.add(blk(W, 0.003, 0.02, glow('#ff6a5a', '#ff2a1a', 0.6), 0, h - 0.003, z));
  }
  g.add(box(W - 0.02, 0.09, 0.004, glow('#bfe6ff', '#7fb8ff', 0.4), 0, 0.05, -0.075, FLAT));
  for (const x of [-0.06, 0, 0.06]) g.add(box(0.004, 0.09, 0.006, '#c9d3e6', x, 0.05, -0.077, FLAT));
  for (const sx of [-1, 1]) g.add(beam([sx * (W / 2 + 0.003), 0.04, 0.09], [sx * (W / 2 + 0.003), 0.15, -0.07], 0.004, '#c9d3e6', FLAT));
  // The sitters: one figure of many people, on the steps.
  const coats = ['#2f5fd0', '#ffcb2e', '#2fb8a8', '#7a5cd0', '#ff8fb0', '#3fa85a', '#ffb84d', '#fffaf0'];
  g.add(fuse('nyStepSitters', () => {
    const parts = [];
    [[1, -0.07], [1, 0.05], [2, -0.02], [3, 0.08], [3, -0.06], [4, 0.01], [5, -0.08], [5, 0.06], [6, -0.02]].forEach(([i, x], j) => {
      const y = 0.014 * (i + 1);
      const z = 0.08 - i * 0.02;
      parts.push(...personParts(coats[j % coats.length], { head: SKIN[j % 3] }).map((m) => {
        m.scale.setScalar(0.5);
        m.position.set(x, y - 0.012 + m.position.y * 0.5, z + 0.004);
        return m;
      }));
    });
    return parts;
  }));
  // The couple at the top with a phone held up.
  const top = 0.014 * n;
  for (const [x, c] of [[0.05, '#e2443a'], [0.075, '#fffaf0']]) {
    const p = group(x, top, -0.06);
    p.add(...personParts(c, { head: SKIN[x > 0.06 ? 0 : 1] }));
    p.scale.setScalar(0.55);
    g.add(p);
  }
  g.add(beam([0.06, top + 0.05, -0.055], [0.06, top + 0.085, -0.03], 0.003, '#c9d3e6', FLAT), box(0.012, 0.018, 0.003, '#1c1a28', 0.06, top + 0.09, -0.025, FLAT));
  return g;
}

/**
 * A street cowboy who plays guitar in Times Square: white hat, boots, a guitar he strums, an open
 * case at his feet with tips in it, and a tourist taking his picture. About 0.12 tall.
 */
export function nyCowboy({ seed = 0 } = {}) {
  const g = group();
  g.add(fuse('nyCowboyMan', () => [
    blk(0.012, 0.03, 0.016, '#8a5533', -0.009, 0, 0.002), blk(0.012, 0.03, 0.016, '#8a5533', 0.009, 0, 0.002),
    blk(0.01, 0.02, 0.01, SKIN[0], -0.009, 0.03, 0), blk(0.01, 0.02, 0.01, SKIN[0], 0.009, 0.03, 0),
    blk(0.03, 0.014, 0.018, '#fffaf0', 0, 0.048, 0),
    blk(0.032, 0.04, 0.02, SKIN[0], 0, 0.062, 0),
    ball(0.016, SKIN[0], 0, 0.118, 0),
    cyl(0.03, 0.03, 0.004, 10, '#fffaf0', 0, 0.128, 0), cyl(0.012, 0.014, 0.016, 8, '#fffaf0', 0, 0.13, 0),
    P(G.sph(1, 8, 5), '#c98d5a', 0.0, 0.07, 0.016, { s: [0.022, 0.018, 0.008], r: [0, 0, 0.5] }),
    ball(0.005, N.night, 0.002, 0.072, 0.024, FLAT),
    box(0.006, 0.05, 0.004, '#5a3a28', 0.03, 0.09, 0.016, { r: [0, 0, -0.9], noCast: true }),
    box(0.05, 0.004, 0.02, '#2b2838', 0.0, 0.002, 0.05), box(0.046, 0.002, 0.016, '#c2261f', 0.0, 0.004, 0.05, FLAT),
    ball(0.004, '#ffcb47', -0.01, 0.006, 0.05, FLAT), ball(0.004, '#3fa85a', 0.008, 0.006, 0.048, FLAT),
  ]));
  const arm = live(group(-0.018, 0.09, 0.004));
  arm.add(box(0.008, 0.032, 0.008, SKIN[0], 0, -0.016, 0, FLAT));
  g.add(arm);
  const tourist = group(0.02, 0, 0.17);
  tourist.add(...personParts(seed % 2 ? '#ffb84d' : '#2fb8a8', { head: SKIN[1], hat: '#ffe27a' }));
  tourist.add(box(0.022, 0.016, 0.012, N.black, 0, 0.1, -0.03, FLAT));
  tourist.scale.setScalar(0.6);
  tourist.rotation.y = Math.PI;
  g.add(tourist);
  g.userData.tick = (env, ph = 0) => {
    arm.rotation.x = -0.9 + Math.sin(env.t * 14 + ph) * 0.25;
    arm.rotation.z = -0.6;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A break-dance crew on a cardboard square: one spins on his head, legs in a V; one holds a
 * freeze on one hand; a boombox; and a ring of five onlookers, two of them clapping. Footprint
 * about 0.3 across.
 */
export function nyBreakers({ seed = 0 } = {}) {
  const g = group();
  g.add(blk(0.12, 0.003, 0.12, '#c99a5e', 0, 0, 0));
  for (let i = 0; i < 4; i++) g.add(box(0.12, 0.001, 0.002, '#a8794a', 0, 0.0035, mm(-0.045 + i * 0.03), FLAT));
  g.add(blk(0.04, 0.022, 0.016, '#2b2838', 0.09, 0, -0.05), dot(0.006, '#9aa8c4', 0.08, 0.011, -0.041), dot(0.006, '#9aa8c4', 0.1, 0.011, -0.041), box(0.024, 0.003, 0.003, '#c9d3e6', 0.09, 0.026, -0.05, FLAT));
  // The spinner: upside down on his head, legs in a V, a cap on.
  const spin = live(group(0, 0.003, 0));
  spin.add(fuse('nyHeadSpinner', () => [
    P(G.dome(0.012, 8, 3), '#e2443a', 0, 0.012, 0, { r: [Math.PI, 0, 0] }),
    ball(0.013, SKIN[2], 0, 0.016, 0),
    cyl(0.018, 0.014, 0.045, 6, '#ffcb2e', 0, 0.026, 0),
    beam([0, 0.07, 0], [-0.03, 0.115, 0], 0.01, '#2f5fd0'),
    beam([0, 0.07, 0], [0.03, 0.115, 0], 0.01, '#2f5fd0'),
    blk(0.012, 0.008, 0.016, N.white, -0.031, 0.114, 0.002),
    blk(0.012, 0.008, 0.016, N.white, 0.031, 0.114, 0.002),
    beam([0.012, 0.05, 0], [0.026, 0.02, 0.0], 0.007, '#ffcb2e'),
    beam([-0.012, 0.05, 0], [-0.026, 0.02, 0.0], 0.007, '#ffcb2e'),
  ]));
  g.add(spin);
  // The freeze, on one hand.
  const freeze = group(-0.035, 0.003, 0.03);
  freeze.add(beam([0, 0, 0], [0.0, 0.03, 0], 0.007, SKIN[0]), egg(0.016, 0.03, 0.012, '#7a3cff', 0.012, 0.04, 0, { r: [0, 0, -1.1] }), ball(0.012, SKIN[0], -0.012, 0.03, 0.0), beam([0.03, 0.05, 0], [0.065, 0.075, 0], 0.008, '#2b2838'), beam([0.03, 0.05, 0], [0.06, 0.04, 0.02], 0.008, '#2b2838'));
  g.add(freeze);
  // The ring of onlookers.
  const clap = [];
  [['#ff8fb0', 0.6], ['#3fa85a', 1.6], ['#fffaf0', 2.6], ['#ffb84d', 3.6], ['#4f7fe0', 4.6]].forEach(([c, a], i) => {
    const p = group(Math.sin(a + seed) * 0.13, 0, Math.cos(a + seed) * 0.13);
    p.add(...personParts(c, { head: SKIN[i % 3] }));
    p.scale.setScalar(0.6);
    p.rotation.y = a + seed + Math.PI;
    g.add(p);
    if (i % 2 === 0) {
      const hands = live(group(0, 0.1, 0.03));
      hands.add(box(0.03, 0.01, 0.01, c, 0, 0, 0, FLAT));
      p.add(hands);
      clap.push(hands);
    }
  });
  g.userData.tick = (env, ph = 0) => {
    spin.rotation.y = env.t * 8 + ph;
    clap.forEach((h, i) => (h.scale.x = 0.6 + Math.abs(Math.sin(env.t * 6 + i)) * 0.5));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A living statue: a performer painted green as Liberty on an upturned crate, crown, tablet and
 * a torch with a real flame; every few seconds she breaks the pose to wave at a child who drops
 * a coin in her bucket. About 0.17 tall.
 */
export function nyLibertyMime() {
  const g = group();
  const GR = '#6fc7a8';
  g.add(blk(0.05, 0.03, 0.04, '#b9794a', 0, 0, 0), box(0.052, 0.003, 0.003, '#8a5533', 0, 0.015, 0.0205, FLAT));
  g.add(fuse('nyMimeBody', () => [
    P(G.cone(0.024, 0.09, 7), GR, 0, 0.075, 0),
    cyl(0.012, 0.016, 0.03, 6, GR, 0, 0.08, 0),
    ball(0.013, GR, 0, 0.122, 0),
    ...[0, 1, 2, 3, 4].map((i) => P(G.cone(0.003, 0.014, 3), GR, mm((i - 2) * 0.006), 0.138, -0.002 + Math.abs(i - 2) * 0.002, { r: [0, 0, (i - 2) * -0.35], noCast: true })),
    box(0.016, 0.022, 0.005, GR, -0.016, 0.09, 0.014, { r: [0, 0, 0.3] }),
  ]));
  const arm = live(group(0.012, 0.106, 0));
  arm.add(box(0.008, 0.05, 0.008, GR, 0, 0.025, 0, FLAT), cyl(0.004, 0.003, 0.016, 5, GR, 0, 0.054, 0), P(G.cone(0.006, 0.014, 5), glow('#ffd23f', '#ff8a00', 1), 0, 0.07, 0, FLAT));
  g.add(arm);
  g.add(cyl(0.012, 0.01, 0.016, 8, '#c9d3e6', 0.04, 0, 0.03));
  const kid = group(0.07, 0, 0.07);
  kid.add(...personParts('#ffcb2e', { head: SKIN[1] }));
  kid.scale.setScalar(0.42);
  kid.rotation.y = -2.4;
  g.add(kid);
  g.userData.tick = (env, ph = 0) => {
    const k = (env.t + ph) % 7;
    const wave = hump(k, 5, 6.6);
    arm.rotation.z = -0.2 - wave * 1.4 + (wave > 0.5 ? Math.sin(env.t * 12) * 0.25 : 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the little scenes of B and L

/** Where the Bow Bridge stands on face B (panel coordinates), turned 90 so that it runs north. */
const BOW = { x: -0.48, z: -0.56, length: 0.44 };

/** A heart that floats up, glowing pink. */
const floatHeart = (c = '#ff5d8f') => ghost(live(P(heartGeo(), glow(c, c, 0.7), 0, 0, 0, { s: 0.03, noCast: true })));

/**
 * Central Park, the little scene (stand it at the face centre). A couple wait at the south foot
 * of the Bow Bridge. When the face is finished they stroll up onto the middle of the bridge; she
 * steps ahead and turns; he drops to one knee and holds up a little red box, which opens with a
 * glint of gold; she jumps for joy, hearts float up off the bridge, he rises and they hug. Then
 * they stand at the rail side by side looking out over the lake, and now and then another heart
 * drifts up.
 */
export function nyProposalScene() {
  const g = group();
  const S = 0.55;
  const him = person('#2f5fd0', { head: SKIN[1] });
  const her = person('#ff7fa8', { head: SKIN[0] });
  him.scale.setScalar(S);
  her.scale.setScalar(S);
  const hisArm = live(group(0.026, 0.09, 0));
  hisArm.add(box(0.008, 0.045, 0.008, '#2f5fd0', 0, -0.0225, 0, FLAT));
  const ringBox = live(group(0, -0.05, 0.004));
  ringBox.add(box(0.014, 0.01, 0.014, '#e2443a', 0, 0, 0, FLAT));
  const lid = live(group(0, 0.005, -0.007));
  lid.add(box(0.014, 0.004, 0.014, '#c2261f', 0, 0.002, 0.007, FLAT));
  ringBox.add(lid);
  const glint = live(P(G.ico(0.006, 0), glow('#fff6b0', '#ffd23f', 1.3), 0, 0.01, 0, FLAT));
  ringBox.add(glint);
  hisArm.add(ringBox);
  him.add(hisArm);
  const herArms = [-1, 1].map((sx) => {
    const a = live(group(sx * 0.026, 0.09, 0));
    a.add(box(0.008, 0.045, 0.008, '#ff7fa8', 0, -0.0225, 0, FLAT));
    her.add(a);
    return a;
  });
  // Her hair, a ponytail that swings.
  her.add(box(0.012, 0.03, 0.012, '#7a4a2a', 0, 0.115, -0.03, FLAT));
  g.add(ghost(him), ghost(her));
  const hearts = [0, 1, 2, 3, 4].map((i) => {
    const h = floatHeart(['#ff5d8f', '#ff8fb0', '#ff3f6f', '#ffb0c8', '#ff5d8f'][i]);
    h.visible = false;
    g.add(h);
    return h;
  });
  span(g, [[BOW.x - 0.1, 0.4, BOW.z - 0.3], [BOW.x + 0.1, 0.4, BOW.z + 0.36]]);
  const L = BOW.length;
  /** A point on the bridge: `along` its axis (south end negative), `side` across it. */
  const place = (o, along, side, lift = 0) => {
    const onDeck = Math.abs(along) <= L / 2 + 0.005;
    const y = onDeck ? bowDeck(Math.max(-L / 2, Math.min(L / 2, along)), L) : 0;
    o.position.set(BOW.x + side, y + lift, BOW.z - along);
  };
  // Facing: the bridge runs north (-z); heading 0 is +z (south).
  const NORTH = Math.PI;
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    let hA = -0.31;
    let hS = -0.016;
    let sA = -0.31;
    let sS = 0.016;
    let hFace = NORTH;
    let sFace = NORTH;
    let kneel = 0;
    let boxUp = 0;
    let open = 0;
    let jump = 0;
    let hug = 0;
    let armsUp = 0;
    let rail = 0;
    if (s < 0) {
      // waiting at the foot of the bridge, chatting
      hFace = -RIGHT;
      sFace = RIGHT;
      hS = -0.02;
      sS = 0.02;
      herArms[1].rotation.x = -0.3 - Math.max(0, Math.sin(t * 2 + ph)) * 0.6;
    } else {
      const walk = smooth(s / 3);
      hA = lerp(-0.31, -0.03, walk);
      sA = lerp(-0.31, -0.03, walk);
      if (s > 3) {
        // she steps ahead and turns round; he turns to her
        const k = smooth((s - 3) / 0.6);
        sA = lerp(-0.03, 0.032, k);
        sS = lerp(0.016, 0, k);
        hS = lerp(-0.016, 0, k);
        sFace = lerp(NORTH, 0, k);
      }
      kneel = smooth((s - 3.6) / 0.6) * (1 - smooth((s - 6.4) / 0.5));
      boxUp = kneel;
      open = smooth((s - 4.4) / 0.4) * (1 - smooth((s - 6.4) / 0.3));
      jump = s > 5.3 && s < 6.6 ? Math.abs(Math.sin((s - 5.3) * 7.2)) : 0;
      armsUp = hump(s, 5.2, 6.8);
      hug = smooth((s - 6.6) / 0.5) * (1 - smooth((s - 8.6) / 0.6));
      if (hug > 0) {
        hA = lerp(-0.03, -0.018, hug);
        sA = lerp(0.032, 0.018, hug);
      }
      // then side by side at the east rail, looking out over the lake
      rail = smooth((s - 8.6) / 0.8);
      if (rail > 0) {
        hA = -0.018;
        sA = 0.018;
        hS = lerp(0, 0.012, rail);
        sS = lerp(0, 0.012, rail);
        hFace = lerp(NORTH, -RIGHT * 0 + RIGHT * 1.0, rail);
        sFace = lerp(0, RIGHT, rail);
      }
    }
    place(him, hA, hS, 0);
    place(her, sA, sS, jump * 0.025);
    him.rotation.set(kneel * 0.25, hFace, 0);
    him.scale.set(S, S * (1 - kneel * 0.28), S);
    her.rotation.set(0, sFace, 0);
    hisArm.rotation.x = -(0.2 + boxUp * 1.25 + hug * 1.1);
    ringBox.visible = boxUp > 0.05;
    lid.rotation.x = -open * 1.8;
    glint.visible = open > 0.5;
    glint.rotation.y = t * 4;
    glint.scale.setScalar(0.6 + Math.abs(Math.sin(t * 6)) * 0.8);
    if (s >= 0) {
      herArms[0].rotation.x = -(0.2 + armsUp * 2.6 + hug * 1.1);
      herArms[1].rotation.x = -(0.2 + armsUp * 2.6 + hug * 1.1);
    } else {
      herArms[0].rotation.x = -0.2;
    }
    // The hearts: a burst at 5.4, then one now and then.
    hearts.forEach((h, i) => {
      let k = -1;
      if (s >= 5.4 && s < 9.6) k = (s - 5.4 - i * 0.35) / 3.2;
      else if (s >= 9.6) k = (((s - 9.6) % 7) - i * 1.4) / 3.2;
      h.visible = k > 0 && k < 1 && (s < 9.6 || i < 2);
      if (!h.visible) return;
      const deck = bowDeck(0, L);
      h.position.set(BOW.x + Math.sin(k * 5 + i * 2) * 0.03 + (i - 2) * 0.012, deck + 0.11 + k * 0.22, BOW.z + Math.cos(k * 4 + i) * 0.02);
      h.scale.setScalar(0.02 + easeOut(k * 2) * 0.02);
      h.rotation.y = Math.sin(t * 2 + i) * 0.5;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A firework shell: a fused ball of glowing sparks on a unit sphere, and the spark that climbs. */
function shell(key, colour) {
  const burstG = ghost(fuse(`nyShell|${key}`, () => {
    const parts = [];
    for (let i = 0; i < 22; i++) {
      const y = 1 - (2 * (i + 0.5)) / 22;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.4;
      parts.push(box(0.12, 0.12, 0.12, glow(i % 3 ? colour : '#fff6d0', i % 3 ? colour : '#ffe08a', 1.3), mm(Math.cos(a) * r), mm(y), mm(Math.sin(a) * r), FLAT));
    }
    return parts;
  }));
  const trail = ghost(live(ball(0.008, glow('#fff6d0', '#ffd23f', 1.3), 0, 0, 0, FLAT)));
  burstG.visible = false;
  trail.visible = false;
  return { burstG, trail };
}

/**
 * Times Square, the little scene (stand it at the face centre). The crowds stand on the plazas
 * north and south of the ball tower. The tower's own part: the ten lights of the countdown go
 * out one by one as the ball slides down (0 to 6 s). Here: as the ball lands the crowds go wild
 * and jump, fireworks burst over the tower one after another, and two clouds of confetti flutter
 * down over the plazas (they melt away before they reach anyone's head). Then the crowds cheer
 * now and then, and a firework goes up every few seconds.
 */
export function nyCountdownScene() {
  const g = group();
  const crowds = [
    { at: [-0.31, -0.64], rot: 0.58, n: 7, w: 0.28, rows: 2 },
    { at: [0.25, 0.5], rot: 0.58 + Math.PI, n: 6, w: 0.24, rows: 2 },
  ].map(({ at, rot, n, w, rows }) => {
    const c = crowdRows({ n, w, rows });
    c.group.position.set(at[0], 0, at[1]);
    c.group.rotation.y = rot;
    g.add(c.group);
    return c;
  });
  const shells = ['#ff4fd8', '#3fe0ff', '#ffe14d', '#5aff8a', '#ff6a3c'].map((c, i) => {
    const sh = shell(i, c);
    g.add(sh.burstG, sh.trail);
    return sh;
  });
  const spots = [[0.0, 1.32, -0.55], [-0.4, 1.2, -0.25], [0.2, 1.45, -0.2], [-0.25, 1.5, -0.7], [0.15, 1.25, 0.15]];
  const confetti = [[-0.3, -0.62], [0.24, 0.48]].map(([x, z], j) => {
    const c = ghost(fuse(`nyConfetti|${j}`, () => {
      const parts = [];
      const tints = ['#ff4f5a', '#ffd23f', '#3fd0ff', '#5aff8a', '#ff7fd0', '#ffffff'];
      for (let i = 0; i < 36; i++) parts.push(box(0.012, 0.002, 0.008, tints[i % tints.length], mm((dice(i + j * 50) - 0.5) * 0.36), mm(dice(i * 3.1 + j) * 0.25), mm((dice(i * 7.7 + j) - 0.5) * 0.3), { r: [i, i * 2.3, i * 0.7], noCast: true }));
      return parts;
    }));
    c.position.set(x, 0, z);
    c.visible = false;
    g.add(c);
    return c;
  });
  span(g, [[-1, 1.6, -1], [1, 1.6, 1]]);
  // When each shell goes up: a volley at the stroke, then one every few seconds.
  const LAUNCH = [5.6, 6.0, 6.5, 7.1, 7.8];
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // The crowds: still before the finish, wild at the stroke of six; crowdRows does the rest.
    for (const c of crowds) c.tick({ t, since: s < 0 ? -1 : Math.max(-1, s - 6) }, ph);
    shells.forEach(({ burstG, trail }, i) => {
      let u = -1;
      if (s >= LAUNCH[i] && s < LAUNCH[i] + 2.4) u = s - LAUNCH[i];
      else if (s >= 10) u = ((s - 10) % 12.5) - i * 2.5;
      const [x, y, z] = spots[i];
      const fx = TOWER.x + x;
      const fz = TOWER.z + z;
      trail.visible = u >= 0 && u < 0.8;
      if (trail.visible) trail.position.set(fx, lerp(0.8, y, easeOut(u / 0.8)), fz);
      burstG.visible = u >= 0.8 && u < 2.4;
      if (burstG.visible) {
        const k = (u - 0.8) / 1.6;
        burstG.position.set(fx, y - k * 0.06, fz);
        burstG.scale.setScalar(0.03 + easeOut(k) * 0.17);
        burstG.rotation.y = k;
      }
    });
    confetti.forEach((c, j) => {
      const k = s >= 6 ? (s - 6 - j * 0.4) / 5 : -1;
      c.visible = k > 0 && k < 1;
      if (!c.visible) return;
      c.position.y = lerp(0.95, 0.3, k);
      c.rotation.y = k * 3;
      c.scale.setScalar(1 - smooth((k - 0.8) / 0.2));
      c.rotation.x = Math.sin(t * 3 + j) * 0.08;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// @@END

/**
 * A bucket drummer on an upturned milk crate: three upturned buckets of different sizes between
 * and beside his knees, two sticks that really come down on them (left and right out of step), a
 * cap turned backward that nods to the beat, a cap on the ground with tips, a small girl dancing
 * and a dog that wags. Now and then he throws a stick up spinning and catches it; when the face is
 * finished he plays a fast roll, then throws. Footprint about 0.2 across.
 */
export function nyBucketDrummer({ seed = 0 } = {}) {
  const g = group();
  // The drums: upturned, so the narrow end (the bottom of the bucket) is on top.
  const drums = [
    { x: 0, z: 0.024, r0: 0.019, r1: 0.016, h: 0.03, c: '#ff7a1a', rim: '#e05e00' },
    { x: -0.044, z: 0.02, r0: 0.0155, r1: 0.0135, h: 0.026, c: '#f6f4ee', rim: '#d9d6cc' },
    { x: 0.047, z: 0.024, r0: 0.0145, r1: 0.0125, h: 0.022, c: '#3f7fe0', rim: '#2c5fb0' },
  ];
  g.add(fuse('nyBucketKit', () => {
    const parts = [];
    // The milk crate: blue, slatted, open at the bottom.
    parts.push(blk(0.042, 0.034, 0.036, '#2f6fd0', 0, 0, -0.032));
    for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) parts.push(box(0.001, 0.008, 0.024, '#173c80', sx * 0.0215, mm(0.01 + i * 0.013), -0.032, FLAT));
    for (let i = 0; i < 3; i++) parts.push(box(0.008, 0.008, 0.001, '#173c80', mm(-0.012 + i * 0.012), 0.016, -0.0135, FLAT));
    // The buckets, each with its rim (now at the ground), a band and two handle lugs.
    drums.forEach(({ x, z, r0, r1, h, c, rim }, i) => {
      const band = mm(r1 + (r0 - r1) * 0.38 + 0.0008);
      parts.push(cyl(r1, r0, h, 14, c, x, 0, z));
      parts.push(cyl(r0 + 0.0015, r0 + 0.0015, 0.004, 14, rim, x, 0, z));
      parts.push(cyl(band, band, 0.002, 14, rim, x, mm(h * 0.62), z, FLAT));
      for (const sx of [-1, 1]) parts.push(box(0.003, 0.005, 0.003, rim, x + sx * (r0 + 0.001), 0.007, z, FLAT));
      // A worn spot on the top where the sticks land.
      parts.push(cyl(mm(r1 * 0.55), mm(r1 * 0.55), 0.0006, 10, i === 1 ? '#c9c4b4' : '#ffffff', x, h, z, FLAT));
    });
    // The drummer: sneakers, jeans bent at the knee, a hoodie, upper arms.
    for (const sx of [-1, 1]) {
      parts.push(beam([sx * 0.01, 0.04, -0.03], [sx * 0.02, 0.039, 0.0], 0.009, '#3a5a8c'));
      parts.push(beam([sx * 0.02, 0.039, 0.0], [sx * 0.023, 0.006, 0.004], 0.008, '#3a5a8c'));
      parts.push(blk(0.01, 0.007, 0.018, '#fffaf0', sx * 0.023, 0, 0.007), box(0.0102, 0.002, 0.0182, '#e2443a', sx * 0.023, 0.0015, 0.007, FLAT));
      parts.push(beam([sx * 0.019, 0.07, -0.03], [sx * 0.022, 0.052, -0.012], 0.0075, '#e2683a'));
      parts.push(ball(0.0045, '#e2683a', sx * 0.022, 0.052, -0.012));
    }
    parts.push(blk(0.032, 0.036, 0.02, '#e2683a', 0, 0.036, -0.032, { r: [0.12, 0, 0] }));
    parts.push(P(G.dome(0.011, 8, 3), '#c4502a', 0, 0.071, -0.041, { s: [1, 0.6, 0.8], r: [-0.4, 0, 0] }));
    parts.push(box(0.003, 0.012, 0.001, '#fff1d6', -0.005, 0.062, -0.0205, FLAT), box(0.003, 0.012, 0.001, '#fff1d6', 0.005, 0.062, -0.0205, FLAT));
    // Spare sticks on the crate, and the cap on the ground with tips in it.
    parts.push(box(0.003, 0.003, 0.03, '#e8d3a8', 0.014, 0.0355, -0.046, { r: [0, 0.3, 0], noCast: true }), box(0.003, 0.003, 0.03, '#e8d3a8', 0.018, 0.0385, -0.044, { r: [0, 0.4, 0], noCast: true }));
    parts.push(P(G.dome(0.012, 9, 3), '#2b2838', 0.012, 0.0, 0.072, { r: [Math.PI, 0, 0], s: [1, 0.8, 1] }));
    parts.push(cyl(0.0125, 0.0125, 0.002, 10, '#1c1a28', 0.012, 0.0, 0.072), box(0.012, 0.002, 0.01, '#2b2838', 0.012, 0.001, 0.088, FLAT));
    parts.push(ball(0.003, '#ffcb47', 0.009, 0.0025, 0.07, FLAT), ball(0.003, '#c9d3e6', 0.016, 0.0025, 0.074, FLAT), box(0.009, 0.001, 0.005, '#7fbf6a', 0.012, 0.003, 0.068, { r: [0, 0.6, 0], noCast: true }));
    return parts;
  }));
  // The head nods to the beat: a cap on backward with its peak behind, red ear buds.
  const head = live(group(0, 0.08, -0.032));
  head.add(ball(0.014, SKIN[2], 0, 0.013, 0, undefined, 8, 6));
  head.add(P(G.dome(0.0145, 8, 3), '#ffcb2e', 0, 0.016, 0, { noCast: true }), box(0.018, 0.002, 0.012, '#ffcb2e', 0, 0.017, -0.017, FLAT));
  head.add(box(0.003, 0.005, 0.005, '#e2443a', -0.0148, 0.011, 0.002, FLAT), box(0.003, 0.005, 0.005, '#e2443a', 0.0148, 0.011, 0.002, FLAT));
  g.add(head);
  // The forearms with their sticks: each turns about its elbow.
  const FORE = 0.018;
  const REACH = 0.042;
  const sticks = () => [
    box(0.0028, 0.0028, REACH - FORE, '#e8d3a8', 0, 0, (FORE + REACH) / 2, FLAT),
    ball(0.0022, '#f4e6c4', 0, 0, REACH - 0.001, FLAT),
  ];
  const arms = [-1, 1].map((sx) => {
    const a = live(group(sx * 0.022, 0.052, -0.012));
    a.rotation.order = 'YXZ';
    const held = group();
    held.add(...sticks());
    a.add(box(0.0065, 0.0065, FORE, '#e2683a', 0, 0, FORE / 2, FLAT), ball(0.0045, SKIN[2], 0, 0, FORE), held);
    a.userData.held = held;
    g.add(a);
    return a;
  });
  // The stick he throws: a copy that flies while the held one hides. Its origin is the hand.
  const flying = ghost(live(group()));
  flying.rotation.order = 'YXZ';
  flying.add(...sticks().map((m) => (m.position.z -= FORE, m)));
  flying.visible = false;
  g.add(flying);
  // Where each stick lands on each drum: the arm turned so the tip just meets the top.
  const aimAt = (sx, d) => {
    const { x, z, h } = drums[d];
    const ex = sx * 0.022;
    const dy = h + 0.0022 - 0.052;
    const want = Math.sqrt(REACH * REACH - dy * dy);
    return { yaw: Math.atan2(x - ex, z + 0.012), pitch: Math.atan2(-dy, want) };
  };
  const pattern = [[0, 1, 0, 0, 1, 0, 1, 1], [0, 2, 0, 2, 2, 0, 0, 2]].map((list, k) => list.map((d) => aimAt(k ? 1 : -1, d)));
  // The rings of sound over the big bucket.
  const rings = [0, 1].map(() => {
    const ring = ghost(live(P(G.tor(0.012, 0.0016, 4, 18), glow('#fff3b0', '#ffd23f', 0.8), 0, 0, 0.024, { r: [RIGHT, 0, 0], noCast: true })));
    g.add(ring);
    return ring;
  });
  // The girl who dances, and the dog.
  const girl = live(group(0.075, 0, 0.1));
  girl.add(...personParts('#ff8fb0', { head: SKIN[1] }), egg(0.034, 0.012, 0.034, '#ff6fa0', 0, 0.03, 0));
  const hands = live(group(0, 0.085, 0));
  hands.add(beam([-0.02, 0, 0], [-0.04, 0.04, 0], 0.012, SKIN[1]), beam([0.02, 0, 0], [0.04, 0.04, 0], 0.012, SKIN[1]));
  girl.add(hands);
  girl.scale.setScalar(0.42);
  g.add(girl);
  const dog = group(-0.075, 0, 0.085);
  dog.rotation.y = 0.5;
  dog.add(fuse('nyDrumDog', () => [
    egg(0.011, 0.013, 0.015, '#c98d5a', 0, 0.014, -0.004),
    ball(0.009, '#c98d5a', 0, 0.03, 0.006),
    egg(0.005, 0.004, 0.006, '#e8c39a', 0, 0.028, 0.014),
    ball(0.002, N.black, 0, 0.029, 0.02, FLAT),
    egg(0.003, 0.006, 0.002, '#8a5533', -0.006, 0.036, 0.004, { r: [0, 0, 0.4] }),
    egg(0.003, 0.006, 0.002, '#8a5533', 0.006, 0.036, 0.004, { r: [0, 0, -0.4] }),
    box(0.004, 0.012, 0.004, '#c98d5a', -0.005, 0.006, 0.008), box(0.004, 0.012, 0.004, '#c98d5a', 0.005, 0.006, 0.008),
    egg(0.005, 0.003, 0.008, '#c98d5a', -0.008, 0.003, -0.012), egg(0.005, 0.003, 0.008, '#c98d5a', 0.008, 0.003, -0.012),
    box(0.016, 0.003, 0.004, '#e2443a', 0, 0.024, 0.004, FLAT),
  ]));
  const tail = live(group(0, 0.012, -0.018));
  tail.add(box(0.003, 0.003, 0.012, '#8a5533', 0, 0.003, -0.005, { r: [0.6, 0, 0], noCast: true }));
  dog.add(tail);
  g.add(dog);
  const TOSS = 1.3;
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t + ph * 3 + seed;
    const roll = s >= 0 && s < 3;
    // The throw: three seconds after the finish, and every nine seconds.
    let u = -1;
    if (s >= 3 && s < 3 + TOSS) u = (s - 3) / TOSS;
    else if (s < 0 || s >= 3 + TOSS + 2) {
      const k = (t % 9) / TOSS;
      if (k < 1) u = k;
    }
    const rate = roll ? 7 : 3.2;
    flying.visible = false;
    arms.forEach((a, k) => {
      const list = pattern[k];
      a.userData.held.visible = true;
      if (k === 1 && u >= 0) {
        // The right arm comes up and waits for the stick.
        const up = smooth(Math.min(1, u * 6, (1 - u) * 6));
        const rest = list[0];
        a.rotation.set(lerp(rest.pitch, -0.55, up), lerp(rest.yaw, 0.15, up), 0, 'YXZ');
        const p = a.rotation.x;
        const y = a.rotation.y;
        const air = u > 0.12 && u < 0.88;
        a.userData.held.visible = !air;
        flying.visible = air;
        if (air) {
          const w = (u - 0.12) / 0.76;
          flying.position.set(0.022 + FORE * Math.sin(y) * Math.cos(p), 0.052 - FORE * Math.sin(p) + 0.1 * 4 * w * (1 - w), -0.012 + FORE * Math.cos(y) * Math.cos(p));
          flying.rotation.set(p - w * TAU * 2, y, 0, 'YXZ');
        }
        return;
      }
      const b = t * rate + k * 0.5;
      const n = Math.floor(b);
      const f = b - n;
      const from = list[n % list.length];
      const to = list[(n + 1) % list.length];
      const m = smooth(f);
      a.rotation.set(lerp(from.pitch, to.pitch, m) - (roll ? 0.3 : 0.6) * Math.sin(Math.PI * f), lerp(from.yaw, to.yaw, m), 0, 'YXZ');
    });
    const nod = Math.abs(Math.sin(t * rate * Math.PI * 0.5));
    head.position.y = 0.08 - 0.003 * nod;
    head.rotation.x = 0.12 * nod;
    head.rotation.y = 0.15 * Math.sin(t * 0.7);
    rings.forEach((ring, i) => {
      const v = (t * (roll ? 1.6 : 0.8) + i * 0.5) % 1;
      ring.position.y = 0.068 + v * 0.03;
      ring.scale.setScalar(0.6 + v * 1.6);
      ring.visible = v < 0.85;
    });
    girl.position.y = 0.006 * Math.abs(Math.sin(t * 5.2));
    girl.rotation.y = Math.PI + 0.6 * Math.sin(t * 2.1) - 0.5;
    hands.rotation.z = 0.5 * Math.sin(t * 5.2);
    tail.rotation.y = 0.7 * Math.sin(t * 14);
  };
  g.userData.tick(STILL, 0);
  return g;
}
