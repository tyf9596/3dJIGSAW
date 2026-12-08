// New York, faces R (The Brooklyn Bridge, with the hero's home), F (Liberty & the Harbor) and D (The
// Jigsaw Table, the hero's own desk). Kinds start with nz. Props are built the way docs/modelling.md
// says; docs/newyork.md is the plan and tools/city/newyork_faces/nz.py places them.
//
// Conventions: a prop stands on y = 0 with its origin at the middle of its footprint, its front to
// +z. A bridge runs along X with its roadway meeting the road at bank level at both ends (the
// river's surface is 0.076 below). Kinds marked `.level = 'water'` stand on the water's surface.
// The little scenes are written in their face's own coordinates (placed at the face centre).
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, archWall, turned, bar, polySlab, slab, roundedRect, ridgeRoof } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, cycle, lerp, along,
  flight, STILL, dice,
} from '../act.js';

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
const spike = (r, h, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), 4), c, x, y + h / 2, z, { r: [0, Math.PI / 4, 0], ...o });

/** The river's surface under a prop or scene that stands on land. */
const WY = -0.076;

/** New York's colours on these faces. */
const N = {
  granite: '#ecd9b2', graniteShade: '#d2bb92', graniteDark: '#a88f68',
  steel: '#5d6480', steelDark: '#40465e', road: '#b9b1c9', plank: '#d9a066', plankDark: '#b9824e',
  brick: '#c9573f', brickDark: '#a3402f', brickWarm: '#d9744c', brickOchre: '#d99a5b',
  brown: '#93604a', brownShade: '#7a4c3a', brownDark: '#5c372a', trim: '#f6ead2',
  copper: '#6fd0b0', copperShade: '#52b596', copperDark: '#348f76',
  window: '#3b4f7c', night: '#2b2838', white: '#fffaf0', black: '#26252e', slate: '#5f6886', slateDark: '#4a5370',
  red: '#e2483d', redDark: '#b8322b', yellow: '#ffcb2f', orange: '#ff8a2a', green: '#3fae6a', greenDark: '#2b8a55',
  navy: '#2c3f86', cream: '#fff1d6', ginger: '#f0913a', gingerDark: '#c96a22',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const warm = () => glow('#ffd98a', '#ffb347', 0.55);
const glassClear = () => mat('#d8f3ff', { transparent: true, opacity: 0.26, depthWrite: false });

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

/**
 * A wall front in XY with openings: `w` wide about x = 0, from y = 0 up to `h`, `depth` thick
 * toward +z. Holes are [x, y, width, height, kind]: 0 square, 1 round arch, 2 round (y its lowest
 * point), 3 pointed (gothic).
 */
function holed(w, h, depth, holes = [], crown = null, arc = 5) {
  return geo(`nzHoled|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h);
    if (crown) for (const [x, y] of crown) s.lineTo(x, y);
    s.lineTo(-w / 2, h);
    s.closePath();
    for (const [x, y, wide, tall, kind] of holes) {
      const r = wide / 2;
      const p = new THREE.Path();
      if (kind === 2) {
        const n = arc * 2;
        p.moveTo(x + r, y + r);
        for (let i = 1; i < n; i++) {
          const a = (i / n) * TAU;
          p.lineTo(x + Math.cos(a) * r, y + r + Math.sin(a) * r);
        }
      } else {
        p.moveTo(x - r, y);
        p.lineTo(x - r, y + tall);
        if (kind === 1) {
          for (let i = 1; i < arc; i++) {
            const a = Math.PI * (1 - i / arc);
            p.lineTo(x + Math.cos(a) * r, y + tall + Math.sin(a) * r);
          }
        } else if (kind === 3) {
          p.lineTo(x - r * 0.62, y + tall + r * 1.1);
          p.lineTo(x, y + tall + r * 1.75);
          p.lineTo(x + r * 0.62, y + tall + r * 1.1);
        }
        p.lineTo(x + r, y + tall);
        p.lineTo(x + r, y);
      }
      p.closePath();
      s.holes.push(p);
    }
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 });
  });
}

/**
 * A solid swept along X: `section` is a convex outline of [z, y] points, set down at every x of
 * `xs` and raised there by ys[i]. Decks, rails and chords that follow the rise of a bridge.
 */
function sweepX(key, section, xs, ys) {
  return geo(`nzSweep|${key}`, () => {
    const pos = [];
    const m = section.length;
    const cz = section.reduce((s, p) => s + p[0], 0) / m;
    const cy = section.reduce((s, p) => s + p[1], 0) / m;
    const pt = (i, j) => new THREE.Vector3(xs[i], section[j][1] + ys[i], section[j][0]);
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const tri = (a, b, c, out) => {
      e1.subVectors(b, a);
      e2.subVectors(c, a);
      const n = e1.cross(e2);
      if (n.dot(out) < 0) pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
      else pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    };
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        const out = new THREE.Vector3(0, (section[j][1] + section[k][1]) / 2 - cy, (section[j][0] + section[k][0]) / 2 - cz);
        tri(pt(i, j), pt(i, k), pt(i + 1, k), out);
        tri(pt(i, j), pt(i + 1, k), pt(i + 1, j), out);
      }
    }
    for (const [i, sx] of [[0, -1], [xs.length - 1, 1]]) {
      for (let j = 1; j < m - 1; j++) tri(pt(i, 0), pt(i, j), pt(i, j + 1), new THREE.Vector3(sx, 0, 0));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

const rectSection = (z0, z1, y0, y1) => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];

/** A peg person scaled by k, as parts, standing at x, y, z. */
function folkParts(body, k, x, y, z, { head = SKIN[0], hat = null } = {}) {
  return personParts(body, { head, hat }).map((m) => {
    m.position.set(x + m.position.x * k, y + m.position.y * k, z + m.position.z * k);
    m.scale.multiplyScalar(k);
    return m;
  });
}

/** A starred and striped flag `w` by `h` on its hoist at the origin, flying toward +x: one figure. */
function starFlag(w, h, key = 'nzFlag') {
  return fuse(`${key}|${w}|${h}`, () => {
    const parts = [];
    const n = 7;
    for (let i = 0; i < n; i++) parts.push(box(w, h / n, 0.003, i % 2 ? N.white : N.red, w / 2, h / 2 - (i + 0.5) * (h / n), 0, FLAT));
    parts.push(box(w * 0.42, h * 0.56, 0.0045, N.navy, w * 0.21, h / 2 - h * 0.28, 0, FLAT));
    for (let i = 0; i < 6; i++) parts.push(box(w * 0.05, w * 0.05, 0.006, N.white, w * (0.07 + (i % 3) * 0.13), h / 2 - h * (0.12 + Math.floor(i / 3) * 0.26), 0, FLAT));
    return parts;
  });
}

/** A gull standing, beak toward +x turned by ry, as parts at x, y, z. */
function gullParts(x, y, z, ry = 0) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const at = (dx) => [x + dx * c, z - dx * s];
  const [hx, hz] = at(0.016);
  const [kx, kz] = at(0.03);
  const [tx, tz] = at(-0.018);
  return [
    P(G.sph(1, 6, 4), N.white, x, y + 0.02, z, { s: [0.018, 0.013, 0.012], r: [0, ry, 0] }),
    P(G.box(0.03, 0.006, 0.022), '#9aa3b8', tx, y + 0.024, tz, { r: [0, ry, 0], noCast: true }),
    ball(0.009, N.white, hx, y + 0.032, hz, FLAT),
    P(G.box(0.012, 0.004, 0.004), '#ffb020', kx, y + 0.031, kz, { r: [0, ry, 0], noCast: true }),
    P(G.box(0.003, 0.012, 0.003), '#ff9a3c', x, y + 0.006, z, FLAT),
  ];
}

// ================================================================ R: the Brooklyn Bridge

const BR = { HUMP: 0.07, TX: 0.235, AX: 0.47, H: 0.6, TOP: 0.644 };

/** A Gothic tower of the bridge at x: two pointed arches for the roadways, a door for the walk. */
function bridgeTower(x, dTop) {
  const T = group(x, 0, 0);
  const D = 0.09;
  const W = 0.33;
  const { H } = BR;
  const holes = [
    [0.077, 0.02, 0.104, 0.3, 3], [-0.077, 0.02, 0.104, 0.3, 3],
    [0, mm(dTop - 0.004), 0.034, 0.05, 3],
    [0.077, 0.468, 0.03, 0.036, 3], [-0.077, 0.468, 0.03, 0.036, 3],
  ];
  T.add(P(holed(W, H, D, holes), N.granite, -D / 2, 0, 0, { r: [0, RIGHT, 0] }));
  // The foot in the river, the plinth, the string course, the cornice and the cap.
  T.add(blk(D + 0.04, 0.1, W + 0.04, N.graniteShade, 0, -0.1, 0));
  T.add(blk(D + 0.046, 0.008, W + 0.046, N.graniteDark, 0, -0.06, 0, FLAT));
  T.add(blk(D + 0.016, 0.02, W + 0.016, N.graniteShade, 0, 0, 0));
  T.add(blk(D + 0.008, 0.008, W + 0.008, N.graniteShade, 0, 0.428, 0, FLAT));
  T.add(blk(D + 0.006, 0.008, W + 0.006, N.graniteShade, 0, 0.3, 0, FLAT));
  T.add(blk(D + 0.018, 0.014, W + 0.018, N.graniteShade, 0, H, 0));
  T.add(blk(D + 0.006, 0.022, W + 0.004, N.granite, 0, H + 0.014, 0));
  T.add(blk(D - 0.01, 0.008, W - 0.02, N.graniteShade, 0, H + 0.036, 0, FLAT));
  // Saddles for the four cables.
  for (const z of [-0.122, -0.02, 0.02, 0.122]) T.add(blk(0.034, 0.01, 0.014, N.steelDark, 0, H + 0.036, z));
  // Tall pointed niches on the narrow ends, which is what the river sees.
  for (const s of [-1, 1]) {
    const end = group(0, 0, s * W / 2);
    end.rotation.y = s > 0 ? 0 : Math.PI;
    end.add(P(holed(D - 0.014, 0.4, 0.005, [[0, 0.06, 0.042, 0.25, 3], [0, 0.375, 0.02, 0.0, 2]]), N.granite, 0, 0.02, 0));
    end.add(box(0.042, 0.31, 0.003, N.graniteDark, 0, 0.215, 0.0012, FLAT));
    end.add(box(0.02, 0.02, 0.003, N.graniteDark, 0, 0.405, 0.0012, FLAT));
    T.add(end);
  }
  return T;
}

/** The anchorage at x: a granite gate the roadway passes through, the cables coming down into its top. */
function bridgeAnchorage(x) {
  const A = group(x, 0, 0);
  A.add(P(archWall(0.38, 0, 0.2, 0.13, [[0, 0.136, 0.035]]), N.granite, 0, 0, 0, { r: [0, RIGHT, 0] }));
  A.add(blk(0.15, 0.014, 0.4, N.graniteShade, 0, 0.196, 0));
  A.add(blk(0.136, 0.01, 0.386, N.granite, 0, 0.21, 0, FLAT));
  A.add(blk(0.142, 0.012, 0.392, N.graniteShade, 0, 0, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // A slot of a blind window on each pier, a lantern at each corner.
      A.add(box(0.004, 0.07, 0.02, N.graniteDark, sx * 0.0655, 0.1, sz * 0.163, FLAT));
      A.add(blk(0.012, 0.016, 0.012, N.steelDark, sx * 0.055, 0.22, sz * 0.17));
      A.add(blk(0.01, 0.014, 0.01, lit(), sx * 0.055, 0.236, sz * 0.17, FLAT));
      A.add(spike(0.008, 0.012, N.steelDark, sx * 0.055, 0.25, sz * 0.17, FLAT));
    }
  }
  for (const z of [-0.122, -0.02, 0.02, 0.122]) A.add(blk(0.04, 0.014, 0.02, N.steelDark, 0, 0.214, z));
  return A;
}

/**
 * The Brooklyn Bridge, along X: two granite towers with pointed arches, the fan of stays and the
 * four sagging cables, the raised wooden walk down the middle, an anchorage gate at each end. Its
 * deck rises gently from bank level at both ends to clear the boats in the middle. `west` and
 * `east` say how far from its middle the river's banks are: the roadway is filled solid over land.
 * Its lamps light one after another, west to east, when the face is finished.
 */
export function nzBrooklynBridge({ length = 1.24, west = 0.283, east = 0.278 } = {}) {
  const g = group();
  const HL = length / 2;
  const { HUMP, TX, AX, TOP } = BR;
  const top = (x) => 0.006 + (HUMP * (1 + Math.cos(Math.PI * Math.max(-1, Math.min(1, x / HL))))) / 2;
  const lift = (x) => 0.022 * smooth((HL - 0.03 - Math.abs(x)) / 0.1);
  const n = 24;
  const xs = Array.from({ length: n + 1 }, (_, i) => mm(-HL + (2 * HL * i) / n));
  const ys = xs.map(top);
  const key = `${length}`;
  // ---- the deck: the iron floor, two carriageways, the raised walk between them with its rails
  g.add(P(sweepX(`deck|${key}`, rectSection(-0.128, 0.128, -0.024, -0.003), xs, ys), N.steel));
  for (const s of [-1, 1]) {
    g.add(P(sweepX(`road|${key}|${s}`, rectSection(s > 0 ? 0.02 : -0.122, s > 0 ? 0.122 : -0.02, -0.004, 0.0015), xs, ys), N.road));
    g.add(P(sweepX(`kerb|${key}|${s}`, rectSection(s > 0 ? 0.122 : -0.129, s > 0 ? 0.129 : -0.122, -0.004, 0.005), xs, ys), N.graniteShade, 0, 0, 0, FLAT));
  }
  const ws = xs.map((x, i) => ys[i] + lift(x));
  g.add(P(sweepX(`walkBody|${key}`, rectSection(-0.014, 0.014, -0.02, -0.003), xs, ws), N.steelDark));
  g.add(P(sweepX(`walk|${key}`, rectSection(-0.0172, 0.0172, -0.003, 0.0012), xs, ws), N.plank));
  for (const s of [-1, 1]) g.add(P(sweepX(`walkRail|${key}|${s}`, rectSection(s * 0.0155 - 0.0007, s * 0.0155 + 0.0007, 0.001, 0.013), xs, ws), N.steelDark, 0, 0, 0, FLAT));
  // ---- the approaches over land are filled solid, with a moulding
  const land = [xs.filter((x) => x <= -west + 1e-6), xs.filter((x) => x >= east - 1e-6)];
  land.forEach((lx, k) => {
    if (lx.length < 2) return;
    const ly = lx.map(top);
    g.add(P(sweepX(`fill|${key}|${k}|${west}|${east}`, rectSection(-0.127, 0.127, -0.1, -0.02), lx, ly), N.granite));
    g.add(P(sweepX(`mould|${key}|${k}|${west}|${east}`, rectSection(-0.132, 0.132, -0.03, -0.022), lx, ly), N.graniteDark, 0, 0, 0, FLAT));
  });
  // ---- the stiffening trusses along both edges, between the anchorages
  const txs = xs.filter((x) => Math.abs(x) <= AX + 1e-6);
  for (const s of [-1, 1]) {
    g.add(P(sweepX(`chord|${key}|${s}`, rectSection(s * 0.124 - 0.003, s * 0.124 + 0.003, 0.026, 0.031), txs, txs.map(top)), N.steelDark, 0, 0, 0, FLAT));
    const step = 0.04;
    for (let x = -AX + 0.065; x < AX - 0.06; x += step) {
      if (Math.abs(Math.abs(x) - TX) < 0.055 || Math.abs(Math.abs(x + step) - TX) < 0.055) continue;
      const x1 = x + step;
      g.add(beam([x, top(x), s * 0.124], [x, top(x) + 0.028, s * 0.124], 0.003, N.steelDark, FLAT));
      const flip = Math.round(x / step) % 2 === 0;
      g.add(beam([x, top(x) + (flip ? 0 : 0.028), s * 0.124], [x1, top(x1) + (flip ? 0.028 : 0), s * 0.124], 0.0026, N.steelDark, FLAT));
    }
  }
  // ---- the towers and the anchorages
  for (const s of [-1, 1]) {
    g.add(bridgeTower(s * TX, top(s * TX)));
    g.add(bridgeAnchorage(s * AX));
  }
  // ---- the cables: sagging between the towers, falling to the anchorages; hangers and stays
  const ymid = top(0) + 0.045;
  const cableY = (x) => {
    const a = Math.abs(x);
    if (a <= TX) return ymid + (TOP - ymid) * (a / TX) ** 2;
    const k = (a - TX) / (AX - TX);
    return lerp(TOP, 0.214, k) - 0.03 * Math.sin(k * Math.PI);
  };
  for (const z of [-0.122, -0.02, 0.02, 0.122]) {
    const r = Math.abs(z) > 0.1 ? 0.0052 : 0.0042;
    const main = Array.from({ length: 13 }, (_, i) => {
      const x = -TX + (2 * TX * i) / 12;
      return [mm(x), mm(cableY(x)), z];
    });
    g.add(P(bar(main, r, { sides: 4, seg: 24 }), N.steelDark, 0, 0, 0, FLAT));
    for (const s of [-1, 1]) {
      const side = Array.from({ length: 6 }, (_, i) => {
        const x = s * (TX + ((AX - TX) * i) / 5);
        return [mm(x), mm(cableY(x)), z];
      });
      g.add(P(bar(side, r, { sides: 4, seg: 8 }), N.steelDark, 0, 0, 0, FLAT));
    }
    // The hangers, straight down to the deck (to the truss on the outside, the walk inside).
    for (let x = -AX + 0.035; Math.abs(z) > 0.1 && x < AX - 0.03; x += 0.034) {
      if (Math.abs(Math.abs(x) - TX) < 0.05) continue;
      const foot = Math.abs(z) > 0.1 ? top(x) + 0.03 : top(x) + 0.001;
      const head = cableY(x);
      if (head - foot < 0.012) continue;
      g.add(box(0.0022, head - foot, 0.0022, N.steel, mm(x), (head + foot) / 2, z, FLAT));
    }
    // The stays fanning out from each tower top, on the outer cables only.
    if (Math.abs(z) > 0.1) {
      for (const s of [-1, 1]) {
        for (const dir of [-1, 1]) {
          for (const d of [0.055, 0.095, 0.135, 0.175, 0.212]) {
            const x = s * TX + dir * d;
            g.add(beam([s * TX + dir * 0.02, TOP - 0.02, z], [x, top(x) + 0.03, z], 0.0022, N.steel, FLAT));
          }
        }
      }
    }
  }
  // ---- walkers on the walk, gulls on the west tower
  const wy = (x) => top(x) + lift(x) + 0.0012;
  g.add(...folkParts('#ff7a59', 0.5, -0.085, wy(-0.085), -0.006, { head: SKIN[1] }));
  g.add(...folkParts('#3aa3ff', 0.5, -0.065, wy(-0.065), 0.006));
  g.add(...folkParts('#ffd23f', 0.48, 0.115, wy(0.115), 0.004, { head: SKIN[2], hat: '#e2483d' }));
  g.add(...folkParts('#8a63d2', 0.5, 0.36, wy(0.36), -0.005, { head: SKIN[0] }));
  g.add(...gullParts(-TX - 0.02, BR.H + 0.058, 0.1, 0.4), ...gullParts(-TX + 0.015, BR.H + 0.058, -0.08, 2.6));
  // ---- the lamps of the walk: posts and dark globes; the lit globes come on in four sets
  const lampXs = [-0.42, -0.33, -0.15, -0.06, 0.06, 0.15, 0.33, 0.42];
  const lamps = [];
  lampXs.forEach((x, i) => {
    const z = (i % 2 ? 1 : -1) * 0.0115;
    const y = wy(x);
    g.add(cyl(0.0018, 0.0026, 0.052, 5, N.steelDark, x, y, z, FLAT));
    g.add(blk(0.012, 0.003, 0.012, N.steelDark, x, y + 0.052, z, FLAT));
    g.add(ball(0.0065, '#f3ead8', x, y + 0.06, z, FLAT));
  });
  for (let k = 0; k < 4; k++) {
    const set = ghost(fuse(`nzBridgeLamps|${key}|${k}`, () => lampXs.slice(k * 2, k * 2 + 2).flatMap((x, j) => {
      const i = k * 2 + j;
      const z = (i % 2 ? 1 : -1) * 0.0115;
      return [ball(0.0082, lit(), x, wy(x) + 0.06, z, FLAT), spike(0.007, 0.008, N.steelDark, x, wy(x) + 0.066, z, FLAT)];
    })));
    g.add(set);
    lamps.push(set);
  }
  // ---- a flag on each tower
  const flags = [-1, 1].map((s) => {
    g.add(cyl(0.0025, 0.003, 0.09, 5, N.steelDark, s * TX, BR.H + 0.044, 0, FLAT));
    const f = starFlag(0.06, 0.04);
    f.position.set(s * TX + 0.002, BR.H + 0.112, 0);
    g.add(f);
    return f;
  });
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    lamps.forEach((set, k) => {
      const at = 0.6 + k * 0.5;
      set.visible = s >= at;
    });
    flags.forEach((f, i) => {
      f.rotation.y = Math.sin(env.t * 2.3 + i * 1.7 + ph) * 0.3;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();

/** Moves finished parts (meshes laid out about their own origin) to x, y, z, turned ry and scaled k. */
function moveParts(parts, x, y, z, ry = 0, k = 1) {
  tmpE.set(0, ry, 0);
  const M = new THREE.Matrix4().compose(tmpV.set(x, y, z), tmpQ.setFromEuler(tmpE), tmpS.set(k, k, k));
  for (const m of parts) {
    m.updateMatrix();
    tmpM.multiplyMatrices(M, m.matrix);
    tmpM.decompose(m.position, m.quaternion, m.scale);
  }
  return parts;
}

/** A hull outline seen from above, bow toward -z: [x, z] points round it, `half` its half-beam. */
function hullOutline(half, len, k = 1) {
  const L = len / 2;
  const side = [[0, -L], [half * 0.55, -L * 0.88], [half * 0.9, -L * 0.62], [half, -L * 0.3], [half, L * 0.55], [half * 0.92, L * 0.82], [half * 0.7, L * 0.97]];
  const right = side.map(([x, z]) => [mm(x * k), mm(z * k)]);
  const left = side.slice(1).reverse().map(([x, z]) => [mm(-x * k), mm(z * k)]);
  return [...right, [0, mm(L * k)], ...left];
}

/** A sail hanging from its yard at y = 0, `w` across the head, `h` deep, bellied toward -z. */
function sailGeo(w, h, belly) {
  return geo(`nzSail|${w}|${h}|${belly}`, () => {
    const g = new THREE.BoxGeometry(w, h, 0.003, 4, 3, 1);
    g.translate(0, -h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const k = -y / h;
      p.setX(i, x * (1 + 0.16 * k));
      p.setZ(i, p.getZ(i) - belly * (1 - (2 * x / w) ** 2) * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)));
    }
    g.computeVertexNormals();
    return g;
  });
}

/**
 * A three-masted tall ship moored at the old seaport, bow north (-z): a black hull with a white
 * band of gun ports and a red boot-top, a bowsprit and a gilt figurehead, a deckhouse, the wheel
 * and a boat on davits. A gangway runs `bank` west to the quay. Stands on the water. When the face
 * is finished its square sails drop one after another and fill, and the pennant streams.
 */
export function nzTallShip({ bank = 0.09 } = {}) {
  const g = group();
  const HALF = 0.046;
  const LEN = 0.44;
  const DECK = 0.05;
  g.add(P(polySlab(hullOutline(HALF, LEN, 0.86), -0.03, 0.026), N.black));
  g.add(P(polySlab(hullOutline(HALF, LEN, 1.0), -0.006, 0.012), N.redDark));
  g.add(P(polySlab(hullOutline(HALF, LEN, 1.0), 0.006, DECK - 0.006), N.black));
  g.add(P(polySlab(hullOutline(HALF + 0.0015, LEN, 1.0), 0.024, 0.01), N.white, 0, 0, 0, FLAT));
  g.add(P(polySlab(hullOutline(HALF - 0.005, LEN - 0.012, 1.0), DECK, 0.002), N.plank, 0, 0, 0, FLAT));
  // Gun ports painted on the white band, a gilt line at the rail.
  for (let z = -0.12; z <= 0.13; z += 0.03) {
    for (const s of [-1, 1]) g.add(box(0.004, 0.007, 0.009, N.black, s * (HALF + 0.0016), 0.029, mm(z), FLAT));
  }
  g.add(P(polySlab(hullOutline(HALF + 0.0008, LEN, 1.0), DECK - 0.004, 0.003), gold(), 0, 0, 0, FLAT));
  // The forecastle and the poop: short raised decks at either end.
  g.add(P(polySlab([[-0.036, -0.15], [0.036, -0.15], [0.028, -0.18], [0, -0.205], [-0.028, -0.18]], DECK, 0.014), N.black));
  g.add(P(polySlab([[-0.03, -0.15], [0.03, -0.15], [0.022, -0.178], [0, -0.198], [-0.022, -0.178]], DECK + 0.014, 0.002), N.plank, 0, 0, 0, FLAT));
  g.add(blk(0.084, 0.016, 0.05, N.black, 0, DECK, 0.175));
  g.add(blk(0.074, 0.002, 0.044, N.plank, 0, DECK + 0.016, 0.175, FLAT));
  // Bowsprit, jib boom, figurehead.
  g.add(beam([0, DECK + 0.01, -0.2], [0, DECK + 0.048, -0.33], 0.008, N.brownDark));
  g.add(ball(0.009, gold(), 0, DECK - 0.012, -0.222, FLAT));
  g.add(P(G.cone(0.006, 0.02, 5), gold(), 0, DECK - 0.002, -0.232, { r: [-1.1, 0, 0], noCast: true }));
  // Deckhouse, skylight, wheel, bell, a boat on davits at either quarter, a cannon by the rail.
  g.add(blk(0.044, 0.024, 0.05, N.white, 0, DECK, 0.05));
  g.add(blk(0.05, 0.004, 0.056, N.plankDark, 0, DECK + 0.024, 0.05, FLAT));
  for (const s of [-1, 1]) g.add(box(0.003, 0.01, 0.034, N.window, s * 0.0225, DECK + 0.014, 0.05, FLAT));
  g.add(blk(0.024, 0.008, 0.02, N.plankDark, 0, DECK, -0.07));
  g.add(blk(0.026, 0.004, 0.022, glow('#bfe6f5', '#9fd6ef', 0.25), 0, DECK + 0.008, -0.07, FLAT));
  g.add(P(G.tor(0.011, 0.0018, 4, 10), N.brownDark, 0, DECK + 0.03, 0.172, { noCast: true }));
  g.add(cyl(0.003, 0.003, 0.02, 5, N.brownDark, 0, DECK + 0.016, 0.172, FLAT));
  g.add(P(G.cone(0.006, 0.009, 6), gold(), 0, DECK + 0.024, -0.162, FLAT));
  for (const s of [-1, 1]) {
    g.add(P(frustum(0.016, 0.044, 0.02, 0.05, 0.012), N.white, s * 0.054, DECK + 0.006, 0.12));
    g.add(beam([s * 0.04, DECK, 0.105], [s * 0.056, DECK + 0.03, 0.105], 0.003, N.steelDark, FLAT));
    g.add(beam([s * 0.04, DECK, 0.135], [s * 0.056, DECK + 0.03, 0.135], 0.003, N.steelDark, FLAT));
  }
  g.add(P(G.cyl(0.004, 0.005, 0.03, 6), N.black, 0.03, DECK + 0.007, -0.03, { r: [0, 0, -RIGHT * 0.9] }));
  g.add(blk(0.014, 0.008, 0.012, N.brownDark, 0.022, DECK, -0.03));
  // The masts, tops, yards and the furled sails; the shrouds stand aft of each mast.
  const masts = [[-0.13, 0.44], [-0.01, 0.5], [0.11, 0.4]];
  const sails = [];
  const rolls = [];
  masts.forEach(([zm, h], m) => {
    g.add(P(G.cyl(0.0036, 0.0062, h, 6), N.brownDark, 0, DECK + h / 2, zm));
    g.add(blk(0.032, 0.004, 0.024, N.brownDark, 0, DECK + h * 0.52, zm + 0.004, FLAT));
    g.add(ball(0.005, N.white, 0, DECK + h + 0.004, zm, FLAT));
    const yards = [[0.3, 0.165], [0.56, 0.13], [0.8, 0.094]];
    const roll = [];
    yards.forEach(([f, len], j) => {
      const y = DECK + h * f;
      const L = len * (m === 2 ? 0.86 : 1);
      g.add(box(L, 0.005, 0.005, N.brownDark, 0, y, zm - 0.008, FLAT));
      roll.push(P(G.cyl(0.0055, 0.0055, mm(L * 0.86), 6), '#fff4dc', 0, y - 0.004, zm - 0.012, { r: [0, 0, RIGHT], noCast: true }));
      const below = j === 0 ? DECK + 0.03 : DECK + h * yards[j - 1][0] + 0.008;
      const sail = live(P(sailGeo(mm(L * 0.9), mm(y - below - 0.006), 0.014), '#fff4dc', 0, y - 0.004, zm - 0.012));
      sail.userData.at = 0.8 + m * 0.4 + (2 - j) * 0.22;
      g.add(sail);
      sails.push(sail);
    });
    const r = fuse(`nzShipRolls|${m}`, () => roll);
    g.add(r);
    rolls.push(r);
    for (const s of [-1, 1]) {
      for (const dz of [0.022, 0.044]) g.add(beam([0, DECK + h * 0.52, zm + 0.004], [s * (HALF - 0.003), DECK + 0.004, zm + dz], 0.0016, N.black, FLAT));
      g.add(beam([0, DECK + h * 0.9, zm + 0.004], [s * 0.014, DECK + h * 0.53, zm + 0.01], 0.0014, N.black, FLAT));
    }
  });
  g.add(beam([0, DECK + 0.44, -0.126], [0, DECK + 0.046, -0.326], 0.0016, N.black, FLAT));
  g.add(beam([0, DECK + 0.38, 0.114], [0, DECK + 0.03, 0.2], 0.0016, N.black, FLAT));
  // Gulls on the yard-arms.
  g.add(...gullParts(0.06, DECK + 0.5 * 0.56 + 0.0025, -0.018, 1.2), ...gullParts(-0.052, DECK + 0.44 * 0.8 + 0.0025, -0.138, -2.4));
  // The gangway to the quay, its rails, the mooring lines and the bollards ashore.
  const gx0 = -HALF;
  const gx1 = -(HALF + bank);
  const ga = Math.atan2(0.078 - DECK, gx0 - gx1);
  const glen = Math.hypot(gx0 - gx1, 0.078 - DECK);
  g.add(P(G.box(mm(glen), 0.004, 0.024), N.plank, (gx0 + gx1) / 2, (DECK + 0.078) / 2, 0.03, { r: [0, 0, -ga] }));
  for (const s of [-1, 1]) g.add(beam([gx0, DECK + 0.022, 0.03 + s * 0.011], [gx1, 0.098, 0.03 + s * 0.011], 0.0018, N.white, FLAT));
  for (const z of [-0.17, 0.19]) {
    g.add(cyl(0.007, 0.008, 0.016, 7, N.black, gx1 - 0.01, 0.076, z));
    g.add(beam([-HALF + 0.004, DECK - 0.004, z * 0.9], [gx1 - 0.01, 0.088, z], 0.0018, '#d8c7a0', FLAT));
  }
  // Pennant and ensign.
  const pennant = live(group(0, DECK + 0.51, -0.01));
  pennant.add(P(G.cone(0.005, 0.07, 3), N.red, 0, 0, 0.035, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(pennant);
  g.add(beam([0, DECK + 0.014, 0.205], [0, DECK + 0.07, 0.225], 0.0024, N.brownDark, FLAT));
  const ensign = starFlag(0.04, 0.026, 'nzEnsign');
  ensign.position.set(0, DECK + 0.058, 0.226);
  ensign.rotation.y = RIGHT;
  g.add(ensign);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    for (const sail of sails) {
      const k = s < 0 ? 0 : smooth((s - sail.userData.at) / 0.7);
      sail.visible = k > 0.02;
      sail.scale.set(1, Math.max(0.02, k), 1);
      sail.rotation.x = k * Math.sin(env.t * 1.3 + sail.userData.at * 3) * 0.05;
    }
    rolls.forEach((r, m) => {
      r.visible = s < 0.9 + m * 0.4;
    });
    pennant.rotation.y = Math.sin(env.t * 3 + ph) * 0.35 + (s > 0.5 ? 0.0 : 0.2);
    ensign.rotation.y = RIGHT + Math.sin(env.t * 2.2 + ph) * 0.25;
  };
  g.userData.tick(STILL, 0);
  return g;
}
nzTallShip.level = 'water';

/**
 * Old brick warehouses of the seaport, a row along X with fronts to +z: Federal brick, steep slate
 * roofs with dormers, chimneys on stepped party walls, shopfronts below. Each house is its own: one
 * has a cargo hoist with a crate swinging, one a tin fish for a sign, one a cat in an open window.
 */
export function nzWarehouses({ length = 0.5, n = 3, seed = 0 } = {}) {
  const g = group();
  const w = length / n;
  const D = 0.17;
  const bricks = [N.brick, N.brickOchre, N.brickWarm, N.brickDark];
  const shops = ['#2f7d63', N.navy, '#c23b30', '#e9a23b'];
  const heights = [0.27, 0.31, 0.25, 0.29];
  const moving = [];
  for (let i = 0; i < n; i++) {
    const k = (i + seed) % 4;
    const x0 = mm(-length / 2 + w * (i + 0.5));
    const H = heights[k];
    const brick = bricks[k];
    const rh = 0.075 + (k % 2) * 0.012;
    g.add(blk(w - 0.002, H, D, brick, x0, 0, 0));
    // Upper floors: three rows of windows with stone lintels and sills.
    const pitch = mm((H - 0.075) / 3);
    const holes = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) holes.push([mm((col - 1) * (w / 3.4)), mm(0.016 + row * pitch), 0.022, mm(pitch * 0.5), 0]);
    }
    g.add(P(holed(mm(w - 0.004), mm(H - 0.074), 0.008, holes), brick, x0, 0.074, D / 2));
    g.add(box(w - 0.01, H - 0.082, 0.003, N.window, x0, 0.074 + (H - 0.074) / 2, D / 2 + 0.0015, FLAT));
    holes.forEach(([hx, hy, hw, hh], j) => {
      g.add(box(hw + 0.008, 0.005, 0.006, N.trim, x0 + hx, 0.074 + hy + hh + 0.003, D / 2 + 0.009, FLAT));
      g.add(box(hw + 0.006, 0.004, 0.008, N.trim, x0 + hx, 0.074 + hy - 0.002, D / 2 + 0.01, FLAT));
      if (dice(i * 17 + j + seed * 5) > 0.66) g.add(box(hw, hh, 0.002, lit(), x0 + hx, 0.074 + hy + hh / 2, D / 2 + 0.0035, FLAT));
    });
    // The shopfront: a dark window between painted posts, a fascia, an awning on some.
    const shop = shops[k];
    g.add(box(w - 0.02, 0.052, 0.003, N.window, x0, 0.036, D / 2 + 0.0015, FLAT));
    g.add(box(w - 0.006, 0.014, 0.008, shop, x0, 0.068, D / 2 + 0.004));
    for (const px of [-0.5, -0.12, 0.5]) g.add(box(0.006, 0.062, 0.006, shop, x0 + px * (w - 0.012), 0.031, D / 2 + 0.003));
    g.add(box(0.026, 0.05, 0.003, shop, x0 + 0.17 * w, 0.027, D / 2 + 0.003, FLAT));
    g.add(box(0.012, 0.012, 0.003, lit(), x0 - 0.3 * w, 0.03, D / 2 + 0.0035, FLAT));
    if (k !== 1) {
      for (let a = 0; a < 6; a++) {
        g.add(P(G.box(mm((w - 0.012) / 6), 0.003, 0.034), a % 2 ? N.white : shop, x0 - (w - 0.012) / 2 + (a + 0.5) * ((w - 0.012) / 6), 0.066, D / 2 + 0.017, { r: [0.45, 0, 0], noCast: true }));
      }
    }
    // The roof: slate, ridge along X; brick party walls standing proud; chimneys; dormers.
    g.add(P(ridgeRoof(mm(D + 0.012), mm(w - 0.004), rh), N.slate, x0, H, 0, { r: [0, RIGHT, 0] }));
    for (const s of [-1, 1]) {
      g.add(P(ridgeRoof(mm(D + 0.004), 0.008, mm(rh + 0.01)), brick, x0 + s * (w / 2 - 0.004), H, 0, { r: [0, RIGHT, 0] }));
    }
    const cx = x0 + (k % 2 ? 1 : -1) * (w / 2 - 0.012);
    g.add(blk(0.024, rh + 0.05, 0.034, brick, cx, H, -0.02));
    g.add(blk(0.028, 0.006, 0.038, N.trim, cx, H + rh + 0.05, -0.02, FLAT));
    for (const dz of [-0.03, -0.01]) g.add(cyl(0.004, 0.005, 0.014, 6, N.brickDark, cx, H + rh + 0.056, dz, FLAT));
    for (const dx of [-0.25, 0.25]) {
      const dz = D * 0.2;
      const dy = H + rh * (1 - (dz + 0.012) / (D / 2 + 0.006));
      g.add(blk(0.026, 0.03, 0.04, N.trim, x0 + dx * w, dy - 0.006, dz - 0.004));
      g.add(box(0.016, 0.016, 0.003, N.window, x0 + dx * w, dy + 0.01, dz + 0.017, FLAT));
      g.add(P(ridgeRoof(0.032, 0.046, 0.016), N.slateDark, x0 + dx * w, dy + 0.024, dz - 0.004));
    }
    // The quirk of each house.
    if (k === 0) {
      g.add(box(0.008, 0.008, 0.06, N.brownDark, x0, H - 0.012, D / 2 + 0.03));
      const crane = live(group(x0, H - 0.016, D / 2 + 0.056));
      crane.add(box(0.0018, 0.07, 0.0018, '#d8c7a0', 0, -0.035, 0, FLAT));
      crane.add(blk(0.03, 0.026, 0.026, N.plank, 0, -0.096, 0));
      crane.add(box(0.032, 0.004, 0.028, N.plankDark, 0, -0.082, 0, FLAT));
      g.add(ghost(crane));
      moving.push(['swing', crane]);
    } else if (k === 1) {
      g.add(box(0.004, 0.004, 0.05, N.black, x0 - 0.25 * w, 0.09, D / 2 + 0.025, FLAT));
      const fish = ghost(fuse('nzFishSign', () => [
        P(G.sph(1, 7, 4), '#9fd1e8', 0, -0.022, 0, { s: [0.006, 0.012, 0.03] }),
        P(G.cone(0.012, 0.016, 3), '#9fd1e8', 0, -0.022, -0.036, { r: [-RIGHT, 0, 0], s: [0.4, 1, 1] }),
        ball(0.003, N.black, 0, -0.019, 0.02, FLAT),
        box(0.0014, 0.012, 0.0014, N.black, 0, -0.006, 0, FLAT),
      ]));
      fish.position.set(x0 - 0.25 * w, 0.09, D / 2 + 0.045);
      g.add(fish);
      moving.push(['fish', fish]);
    } else {
      // An open top window with a ginger cat on the sill; geraniums below.
      const [hx, hy, hw, hh] = holes[7];
      g.add(box(hw, hh, 0.002, lit(), x0 + hx, 0.074 + hy + hh / 2, D / 2 + 0.0035, FLAT));
      g.add(...catSitting(x0 + hx, 0.074 + hy, D / 2 + 0.012, 0.75));
      for (const j of [3, 4, 5]) {
        const [fx, fy] = holes[j];
        g.add(box(0.026, 0.008, 0.01, '#c9693f', x0 + fx, 0.074 + fy - 0.002, D / 2 + 0.014, FLAT));
        for (const dx of [-0.008, 0, 0.008]) g.add(ball(0.0055, j % 2 ? '#ff5d6c' : '#ff8fb0', x0 + fx + dx, 0.074 + fy + 0.006, D / 2 + 0.015, FLAT));
      }
      g.add(...gullParts(cx, H + rh + 0.056, -0.002, 0.8));
    }
  }
  g.userData.tick = (env, ph = 0) => {
    for (const [kind, o] of moving) {
      if (kind === 'swing') o.rotation.x = Math.sin(env.t * 1.4 + ph) * 0.18;
      else o.rotation.x = Math.sin(env.t * 1.9 + ph) * 0.12;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A ginger cat sitting, facing +z, as parts at x, y, z (about 0.05 tall at k = 1). */
function catSitting(x, y, z, k = 1, coat = N.ginger, dark = N.gingerDark) {
  return moveParts([
    P(G.sph(1, 7, 5), coat, 0, 0.016, -0.004, { s: [0.015, 0.017, 0.016] }),
    P(G.sph(1, 6, 4), N.white, 0, 0.018, 0.008, { s: [0.009, 0.012, 0.007], noCast: true }),
    ball(0.012, coat, 0, 0.04, 0.002, undefined, 7, 5),
    ...[-1, 1].map((s) => P(G.cone(0.0055, 0.011, 4), dark, s * 0.007, 0.053, 0.0, { r: [0, Math.PI / 4, s * -0.25], noCast: true })),
    ...[-1, 1].map((s) => ball(0.0022, '#3a7a3a', s * 0.005, 0.042, 0.012, FLAT, 5, 3)),
    ball(0.0018, '#ff9fb0', 0, 0.037, 0.0135, FLAT, 4, 3),
    ...[-1, 1].map((s) => P(G.sph(1, 5, 3), coat, s * 0.006, 0.003, 0.01, { s: [0.004, 0.003, 0.006], noCast: true })),
    box(0.03, 0.003, 0.004, dark, 0, 0.026, -0.016, FLAT),
    P(G.box(0.004, 0.004, 0.028), coat, 0.01, 0.003, -0.012, { r: [0, 0.7, 0], noCast: true }),
  ], x, y, z, 0, k);
}

/**
 * Jane's carousel in its glass box by the river: a steel-framed glass pavilion and, inside, an old
 * carousel with a striped canopy hung with bulbs and painted horses going up and down as it turns.
 */
export function nzCarousel() {
  const g = group();
  const W = 0.4;
  const D = 0.3;
  const H = 0.235;
  const frame = '#3a3f55';
  g.add(blk(W + 0.04, 0.012, D + 0.04, N.plank, 0, 0, 0));
  g.add(blk(W, 0.004, D, '#e8dcc4', 0, 0.012, 0, FLAT));
  // The glass walls and roof, and the steel that holds them.
  for (const s of [-1, 1]) {
    g.add(box(W, H - 0.016, 0.003, glassClear(), 0, 0.012 + (H - 0.016) / 2, s * D / 2, FLAT));
    g.add(box(0.003, H - 0.016, D, glassClear(), s * W / 2, 0.012 + (H - 0.016) / 2, 0, FLAT));
  }
  g.add(box(W, 0.003, D, glassClear(), 0, H - 0.004, 0, FLAT));
  for (const s of [-1, 1]) {
    g.add(blk(W + 0.02, 0.012, 0.014, N.white, 0, H - 0.008, s * (D / 2 + 0.003)));
    g.add(blk(0.014, 0.012, D + 0.02, N.white, s * (W / 2 + 0.003), H - 0.008, 0));
  }
  for (let i = 1; i < 4; i++) g.add(box(0.005, 0.006, D, frame, mm(-W / 2 + (W * i) / 4), H - 0.004, 0, FLAT));
  for (let i = 0; i <= 4; i++) {
    const x = mm(-W / 2 + (W * i) / 4);
    for (const s of [-1, 1]) g.add(blk(0.006, H - 0.016, 0.006, frame, x, 0.012, s * D / 2, FLAT));
  }
  for (let i = 1; i < 3; i++) {
    const z = mm(-D / 2 + (D * i) / 3);
    for (const s of [-1, 1]) g.add(blk(0.006, H - 0.016, 0.006, frame, s * W / 2, 0.012, z, FLAT));
  }
  for (const s of [-1, 1]) {
    g.add(box(W, 0.005, 0.006, frame, 0, 0.11, s * D / 2, FLAT));
    g.add(box(0.006, 0.005, D, frame, s * W / 2, 0.11, 0, FLAT));
  }
  // The turning carousel.
  const rot = live(group(0, 0.016, 0));
  const R = 0.088;
  const top = fuse('nzCarouselTop', () => {
    const parts = [
      cyl(0.124, 0.124, 0.012, 16, '#f3e0c0', 0, 0, 0),
      cyl(0.126, 0.126, 0.004, 16, '#c23b30', 0, 0.008, 0, FLAT),
      cyl(0.022, 0.026, 0.15, 10, gold(), 0, 0.012, 0),
      cyl(0.026, 0.026, 0.06, 10, '#d84a6a', 0, 0.03, 0),
      P(G.cone(0.13, 0.04, 16), '#e2483d', 0, 0.183, 0),
      cyl(0.128, 0.128, 0.008, 16, '#fff1d6', 0, 0.156, 0),
      ball(0.012, gold(), 0, 0.21, 0, FLAT),
    ];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      parts.push(P(G.box(0.05, 0.022, 0.004), i % 2 ? '#fff1d6' : '#e2483d', Math.sin(a) * 0.129, 0.15, Math.cos(a) * 0.129, { r: [0, a, 0], noCast: true }));
      parts.push(ball(0.0045, lit(), Math.sin(a + 0.2) * 0.131, 0.139, Math.cos(a + 0.2) * 0.131, FLAT, 5, 3));
      // Stripes on the canopy.
      if (i % 2) parts.push(P(G.box(0.006, 0.002, 0.11), '#fff1d6', Math.sin(a) * 0.065, 0.184, Math.cos(a) * 0.065, { r: [0.0, a, 0], noCast: true }));
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      parts.push(cyl(0.0022, 0.0022, 0.152, 5, gold(), Math.sin(a) * R, 0.006, Math.cos(a) * R, FLAT));
    }
    return parts;
  });
  rot.add(top);
  const coats = [['#fffaf0', '#e9a23b', '#3a6fd4'], ['#f6e3c4', '#8a5330', '#e2483d'], ['#cfd3de', '#4b3f52', '#3fae6a'], ['#3d2b35', '#fff1d6', '#ffcb2f']];
  const sets = [0, 1].map((half) => fuse(`nzCarouselHorses|${half}`, () => {
    const parts = [];
    for (let i = half; i < 8; i += 2) {
      const a = (i / 8) * TAU + 0.2;
      const [coat, mane, saddle] = coats[i % 4];
      const horse = [
        P(G.sph(1, 7, 5), coat, 0, 0, 0, { s: [0.028, 0.015, 0.012] }),
        P(G.box(0.012, 0.026, 0.011), coat, 0.021, 0.015, 0, { r: [0, 0, -0.5] }),
        P(G.box(0.022, 0.011, 0.01), coat, 0.032, 0.029, 0, { r: [0, 0, -0.35] }),
        P(G.box(0.008, 0.024, 0.004), mane, 0.016, 0.02, 0, { r: [0, 0, -0.5], noCast: true }),
        P(G.box(0.006, 0.024, 0.006), mane, -0.032, 0.002, 0, { r: [0, 0, 0.8], noCast: true }),
        P(G.box(0.018, 0.005, 0.016), saddle, 0, 0.014, 0, FLAT),
        ...[-1, 1].flatMap((s) => [
          P(G.box(0.005, 0.024, 0.005), coat, 0.02, -0.016, s * 0.005, { r: [0, 0, 0.9], noCast: true }),
          P(G.box(0.005, 0.024, 0.005), coat, -0.02, -0.016, s * 0.005, { r: [0, 0, -0.8], noCast: true }),
        ]),
      ];
      if (i === 3) horse.push(...folkParts('#ff5d8f', 0.42, -0.002, 0.012, 0, { head: SKIN[1] }));
      // Nose forward along the way the carousel turns.
      parts.push(...moveParts(horse, Math.sin(a) * R, 0.07, Math.cos(a) * R, a));
    }
    return parts;
  }));
  sets.forEach((s) => rot.add(s));
  g.add(rot);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    rot.rotation.y = env.t * 0.45 + (s < 0 ? 0 : 2.4 * smooth(s / 8)) + ph;
    const up = Math.sin(env.t * 3.2 + ph) * 0.014;
    sets[0].position.y = up;
    sets[1].position.y = -up;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A bicycle along Z, front toward +z, standing on y = 0, as parts: a basket of flowers on the front. */
function bikeParts(frame = '#2f9bd6') {
  const r = 0.016;
  const parts = [];
  for (const z of [-0.026, 0.026]) {
    parts.push(P(G.tor(r, 0.0022, 4, 12), N.black, 0, r, z, { r: [0, RIGHT, 0], noCast: true }));
    parts.push(P(G.tor(r * 0.35, 0.0012, 3, 6), '#cfd3de', 0, r, z, { r: [0, RIGHT, 0], noCast: true }));
  }
  const a = [0, r, -0.026];
  const b = [0, r, 0.026];
  const seat = [0, 0.04, -0.008];
  const head = [0, 0.042, 0.02];
  const crank = [0, r, -0.002];
  for (const [p, q] of [[a, seat], [seat, crank], [crank, head], [seat, head], [head, b], [a, crank]]) parts.push(beam(p, q, 0.0026, frame, FLAT));
  parts.push(box(0.008, 0.003, 0.012, N.black, 0, 0.044, -0.01, FLAT));
  parts.push(box(0.03, 0.0026, 0.0026, N.black, 0, 0.05, 0.022, FLAT));
  parts.push(beam(head, [0, 0.05, 0.022], 0.0024, frame, FLAT));
  parts.push(blk(0.018, 0.012, 0.014, '#c9925e', 0, 0.04, 0.032));
  for (const [dx, c] of [[-0.005, '#ff5d6c'], [0.004, '#ffd24d'], [0.0, '#b594ff']]) parts.push(ball(0.0045, c, dx, 0.055, 0.032 + dx * 0.5, FLAT, 5, 3));
  return parts;
}

/**
 * The hero's home: a brownstone of three storeys over a garden floor, its high stoop with iron
 * railings to the left, and on the parlour floor a big lit window through which the jigsaw table
 * can be seen, a lamp hanging over it. A bicycle with a basket of flowers is chained to the stoop,
 * a ginger cat sits on the steps. The pavement in front of the big window is left clear (about
 * x 0.035, z 0.23 from the house's origin) for the hero.
 */
export function nzHeroHome() {
  const g = group();
  const W = 0.2;
  const F = 0.11;
  const H = 0.31;
  const BS = N.brown;
  // ---- the body, hollow behind the big window
  const RX0 = -0.019;
  const RX1 = 0.089;
  const RY0 = 0.066;
  const RY1 = 0.148;
  const RD = 0.09;
  g.add(blk(W, H, 0.22 - RD, BS, 0, 0, (-0.11 + F - RD) / 2));
  g.add(blk(RX0 + 0.1, H, RD, BS, (-0.1 + RX0) / 2, 0, F - RD / 2));
  g.add(blk(0.1 - RX1, H, RD, BS, (RX1 + 0.1) / 2, 0, F - RD / 2));
  g.add(blk(RX1 - RX0, RY0, RD, BS, (RX0 + RX1) / 2, 0, F - RD / 2));
  g.add(blk(RX1 - RX0, H - RY1, RD, BS, (RX0 + RX1) / 2, RY1, F - RD / 2));
  // ---- the façade with its openings
  const holes = [
    [0.005, 0.012, 0.03, 0.034, 0], [0.066, 0.012, 0.03, 0.034, 0],
    [-0.06, 0.064, 0.036, 0.062, 1],
    [0.035, 0.07, 0.104, 0.07, 0],
    ...[-0.06, 0.005, 0.07].map((x) => [x, 0.172, 0.032, 0.046, 0]),
    ...[-0.06, 0.005, 0.07].map((x) => [x, 0.25, 0.03, 0.04, 0]),
  ];
  g.add(P(holed(W, H, 0.01, holes), BS, 0, 0, F));
  const front = F + 0.0015;
  g.add(box(0.03, 0.034, 0.003, N.window, 0.005, 0.029, front, FLAT));
  g.add(box(0.03, 0.034, 0.003, lit(), 0.066, 0.029, front, FLAT));
  const uppers = [['window', 0], ['lit', 0], ['window', 1], ['window', 0], ['window', 2], ['lit', 1]];
  [-0.06, 0.005, 0.07, -0.06, 0.005, 0.07].forEach((x, i) => {
    const y = i < 3 ? 0.172 : 0.25;
    const h = i < 3 ? 0.046 : 0.04;
    const [kind, curtain] = uppers[i];
    g.add(box(0.03, h, 0.003, kind === 'lit' ? lit() : N.window, x, y + h / 2, front, FLAT));
    if (curtain) for (const s of [-1, 1]) g.add(box(0.008, h, 0.002, curtain === 1 ? '#ff8fb0' : '#ffd24d', x + s * 0.011, y + h / 2, front + 0.002, FLAT));
    g.add(box(0.042, 0.009, 0.012, N.brownShade, x, y + h + 0.0045, F + 0.012));
    g.add(box(0.038, 0.005, 0.014, N.brownShade, x, y - 0.0025, F + 0.012, FLAT));
    if (i < 3) {
      g.add(box(0.034, 0.009, 0.012, '#c9693f', x, y + 0.002, F + 0.022, FLAT));
      for (const dx of [-0.011, 0, 0.011]) g.add(ball(0.0055, dx ? '#ff5d6c' : '#ffd24d', x + dx, y + 0.011, F + 0.022, FLAT, 5, 3));
    }
  });
  // The front door, its fanlight and hood.
  g.add(box(0.036, 0.06, 0.003, '#c23b30', -0.06, 0.094, front, FLAT));
  for (const dy of [0.08, 0.108]) for (const s of [-1, 1]) g.add(box(0.011, 0.018, 0.002, '#a52e26', -0.06 + s * 0.008, dy, front + 0.002, FLAT));
  g.add(ball(0.0025, gold(), -0.05, 0.094, front + 0.003, FLAT, 4, 3));
  g.add(box(0.036, 0.02, 0.003, lit(), -0.06, 0.134, front - 0.0005, FLAT));
  g.add(box(0.054, 0.008, 0.016, N.brownShade, -0.06, 0.152, F + 0.014));
  for (const s of [-1, 1]) g.add(box(0.006, 0.014, 0.01, N.brownShade, -0.06 + s * 0.024, 0.142, F + 0.014, FLAT));
  // ---- the big window and the lit room behind it, with the jigsaw table
  const cx = (RX0 + RX1) / 2;
  g.add(box(0.12, 0.009, 0.016, N.brownShade, cx, 0.1455, F + 0.012));
  g.add(box(0.116, 0.006, 0.016, N.brownShade, cx, 0.067, F + 0.012));
  for (const s of [-1, 1]) g.add(box(0.003, 0.07, 0.004, N.trim, cx + s * 0.0173, 0.105, F + 0.007, FLAT));
  g.add(box(0.104, 0.003, 0.004, N.trim, cx, 0.123, F + 0.007, FLAT));
  const z0 = F - RD;
  g.add(box(RX1 - RX0, 0.004, RD, '#c98a52', cx, RY0 + 0.002, F - RD / 2, FLAT));
  g.add(box(RX1 - RX0, RY1 - RY0, 0.003, warm(), cx, (RY0 + RY1) / 2, z0 + 0.0015, FLAT));
  for (const x of [RX0 + 0.0015, RX1 - 0.0015]) g.add(box(0.003, RY1 - RY0, RD, '#ffe7b8', x, (RY0 + RY1) / 2, F - RD / 2, FLAT));
  g.add(box(RX1 - RX0, 0.003, RD, '#ffe7b8', cx, RY1 - 0.0015, F - RD / 2, FLAT));
  const ty = RY0 + 0.034;
  const tz = F - 0.04;
  g.add(box(0.064, 0.004, 0.042, '#8e5632', cx, ty, tz));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.004, 0.032, 0.004, '#8e5632', cx + sx * 0.028, ty - 0.018, tz + sz * 0.017, FLAT));
  g.add(box(0.054, 0.002, 0.034, '#2f7d63', cx, ty + 0.003, tz, FLAT));
  const chips = ['#8fd3f4', '#8fd3f4', '#ffcb2f', '#3e8ed0', '#e2483d', '#8fd3f4', '#3fae6a', '#ffcb2f', '#3e8ed0'];
  chips.forEach((c, i) => {
    if (i === 4) return;
    g.add(box(0.012, 0.003, 0.0095, c, cx - 0.017 + (i % 3) * 0.013, ty + 0.0055, tz - 0.011 + Math.floor(i / 3) * 0.0105, FLAT));
  });
  g.add(box(0.012, 0.003, 0.0095, '#e2483d', cx + 0.03, ty + 0.0055, tz + 0.012, { r: [0, 0.5, 0], noCast: true }));
  g.add(box(0.0014, 0.026, 0.0014, N.black, cx, RY1 - 0.013, tz, FLAT));
  g.add(P(G.cone(0.012, 0.01, 8), '#3fae6a', cx, RY1 - 0.029, tz, FLAT));
  g.add(ball(0.0055, lit(), cx, RY1 - 0.035, tz, FLAT, 6, 4));
  g.add(blk(0.026, 0.03, 0.004, '#c9925e', cx - 0.03, RY0, tz - 0.03, FLAT));
  g.add(box(0.034, 0.024, 0.003, '#8e5632', cx + 0.025, RY0 + 0.058, z0 + 0.004, FLAT));
  g.add(box(0.028, 0.018, 0.002, '#7fc8f8', cx + 0.025, RY0 + 0.058, z0 + 0.0065, FLAT));
  g.add(box(0.012, 0.01, 0.002, '#3e8ed0', cx + 0.021, RY0 + 0.054, z0 + 0.0078, FLAT));
  g.add(cyl(0.008, 0.006, 0.014, 7, '#c9693f', RX1 - 0.012, RY0 + 0.004, z0 + 0.014));
  g.add(P(G.ico(0.014, 0), N.green, RX1 - 0.012, RY0 + 0.03, z0 + 0.014, FLAT));
  // ---- the cornice on its brackets, the roof
  g.add(box(W + 0.014, 0.016, 0.034, N.brownShade, 0, H + 0.008, F - 0.004));
  g.add(box(W + 0.008, 0.006, 0.028, N.brownDark, 0, H - 0.003, F - 0.002, FLAT));
  for (let i = 0; i < 6; i++) g.add(box(0.008, 0.016, 0.018, N.brownShade, mm(-0.09 + i * 0.036), H - 0.012, F + 0.006, FLAT));
  g.add(blk(W - 0.006, 0.004, 0.2, '#6d6a80', 0, H, -0.005, FLAT));
  for (const y of [0.09, 0.17, 0.25]) {
    for (const x of [-0.055, 0.0, 0.055]) {
      g.add(box(0.03, 0.04, 0.003, y === 0.17 && x === 0 ? lit() : N.window, x, y + 0.02, -0.1115, FLAT));
      g.add(box(0.036, 0.006, 0.006, N.brownShade, x, y + 0.043, -0.112, FLAT));
    }
  }
  g.add(blk(0.03, 0.06, 0.04, N.brickDark, -0.07, H, -0.07));
  g.add(blk(0.034, 0.006, 0.044, N.trim, -0.07, H + 0.06, -0.07, FLAT));
  g.add(P(G.cone(0.03, 0.02, 4), glow('#bfe6f5', '#9fd6ef', 0.25), 0.04, H + 0.012, -0.04, { r: [0, Math.PI / 4, 0], noCast: true }));
  // ---- the stoop: seven steps up to the door, iron railings ending in scrolls
  const SX = -0.06;
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const topY = 0.064 * (1 - i / steps);
    const d = i === 0 ? 0.024 : 0.0145;
    const z = i === 0 ? F + 0.012 : F + 0.024 + 0.0145 * (i - 0.5);
    g.add(blk(0.05, topY, d, i % 2 ? N.brownShade : BS, SX, 0, z));
  }
  for (const s of [-1, 1]) {
    const x = SX + s * 0.027;
    g.add(blk(0.008, 0.026, 0.016, BS, x, 0, F + 0.112));
    g.add(P(bar([[x, 0.098, F + 0.004], [x, 0.088, F + 0.04], [x, 0.054, F + 0.09], [x, 0.046, F + 0.105], [x, 0.04, F + 0.11]], 0.0018, { sides: 4, seg: 10 }), N.black, 0, 0, 0, FLAT));
    for (let i = 1; i < 7; i++) {
      const z = F + i * 0.0155;
      const top = 0.098 - (i / 7) * 0.058;
      const foot = Math.max(0.026, 0.064 * (1 - (i - 0.3) / steps));
      g.add(box(0.0015, top - foot, 0.0015, N.black, x, (top + foot) / 2, z, FLAT));
    }
    g.add(ball(0.005, N.black, x, 0.03, F + 0.112, FLAT, 5, 3));
  }
  // ---- the areaway: a low iron fence, the bins (one lid knocked askew)
  g.add(...railRun([[-0.033, F + 0.06], [0.098, F + 0.06], [0.098, F + 0.012]], 0.032));
  g.add(cyl(0.011, 0.01, 0.03, 8, '#6d7a8c', 0.02, 0, F + 0.035));
  g.add(cyl(0.012, 0.012, 0.004, 8, '#56627a', 0.02, 0.03, F + 0.035, FLAT));
  g.add(cyl(0.011, 0.01, 0.03, 8, '#4f8a5a', 0.05, 0, F + 0.036));
  g.add(P(G.cyl(0.012, 0.012, 0.004, 8), '#3f7a4a', 0.056, 0.034, F + 0.036, { r: [0.1, 0, -0.5], noCast: true }));
  g.add(P(G.box(0.016, 0.002, 0.003), '#f3ead8', 0.048, 0.034, F + 0.034, { r: [0, 0.4, 0.7], noCast: true }));
  // ---- the bicycle chained to the stoop, and the cat on the steps
  g.add(...moveParts(bikeParts(), -0.096, 0, F + 0.085, 0.0));
  g.add(P(G.tor(0.006, 0.0016, 3, 8), '#ffcb2f', -0.092, 0.03, F + 0.1, { r: [0, RIGHT, 0.3], noCast: true }));
  const catY = 0.064 * (1 - 3 / steps);
  g.add(...catSitting(SX + 0.012, catY, F + 0.024 + 0.0145 * 2.5, 0.8));
  const tail = live(group(SX + 0.012, catY + 0.004, F + 0.024 + 0.0145 * 2.5 - 0.012));
  tail.add(box(0.0045, 0.0045, 0.03, N.ginger, 0, 0, -0.012, FLAT));
  tail.add(box(0.005, 0.005, 0.006, N.gingerDark, 0, 0, -0.026, FLAT));
  g.add(tail);
  g.userData.tick = (env, ph = 0) => {
    tail.rotation.y = 1.2 + Math.sin(env.t * 1.6 + ph) * 0.45;
    tail.rotation.x = -0.15 + Math.sin(env.t * 0.9 + ph) * 0.1;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A low iron fence through [x, z] corners, `h` tall: rails and pickets, as parts. */
function railRun(corners, h, color = N.black) {
  const parts = [];
  for (let i = 0; i < corners.length - 1; i++) {
    const [x0, z0] = corners[i];
    const [x1, z1] = corners[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const a = Math.atan2(x1 - x0, z1 - z0);
    parts.push(P(G.box(0.002, 0.003, mm(len)), color, (x0 + x1) / 2, h, (z0 + z1) / 2, { r: [0, a, 0], noCast: true }));
    parts.push(P(G.box(0.0016, 0.0024, mm(len)), color, (x0 + x1) / 2, 0.008, (z0 + z1) / 2, { r: [0, a, 0], noCast: true }));
    const n = Math.max(2, Math.round(len / 0.009));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      parts.push(box(0.0016, h, 0.0016, color, x0 + (x1 - x0) * t, h / 2, z0 + (z1 - z0) * t, FLAT));
      if (k % 2 === 0) parts.push(spike(0.0026, 0.006, color, x0 + (x1 - x0) * t, h, z0 + (z1 - z0) * t, FLAT));
    }
  }
  return parts;
}

/**
 * The little lighthouse of the seaport: a white tower on a granite step, a green lantern, and on
 * a mast above it a ball that drops down the mast when the face is finished, as it once did at noon.
 */
export function nzLighthouse() {
  const g = group();
  g.add(cyl(0.05, 0.054, 0.016, 10, N.granite, 0, 0, 0));
  g.add(P(turned([[0, 0], [0.034, 0], [0.033, 0.02], [0.026, 0.16], [0.03, 0.166], [0, 0.166]].map(([r, y]) => [r, y + 0.016]), 10), N.white));
  for (const y of [0.05, 0.1]) g.add(box(0.012, 0.016, 0.004, N.window, 0, 0.016 + y, 0.031, FLAT));
  g.add(box(0.018, 0.028, 0.004, N.greenDark, 0, 0.03, 0.034, FLAT));
  g.add(cyl(0.036, 0.036, 0.006, 12, N.greenDark, 0, 0.182, 0));
  g.add(P(G.tor(0.034, 0.0015, 3, 14), N.black, 0, 0.202, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(box(0.0016, 0.014, 0.0016, N.black, Math.sin(a) * 0.034, 0.195, Math.cos(a) * 0.034, FLAT));
  }
  g.add(cyl(0.02, 0.02, 0.03, 8, glow('#d8ffd0', '#7dffa0', 0.6), 0, 0.188, 0, FLAT));
  g.add(P(G.cone(0.026, 0.024, 8), N.greenDark, 0, 0.23, 0));
  g.add(cyl(0.0025, 0.003, 0.1, 5, N.black, 0, 0.242, 0, FLAT));
  g.add(box(0.03, 0.002, 0.002, N.black, 0, 0.3, 0, FLAT));
  const ball_ = live(P(G.sph(0.012, 8, 6), '#e2483d', 0, 0.326, 0));
  g.add(ball_);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    // Up the mast before; it drops at 1.2 s, then is hauled up again slowly by 9 s.
    const down = s < 0 ? 0 : Math.min(easeOut((s - 1.2) / 0.35) * (s > 1.2 ? 1 : 0), 1 - smooth((s - 6) / 3));
    ball_.position.y = 0.326 - down * 0.07;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * On the quay of the seaport: fish crates stacked with silver fish showing, a gull on top bobbing
 * its head, two barrels, a coil of rope, an old anchor and a capstan.
 */
export function nzPierLife({ seed = 0 } = {}) {
  const g = group();
  const crate = (x, y, z, ry, fish = true) => {
    g.add(P(G.box(0.05, 0.022, 0.034), '#c9925e', x, y + 0.011, z, { r: [0, ry, 0] }));
    for (const s of [-1, 1]) g.add(P(G.box(0.052, 0.004, 0.036), '#a8733f', x, y + 0.011 + s * 0.007, z, { r: [0, ry, 0], noCast: true }));
    if (fish) {
      for (let i = 0; i < 3; i++) {
        const dx = (i - 1) * 0.014;
        g.add(P(G.sph(1, 6, 4), '#bcd4e6', x + dx * Math.cos(ry), y + 0.023, z - dx * Math.sin(ry), { s: [0.006, 0.004, 0.015], r: [0, ry + 0.2 * (i - 1), 0], noCast: true }));
      }
    }
  };
  crate(0, 0, 0, 0.1);
  crate(0.054, 0, 0.004, -0.06);
  crate(0.026, 0.022, 0.002, 0.2, true);
  crate(-0.02, 0, 0.05, 0.6, false);
  const gull = live(group(0.03, 0.044, 0.0));
  gull.add(...gullParts(0, 0, 0, 0.6).slice(0, 2), ...gullParts(0, 0, 0, 0.6).slice(4));
  const head = live(group(0, 0, 0));
  head.add(...gullParts(0, 0, 0, 0.6).slice(2, 4));
  gull.add(head);
  g.add(gull);
  for (const [x, z, c] of [[-0.075, -0.02, '#a8733f'], [-0.06, 0.03, '#8e5632']]) {
    g.add(P(turned([[0, 0], [0.016, 0], [0.02, 0.018], [0.016, 0.036], [0, 0.036]], 8), c, x, 0, z));
    for (const y of [0.008, 0.028]) g.add(cyl(0.0185, 0.0185, 0.003, 8, N.black, x, y, z, FLAT));
  }
  g.add(P(G.tor(0.016, 0.005, 4, 10), '#e8d2a0', 0.07, 0.005, 0.05, { r: [RIGHT, 0, 0] }));
  g.add(P(G.tor(0.009, 0.004, 4, 8), '#e8d2a0', 0.07, 0.012, 0.05, { r: [RIGHT, 0, 0] }));
  // The anchor, lying against the crates.
  const ax = -0.02;
  const az = -0.05;
  g.add(P(G.box(0.006, 0.006, 0.07), N.black, ax, 0.004, az, { r: [0, 1.2, 0] }));
  g.add(P(bar([[-0.024, 0.004, 0.0], [-0.014, 0.004, 0.02], [0, 0.004, 0.026], [0.014, 0.004, 0.02], [0.024, 0.004, 0]], 0.003, { sides: 4, seg: 8 }), N.black, ax - 0.03, 0, az - 0.012, { r: [0, 1.2 + RIGHT, 0] }));
  g.add(P(G.tor(0.008, 0.002, 3, 8), N.black, ax + 0.033, 0.004, az + 0.012, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.014, 0.018, 0.03, 8, N.black, 0.09, 0, -0.03));
  g.add(cyl(0.02, 0.02, 0.006, 8, N.black, 0.09, 0.03, -0.03, FLAT));
  g.userData.tick = (env, ph = 0) => {
    const k = Math.sin(env.t * 4.5 + seed + ph);
    head.rotation.z = k > 0.6 ? -0.35 : 0;
    gull.rotation.y = Math.sin(env.t * 0.4 + ph) * 0.5;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A red tug, nose toward +x, as parts: wheelhouse, funnel with a white band, tyre fenders. */
function tugParts() {
  const outline = hullOutline(0.024, 0.13).map(([x, z]) => [z, -x]);
  return [
    P(polySlab(outline, -0.012, 0.03), '#d9342b'),
    P(polySlab(hullOutline(0.0255, 0.134).map(([x, z]) => [z, -x]), 0.012, 0.007), N.black),
    P(polySlab(hullOutline(0.02, 0.118).map(([x, z]) => [z, -x]), 0.018, 0.002), N.plank, 0, 0, 0, FLAT),
    blk(0.04, 0.02, 0.034, N.white, -0.006, 0.02, 0),
    blk(0.03, 0.02, 0.03, N.white, 0.002, 0.04, 0),
    box(0.031, 0.008, 0.031, N.window, 0.002, 0.052, 0, FLAT),
    blk(0.036, 0.004, 0.036, '#d9342b', 0.002, 0.06, 0, FLAT),
    cyl(0.009, 0.01, 0.028, 8, N.black, -0.024, 0.04, 0),
    cyl(0.0102, 0.0102, 0.006, 8, N.white, -0.024, 0.056, 0, FLAT),
    cyl(0.0015, 0.0015, 0.024, 4, N.black, 0.006, 0.064, 0, FLAT),
    ball(0.003, N.yellow, 0.006, 0.089, 0, FLAT),
    ...[-0.035, -0.005, 0.025].flatMap((x) => [-1, 1].map((s) => P(G.tor(0.006, 0.0028, 4, 8), N.black, x, 0.012, s * 0.026, { noCast: true }))),
    P(G.tor(0.008, 0.004, 4, 8), N.black, 0.066, 0.012, 0, { r: [0, RIGHT, 0], noCast: true }),
  ];
}

/**
 * The Brooklyn Bridge, the little scene (stand it at the face centre). The bridge lights its walk
 * lamps and the tall ship drops her sails on their own; here a red tug comes up the river from
 * the south, toots two puffs of steam well short of the bridge, slips under the middle of the span
 * and toots again on the far side; gulls get up off the water and wheel over the ship's bow side.
 * Then the tug comes and goes every so often, and the gulls keep circling.
 */
export function nzBridgeScene() {
  const g = group();
  const tug = live(group());
  tug.add(fuse('nzTug', tugParts));
  const wake = live(group());
  for (const s of [-1, 1]) wake.add(box(0.08, 0.002, 0.006, '#eaf7ff', -0.1, 0.001, s * 0.022, { r: [0, s * 0.25, 0], noCast: true }));
  tug.add(wake);
  g.add(ghost(tug));
  const puffs = [0, 1, 2, 3].map(() => {
    const p = ghost(live(P(G.ico(0.014, 0), '#ffffff', 0, 0, 0, FLAT)));
    p.visible = false;
    g.add(p);
    return p;
  });
  const gulls = flight({ key: 'nzRGulls', n: 4, spread: 0.05, body: '#fffaf0', wing: '#c9d2e0', size: 0.8 });
  g.add(gulls);
  span(g, [[-1, 0.5, -1], [1, 0.5, 1]]);
  // The river's middle line: x 0.08 down to z 0.3, then drifting west to -0.003 at the south edge.
  const midX = (z) => (z <= 0.3 ? 0.08 : 0.08 - (0.083 * (z - 0.3)) / 0.7);
  const RUN = 8;
  const toots = [[0.55, 0, 2], [-0.62, 2, 4]];
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    // ---- the tug: north in the first half of every round, south in the second
    const c = cycle(s, 1.2, 22);
    let z = null;
    let north = true;
    if (c >= 0 && c < RUN) z = 1.06 - (2.12 * c) / RUN;
    else if (c >= 11 && c < 11 + RUN) {
      z = -1.06 + (2.12 * (c - 11)) / RUN;
      north = false;
    }
    tug.visible = z !== null;
    if (z !== null) {
      tug.position.set(midX(z) + (north ? 0.012 : -0.012), WY + Math.sin(env.t * 2.3) * 0.002, z);
      tug.rotation.set(0, north ? RIGHT : -RIGHT, Math.sin(env.t * 1.7 + ph) * 0.03);
      wake.scale.x = 0.8 + Math.sin(env.t * 6) * 0.15;
    }
    // ---- the toots: puffs left where they were blown, rising and swelling, well clear of the deck
    puffs.forEach((p) => {
      p.visible = false;
    });
    if (c >= 0) {
      const going = c < 11 ? 0 : 1;
      const t0 = going ? 11 : 0;
      for (const [tz, a] of toots) {
        const zz = going ? -tz : tz;
        const at = going ? t0 + ((zz + 1.06) / 2.12) * RUN : t0 + ((1.06 - zz) / 2.12) * RUN;
        for (let k = 0; k < 2; k++) {
          const born = at + k * 0.45;
          const age = c - born;
          if (age < 0 || age > 1.3) continue;
          const p = puffs[a + k];
          p.visible = true;
          const x = midX(zz) + (going ? -0.012 : 0.012) - (going ? -1 : 1) * 0.0;
          p.position.set(x, WY + 0.075 + age * 0.06, zz + (going ? 1 : -1) * -0.024);
          p.scale.setScalar(0.6 + age * 1.1);
          p.rotation.set(age * 2, age * 3, 0);
        }
      }
    }
    // ---- the gulls: afloat before, up at 0.8 s, then wheeling
    const CX = 0.13;
    const CZ = 0.64;
    const up = s < 0 ? 0 : smooth((s - 0.8) / 1.6);
    const a = (s < 0 ? 0 : Math.max(0, s - 0.8) * 0.7) + 2.2;
    const r = 0.04 + up * 0.09;
    gulls.position.set(CX + Math.cos(a) * r, lerp(WY + 0.012, 0.36 + Math.sin(env.t * 1.1) * 0.02, up), CZ + Math.sin(a) * r);
    gulls.rotation.set(0, s < 0 ? 0.6 : -a, up * 0.25);
    gulls.userData.flap(s < 0.6 ? 0.06 : env.t);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: Liberty & the Harbor

const LIB = { STAND: 0.282 };

/** A tapered round limb from point a to point b, r0 at a and r1 at b. */
function limb(a, b, r0, r1, color, seg = 6) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(mm(r1), mm(r0), mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A star of n points in the board plane, [x, z] each. */
const starPoints = (ro, ri, n = 11, turn = 0) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * TAU + turn;
  const r = i % 2 ? ri : ro;
  return [mm(Math.sin(a) * r), mm(Math.cos(a) * r)];
});

/** Where the flame of the torch is, in the prop's frame. */
const TORCH = [-0.064, LIB.STAND + 0.585, 0.012];

/**
 * The Statue of Liberty on her pedestal, on the eleven-pointed star of Fort Wood: green copper
 * robes in deep folds, the crown of seven rays, the tablet on her left arm and the torch held high
 * in her right, its flame gilt. She faces +z. When the face is finished the flame flares up and
 * throws off a ring of sparks.
 */
export function nzLiberty() {
  const g = group();
  // ---- Fort Wood and the pedestal
  g.add(P(polySlab(starPoints(0.3, 0.212), 0, 0.044), N.graniteShade));
  g.add(P(polySlab(starPoints(0.306, 0.216), 0.04, 0.008), N.granite, 0, 0, 0, FLAT));
  g.add(P(polySlab(starPoints(0.29, 0.204), 0.048, 0.003), '#f1e6cf', 0, 0, 0, FLAT));
  g.add(P(polySlab(starPoints(0.16, 0.16, 16), 0.05, 0.003), '#63c96a', 0, 0, 0, FLAT));
  const ped = '#f3e2c2';
  const pedShade = '#dcc6a0';
  g.add(blk(0.2, 0.02, 0.2, pedShade, 0, 0.05, 0));
  g.add(P(frustum(0.18, 0.18, 0.148, 0.148, 0.05), ped, 0, 0.07, 0));
  g.add(blk(0.152, 0.008, 0.152, pedShade, 0, 0.118, 0, FLAT));
  g.add(blk(0.13, 0.13, 0.13, ped, 0, 0.124, 0));
  for (let k = 0; k < 4; k++) {
    const side = group(0, 0, 0);
    side.rotation.y = k * RIGHT;
    // A loggia of three openings under the cornice, a tall panel below, quoins at the corners.
    side.add(box(0.09, 0.03, 0.003, N.window, 0, 0.23, 0.0655, FLAT));
    for (const x of [-0.045, -0.015, 0.015, 0.045]) side.add(blk(0.008, 0.034, 0.008, pedShade, x, 0.213, 0.067));
    side.add(blk(0.1, 0.006, 0.008, pedShade, 0, 0.207, 0.067, FLAT));
    side.add(box(0.05, 0.06, 0.003, pedShade, 0, 0.16, 0.0655, FLAT));
    side.add(box(0.034, 0.044, 0.003, '#e9d3ad', 0, 0.16, 0.067, FLAT));
    side.add(P(G.cyl(0.012, 0.012, 0.003, 10), gold(), 0, 0.165, 0.0695, { r: [RIGHT, 0, 0], noCast: true }));
    for (const s of [-1, 1]) side.add(blk(0.012, 0.13, 0.006, pedShade, s * 0.06, 0.124, 0.064, FLAT));
    g.add(side);
  }
  g.add(blk(0.152, 0.012, 0.152, pedShade, 0, 0.254, 0));
  for (let k = 0; k < 4; k++) {
    const side = group();
    side.rotation.y = k * RIGHT;
    side.add(blk(0.144, 0.012, 0.006, ped, 0, 0.266, 0.069, FLAT));
    g.add(side);
  }
  g.add(blk(0.09, 0.016, 0.09, ped, 0, 0.266, 0));
  // ---- the statue
  const C = N.copper;
  const CS = N.copperShade;
  const S = group(0, LIB.STAND, 0);
  S.add(P(turned([[0, 0], [0.07, 0], [0.072, 0.012], [0.066, 0.08], [0.058, 0.17], [0.05, 0.24], [0.045, 0.29], [0.05, 0.33], [0.053, 0.36], [0.048, 0.385], [0.026, 0.4], [0, 0.405]], 11), C, 0, 0, 0, { s: [1, 1, 0.84] }));
  // The toga over the gown: a second, shorter skirt cut on the slant, and the cloak behind.
  S.add(P(turned([[0, 0], [0.068, 0], [0.062, 0.06], [0.055, 0.14], [0.05, 0.2], [0, 0.2]], 11), CS, 0.004, 0.1, -0.002, { s: [1.02, 1, 0.88], r: [0.0, 0, 0.12] }));
  S.add(P(frustum(0.1, 0.03, 0.08, 0.02, 0.34), CS, 0, 0.0, -0.048, { r: [-0.06, 0, 0] }));
  for (let i = 0; i < 8; i++) {
    const a = -1.5 + (i / 7) * 3.0;
    S.add(P(G.box(0.007, 0.2, 0.006), i % 2 ? CS : N.copperDark, Math.sin(a) * 0.058, 0.1, Math.cos(a) * 0.05, { r: [-Math.cos(a) * 0.07, a, Math.sin(a) * 0.06], noCast: true }));
  }
  S.add(P(G.box(0.11, 0.024, 0.016), CS, -0.004, 0.3, 0.03, { r: [0.1, 0, 0.6] }));
  S.add(P(G.box(0.09, 0.016, 0.012), CS, 0.008, 0.25, 0.034, { r: [0.15, 0, -0.35], noCast: true }));
  S.add(box(0.018, 0.008, 0.022, C, 0.022, 0.004, 0.06));
  S.add(cyl(0.013, 0.015, 0.03, 7, C, 0, 0.392, 0));
  S.add(ball(0.028, C, 0, 0.446, 0.004, undefined, 8, 6));
  S.add(P(G.sph(1, 6, 4), CS, 0, 0.452, -0.012, { s: [0.028, 0.022, 0.02], noCast: true }));
  S.add(box(0.006, 0.01, 0.008, CS, 0, 0.444, 0.032, FLAT));
  S.add(cyl(0.031, 0.031, 0.012, 9, CS, 0, 0.458, 0.002));
  for (let i = 0; i < 7; i++) {
    const phi = (-75 + i * 25) * (Math.PI / 180);
    const e = 0.42;
    const d = new THREE.Vector3(Math.sin(phi) * Math.cos(e), Math.sin(e), Math.cos(phi) * Math.cos(e));
    const ray = P(G.cone(0.0062, 0.05, 4), C, d.x * 0.055, 0.464 + d.y * 0.055, 0.002 + d.z * 0.055, FLAT);
    ray.quaternion.setFromUnitVectors(UP, d);
    S.add(ray);
  }
  // The right arm raised high with the torch; the left arm with the tablet.
  const sh = [-0.04, 0.37, 0];
  const el = [-0.052, 0.45, 0.004];
  const hand = [TORCH[0], 0.53, TORCH[2]];
  S.add(limb(sh, el, 0.02, 0.014, C), limb(el, hand, 0.013, 0.01, C));
  S.add(P(G.cone(0.024, 0.06, 6), CS, -0.042, 0.4, 0.002, { r: [0, 0, 0.12], noCast: true }));
  S.add(ball(0.011, C, hand[0], hand[1], hand[2], FLAT));
  S.add(cyl(0.006, 0.006, 0.036, 6, C, hand[0], hand[1], hand[2]));
  S.add(cyl(0.017, 0.008, 0.018, 8, C, hand[0], hand[1] + 0.034, hand[2]));
  S.add(P(G.tor(0.02, 0.0022, 3, 12), gold(), hand[0], hand[1] + 0.054, hand[2], { r: [RIGHT, 0, 0], noCast: true }));
  const lsh = [0.042, 0.37, 0];
  const lel = [0.064, 0.3, 0.014];
  S.add(limb(lsh, lel, 0.017, 0.013, C), limb(lel, [0.05, 0.33, 0.042], 0.012, 0.01, C));
  S.add(P(G.box(0.05, 0.078, 0.012), CS, 0.064, 0.31, 0.03, { r: [0.1, 0.65, -0.18] }));
  S.add(P(G.box(0.044, 0.006, 0.01), C, 0.06, 0.348, 0.03, { r: [0.1, 0.65, -0.18], noCast: true }));
  g.add(S);
  // The flame, which flares; the sparks it throws.
  const flame = live(group(TORCH[0], TORCH[1], TORCH[2]));
  flame.add(P(turned([[0, 0], [0.012, 0.006], [0.0145, 0.017], [0.011, 0.03], [0.005, 0.042], [0, 0.05]], 8), gold(), 0, 0, 0, FLAT));
  g.add(flame);
  const sparks = ghost(fuse('nzTorchSparks', () => Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU;
    return P(G.box(0.12, 0.12, 0.12), glow('#fff3b0', '#ffd23f', 1), Math.sin(a), (i % 2) * 0.3, Math.cos(a), FLAT);
  })));
  sparks.visible = false;
  sparks.scale.setScalar(0.01);
  g.add(sparks);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const flare = hump(s, 0.1, 2.2);
    flame.scale.set(1 + flare * 0.5, 1 + flare * 1.1 + Math.sin(env.t * 9 + ph) * 0.05, 1 + flare * 0.5);
    const k = s < 0 ? -1 : (s - 0.4) / 1.3;
    sparks.visible = k > 0 && k < 1;
    if (sparks.visible) {
      sparks.position.set(TORCH[0], TORCH[1] + 0.03 + k * 0.03, TORCH[2]);
      const r = 0.02 + easeOut(k) * 0.09;
      sparks.scale.set(r, r * 0.5, r);
      sparks.rotation.y = k * 2;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Castle Clinton at the Battery: a low round fort of red sandstone with gun ports all round, a
 * gate, a flag over the yard and an old cannon by the gate.
 */
export function nzCastleClinton() {
  const g = group();
  const R = 0.135;
  const n = 20;
  const red = '#c06a4c';
  const redDark = '#9a4f37';
  const seg = mm((TAU * (R + 0.018)) / n + 0.004);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const gate = i === 3;
    const part = group(Math.sin(a) * (R + 0.017), 0, Math.cos(a) * (R + 0.017));
    part.rotation.y = a;
    part.add(blk(seg, gate ? 0.092 : 0.075, 0.034, red, 0, 0, 0));
    part.add(blk(mm(seg + 0.004), 0.008, 0.04, redDark, 0, gate ? 0.092 : 0.075, 0, FLAT));
    part.add(blk(mm(seg + 0.004), 0.01, 0.038, redDark, 0, 0, 0, FLAT));
    if (gate) {
      part.add(box(0.026, 0.05, 0.003, N.night, 0, 0.035, 0.0175, FLAT));
      part.add(P(G.cyl(0.013, 0.013, 0.003, 8, Math.PI), N.night, 0, 0.06, 0.0175, { r: [RIGHT, 0, RIGHT], noCast: true }));
    } else {
      part.add(box(0.012, 0.012, 0.004, N.night, 0, 0.045, 0.017, FLAT));
      if (i % 2) part.add(box(0.01, 0.008, 0.004, N.night, 0, 0.022, 0.017, FLAT));
    }
    g.add(part);
  }
  g.add(cyl(R, R, 0.006, 16, '#e9dcc4', 0, 0, 0, FLAT));
  g.add(P(polySlab(starPoints(0.05, 0.05, 8), 0.006, 0.002), '#63c96a', 0, 0, 0, FLAT));
  g.add(blk(0.05, 0.03, 0.03, N.trim, -0.05, 0.006, -0.05));
  g.add(P(ridgeRoof(0.06, 0.04, 0.02), N.greenDark, -0.05, 0.036, -0.05));
  g.add(cyl(0.0025, 0.003, 0.17, 5, N.white, 0.03, 0, -0.02, FLAT));
  const flag = starFlag(0.07, 0.046, 'nzCastleFlag');
  flag.position.set(0.032, 0.148, -0.02);
  g.add(flag);
  // The cannon on its carriage, looking out to the harbour.
  const cx = 0.07;
  const cz = R + 0.07;
  g.add(P(G.cyl(0.006, 0.01, 0.06, 7), N.black, cx, 0.024, cz + 0.01, { r: [RIGHT * 0.85, 0, 0] }));
  g.add(blk(0.026, 0.014, 0.04, N.plankDark, cx, 0.004, cz));
  for (const s of [-1, 1]) g.add(P(G.tor(0.009, 0.0025, 3, 8), N.black, cx + s * 0.015, 0.011, cz, { r: [0, RIGHT, 0], noCast: true }));
  g.add(...[[cx - 0.025, cz + 0.02], [cx - 0.032, cz + 0.008], [cx - 0.024, cz - 0.004]].map(([x, z]) => ball(0.007, N.black, x, 0.007, z, FLAT)));
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 2.1 + ph) * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The ferry pier at the Battery, from the shore at its origin out toward +z over the water: a
 * deck of planks on piles, a green iron shelter with a gabled roof and a lantern, railings, a life
 * ring, bollards at the end for the ferry's lines, and travellers waiting with a foam crown or two.
 */
export function nzFerryPier({ length = 0.2 } = {}) {
  const g = group();
  const W = 0.2;
  const L = length;
  const iron = '#2f7d63';
  g.add(box(W, 0.016, L, N.plank, 0, -0.008, L / 2));
  for (let i = 0; i < 6; i++) g.add(box(W, 0.0012, 0.003, N.plankDark, 0, 0.0006, mm(0.02 + i * (L / 6)), FLAT));
  for (const x of [-W / 2 + 0.012, 0, W / 2 - 0.012]) {
    for (const z of [0.05, L * 0.55, L - 0.012]) g.add(cyl(0.008, 0.009, 0.1, 6, N.brownDark, x, -0.11, mm(z)));
  }
  for (const s of [-1, 1]) g.add(...railRun([[s * (W / 2 - 0.004), 0.004], [s * (W / 2 - 0.004), L - 0.03]], 0.03, iron));
  // The shelter.
  const z0 = 0.03;
  const z1 = 0.12;
  for (const x of [-0.08, 0.08]) for (const z of [z0, z1]) g.add(cyl(0.0035, 0.0045, 0.08, 6, iron, x, 0, z));
  g.add(blk(0.18, 0.008, z1 - z0 + 0.012, iron, 0, 0.08, (z0 + z1) / 2, FLAT));
  g.add(P(ridgeRoof(0.2, mm(z1 - z0 + 0.03), 0.04), iron, 0, 0.088, (z0 + z1) / 2));
  g.add(box(0.19, 0.008, 0.004, N.cream, 0, 0.085, z1 + 0.007, FLAT));
  g.add(box(0.19, 0.008, 0.004, N.cream, 0, 0.085, z0 - 0.007, FLAT));
  g.add(ball(0.007, gold(), 0, 0.134, (z0 + z1) / 2, FLAT));
  g.add(blk(0.004, 0.012, 0.004, iron, 0.0, 0.068, z1 + 0.01, FLAT));
  g.add(blk(0.01, 0.012, 0.01, lit(), 0.0, 0.056, z1 + 0.01, FLAT));
  g.add(blk(0.09, 0.006, 0.022, N.plankDark, -0.04, 0.018, z0 + 0.02));
  for (const s of [-1, 1]) g.add(blk(0.004, 0.018, 0.018, iron, -0.04 + s * 0.04, 0, z0 + 0.02, FLAT));
  // Bollards, the life ring, the travellers.
  for (const x of [-0.07, 0.07]) {
    g.add(cyl(0.007, 0.008, 0.014, 7, N.black, x, 0, L - 0.012));
    g.add(cyl(0.01, 0.01, 0.003, 7, N.black, x, 0.014, L - 0.012, FLAT));
  }
  g.add(blk(0.004, 0.04, 0.004, iron, W / 2 - 0.006, 0, L - 0.04, FLAT));
  g.add(P(G.tor(0.011, 0.004, 4, 10), N.orange, W / 2 - 0.0005, 0.03, L - 0.04, { r: [0, RIGHT, 0], noCast: true }));
  const folks = [['#e2483d', 0.06, 0.06, SKIN[0], N.copper], ['#3a6fd4', 0.035, 0.09, SKIN[2], null], ['#ffcb2f', 0.075, 0.14, SKIN[1], N.copper], ['#8a63d2', -0.055, 0.15, SKIN[0], '#ff8fb0']];
  for (const [body, x, z, head, hat] of folks) {
    g.add(...folkParts(body, 0.85, x, 0, z, { head }));
    if (hat === N.copper) {
      for (let i = 0; i < 5; i++) {
        const a = (-0.8 + i * 0.4);
        g.add(P(G.cone(0.004, 0.018, 4), N.copper, x + Math.sin(a) * 0.022, 0.142, z + Math.cos(a) * 0.022, { r: [0.5 * Math.cos(a), 0, -0.5 * Math.sin(a)], noCast: true }));
      }
      g.add(cyl(0.028, 0.028, 0.007, 8, N.copper, x, 0.126, z, FLAT));
    } else if (hat) {
      g.add(beam([x + 0.02, 0.09, z], [x + 0.03, 0.2, z], 0.0012, '#ffffff', FLAT));
      g.add(ball(0.018, hat, x + 0.03, 0.218, z, FLAT, 7, 5));
    }
  }
  return g;
}

/**
 * A coin-op viewer on the Battery's railing, swivelling slowly across the harbour; a child on a
 * step stool at the eyepieces, a parent holding a pretzel.
 */
export function nzHarborViewer() {
  const g = group();
  const iron = '#2f7d63';
  g.add(cyl(0.012, 0.016, 0.01, 8, iron, 0, 0, 0));
  g.add(cyl(0.005, 0.006, 0.07, 6, iron, 0, 0.01, 0));
  const head = live(group(0, 0.085, 0));
  head.add(P(G.box(0.036, 0.026, 0.032), '#3fae6a', 0, 0, 0));
  head.add(P(G.cyl(0.006, 0.007, 0.018, 6), N.black, -0.008, 0, 0.022, { r: [RIGHT, 0, 0] }));
  head.add(P(G.cyl(0.006, 0.007, 0.018, 6), N.black, 0.008, 0, 0.022, { r: [RIGHT, 0, 0] }));
  head.add(P(G.box(0.03, 0.01, 0.012), N.black, 0, 0.003, -0.02, FLAT));
  g.add(head);
  head.rotation.y = Math.PI;
  g.add(blk(0.03, 0.016, 0.026, '#ffcb2f', 0, 0, -0.035));
  g.add(...folkParts('#ff8a2a', 0.62, 0, 0.016, -0.036, { head: SKIN[1], hat: '#3a6fd4' }));
  g.add(...folkParts('#4b8ad6', 0.95, 0.05, 0, -0.04, { head: SKIN[1] }));
  g.add(P(G.tor(0.009, 0.004, 4, 8), '#b9773f', 0.07, 0.085, -0.03, { r: [0, 0.6, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    head.rotation.y = Math.PI + Math.sin(env.t * 0.35 + ph) * 0.6;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A fireworks barge, a little flat boat with racks of tubes. Stands on the water. */
function bargeParts() {
  // A fireworks barge: a steel scow, dark rim, racks of mortar tubes aimed a little outward,
  // a crew hut with a lit window, a mast with a pennant, two crew in hard hats.
  const p = [
    blk(0.17, 0.024, 0.074, '#4f5672', 0, -0.012, 0),
    blk(0.176, 0.006, 0.08, '#2f3448', 0, 0.01, 0, FLAT),
    blk(0.15, 0.002, 0.058, '#8b8f9c', 0, 0.012, 0, FLAT),
  ];
  for (const s of [-1, 1]) p.push(box(0.17, 0.002, 0.003, '#ffcb47', 0, 0.006, s * 0.0375, FLAT));
  const tubes = [N.redDark, '#26252e', N.redDark, '#26252e'];
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const x = -0.058 + i * 0.026;
      p.push(cyl(0.0055, 0.0055, 0.03, 6, tubes[(i + (s > 0 ? 1 : 0)) % 4], x, 0.012, s * 0.014, { r: [s * -0.18, 0, 0] }));
      p.push(cyl(0.0042, 0.0042, 0.002, 6, N.black, x + 0, 0.042, s * 0.0195, FLAT));
    }
  }
  p.push(blk(0.022, 0.006, 0.05, '#6a4a30', -0.006, 0.012, 0, FLAT));
  p.push(blk(0.03, 0.03, 0.04, N.white, 0.058, 0.013, 0), blk(0.034, 0.004, 0.044, N.redDark, 0.058, 0.043, 0, FLAT));
  p.push(box(0.016, 0.01, 0.002, lit(), 0.058, 0.03, 0.0205, FLAT), box(0.002, 0.01, 0.016, lit(), 0.0745, 0.03, 0, FLAT));
  p.push(cyl(0.0015, 0.0015, 0.07, 4, N.black, 0.072, 0.047, -0.014, FLAT));
  p.push(P(G.box(0.026, 0.012, 0.0012), '#ffcb47', 0.06, 0.108, -0.014, { r: [0, 0, 0.06], noCast: true }));
  p.push(...folkParts('#ff8a2a', 0.36, -0.075, 0.012, 0.022, { hat: '#ffcb47' }));
  p.push(...folkParts('#2e7bd6', 0.36, 0.03, 0.012, -0.026, { hat: '#ffcb47' }));
  return p;
}

/**
 * Liberty & the Harbor, the little scene (stand it at the face centre). The torch flares on its
 * own; then from two barges in the harbour five rockets go up one after another and burst in
 * coloured stars over the water, and a flock of gulls sweeps in and wheels round the Statue, well
 * above the trees. Then the gulls go on circling.
 */
export function nzLibertyScene() {
  const g = group();
  const BARGES = [[-0.56, 0.9], [0.62, 0.9]];
  for (const [x, z] of BARGES) {
    const b = fuse('nzBarge', bargeParts);
    b.position.set(x, WY, z);
    g.add(b);
  }
  // when, barge, burst x, y, z, colours
  const SHOWS = [
    [1.6, 0, -0.6, 0.86, 0.5, ['#ff5d8f', '#ffd23f']],
    [2.4, 1, 0.72, 0.94, 0.42, ['#6fe0ff', '#ffffff']],
    [3.2, 0, -0.42, 1.04, 0.86, ['#9bff7a', '#ffd23f']],
    [4.1, 1, 0.52, 1.1, 0.95, ['#ff8a2a', '#ff5d8f']],
    [5.2, 0, 0.08, 1.22, -0.3, ['#ffd23f', '#ffffff']],
  ];
  const fib = Array.from({ length: 18 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 18;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const shows = SHOWS.map(([at, b, x, y, z, [c1, c2]], i) => {
    const rocket = ghost(live(P(G.box(0.006, 0.04, 0.006), glow('#fff3b0', '#ffc24a', 1), 0, 0, 0, FLAT)));
    const bloom = ghost(fuse(`nzBloom|${i}`, () => [
      ...fib.map(([px, py, pz], k) => P(G.sph(0.09, 5, 3), glow(k % 2 ? c1 : c2, k % 2 ? c1 : c2, 0.9), px, py, pz, FLAT)),
      P(G.sph(0.25, 6, 4), glow('#ffffff', '#fff3b0', 1), 0, 0, 0, FLAT),
    ]));
    bloom.scale.setScalar(0.001);
    bloom.visible = false;
    rocket.visible = false;
    g.add(rocket, bloom);
    return { at, from: BARGES[b], to: [x, y, z], rocket, bloom };
  });
  const gulls = flight({ key: 'nzFGulls', n: 5, spread: 0.07, body: '#fffaf0', wing: '#c9d2e0', size: 0.9 });
  g.add(gulls);
  span(g, [[-1, 1.3, -1], [1, 0, 1]]);
  const CX = 0.07;
  const CZ = 0.34;
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    for (const { at, from, to, rocket, bloom } of shows) {
      const up = (s - at) / 0.8;
      rocket.visible = up > 0 && up < 1;
      if (rocket.visible) {
        const k = easeOut(up);
        rocket.position.set(lerp(from[0], to[0], k), lerp(WY + 0.05, to[1], k), lerp(from[1], to[2], k));
        aim.set(to[0] - from[0], to[1] - WY, to[2] - from[1]).normalize();
        rocket.quaternion.setFromUnitVectors(UP, aim);
      }
      const k = (s - at - 0.8) / 1.7;
      bloom.visible = k > 0 && k < 1;
      if (bloom.visible) {
        const r = 0.16 * easeOut(k / 0.4) * (1 - smooth((k - 0.6) / 0.4));
        bloom.scale.setScalar(Math.max(0.001, r));
        bloom.position.set(to[0], to[1] - k * 0.06, to[2]);
        bloom.rotation.y = k;
      }
    }
    // The gulls spiral in from beyond the face and then wheel round the Statue.
    const inK = s < 0 ? 0 : smooth((s - 0.6) / 2.6);
    gulls.visible = s >= 0.6;
    const a = (s < 0 ? 0 : s) * 0.5 + 0.3;
    const r = lerp(1.25, 0.5, inK);
    gulls.position.set(CX + Math.cos(a) * r, 0.58 + Math.sin(env.t * 0.9) * 0.03, CZ + Math.sin(a) * r);
    gulls.rotation.set(0, -a, 0.3);
    gulls.userData.flap(env.t);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A channel buoy riding in the harbour (sits on the water): a red cone-topped nun or a green can,
 * a white band, a little cage with a lamp that blinks on its own beat, a ring of foam at the
 * waterline; `gull` sets a gull on top, turning its head now and then. It bobs and rolls.
 */
export function nzBuoy({ kind = 'red', gull = false, seed = 0 } = {}) {
  const g = group();
  const red = kind !== 'green';
  const body = red ? '#e2483d' : '#2e9b6a';
  const dark = red ? '#a92e28' : '#1f6f4b';
  g.add(P(G.tor(0.03, 0.004, 3, 14), mat('#f4fbff', { transparent: true, opacity: 0.75, depthWrite: false }), 0, 0.001, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const bob = live(group());
  g.add(bob);
  bob.add(cyl(0.026, 0.022, 0.016, 10, dark, 0, -0.01, 0));
  if (red) {
    bob.add(cyl(0.024, 0.026, 0.02, 10, body, 0, 0.006, 0));
    bob.add(cyl(0.0245, 0.0245, 0.007, 10, N.white, 0, 0.026, 0));
    bob.add(P(G.cone(mm(0.024), mm(0.032), 10), body, 0, 0.049, 0));
  } else {
    bob.add(cyl(0.022, 0.024, 0.032, 10, body, 0, 0.006, 0));
    bob.add(cyl(0.0225, 0.0225, 0.007, 10, N.white, 0, 0.022, 0));
    bob.add(cyl(0.024, 0.024, 0.004, 10, dark, 0, 0.038, 0));
  }
  const top = red ? 0.064 : 0.042;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    bob.add(cyl(0.0012, 0.0012, 0.024, 4, N.black, Math.sin(a) * 0.009, top, Math.cos(a) * 0.009, FLAT));
  }
  bob.add(cyl(0.011, 0.011, 0.002, 8, N.black, 0, top + 0.024, 0, FLAT));
  const lamp = live(ball(0.0055, glow(red ? '#ff8a7a' : '#9dffb8', red ? '#ff3b2a' : '#3bff7a', 1.2), 0, top + 0.012, 0, FLAT, 8, 6));
  bob.add(lamp);
  if (gull) for (const part of gullParts(0, top + 0.022, 0, 0.6)) bob.add(part);
  const ph = seed * 1.7;
  g.userData.tick = (env) => {
    const t = env.t + ph;
    bob.position.y = Math.sin(t * 1.5) * 0.004;
    bob.rotation.set(Math.sin(t * 1.1) * 0.08, 0, Math.sin(t * 0.8 + 1) * 0.06);
    const blink = (t * 0.5) % 1;
    lamp.scale.setScalar(blink < 0.12 ? 1.25 : 0.55);
  };
  g.userData.tick(STILL, 0);
  return g;
}
nzBuoy.level = 'water';

/**
 * Wake on the water (sits on the water), along +x: the long V a boat leaves behind it, two arms of
 * white dashes spreading from the bow end at +x, and a seam of foam down the middle. The dashes
 * shimmer outward in a slow travelling beat, so the wake looks alive without anything moving.
 */
export function nzWake({ length = 0.4, spread = 0.07, seed = 0 } = {}) {
  const g = group();
  const foam = mat('#f4fbff', { transparent: true, opacity: 0.8, depthWrite: false });
  const thin = mat('#e3f4ff', { transparent: true, opacity: 0.55, depthWrite: false });
  const dashes = [];
  const n = Math.max(5, Math.round(length / 0.045));
  const lean = Math.atan2(spread, length);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = length / 2 - u * length;
    for (const s of [-1, 1]) {
      const d = live(P(G.box(0.034, 0.0016, 0.0045), u < 0.5 ? foam : thin, x, 0.002, s * spread * u, { r: [0, -s * lean, 0], noCast: true }));
      g.add(d);
      dashes.push([d, u, 0]);
    }
    if (u < 0.6 && i % 2 === 0) {
      const m = live(P(G.box(0.024, 0.0016, 0.006), foam, x, 0.002, 0, FLAT));
      g.add(m);
      dashes.push([m, u, 1]);
    }
  }
  const ph = seed * 2.3;
  g.userData.tick = (env) => {
    for (const [d, u, mid] of dashes) {
      const w = 0.5 + 0.5 * Math.sin(env.t * 2.2 + ph - u * 9);
      const fade = 1 - u * 0.55;
      d.scale.set(Math.max(0.05, (0.45 + 0.75 * w) * fade), 1, mid ? 1 : 0.8 + 0.4 * w);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}
nzWake.level = 'water';

// ================================================================ D: the Jigsaw Table

/** The jigsaw: 7 by 5 chunky pieces of 0.15, 0.024 thick, a picture of New York on them. */
const JIG = { C: 7, R: 5, S: 0.15, T: 0.024, MAT: 0.006 };
/** Where the jigsaw stands on face D, and the piece the cat sends home in the scene. */
const JIG_AT = [-0.08, -0.04];
const FLYER = [3, 2];
/** Cells laid on the board; the rest are loose on the desk or in the tray. */
const PLACED = ['XXXXXX.', 'XXXX.XX', 'XXX...X', 'XXXX..X', 'XXX.XX.'];
const isPlaced = (c, r) => PLACED[r][c] === 'X';

/** +1 when the piece on the left (or above) has the knob on the edge it shares with the next. */
const vSign = (c, r) => (dice(c * 7 + r * 13 + 1) > 0.5 ? 1 : -1);
const hSign = (c, r) => (dice(c * 11 + r * 5 + 101) > 0.5 ? 1 : -1);

const KNOB = [[0.35, 0], [0.43, 0.04], [0.423, 0.078], [0.382, 0.149], [0.396, 0.23], [0.459, 0.283], [0.541, 0.283], [0.604, 0.23], [0.618, 0.149], [0.577, 0.078], [0.57, 0.04], [0.65, 0]];

/** The outline of piece (c, r) about its own centre, [x, z] points, pulled in by `inset`. */
function pieceOutline(c, r, inset = 0.0025) {
  const S = JIG.S;
  const h = S / 2;
  const edges = [
    [[-h, -h], [h, -h], [0, -1], r === 0 ? 0 : -hSign(c, r - 1)],
    [[h, -h], [h, h], [1, 0], c === JIG.C - 1 ? 0 : vSign(c, r)],
    [[h, h], [-h, h], [0, 1], r === JIG.R - 1 ? 0 : hSign(c, r)],
    [[-h, h], [-h, -h], [-1, 0], c === 0 ? 0 : -vSign(c - 1, r)],
  ];
  const pts = [];
  for (const [a, b, n, s] of edges) {
    pts.push(a);
    if (!s) continue;
    for (const [u, v] of KNOB) pts.push([a[0] + (b[0] - a[0]) * u + n[0] * v * S * s, a[1] + (b[1] - a[1]) * u + n[1] * v * S * s]);
  }
  return offsetInward(pts, inset);
}

/** Pulls a closed outline of [x, z] points in by d (mitred corners). */
function offsetInward(pts, d) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    area += x0 * z1 - x1 * z0;
  }
  const side = area > 0 ? 1 : -1;
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const n1 = norm2([-(p[1] - a[1]) * side, (p[0] - a[0]) * side]);
    const n2 = norm2([-(b[1] - p[1]) * side, (b[0] - p[0]) * side]);
    const dot = Math.max(0.25, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (d * (n1[0] + n2[0])) / dot, p[1] + (d * (n1[1] + n2[1])) / dot];
  });
}
function norm2([x, z]) {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

function pieceGeo(c, r) {
  return geo(`nzPiece|${c}|${r}`, () => {
    const s = new THREE.Shape(pieceOutline(c, r).map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(s, { depth: JIG.T, bevelEnabled: false });
    g.rotateX(-RIGHT);
    return g;
  });
}

// The picture, in board units (u across 0..7, v down 0..5): a sunny skyline over the water.
const SKY = ['#6cc3f2', '#86cff4', '#a6dcf5', '#c4e8f2', '#3e8ed0'];
const PIC = [
  // clouds
  ['r', 0.55, 0.52, 1.75, 0.8, '#ffffff'], ['r', 0.95, 0.34, 1.45, 0.56, '#ffffff'], ['r', 3.95, 0.58, 4.95, 0.82, '#ffffff'],
  // towers, west to east, with their lit window bands
  ['b', 0.0, 2.6, 0.78, '#e98a5a'], ['b', 0.78, 2.1, 1.36, '#7d8ec7'], ['b', 1.36, 2.9, 2.02, '#f2c14e'], ['b', 2.02, 1.8, 2.58, '#9a6ad1'],
  ['b', 2.58, 2.7, 3.16, '#e56b6b'], ['b', 3.16, 1.55, 3.84, '#d4cde3'], ['r', 3.28, 1.06, 3.72, 1.56, '#d4cde3'], ['r', 3.39, 0.76, 3.61, 1.07, '#d4cde3'],
  ['r', 3.47, 0.22, 3.53, 0.77, '#d4cde3'], ['b', 3.84, 2.4, 4.46, '#4fb3a9'], ['b', 4.46, 1.95, 5.02, '#e98a5a'], ['b', 5.02, 1.7, 5.5, '#b9c4d6'],
  ['r', 5.12, 1.22, 5.4, 1.71, '#eef1f7'], ['r', 5.23, 0.88, 5.29, 1.23, '#eef1f7'], ['b', 5.5, 2.5, 6.22, '#f2c14e'], ['b', 6.22, 2.2, 7.0, '#7d8ec7'],
  // the quay, a cab on it, the waves
  ['r', 0.0, 4.22, 7.0, 4.4, '#e7d8b8'], ['r', 1.55, 4.08, 2.15, 4.3, '#ffcb2f'], ['r', 0.3, 4.55, 1.3, 4.62, '#8fd0f2'],
  ['r', 2.2, 4.75, 3.4, 4.82, '#8fd0f2'], ['r', 4.5, 4.5, 5.6, 4.57, '#8fd0f2'], ['r', 5.8, 4.78, 6.8, 4.85, '#8fd0f2'],
];
const SUN = [5.75, 0.72, 0.42];

/** The picture's flat shapes as [u0, v0, u1, v1, colour, layer]: buildings get window bands. */
function pictureRects() {
  const out = [];
  for (const e of PIC) {
    if (e[0] === 'r') out.push([e[1], e[2], e[3], e[4], e[5], 0]);
    else {
      const [, u0, v0, u1, color] = e;
      out.push([u0, v0, u1, 4.25, color, 0]);
      for (let v = v0 + 0.28; v < 4.0; v += 0.42) out.push([u0 + 0.1, v, u1 - 0.1, v + 0.08, '#fff1b8', 1]);
    }
  }
  return out;
}
const RECTS = pictureRects();

/** The colour of the picture at (u, v): the last flat shape over it, or the sky. */
function colourAt(u, v) {
  let out = SKY[Math.min(4, Math.floor(v))];
  for (const [u0, v0, u1, v1, color, layer] of RECTS) if (!layer && u >= u0 && u <= u1 && v >= v0 && v <= v1) out = color;
  return out;
}

/** The parts of piece (c, r) about its centre, standing on y = 0: the piece and its bit of the picture. */
function pieceParts(c, r, back = false) {
  const parts = [P(pieceGeo(c, r), back ? '#dccfb4' : colourAt(c + 0.5, r + 0.5), 0, 0, 0)];
  if (back) return parts;
  const S = JIG.S;
  const i0 = 0.016;
  for (const [u0, v0, u1, v1, color, layer] of RECTS) {
    const a0 = Math.max(u0, c + i0);
    const a1 = Math.min(u1, c + 1 - i0);
    const b0 = Math.max(v0, r + i0);
    const b1 = Math.min(v1, r + 1 - i0);
    if (a1 - a0 < 0.03 || b1 - b0 < 0.03) continue;
    parts.push(box((a1 - a0) * S, 0.002, (b1 - b0) * S, color, ((a0 + a1) / 2 - c - 0.5) * S, JIG.T + 0.001 + layer * 0.0012, ((b0 + b1) / 2 - r - 0.5) * S, FLAT));
  }
  const [su, sv, sr] = SUN;
  if (Math.floor(su) === c && Math.floor(sv) === r) {
    parts.push(cyl(sr * S, sr * S, 0.002, 14, '#ffd23f', (su - c - 0.5) * S, JIG.T, (sv - r - 0.5) * S, FLAT));
    parts.push(cyl(sr * S * 0.66, sr * S * 0.66, 0.002, 12, '#fff0a0', (su - c - 0.5) * S, JIG.T + 0.0012, (sv - r - 0.5) * S, FLAT));
  }
  return parts;
}

/** Where cell (c, r)'s centre lies on the board, about the board's middle. */
const cellAt = (c, r) => [mm((c - (JIG.C - 1) / 2) * JIG.S), mm((r - (JIG.R - 1) / 2) * JIG.S)];

/** Loose pieces on the desk, in the jigsaw's frame: cell, x, z, turn, face down. */
const LOOSE = [[[3, 4], -0.1, 0.59, -0.4, false], [[4, 3], 0.13, 0.62, 2.2, true]];

/**
 * The hero's jigsaw of New York, half done, on a green felt mat: chunky pieces with real knobs and
 * holes, a sunny skyline with the Empire State in the middle of it, the edge nearly finished and a
 * hole at the very centre waiting for its piece; a few pieces lie loose about it, one face down.
 */
export function nzJigsaw() {
  const g = group();
  const mw = JIG.C * JIG.S + 0.16;
  const md = JIG.R * JIG.S + 0.14;
  g.add(P(slab(roundedRect(mm(mw), mm(md), 0.04), 0, JIG.MAT), '#2f7d63', 0, 0, 0));
  g.add(P(slab(roundedRect(mm(mw - 0.03), mm(md - 0.03), 0.03), JIG.MAT, 0.0008), '#3a8d70', 0, 0, 0, FLAT));
  for (let r = 0; r < JIG.R; r++) {
    for (let c = 0; c < JIG.C; c++) {
      if (!isPlaced(c, r)) continue;
      const [x, z] = cellAt(c, r);
      g.add(...moveParts(pieceParts(c, r), x, JIG.MAT, z));
    }
  }
  for (const [[c, r], x, z, turn, back] of LOOSE) {
    const parts = pieceParts(c, r, back);
    g.add(...moveParts(parts, x, back ? 0 : 0, z, turn));
  }
  return g;
}

/** The box's lid picture: the same skyline, `w` by `d`, lying on y = 0, as parts. */
function lidPicture(w, d) {
  const parts = [];
  const ku = w / 7;
  const kv = d / 5;
  SKY.forEach((c, r) => parts.push(box(w, 0.002, kv, c, 0, 0.001, (r + 0.5) * kv - d / 2, FLAT)));
  for (const [u0, v0, u1, v1, color, layer] of RECTS) {
    parts.push(box((u1 - u0) * ku, 0.002, (v1 - v0) * kv, color, ((u0 + u1) / 2) * ku - w / 2, 0.002 + layer * 0.0012, ((v0 + v1) / 2) * kv - d / 2, FLAT));
  }
  parts.push(cyl(SUN[2] * ku, SUN[2] * ku, 0.002, 14, '#ffd23f', SUN[0] * ku - w / 2, 0.002, SUN[1] * kv - d / 2, FLAT));
  return parts;
}

const MUG = { R: 0.1, H: 0.2 };

/**
 * The puzzle box's lid leaning back against a big mug of cocoa: the lid shows the whole picture
 * in a navy frame; the cocoa has marshmallows floating in it and steam curling up.
 */
export function nzLidAndMug() {
  const g = group();
  // The lid: a panel with the picture on its face and a rim behind, leaning at 64 degrees.
  const LW = 0.46;
  const LD = 0.34;
  const RIM = 0.034;
  const lid = group();
  lid.add(box(LW, 0.006, LD, N.navy, 0, -0.003, 0));
  for (const s of [-1, 1]) {
    lid.add(box(LW, RIM, 0.006, N.navy, 0, -RIM / 2, s * (LD / 2 - 0.003)));
    lid.add(box(0.006, RIM, LD, N.navy, s * (LW / 2 - 0.003), -RIM / 2, 0));
  }
  lid.add(...moveParts(lidPicture(LW - 0.05, LD - 0.06), 0, 0.0, -0.006));
  lid.add(box(LW - 0.02, 0.0025, 0.016, '#fff1d6', 0, 0.0012, LD / 2 - 0.016, FLAT));
  for (let i = 0; i < 5; i++) lid.add(box(0.018, 0.003, 0.008, ['#e2483d', '#ffcb2f', '#3fae6a', '#6cc3f2', '#ff8fb0'][i], -0.1 + i * 0.05, 0.0025, LD / 2 - 0.016, FLAT));
  const a = 1.12;
  lid.rotation.x = a;
  const ty = RIM * Math.cos(a) + (LD / 2) * Math.sin(a) + 0.001;
  lid.position.set(0, ty, 0.1);
  g.add(lid);
  // The mug, set where the lid's top edge rests on its rim.
  const zTopEdge = 0.1 - (LD / 2) * Math.cos(a) + 0.0;
  const yRim = MUG.H;
  // The back of the panel (its underside) at the rim's height.
  const zAt = (y) => {
    // A point of the underside, local (0, -0.006, zl): y' = ty - 0.006 cos a - zl sin a ... solve for zl.
    const zl = (ty - 0.006 * Math.cos(a) - y) / Math.sin(a);
    return 0.1 + (-0.006) * Math.sin(a) + zl * Math.cos(a);
  };
  const mz = mm(zAt(yRim) - MUG.R - 0.004);
  const mx = 0.17;
  void zTopEdge;
  g.add(P(turned([[0, 0], [0.094, 0], [MUG.R, 0.008], [MUG.R, MUG.H], [0.088, MUG.H], [0.088, 0.024], [0, 0.024]], 18), N.white, mx, 0, mz));
  g.add(cyl(MUG.R + 0.002, MUG.R + 0.002, 0.03, 18, N.red, mx, 0.12, mz, FLAT));
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * TAU;
    g.add(ball(0.009, N.white, mx + Math.sin(ang) * (MUG.R + 0.004), 0.135, mz + Math.cos(ang) * (MUG.R + 0.004), FLAT, 5, 3));
  }
  g.add(P(G.tor(0.048, 0.013, 5, 12, Math.PI), N.red, mx + MUG.R + 0.002, 0.105, mz, { r: [0, 0, -RIGHT] }));
  g.add(cyl(0.087, 0.087, 0.004, 16, '#6b3a22', mx, 0.168, mz, FLAT));
  for (const [dx, dz, c, ry] of [[-0.03, 0.02, N.white, 0.3], [0.02, -0.03, '#ffd0dc', 1.1], [0.035, 0.03, N.white, -0.4], [-0.01, -0.045, N.white, 0.8]]) {
    g.add(P(G.box(0.028, 0.02, 0.028), c, mx + dx, 0.174, mz + dz, { r: [0.2, ry, 0.15] }));
  }
  g.add(cyl(0.13, 0.13, 0.006, 16, '#c9693f', mx, 0, mz, FLAT));
  const steam = [0, 1, 2].map((i) => {
    const p = ghost(live(P(G.ico(0.022, 0), '#ffffff', 0, 0, 0, FLAT)));
    g.add(p);
    return p;
  });
  g.userData.tick = (env, ph = 0) => {
    steam.forEach((p, i) => {
      const k = ((env.t * 0.35 + i / 3 + ph * 0.1) % 1 + 1) % 1;
      p.position.set(mx + Math.sin(k * 6 + i * 2) * 0.03, 0.2 + k * 0.22, mz - 0.02 + Math.cos(k * 5 + i) * 0.02);
      p.scale.setScalar(0.4 + k * 1.2 * (1 - k * 0.6));
      p.visible = k < 0.92;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The box itself, its lid off: navy sides with a white band, and inside a heap of the pieces
 * still to do, picture up and picture down.
 */
export function nzPieceTray() {
  const g = group();
  const W = 0.4;
  const D = 0.28;
  const Hh = 0.05;
  g.add(blk(W, 0.006, D, N.navy, 0, 0, 0));
  for (const s of [-1, 1]) {
    g.add(blk(W, Hh, 0.008, N.navy, 0, 0, s * (D / 2 - 0.004)));
    g.add(blk(0.008, Hh, D, N.navy, s * (W / 2 - 0.004), 0, 0));
    g.add(box(W + 0.002, 0.008, 0.002, '#fff1d6', 0, 0.03, s * (D / 2 + 0.0002), FLAT));
    g.add(box(0.002, 0.008, D + 0.002, '#fff1d6', s * (W / 2 + 0.0002), 0.03, 0, FLAT));
  }
  const heap = [
    [[4, 1], -0.115, 0.006, -0.05, 0.4, false], [[4, 2], 0.0, 0.006, 0.05, -0.7, true], [[6, 4], 0.115, 0.006, -0.045, 0.1, false],
    [[5, 3], -0.06, 0.028, 0.01, 1.9, false], [[6, 0], 0.07, 0.028, 0.0, -2.6, false], [[5, 2], 0.0, 0.05, -0.01, 0.9, false],
  ]
  for (const [[c, r], x, y, z, ry, back] of heap) g.add(...moveParts(pieceParts(c, r, back), x, y, z, ry, 0.85));
  return g;
}

/**
 * An angled desk lamp, red, its foot in the corner and its arms reaching over the jigsaw: two
 * pairs of rods, springs, a cone of a shade with the bulb glowing inside. Turned by `turn`.
 */
export function nzDeskLamp({ turn = -0.75 } = {}) {
  const g = group();
  const arm = group();
  arm.rotation.y = turn;
  const red = N.red;
  arm.add(cyl(0.085, 0.095, 0.022, 14, red, 0, 0, 0));
  arm.add(cyl(0.06, 0.07, 0.01, 12, N.redDark, 0, 0.022, 0, FLAT));
  arm.add(cyl(0.018, 0.022, 0.03, 8, '#cfd3de', 0, 0.03, 0));
  const k0 = [0, 0.065, 0];
  const k1 = [0.12, 0.36, 0];
  const k2 = [0.34, 0.34, 0];
  for (const s of [-1, 1]) {
    arm.add(beam([k0[0], k0[1], s * 0.012], [k1[0], k1[1], s * 0.012], 0.008, red));
    arm.add(beam([k1[0], k1[1], s * 0.012], [k2[0], k2[1], s * 0.012], 0.007, red));
  }
  for (const k of [k0, k1]) arm.add(P(G.cyl(0.016, 0.016, 0.034, 10), '#cfd3de', k[0], k[1], 0, { r: [RIGHT, 0, 0] }));
  // Springs along the lower arm.
  const coil = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const a = i * 1.3;
    coil.push([0.02 + t * 0.09 + Math.cos(a) * 0.006, 0.1 + t * 0.22, Math.sin(a) * 0.006 + 0.03]);
  }
  arm.add(P(bar(coil, 0.0018, { sides: 3, seg: 48 }), '#cfd3de', 0, 0, 0, FLAT));
  arm.add(beam([0.015, 0.09, 0.03], [0.02, 0.1, 0.03], 0.003, '#cfd3de', FLAT));
  // The head: a knuckle, the shade tipped down toward the board, the bulb.
  const head = group(k2[0], k2[1], 0);
  head.rotation.z = -0.5;
  head.add(P(G.sph(0.022, 8, 6), red, 0, 0, 0));
  head.add(P(turned([[0.02, 0], [0.03, 0.012], [0.07, 0.07], [0.078, 0.082], [0.06, 0.082], [0.022, 0.016], [0.0, 0.016]], 14), red, 0.02, 0, 0, { r: [0, 0, Math.PI] }));
  head.add(P(G.sph(0.034, 10, 8), glow('#fff8d8', '#ffe28a', 1), 0.02, -0.06, 0, FLAT));
  head.add(P(G.tor(0.072, 0.004, 4, 16), '#cfd3de', 0.02, -0.08, 0, { r: [RIGHT, 0, 0], noCast: true }));
  arm.add(head);
  g.add(arm);
  return g;
}

/**
 * A slice of pizza on a plate on a checked napkin: crust, cheese running over the edge, pepperoni
 * and basil, a bite taken from the tip; the crust of the last slice beside it.
 */
export function nzPizzaPlate() {
  const g = group();
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      g.add(box(0.07, 0.003, 0.07, (i + j) % 2 ? N.red : N.white, -0.175 + i * 0.07, 0.0015, -0.175 + j * 0.07, FLAT));
    }
  }
  g.add(P(turned([[0, 0], [0.13, 0], [0.17, 0.02], [0.185, 0.026], [0.178, 0.03], [0.14, 0.014], [0, 0.014]], 20), N.white, 0, 0.003, 0));
  g.add(P(G.tor(0.168, 0.003, 3, 24), N.navy, 0, 0.026, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const slice = group(0, 0.017, 0);
  slice.rotation.y = 0.4;
  // The dough, with a bite out of the tip.
  const outline = [[-0.12, -0.012], [-0.115, -0.02], [-0.1, -0.026], [0.1, -0.1], [0.115, -0.07], [0.12, 0], [0.115, 0.07], [0.1, 0.1], [-0.1, 0.026], [-0.115, 0.02], [-0.12, 0.012], [-0.105, 0.0]];
  slice.add(P(polySlab(outline, 0, 0.01), '#f0c27a'));
  slice.add(P(polySlab([[-0.096, -0.02], [0.095, -0.088], [0.105, 0], [0.095, 0.088], [-0.096, 0.02], [-0.104, 0]], 0.01, 0.006), '#ffd04d'));
  slice.add(P(bar([[0.1, 0.012, -0.104], [0.118, 0.014, -0.05], [0.122, 0.015, 0], [0.118, 0.014, 0.05], [0.1, 0.012, 0.104]], 0.014, { sides: 6, seg: 10 }), '#e3a24a'));
  for (const [x, z] of [[0.04, -0.03], [0.06, 0.045], [-0.02, 0.0], [0.085, -0.005]]) slice.add(cyl(0.018, 0.018, 0.005, 9, '#c8402e', x, 0.016, z, FLAT));
  for (const [x, z, ry] of [[0.01, 0.03, 0.4], [0.07, -0.06, -0.8]]) slice.add(P(G.sph(1, 5, 3), '#3fae6a', x, 0.018, z, { s: [0.014, 0.003, 0.007], r: [0, ry, 0], noCast: true }));
  slice.add(P(G.sph(1, 6, 4), '#ffd04d', 0.02, 0.004, 0.068, { s: [0.012, 0.012, 0.03], r: [0, -0.3, 0] }));
  g.add(slice);
  g.add(P(bar([[-0.08, 0.03, 0.12], [-0.02, 0.03, 0.14], [0.04, 0.03, 0.13]], 0.013, { sides: 6, seg: 8 }), '#e3a24a', 0, 0, 0));
  return g;
}

/** A yellow pencil lying along X, its sharpened tip toward +x; a red sharpener and its curls of shavings. */
export function nzPencil() {
  const g = group();
  const r = 0.022;
  const L = 0.44;
  const along = (len, color, x, seg = 6) => P(G.cyl(r, r, mm(len), seg), color, x, r, 0, { r: [0, 0, RIGHT] });
  g.add(along(L, '#ffc52e', 0));
  g.add(along(0.03, '#cfd3de', -L / 2 - 0.015, 10));
  for (const dx of [-0.008, 0.008]) g.add(P(G.cyl(r + 0.0025, r + 0.0025, 0.004, 10), '#a9afc2', -L / 2 - 0.015 + dx, r, 0, { r: [0, 0, RIGHT], noCast: true }));
  g.add(P(G.cyl(r * 0.96, r * 0.96, 0.034, 10), '#ff8fb0', -L / 2 - 0.047, r, 0, { r: [0, 0, RIGHT] }));
  g.add(P(G.cone(r, 0.075, 6), '#f1d3a0', L / 2 + 0.0375, r, 0, { r: [0, 0, -RIGHT] }));
  g.add(P(G.cone(r * 0.32, 0.024, 6), '#3d3a48', L / 2 + 0.063, r, 0, { r: [0, 0, -RIGHT], noCast: true }));
  // The sharpener and three curls of shavings, yellow-edged.
  g.add(blk(0.05, 0.034, 0.04, '#e2483d', 0.12, 0, 0.11));
  g.add(P(G.cyl(0.013, 0.013, 0.006, 10), N.black, 0.095, 0.017, 0.11, { r: [0, 0, RIGHT], noCast: true }));
  g.add(box(0.03, 0.002, 0.03, '#cfd3de', 0.12, 0.035, 0.11, FLAT));
  for (const [x, z, a] of [[0.2, 0.08, 0.3], [0.18, 0.15, 2.1], [0.26, 0.12, 4.2]]) {
    g.add(P(G.tor(0.018, 0.005, 3, 10, 4.6), '#f1d3a0', x, 0.006, z, { r: [RIGHT, 0, a], noCast: true }));
    g.add(P(G.tor(0.022, 0.0025, 3, 10, 4.6), '#ffc52e', x, 0.006, z, { r: [RIGHT, 0, a], noCast: true }));
  }
  return g;
}

/**
 * A snow globe of the city: a turned wooden foot with a gilt band, and under the glass the Empire
 * State on a snowy hill with two little trees and a yellow cab; the snow whirls when the face is
 * finished and then drifts.
 */
export function nzSnowGlobe() {
  const g = group();
  g.add(P(turned([[0, 0], [0.12, 0], [0.122, 0.012], [0.11, 0.045], [0.098, 0.062], [0, 0.062]], 16), '#8e5632'));
  g.add(cyl(0.113, 0.113, 0.01, 16, gold(), 0, 0.03, 0, FLAT));
  const C = 0.16;
  g.add(P(G.dome(0.098, 16, 4), '#fbfbff', 0, 0.062, 0, { s: [1, 0.14, 1] }));
  // The tower, stepped, with its spire.
  const tw = '#d4cde3';
  g.add(blk(0.04, 0.06, 0.036, tw, 0, 0.066, 0));
  g.add(blk(0.03, 0.03, 0.026, tw, 0, 0.126, 0));
  g.add(blk(0.018, 0.016, 0.016, tw, 0, 0.156, 0));
  g.add(cyl(0.003, 0.004, 0.034, 5, tw, 0, 0.172, 0, FLAT));
  for (let i = 0; i < 4; i++) g.add(box(0.03, 0.004, 0.0372, '#fff1b8', 0, 0.08 + i * 0.012, 0, FLAT));
  for (const [x, z] of [[-0.055, 0.025], [0.05, -0.035]]) {
    g.add(P(G.cone(0.018, 0.04, 6), '#2f9b78', x, 0.09, z));
    g.add(P(G.cone(0.01, 0.014, 6), '#fbfbff', x, 0.103, z, FLAT));
  }
  g.add(blk(0.03, 0.012, 0.016, '#ffcb2f', 0.03, 0.07, 0.05));
  g.add(blk(0.016, 0.007, 0.014, '#ffcb2f', 0.03, 0.082, 0.05, FLAT));
  g.add(P(G.sph(0.12, 16, 12), glassClear(), 0, C, 0, FLAT));
  g.add(P(G.sph(0.012, 6, 4), glow('#ffffff', '#ffffff', 0.4), -0.06, C + 0.07, 0.07, FLAT));
  // The snow: flakes at radius 0.04 to 0.085 from the middle, so that as it whirls none of it
  // meets the tower or the trees, and all of it stays inside the glass.
  const snow = ghost(fuse('nzGlobeSnow', () => Array.from({ length: 16 }, (_, i) => {
    const a = i * 2.39996;
    const rr = 0.04 + dice(i + 3) * 0.045;
    const y = -0.03 + dice(i * 2 + 7) * 0.075;
    return P(G.box(0.006, 0.006, 0.006), '#ffffff', Math.cos(a) * rr, y, Math.sin(a) * rr, { r: [i, i * 2, 0], noCast: true });
  })));
  snow.position.set(0, C, 0);
  g.add(snow);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const whirl = s < 0 ? 0 : hump(s, 0.3, 6.5);
    snow.rotation.y = env.t * 0.25 + (s < 0 ? 0 : 6 * smooth(s / 6.5)) + ph;
    snow.position.y = C + Math.sin(env.t * 0.8 + ph) * 0.004 + whirl * 0.006;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A ginger cat curled up asleep, nose toward +x: the body only (head, paw, tail move). */
function catBodyParts() {
  return [
    P(G.sph(1, 10, 7), N.ginger, 0, 0.05, 0, { s: [0.11, 0.062, 0.088] }),
    ...[-0.045, -0.005, 0.035].map((x) => P(G.sph(1, 8, 5), N.gingerDark, x, 0.051, 0, { s: [0.013, 0.063, 0.082], noCast: true })),
    P(G.sph(1, 8, 5), N.white, 0.05, 0.03, 0.03, { s: [0.04, 0.03, 0.05], noCast: true }),
  ];
}

/** The cat's head, at its neck, looking toward +x. */
function catHeadParts() {
  return [
    P(G.sph(0.046, 10, 7), N.ginger, 0.03, 0.0, 0),
    P(G.sph(1, 7, 5), N.white, 0.062, -0.012, 0, { s: [0.022, 0.018, 0.026], noCast: true }),
    P(G.sph(0.006, 5, 4), '#ff8fb0', 0.075, 0.0, 0, FLAT),
    ...[-1, 1].map((s) => P(G.cone(0.017, 0.034, 4), N.ginger, 0.022, 0.04, s * 0.026, { r: [s * 0.35, Math.PI / 4, 0] })),
    ...[-1, 1].map((s) => P(G.cone(0.008, 0.018, 4), '#ffb3c6', 0.03, 0.038, s * 0.025, { r: [s * 0.35, Math.PI / 4, 0], noCast: true })),
    P(G.box(0.03, 0.004, 0.03), N.gingerDark, 0.035, 0.044, 0, { noCast: true }),
  ];
}

/**
 * The Jigsaw Table, the little scene (stand it at the face centre). A ginger cat sleeps curled in
 * the south-west corner. When the face is finished she wakes, lifts her head, looks at the piece
 * lying past her tail, and pats it: it hops up, turns over once in the air and drops straight down
 * into the hole at the middle of the jigsaw, with a twinkle. She watches, yawns, and curls up
 * again; then only her tail and her breathing move.
 */
export function nzJigsawScene() {
  const g = group();
  const CAT = [-0.72, 0.68];
  const cat = group(CAT[0], 0, CAT[1]);
  cat.rotation.y = 0.35;
  g.add(cat);
  const body = fuse('nzCatBody', catBodyParts);
  cat.add(body);
  const tail = live(group(0, 0.016, 0));
  tail.add(P(G.tor(0.118, 0.016, 5, 12, 2.4), N.ginger, 0, 0, 0, { r: [RIGHT, 0, -0.2] }));
  tail.add(P(G.sph(0.018, 6, 4), N.white, Math.cos(-0.2 + 0) * 0.118, 0, Math.sin(0.2) * 0.118, FLAT));
  cat.add(tail);
  const neck = live(group(0.075, 0.07, 0.035));
  cat.add(neck);
  neck.add(fuse('nzCatHead', catHeadParts));
  const shut = live(group());
  for (const s of [-1, 1]) shut.add(box(0.004, 0.003, 0.014, N.black, 0.071, 0.012, s * 0.017, FLAT));
  const open = live(group());
  for (const s of [-1, 1]) {
    open.add(P(G.sph(0.007, 6, 4), '#9be15d', 0.069, 0.012, s * 0.017, FLAT));
    open.add(box(0.003, 0.009, 0.003, N.black, 0.075, 0.012, s * 0.017, FLAT));
  }
  neck.add(shut, open);
  const paw = live(P(G.sph(1, 7, 5), N.ginger, 0, 0, 0, { s: [0.036, 0.014, 0.017] }));
  const pawTip = live(P(G.sph(0.012, 6, 4), N.white, 0, 0, 0, FLAT));
  cat.add(paw, pawTip);
  // The piece: it lies past her tail, then flies home into the jigsaw.
  const [fc, fr] = FLYER;
  const piece = ghost(fuse(`nzPieceFig|${fc}|${fr}`, () => pieceParts(fc, fr)));
  g.add(piece);
  const [hx, hz] = cellAt(fc, fr);
  const HOME = [JIG_AT[0] + hx, JIG.MAT, JIG_AT[1] + hz];
  const START = [-0.47, 0, 0.6];
  const YAW0 = 0.9;
  const twinkle = ghost(fuse('nzTwinkle', () => Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU;
    return P(G.box(0.2, 0.2, 0.2), glow('#fff3b0', '#ffd23f', 1), Math.sin(a), 0.3 * (i % 2), Math.cos(a), { r: [i, i, 0], noCast: true });
  })));
  twinkle.visible = false;
  twinkle.scale.setScalar(0.01);
  g.add(twinkle);
  span(g, [[-1, 0.4, -1], [1, 0, 1]]);
  // The paw's way, in the cat's frame: from tucked under her chest, over the tail, onto the piece.
  const toCat = (x, z) => {
    const dx = x - CAT[0];
    const dz = z - CAT[1];
    const c = Math.cos(-0.35);
    const s = Math.sin(-0.35);
    return [dx * c + dz * s, -dx * s + dz * c];
  };
  const [px, pz] = toCat(START[0], START[2]);
  const reachTo = Math.hypot(px, pz) - 0.075;
  const dir = [px / Math.hypot(px, pz), pz / Math.hypot(px, pz)];
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    // ---- waking and sleeping again
    const awake = s < 0 ? 0 : smooth((s - 0.9) / 0.6) * (1 - smooth((s - 6.6) / 0.9));
    neck.position.set(0.075 + awake * 0.012, 0.07 + awake * 0.04, 0.035);
    const look = s < 3.4 ? smooth((s - 1.6) / 0.5) * 0.55 : lerp(0.55, -0.5, smooth((s - 3.4) / 0.8));
    neck.rotation.set(0, awake * (s < 0 ? 0 : look), awake * 0.25 + hump(s, 5.4, 6.2) * 0.35);
    const eyes = s > 1.1 && s < 6.9;
    open.visible = eyes;
    shut.visible = !eyes;
    // ---- the pat: out over the tail at 1.9, down onto the piece at 2.3, back by 3.0
    const out = s < 0 ? 0 : smooth((s - 1.9) / 0.4) * (1 - smooth((s - 2.6) / 0.4));
    const down = hump(s, 2.15, 2.55);
    const r = lerp(0.07, reachTo - 0.012, out);
    const py = lerp(0.03, 0.058, out) - down * 0.022;
    paw.position.set(dir[0] * r * 0.82, py, dir[1] * r * 0.82);
    paw.rotation.set(0, -Math.atan2(dir[1], dir[0]), 0);
    pawTip.position.set(dir[0] * r, py - 0.002, dir[1] * r);
    paw.visible = out > 0.02;
    pawTip.visible = out > 0.02;
    // ---- the piece: home from 2.45 to 4.15, a flip in the air, straight down at the end
    const k = s < 0 ? 0 : clamp01((s - 2.45) / 1.7);
    const kh = smooth(Math.min(1, k / 0.78));
    piece.position.set(lerp(START[0], HOME[0], kh), lerp(START[1], HOME[1], k) + Math.sin(Math.PI * Math.min(1, k / 0.98)) * 0.3 * (k < 0.78 ? 1 : 1), lerp(START[2], HOME[2], kh));
    piece.rotation.set(TAU * smooth((k - 0.08) / 0.62), lerp(YAW0, 0, smooth(k / 0.75)), 0);
    // ---- the twinkle where it lands
    const tw = (s - 4.15) / 0.8;
    twinkle.visible = tw > 0 && tw < 1;
    if (twinkle.visible) {
      const rr = 0.04 + easeOut(tw) * 0.12;
      twinkle.scale.set(rr, rr * 0.6 * (1 - tw * 0.5), rr);
      twinkle.position.set(HOME[0], HOME[1] + JIG.T + 0.02 + tw * 0.03, HOME[2]);
      twinkle.rotation.y = tw * 1.5;
    }
    // ---- breathing and the tail
    body.scale.set(1, 1 + Math.sin(env.t * 1.6) * 0.03, 1);
    tail.rotation.y = Math.sin(env.t * (awake > 0.2 ? 2.4 : 0.7)) * (0.06 + awake * 0.1);
  };
  g.userData.tick(STILL, 0);
  return g;
}
