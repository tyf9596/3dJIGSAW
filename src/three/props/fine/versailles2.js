// Versailles, west of Paris (level 6), second half. See docs/modelling.md.
//
// Two double faces of the brick: F, the gardens south of the palace (the Orangerie under its
// terrace, the Latona fountain, the Colonnade, embroidery beds, clipped yews, marbles, gardeners)
// and D, the Queen's hamlet round its pond (thatch, timber, rose brick, kitchen gardens, beasts).
// Every export is a prop builder and starts with `vb`. Things stand on y = 0, fronts toward +z;
// whatever moves is a plain function of the clocks it is given.
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, archWall, pierced, turned, bar, ridgeRoof, polySlab, railing } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, lerp, sinceOf, dice, STILL, along, pathLength, span,
  flight, burst, burstPose, WATER_DROPS, trot, runAlong, cycle, dogParts, duckParts,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;

const K = {
  // the gardens: pale gold stone, white and coloured marble, gilding, clipped green, gravel
  stone: '#f5e0b0', stoneLight: '#fbecc8', stoneShade: '#e2c68c', stoneDark: '#c8a870', carved: '#fff8ea',
  marble: '#fffaf0', marbleShade: '#ebe1cf', rose: '#f2a79b', roseDark: '#de8a80', sea: '#a6dcc6', turquin: '#a9bce0', breche: '#c9a6d8',
  gold: '#ffcb47', window: '#3d5b8a', glass: '#7fa6d6', door: '#6f9c86', doorDark: '#55806c',
  gravel: '#f1e2c4', gravelRed: '#d9806a', gravelBlack: '#5b5566', gravelYellow: '#f4cf6e', gravelBlue: '#9fb6d8',
  box: '#1f8a4c', boxDark: '#176f3f', boxLight: '#2ca35a', boxPale: '#49bb66', yew: '#12603c', yewLight: '#1b7a4a',
  lawn: '#7ccf5c', lawnDark: '#63b84e', earth: '#8a5a3c', water: '#45bdf0', waterPale: '#bfe9fb',
  tub: '#fdf8ec', tubPanel: '#dce6d8',
  // the hamlet: thatch, timber, plaster, rose brick, kitchen-garden colours
  thatch: '#e9bd5e', thatchShade: '#d3a046', thatchDark: '#b5823a', straw: '#f6dc8a', moss: '#8fbf4f',
  timber: '#7a4a2e', timberDark: '#5e3822', plank: '#b9814e', plankDark: '#96633a',
  plaster: '#fff3dc', plasterShade: '#f1dfbf', brick: '#e08f78', brickDark: '#c97560', tile: '#d9694f', tileDark: '#bd5340',
  rough: '#d9cdb8', roughDark: '#bfb19a', cobble: '#cfc3ad',
  shutterBlue: '#4f8fd0', shutterGreen: '#5fae7a', shutterRed: '#c9584a', faience: '#3a6fd4',
  wool: '#fff6e6', woolShade: '#eadcc4', face: '#4b3a36', ribbonPink: '#ff7fb0', ribbonBlue: '#4f9bf0',
  red: '#e4483c', blue: '#3a6fd4', white: '#fffaf0', pink: '#ff8fb0', yellow: '#ffd24d', violet: '#b594ff', orange: '#ff9a3c', teal: '#2fb8a8',
  iron: '#4b3f52', dark: '#3d2b35',
};
const gilt = () => glow(K.gold, '#ffab00', 0.45);
const wet = () => mat(K.water, { emissive: K.water, emissiveIntensity: 0.3 });
/** Water in the air: jets, arcs, spray. */
const spray = () => mat('#f2fbff', { transparent: true, opacity: 0.86, emissive: '#bfe9fb', emissiveIntensity: 0.6 });

/** A box by its centre. */
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
/** A squashed or stretched ball: radii rx, ry, rz. */
const egg = (c, x, y, z, rx, ry, rz, o, w = 7, h = 5) => P(G.sph(1, w, h), c, x, y, z, { ...o, s: [rx, ry, rz] });
/** A faceted lump. */
const lump = (c, x, y, z, rx, ry = rx, rz = rx, detail = 0, o) => P(G.ico(1, detail), c, x, y, z, { ...o, s: [rx, ry, rz] });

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
const between = (q, a, b) => a + (b - a) * q();
const whole = (seed) => Math.floor(Number(seed) || 0);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
const spinQ = new THREE.Quaternion();
const turnBy = new THREE.Euler();

/** A square bar from a to b ([x, y, z] each), `w` thick: beams, arms, poles, rails. */
function stick(c, a, b, w = 0.008, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.box(mm(w), mm(len), mm(w)), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(len));
  return m;
}

/** A flat board from a to b: `w` wide across, `t` thick. */
function board(c, a, b, w, t, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.box(mm(w), mm(len), mm(t)), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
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

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out from the centre. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/** Frames round an upright axis: `n` of them `reach` out, each looking outward, holding what `make(i, a)` returns. */
function ringOf(g, n, reach, { cx = 0, cz = 0, y = 0, turn = 0 }, make) {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    const s = group(cx + Math.sin(a) * reach, y, cz + Math.cos(a) * reach, ...make(i, a));
    s.rotation.y = a;
    g.add(s);
  }
}

/**
 * A wall front of any outline ([x, y] points, counter-clockwise) with openings through it,
 * `depth` thick toward +z from z = 0. Holes are [x, y, width, height, kind]: 0 square, 1 a round
 * arch on top, 2 round (y its lowest point).
 */
function holedPoly(outline, holes, depth, arc = 5) {
  return geo(`vb|holed|${JSON.stringify(outline)}|${JSON.stringify(holes)}|${depth}|${arc}`, () => {
    const s = new THREE.Shape();
    s.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < outline.length; i++) s.lineTo(outline[i][0], outline[i][1]);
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
 * A solid lofted through rectangles: each ring is [w, d, y, ox, oz], foot to top. Thatch roofs
 * (a thick eave, a swelling slope, a ridge), haystacks, anything that tapers in steps.
 */
function loft(rings) {
  return geo(`vb|loft|${JSON.stringify(rings)}`, () => {
    const rs = rings.map(([w, d, y, ox = 0, oz = 0]) => [
      [ox - w / 2, y, oz + d / 2], [ox + w / 2, y, oz + d / 2], [ox + w / 2, y, oz - d / 2], [ox - w / 2, y, oz - d / 2],
    ]);
    const out = [];
    const quad = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < rs.length - 1; i++) {
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        quad(rs[i][k], rs[i][n], rs[i + 1][n], rs[i + 1][k]);
      }
    }
    const t = rs[rs.length - 1];
    quad(t[0], t[1], t[2], t[3]);
    const b = rs[0];
    quad(b[3], b[2], b[1], b[0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  });
}

/**
 * A clipped hedge following [x, z] points over the ground: `w` wide at its foot, narrower on
 * top, `h` high from `y0`, mitred at its corners. It has no underside: it stands on something.
 */
function hedgeLine(points, w, h, closed = false, y0 = 0, lean = 0.76) {
  return geo(`vb|hedge|${JSON.stringify(points)}|${w}|${h}|${closed}|${y0}|${lean}`, () => {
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
      const t = f * lean;
      foot.push([[p[0] + nx * f, p[1] + nz * f], [p[0] - nx * f, p[1] - nz * f]]);
      top.push([[p[0] + nx * t, p[1] + nz * t], [p[0] - nx * t, p[1] - nz * t]]);
    }
    const out = [];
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
const arcPts = (r, a0, a1, n, cx = 0, cz = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [mm(cx + Math.sin(a) * r), mm(cz + Math.cos(a) * r)];
});

/** A cone of height 1 and radius 1 standing on its origin: jets of water, clipped cones, hat crowns. */
const spike = (sides = 6) => geo(`vb|spike|${sides}`, () => new THREE.ConeGeometry(1, 1, sides).translate(0, 0.5, 0));
/** A gem with eight faces: blooms, fruit, finials. */
const gem = () => geo('vb|gem', () => new THREE.OctahedronGeometry(1, 0));
const bloom = (c, x, y, z, r, tall = 1) => P(gem(), c, x, y, z, { s: [r, r * tall, r], noCast: true });

/** A marble or stone vase on its foot, about `h` high, for a pier or a pedestal. */
const VASE = [[0, 0], [0.5, 0], [0.5, 0.08], [0.22, 0.16], [0.26, 0.24], [0.8, 0.42], [1, 0.62], [0.92, 0.78], [0.6, 0.84], [0.7, 0.92], [0.5, 1], [0, 1]];
const vase = (h, r, c, x, y, z, seg = 7) => P(turned(VASE.map(([a, b]) => [mm(a * r), mm(b * h)]), seg), c, x, y, z);

/** A posed peg person: the body and head of `personParts`, with arms as sticks from the shoulders to the given hands. */
function folk(body, { head = SKIN[0], hat = null, hands = null, sleeve = body, skirt = null, brim = null } = {}) {
  const parts = personParts(body, { head, hat });
  if (skirt) parts.push(cyl(0.022, 0.042, 0.06, 7, skirt, 0, 0, 0));
  if (brim) parts.push(cyl(0.056, 0.06, 0.006, 9, brim, 0, 0.146, 0, FLAT));
  if (hands) {
    hands.forEach((h, i) => {
      if (!h) return;
      const sx = i ? 1 : -1;
      parts.push(stick(sleeve, [sx * 0.022, 0.086, 0], h, 0.011));
      parts.push(ball(0.008, head, h[0], h[1], h[2], FLAT, 5, 3));
    });
  }
  return parts;
}

// ================================================================ F: the gardens and the Orangerie

/** How far into its run a jet has risen: 0 before `on`, 1 half a second after, then it breathes. */
const risen = (s, on) => (s < 0 ? 0 : smooth((s - on) / 0.55));
const breath = (t, i) => 1 + 0.1 * Math.sin(t * 1.9 + i * 1.7) + 0.04 * Math.sin(t * 5.3 + i * 0.9);

/** A column of water of height 1 that opens into a little crown where it turns and falls back. */
const plume = (sides = 5) => geo(`vb|plume|${sides}`, () => {
  const g = new THREE.LatheGeometry([[0.55, 0], [0.34, 0.5], [0.27, 0.8], [1.25, 0.74], [1.5, 0.79], [1.05, 0.91], [0.45, 0.98], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), sides).toNonIndexed();
  g.computeVertexNormals();
  return g;
});

/** A jet of water standing on its origin: `w` its radius at the foot, `h` its full height. A moving part. */
function jet(w, h, x, y, z, sides = 5) {
  const m = ghost(live(P(plume(sides), spray(), x, y, z, { s: [w, h, w], noCast: true })));
  m.receiveShadow = false;
  m.userData.h = h;
  return m;
}
const poseJet = (m, k) => {
  m.visible = k > 0.02;
  m.scale.y = Math.max(0.001, m.userData.h * k);
};

/** An arc of water from the origin, thrown `reach` toward +z, landing `drop` higher (or lower), `lift` over the chord. */
function arcOf(reach, drop, lift, r = 0.004) {
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    pts.push([0, mm(drop * u + 4 * lift * u * (1 - u)), mm(reach * u)]);
  }
  return bar(pts, r, { sides: 4, seg: 8 });
}

/**
 * The Orangerie: the long arcaded gallery under the terrace of the palace, and the two great
 * flights of the Hundred Steps that come down either side of its parterre, the side galleries
 * looking out from under them. Its front (the arcade) is on z = 0.02 and looks toward +z; the
 * gallery is 1.12 long about x = 0 and 0.24 deep behind, the stairs run from z = 0 to 0.58 at
 * |x| 0.56 to 0.8; the terrace is at y = 0.28.
 */
export function vbOrangerie() {
  const g = group();
  const W = 1.12;
  const GD = 0.24;
  const H = 0.32;
  const WW = 0.24;
  const WL = 0.58;
  const T = 0.016;
  const stone = K.stone;
  const shade = K.stoneShade;

  // The gallery: a solid body, a dark plate, and the skin with its thirteen... nine tall arches.
  g.add(blk(W + WW * 2, H, GD, stone, 0, 0, -GD / 2));
  g.add(box(W - 0.02, H - 0.05, 0.004, K.window, 0, H / 2 - 0.015, 0.003, FLAT));
  const N = 9;
  const pitch = W / N;
  const holes = [];
  for (let i = 0; i < N; i++) {
    const x = mm((i - (N - 1) / 2) * pitch);
    holes.push(i === 4 ? [0, 0, 0.088, 0.212, 1] : [x, 0.036, 0.068, 0.178, 1]);
  }
  g.add(P(holedPoly([[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]], holes, T, 6), stone, 0, 0, 0.004));
  const front = 0.004 + T;
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * pitch;
    if (i !== 4) {
      // the glazing: a pale sash against the dark, small panes
      g.add(box(0.005, 0.21, 0.004, K.marble, x, 0.141, 0.009, FLAT));
      for (const y of [0.08, 0.126, 0.172, 0.216]) g.add(box(0.068, 0.004, 0.004, K.marble, x, y, 0.009, FLAT));
      g.add(box(0.074, 0.006, 0.008, K.carved, x, 0.034, front - 0.001, FLAT));
    }
    // a keystone over every arch
    const crown = i === 4 ? 0.256 : 0.248;
    g.add(box(0.016, 0.026, 0.008, K.carved, x, crown + 0.01, front + 0.002, FLAT));
  }
  // The piers, channelled like the real ones.
  for (let i = 0; i <= N; i++) {
    const x = (i - N / 2) * pitch;
    const w = i === 0 || i === N ? pitch - 0.07 : pitch - 0.076;
    const cx = i === 0 ? x + 0.014 : i === N ? x - 0.014 : x;
    for (let j = 0; j < 6; j++) g.add(box(w, 0.005, 0.004, shade, cx, 0.024 + j * 0.033, front + 0.001, FLAT));
    g.add(box(w + 0.01, 0.008, 0.008, K.carved, cx, 0.218, front + 0.002, FLAT));
  }
  // The great door: one leaf shut, one swung out, and a tree in its tub being hauled into the sun.
  g.add(box(0.04, 0.24, 0.004, K.door, -0.022, 0.12, 0.009, FLAT));
  g.add(box(0.03, 0.06, 0.002, K.doorDark, -0.022, 0.06, 0.012, FLAT));
  g.add(box(0.03, 0.1, 0.002, K.doorDark, -0.022, 0.17, 0.012, FLAT));
  const leaf = group(0.044, 0, front);
  leaf.rotation.y = 1.15;
  leaf.add(box(0.044, 0.24, 0.005, K.door, -0.022, 0.12, 0));
  leaf.add(box(0.03, 0.06, 0.002, K.doorDark, -0.022, 0.06, 0.004, FLAT));
  leaf.add(box(0.03, 0.1, 0.002, K.doorDark, -0.022, 0.17, 0.004, FLAT));
  g.add(leaf);
  const trolley = fuse('vb|orangerie|trolley', () => [
    box(0.058, 0.006, 0.1, K.plank, 0, 0.022, 0),
    ...[-1, 1].map((s) => cyl(0.018, 0.018, 0.006, 8, K.timber, s * 0.033, 0.002, 0.014, { r: [0, 0, RIGHT] })),
    stick(K.plank, [0, 0.024, 0.05], [0, 0.05, 0.1], 0.006),
    box(0.03, 0.005, 0.005, K.plank, 0, 0.051, 0.1),
    blk(0.042, 0.04, 0.042, K.tub, 0, 0.025, -0.004),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => blk(0.008, 0.05, 0.008, K.marble, sx * 0.02, 0.025, -0.004 + sz * 0.02))),
    cyl(0.004, 0.004, 0.05, 5, K.timber, 0, 0.065, -0.004),
    lump('#1f9648', 0, 0.136, -0.004, 0.03, 0.028, 0.03, 1),
    ...[0, 1, 2, 3, 4].map((i) => bloom(K.orange, Math.sin(i * 1.4) * 0.027, 0.13 + Math.cos(i * 2.3) * 0.016, -0.004 + Math.cos(i * 1.4) * 0.027, 0.007)),
    ...put(folk('#5f8a4a', { head: SKIN[1], hat: K.straw, hands: [[-0.016, 0.062, -0.03], [0.016, 0.062, -0.03]] }), 0, 0, 0.128, Math.PI, 0.82),
  ]);
  g.add(trolley);

  // The entablature and the terrace over it: gravel, a balustrade with vases on its piers.
  g.add(box(W, 0.008, 0.008, shade, 0, H - 0.042, front + 0.002, FLAT));
  for (let i = 0; i < 36; i++) g.add(box(0.012, 0.012, 0.01, K.carved, (i - 17.5) * (W / 36), H - 0.028, front + 0.003, FLAT));
  g.add(blk(W + 0.004, 0.016, GD + 0.052, shade, 0, H - 0.016, -GD / 2 + 0.026));
  g.add(blk(W + WW * 2, 0.004, GD, shade, 0, H, -GD / 2));
  g.add(blk(W + WW * 2 - 0.06, 0.004, GD - 0.05, K.gravel, 0, H + 0.002, -GD / 2 - 0.004, FLAT));
  g.add(...railing(W, 0.036, K.marble, { pitch: 0.02, bar: 0.006, y: H, z: 0.036 }));
  for (let i = 0; i <= 3; i++) {
    const x = (i - 1.5) * (W / 3);
    g.add(blk(0.034, 0.044, 0.034, stone, x, H, 0.036));
    g.add(blk(0.042, 0.006, 0.042, K.carved, x, H + 0.044, 0.036, FLAT));
    g.add(vase(0.05, 0.016, K.marble, x, H + 0.05, 0.036));
    if (i % 2) g.add(lump(i === 1 ? K.pink : K.red, x, H + 0.106, 0.036, 0.016, 0.012, 0.016, 0, FLAT));
  }
  // A low parapet along the palace side, and what stands on the terrace: clipped box of four
  // cuts, a bed of embroidery, and two visitors at the rail.
  g.add(blk(W + WW * 2, 0.03, 0.018, stone, 0, H, -GD + 0.009));
  const cuts = [
    (x, z) => [P(spike(6), K.yew, x, H + 0.004, z, { s: [0.022, 0.085, 0.022] })],
    (x, z) => [cyl(0.004, 0.004, 0.03, 5, K.timber, x, H, z), lump(K.box, x, H + 0.05, z, 0.024, 0.022, 0.024, 1)],
    (x, z) => [0, 1, 2].map((k) => cyl(0.02 - k * 0.006, 0.026 - k * 0.006, 0.018, 7, k % 2 ? K.boxLight : K.box, x, H + 0.004 + k * 0.024, z)),
    (x, z) => [blk(0.036, 0.036, 0.036, K.boxDark, x, H + 0.004, z), lump(K.boxLight, x, H + 0.054, z, 0.014, 0.014, 0.014, 0)],
  ];
  [-0.72, -0.52, 0.52, 0.72].forEach((x, i) => g.add(...cuts[i](x, -0.13)));
  for (const s of [-1, 1]) {
    const bx = s * 0.26;
    g.add(blk(0.3, 0.008, 0.1, s < 0 ? K.gravelRed : K.gravelBlue, bx, H + 0.004, -0.135, FLAT));
    g.add(P(hedgeLine([[bx - 0.15, -0.185], [bx + 0.15, -0.185], [bx + 0.15, -0.085], [bx - 0.15, -0.085]], 0.012, 0.016, true, H + 0.004), K.box));
    const wave = s < 0
      ? [[-0.12, -0.135], [-0.07, -0.165], [-0.02, -0.135], [0.03, -0.105], [0.08, -0.135], [0.12, -0.16]]
      : [[-0.12, -0.11], [-0.06, -0.16], [0, -0.11], [0.06, -0.16], [0.12, -0.11]];
    g.add(P(hedgeLine(wave.map(([x, z]) => [mm(bx + x), z]), 0.011, 0.014, false, H + 0.006), K.boxLight));
    for (const dx of [-0.11, 0, 0.11]) g.add(bloom(s < 0 ? K.yellow : K.pink, bx + dx, H + 0.02, s < 0 ? -0.1 : -0.17, 0.008));
  }
  g.add(cyl(0.045, 0.048, 0.012, 12, K.marble, 0, H + 0.004, -0.135));
  g.add(cyl(0.036, 0.036, 0.002, 12, wet(), 0, H + 0.016, -0.135, FLAT));
  g.add(P(spike(4), spray(), 0, H + 0.017, -0.135, { s: [0.005, 0.05, 0.005], noCast: true }));
  g.add(...put(folk('#c95a7a', { head: SKIN[0], brim: K.straw, skirt: '#e98aa6', hands: [null, [0.03, 0.15, 0.02]] }), 0.22, H + 0.004, -0.012, 0.2, 0.8));
  g.add(stick(K.dark, [0.244, H + 0.12, 0.004], [0.25, H + 0.19, 0.008], 0.004, FLAT));
  g.add(P(G.cone(0.04, 0.022, 8), K.white, 0.251, H + 0.196, 0.009, FLAT));
  g.add(...put(folk('#3a6fd4', { head: SKIN[2], hat: K.dark, hands: [[-0.04, 0.1, 0.035], null] }), 0.31, H + 0.004, -0.012, -0.3, 0.8));

  // The Hundred Steps: a flight either side, a parapet wall to the parterre with the side
  // gallery's windows under it, growing shorter as the stair comes down.
  const STEPS = 13;
  const rise = H / STEPS;
  const run = WL / STEPS;
  const HT = H + 0.04;
  const HL = 0.062;
  for (const s of [-1, 1]) {
    const cx = s * (W / 2 + WW / 2 + 0.001);
    for (let i = 1; i < STEPS; i++) {
      g.add(blk(WW - 0.03, mm(H - i * rise), mm(run), i % 2 ? K.stoneLight : stone, cx, 0, mm((i - 0.5) * run)));
    }
    for (const side of [-1, 1]) {
      // side -1 is the wall toward the parterre, +1 the outer one
      const inner = side < 0;
      const f = group(s * (W / 2 + (inner ? 0.016 : WW - 0.014)), 0, WL / 2);
      f.rotation.y = side * s * RIGHT;
      // In this frame the gallery end (the tall end) lies at local x = tall * WL / 2.
      const tall = -side * s === 1 ? -1 : 1;
      const tx = (u) => mm(tall * (WL / 2 - u));
      const outline = tall < 0
        ? [[-WL / 2, 0], [WL / 2, 0], [WL / 2, HL], [-WL / 2 + 0.03, HT], [-WL / 2, HT]]
        : [[-WL / 2, 0], [WL / 2, 0], [WL / 2, HT], [WL / 2 - 0.03, HT], [-WL / 2, HL]];
      const wall = inner ? [[tx(0.085), 0.03, 0.074, 0.14, 1], [tx(0.215), 0.03, 0.06, 0.088, 1], [tx(0.335), 0.03, 0.046, 0.04, 1]] : [];
      f.add(P(holedPoly(outline, wall, 0.016, 6), stone));
      if (inner) {
        f.add(box(0.084, 0.19, 0.004, K.window, tx(0.085), 0.122, 0.004, FLAT));
        f.add(box(0.07, 0.13, 0.004, K.window, tx(0.215), 0.09, 0.004, FLAT));
        f.add(box(0.056, 0.074, 0.004, K.window, tx(0.335), 0.064, 0.004, FLAT));
        f.add(box(0.004, 0.17, 0.003, K.marble, tx(0.085), 0.115, 0.007, FLAT));
        for (const y of [0.085, 0.14]) f.add(box(0.074, 0.004, 0.003, K.marble, tx(0.085), y, 0.007, FLAT));
        f.add(box(0.004, 0.115, 0.003, K.marble, tx(0.215), 0.088, 0.007, FLAT));
        f.add(box(0.06, 0.004, 0.003, K.marble, tx(0.215), 0.085, 0.007, FLAT));
        f.add(box(0.004, 0.06, 0.003, K.marble, tx(0.335), 0.06, 0.007, FLAT));
      }
      for (const u of inner ? [0.15, 0.275, 0.39] : [0.1, 0.22, 0.34, 0.46]) {
        f.add(blk(0.014, mm(HL + (HT - HL) * (1 - (u - 0.03) / (WL - 0.03)) - 0.012), 0.005, shade, tx(u), 0, 0.016, FLAT));
      }
      // the coping of the parapet
      f.add(stick(K.carved, [tx(0.03), HT + 0.004, 0.008], [tx(WL), HL + 0.004, 0.008], 0.024));
      f.add(box(0.034, 0.008, 0.024, K.carved, tx(0.013), HT + 0.004, 0.008));
      g.add(f);
      // newels: a ball at the foot, a vase at the head
      const px = s * (W / 2 + (inner ? 0.008 : WW - 0.006));
      g.add(blk(0.036, HL + 0.03, 0.036, stone, px, 0, WL + 0.012));
      g.add(blk(0.044, 0.006, 0.044, K.carved, px, HL + 0.03, WL + 0.012, FLAT));
      if (inner) g.add(ball(0.017, K.marble, px, HL + 0.05, WL + 0.012, null, 7, 5));
      else g.add(vase(0.044, 0.014, K.marble, px, HL + 0.036, WL + 0.012));
    }
    // the outer wall of the landing: a pilaster and the string course carried round
    g.add(blk(0.006, H - 0.03, 0.016, shade, s * (W / 2 + WW + 0.003), 0, -GD / 2, FLAT));
    g.add(box(0.008, 0.01, GD, shade, s * (W / 2 + WW + 0.003), H - 0.02, -GD / 2, FLAT));
    // the landing's outer parapet, with a great vase on its corner
    g.add(blk(0.016, 0.04, GD, stone, s * (W / 2 + WW - 0.006), H, -GD / 2));
    g.add(blk(0.04, 0.05, 0.04, stone, s * (W / 2 + WW - 0.012), H, -GD + 0.02));
    g.add(vase(0.06, 0.02, K.marble, s * (W / 2 + WW - 0.012), H + 0.05, -GD + 0.02));
    g.add(lump(s < 0 ? K.violet : K.yellow, s * (W / 2 + WW - 0.012), H + 0.118, -GD + 0.02, 0.02, 0.014, 0.02, 0, FLAT));
  }
  // The wall toward the palace: pilasters, a plinth and a string course, so that it is not a blank.
  for (let i = 0; i < 9; i++) g.add(blk(0.03, H - 0.03, 0.006, shade, (i - 4) * ((W + WW * 2 - 0.06) / 8), 0, -GD - 0.003, FLAT));
  g.add(box(W + WW * 2 + 0.01, 0.01, 0.01, shade, 0, H - 0.02, -GD - 0.003, FLAT));
  g.add(box(W + WW * 2 + 0.01, 0.02, 0.01, shade, 0, 0.01, -GD - 0.003, FLAT));
  // People on the stairs: two climbing the east flight, one coming down the west with a basket.
  const onStep = (s, i, dx) => [s * (W / 2 + WW / 2) + dx, H - i * rise, (i - 0.5) * run];
  g.add(...put(folk('#ffcb47', { head: SKIN[0], hat: K.white }), ...onStep(1, 4, -0.03), Math.PI, 0.78));
  g.add(...put(folk('#7f6fd0', { head: SKIN[1], hands: [[-0.03, 0.12, -0.03], null] }), ...onStep(1, 8, 0.04), Math.PI, 0.78));
  g.add(...put(folk('#5f8a4a', { head: SKIN[2], hat: K.straw, hands: [[-0.03, 0.06, 0.03], [0.03, 0.06, 0.03]] }), ...onStep(-1, 6, 0.01), 0, 0.78));
  const [bx, by, bz] = onStep(-1, 6, 0.01);
  g.add(cyl(0.02, 0.015, 0.016, 7, '#d9a45c', bx, by + 0.04, bz + 0.03));
  g.add(lump(K.orange, bx, by + 0.058, bz + 0.03, 0.014, 0.008, 0.014, 0, FLAT));

  g.userData.tick = (env) => {
    // hauled out a step, and it rolls back again
    const u = (env.t * 0.25) % 1;
    trolley.position.set(0.004, 0, 0.066 + 0.026 * (smooth(u / 0.5) - smooth((u - 0.6) / 0.4)));
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Latona fountain

/** A gilded frog squatting on y = 0, nose toward +z, about 0.045 long. */
function frogParts(c) {
  return [
    egg(c, 0, 0.013, -0.002, 0.016, 0.012, 0.021, null, 6, 4),
    egg(c, 0, 0.022, 0.014, 0.014, 0.009, 0.012, null, 6, 4),
    ...[-1, 1].flatMap((s) => [
      ball(0.0055, c, s * 0.008, 0.031, 0.014, FLAT, 5, 3),
      box(0.009, 0.007, 0.022, c, s * 0.018, 0.005, -0.008, { r: [0, s * 0.5, 0] }),
      box(0.006, 0.014, 0.006, c, s * 0.011, 0.007, 0.016),
    ]),
  ];
}

/** A gilded tortoise, head toward +z. */
function tortoiseParts(c) {
  return [
    P(G.dome(0.017, 6, 3), c, 0, 0.004, 0, { s: [1, 0.75, 1.2] }),
    cyl(0.019, 0.019, 0.004, 6, c, 0, 0.002, 0, { s: [1, 1, 1.2] }),
    ball(0.007, c, 0, 0.01, 0.024, null, 5, 3),
    ...[-1, 1].flatMap((s) => [box(0.01, 0.004, 0.008, c, s * 0.02, 0.003, 0.012), box(0.01, 0.004, 0.008, c, s * 0.02, 0.003, -0.012)]),
  ];
}

/** A gilded lizard, head toward +z, its tail curled round. */
function lizardParts(c) {
  return [
    egg(c, 0, 0.007, 0, 0.008, 0.006, 0.02, null, 5, 3),
    egg(c, 0, 0.01, 0.024, 0.007, 0.005, 0.009, null, 5, 3),
    P(bar([[0, 0.006, -0.018], [0.012, 0.005, -0.034], [0.03, 0.004, -0.032], [0.034, 0.004, -0.018]], 0.0035, { sides: 3, seg: 6 }), c),
    ...[-1, 1].flatMap((s) => [box(0.014, 0.004, 0.005, c, s * 0.012, 0.003, 0.012, { r: [0, s * 0.5, 0] }), box(0.014, 0.004, 0.005, c, s * 0.012, 0.003, -0.01, { r: [0, -s * 0.5, 0] })]),
  ];
}

/** One of the peasants half turned to a frog: a gilded figure with a frog's wide head, arms flung up. */
function frogManParts(c) {
  return [
    cyl(0.012, 0.02, 0.044, 6, c, 0, 0, 0),
    egg(c, 0, 0.054, 0.004, 0.017, 0.012, 0.016, null, 6, 4),
    ...[-1, 1].flatMap((s) => [
      ball(0.006, c, s * 0.009, 0.066, 0.006, FLAT, 5, 3),
      stick(c, [s * 0.014, 0.036, 0], [s * 0.034, 0.068, 0.006], 0.007),
    ]),
  ];
}

// The tiers of the cake: [radius, height, the marble of its riser].
const LATONA_TIERS = [[0.27, 0.076, K.rose], [0.2, 0.076, K.sea], [0.135, 0.076, K.rose], [0.076, 0.066, K.turquin]];
const LATONA_R = 0.4;
const LATONA_WATER = 0.026;
/** Where the frog that faces the wrong way sits, for the scene that uses it: [radius, mouth height]. */
const LATONA_ROGUE = [(LATONA_TIERS[0][0] + LATONA_TIERS[1][0]) / 2 + 0.01, LATONA_WATER - 0.004 + LATONA_TIERS[0][1] + 0.026];

/**
 * The Latona fountain: a round basin and in it a wedding cake of white, rose and sea-green
 * marble, four tiers, with gilded frogs, tortoises and lizards round the rims and Latona and her
 * two children in white marble on top. The basin is 0.4 in radius. The waters come on `start`
 * seconds after the face is finished: the frogs of the lowest tier spit one after another round
 * the ring, then the tier above, the frog-men, the crown and the ring of jets in the basin.
 * One frog on the south side (+z) faces outward: `vbGrandesEaux` has it spit at the gardener.
 */
export function vbLatona({ start = 1.4 } = {}) {
  const g = group();
  const R = LATONA_R;
  const marble = K.marble;
  const gold = gilt();
  g.add(cyl(R + 0.03, R + 0.034, 0.008, 28, K.stoneShade, 0, 0, 0, FLAT));
  g.add(P(turned([[R - 0.044, 0], [R - 0.044, 0.036], [R - 0.034, 0.044], [R - 0.01, 0.044], [R, 0.034], [R + 0.008, 0.014], [R + 0.008, 0]].map(([a, b]) => [mm(a), b]), 28), marble));
  g.add(cyl(R - 0.04, R - 0.04, LATONA_WATER, 28, wet(), 0, 0, 0, FLAT));
  let y = LATONA_WATER - 0.004;
  const rims = [];
  LATONA_TIERS.forEach(([r, h, tone], j) => {
    g.add(cyl(r - 0.01, r - 0.004, h - 0.014, 20, tone, 0, y, 0));
    g.add(cyl(r + 0.006, r + 0.006, 0.014, 20, marble, 0, y + h - 0.014, 0));
    // white pilaster strips down the riser
    const n = [20, 20, 10, 10][j];
    ringOf(g, n, (r - 0.007) * Math.cos(Math.PI / 20) + 0.002, { y: y + 0.004, turn: 0 }, () => [box(0.012, mm(h - 0.024), 0.004, marble, 0, (h - 0.024) / 2, 0, FLAT)]);
    y += h;
    rims.push(y);
  });
  // The creatures. They look in at Latona; all but one.
  const r0 = LATONA_ROGUE[0];
  const arcs = [];
  const arc0 = arcOf(0.05, 0.05, 0.07);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const [fx, fz] = polar(r0, a);
    g.add(...put(frogParts(gold), fx, rims[0], fz, i === 0 ? a : a + Math.PI, 1.15));
    const [tx, tz] = polar(r0 - 0.004, a + TAU / 16);
    g.add(...put(tortoiseParts(gold), tx, rims[0], tz, a + TAU / 16 + (i % 2 ? 0.6 : -0.5)));
    if (i === 0) continue;
    const m = ghost(live(P(arc0, spray(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    const holder = group(Math.sin(a) * (r0 - 0.022), rims[0] + 0.026, Math.cos(a) * (r0 - 0.022), m);
    holder.rotation.y = a + Math.PI;
    g.add(holder);
    arcs.push({ m, on: 0.3 * i, i });
  }
  const r1 = (LATONA_TIERS[1][0] + LATONA_TIERS[2][0]) / 2 + 0.008;
  const arc1 = arcOf(0.05, 0.054, 0.06);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    const [fx, fz] = polar(r1, a);
    if (i % 2) {
      g.add(...put(lizardParts(gold), fx, rims[1], fz, a + RIGHT));
      continue;
    }
    g.add(...put(frogParts(gold), fx, rims[1], fz, a + Math.PI));
    const m = ghost(live(P(arc1, spray(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    const holder = group(Math.sin(a) * (r1 - 0.02), rims[1] + 0.022, Math.cos(a) * (r1 - 0.02), m);
    holder.rotation.y = a + Math.PI;
    g.add(holder);
    arcs.push({ m, on: 2.5 + i * 0.12, i: 8 + i });
  }
  const r2 = (LATONA_TIERS[2][0] + LATONA_TIERS[3][0]) / 2 + 0.006;
  const spouts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const [fx, fz] = polar(r2, a);
    g.add(...put(frogManParts(gold), fx, rims[2], fz, a));
    const m = jet(0.006, 0.09, fx + Math.sin(a) * 0.004, rims[2] + 0.064, fz + Math.cos(a) * 0.004, 4);
    g.add(m);
    spouts.push({ m, on: 3.0 + i * 0.1, i: 20 + i });
  }
  // Latona on her rock, an arm up to heaven, a child at her skirt and one in the crook of her arm.
  const top = rims[3];
  g.add(lump(K.marbleShade, 0, top + 0.008, 0, 0.05, 0.02, 0.046, 0));
  g.add(cyl(0.012, 0.03, 0.074, 7, marble, 0, top + 0.016, 0));
  g.add(P(frustum(0.05, 0.02, 0.022, 0.012, 0.07, 0.004, 0.012), K.marbleShade, -0.004, top + 0.018, -0.022));
  g.add(cyl(0.014, 0.012, 0.03, 6, marble, 0, top + 0.088, 0));
  g.add(ball(0.015, marble, 0, top + 0.132, 0.002, null, 7, 5));
  g.add(lump(marble, 0, top + 0.143, -0.006, 0.012, 0.009, 0.012, 0, FLAT));
  g.add(stick(marble, [0.014, top + 0.11, 0], [0.04, top + 0.166, 0.01], 0.009));
  g.add(ball(0.006, marble, 0.042, top + 0.172, 0.011, FLAT, 5, 3));
  g.add(stick(marble, [-0.014, top + 0.108, 0], [-0.03, top + 0.084, 0.02], 0.009));
  g.add(cyl(0.007, 0.012, 0.03, 5, marble, -0.034, top + 0.064, 0.024, { r: [0.5, 0, 0.3] }));
  g.add(ball(0.009, marble, -0.04, top + 0.1, 0.03, null, 6, 4));
  g.add(cyl(0.008, 0.014, 0.036, 5, marble, 0.03, top + 0.014, 0.022));
  g.add(ball(0.01, marble, 0.03, top + 0.06, 0.022, null, 6, 4));
  g.add(stick(marble, [0.026, top + 0.044, 0.02], [0.012, top + 0.062, 0.012], 0.006));
  // the crown of jets round her, and the ring of jets in the basin
  const crown = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const m = jet(0.007, 0.15, Math.sin(a) * 0.062, top + 0.002, Math.cos(a) * 0.062, 4);
    m.rotation.set(Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28);
    g.add(m);
    crown.push({ m, on: 3.4, i: 30 + i });
  }
  const basin = [];
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU;
    const m = jet(0.008, i % 2 ? 0.1 : 0.14, Math.sin(a) * 0.318, LATONA_WATER, Math.cos(a) * 0.318, 4);
    m.rotation.set(-Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2);
    g.add(m);
    basin.push({ m, on: 3.9 + i * 0.07, i: 40 + i });
  }
  g.userData.tick = (env) => {
    const s = sinceOf(env) < 0 ? -1 : sinceOf(env) - start;
    for (const { m, on, i } of arcs) {
      const k = risen(s, on) * (0.94 + 0.06 * Math.sin(env.t * 2.3 + i));
      m.visible = k > 0.03;
      m.scale.setScalar(Math.max(0.001, k));
    }
    for (const list of [spouts, crown, basin]) for (const { m, on, i } of list) poseJet(m, risen(s, on) * breath(env.t, i));
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Colonnade

/**
 * The grove of the Colonnade: a ring of marble arches on columns of three coloured marbles, a
 * vase over every column, a white basin with a jet under every arch, and a marble group on a
 * drum in the middle. The ring is 0.3 in radius, 0.3 high. `start` seconds after the face is
 * finished the jets come on one after another round the ring, like a scale played on a keyboard.
 */
export function vbColonnade({ start = 4.4 } = {}) {
  const g = group();
  const N = 14;
  const R = 0.3;
  const marble = K.marble;
  const shadeM = K.marbleShade;
  const SPRING = 0.158;
  const TOPY = 0.238;
  const chord = 2 * R * Math.sin(Math.PI / N);
  const apothem = R * Math.cos(Math.PI / N);
  // the floor: two round steps of marble and a paving of two tones inside
  g.add(cyl(R + 0.07, R + 0.076, 0.008, 28, shadeM, 0, 0, 0, FLAT));
  g.add(cyl(R + 0.045, R + 0.05, 0.008, 28, marble, 0, 0.008, 0, FLAT));
  g.add(cyl(R - 0.05, R - 0.05, 0.003, 28, K.rose, 0, 0.016, 0, FLAT));
  g.add(cyl(R - 0.11, R - 0.11, 0.003, 20, marble, 0, 0.018, 0, FLAT));
  const y0 = 0.016;
  const shafts = [K.rose, K.turquin, K.breche];
  const jets = [];
  ringOf(g, N, apothem, { y: y0, turn: Math.PI / N }, (i) => {
    const parts = [
      P(archWall(mm(chord + 0.004), 0, mm(TOPY - y0), 0.03, [[0, 0.046, mm(SPRING - y0)]]), marble),
      // the keystone
      box(0.014, 0.022, 0.036, K.carved, 0, SPRING - y0 + 0.054, 0, FLAT),
      // the basin under the arch on its baluster, and its jet
      P(turned([[0, 0], [0.016, 0], [0.007, 0.012], [0.01, 0.034], [0.006, 0.044], [0.03, 0.056], [0.034, 0.066], [0, 0.062]], 8), marble, 0, 0, 0),
      cyl(0.027, 0.027, 0.002, 8, wet(), 0, 0.063, 0, FLAT),
    ];
    const m = jet(0.006, 0.075, 0, 0.064, 0, 4);
    parts.push(m);
    jets.push({ m, on: i * 0.16, i });
    return parts;
  });
  // the columns stand out in front of the piers, each of another marble; over each a block of
  // the cornice breaks forward and carries a vase
  ringOf(g, N, R, { y: y0 }, (i) => [
    cyl(0.017, 0.017, 0.008, 6, marble, 0, 0, 0.026, FLAT),
    cyl(0.0095, 0.012, SPRING - y0 - 0.018, 6, shafts[i % 3], 0, 0.008, 0.026),
    P(frustum(0.022, 0.022, 0.032, 0.032, 0.012), marble, 0, SPRING - y0 - 0.012, 0.026, FLAT),
    blk(0.03, TOPY - SPRING + 0.006, 0.05, marble, 0, SPRING - y0, 0.012),
    blk(0.04, 0.012, 0.064, K.carved, 0, TOPY - y0, 0.01),
    vase(0.046, 0.014, marble, 0, TOPY - y0 + 0.012, 0.014, 6),
    // the pilaster behind, toward the middle
    blk(0.022, SPRING - y0, 0.01, shadeM, 0, 0, -0.022),
  ]);
  // the cornice: a band on top of every bay
  ringOf(g, N, apothem, { y: TOPY, turn: Math.PI / N }, () => [blk(mm(chord + 0.012), 0.012, 0.044, K.carved, 0, 0, 0)]);
  // The marble group: a giant bearing somebody off, one arm of hers flung to the sky, and
  // another figure fallen at his feet.
  const drum = 0.084;
  g.add(cyl(0.066, 0.072, 0.012, 12, shadeM, 0, y0, 0));
  g.add(cyl(0.052, 0.056, drum - 0.02, 12, marble, 0, y0 + 0.012, 0));
  ringOf(g, 6, 0.054, { y: y0 + 0.02 }, (i) => [box(0.036, 0.04, 0.004, i % 2 ? K.rose : K.turquin, 0, 0.02, 0, FLAT)]);
  g.add(cyl(0.064, 0.058, 0.01, 12, K.carved, 0, y0 + drum - 0.008, 0));
  const gy = y0 + drum + 0.002;
  g.add(...[-1, 1].map((s) => limb(marble, [s * 0.016, gy, s * 0.006], [s * 0.008, gy + 0.05, 0], 0.011, 0.012)));
  g.add(limb(marble, [0, gy + 0.046, 0], [0.004, gy + 0.1, 0.002], 0.019, 0.022, 6));
  g.add(ball(0.016, marble, 0.006, gy + 0.122, 0.006, null, 7, 5));
  g.add(limb(marble, [-0.02, gy + 0.098, 0], [-0.03, gy + 0.134, 0.012], 0.008, 0.007));
  g.add(limb(marble, [0.024, gy + 0.096, 0], [0.036, gy + 0.126, 0.014], 0.008, 0.007));
  g.add(limb(marble, [-0.012, gy + 0.134, 0.016], [0.034, gy + 0.158, 0.02], 0.015, 0.012, 6));
  g.add(ball(0.012, marble, 0.044, gy + 0.176, 0.02, null, 6, 4));
  g.add(limb(marble, [0.03, gy + 0.16, 0.02], [0.05, gy + 0.222, 0.012], 0.006, 0.005));
  g.add(limb(marble, [-0.012, gy + 0.134, 0.016], [-0.044, gy + 0.15, 0.022], 0.012, 0.01));
  g.add(limb(marble, [-0.044, gy + 0.15, 0.022], [-0.06, gy + 0.112, 0.03], 0.009, 0.006));
  g.add(P(frustum(0.05, 0.016, 0.02, 0.01, 0.07, -0.012, 0), shadeM, 0.01, gy + 0.03, -0.02));
  g.add(limb(marble, [-0.034, gy + 0.006, 0.03], [0.012, gy + 0.022, 0.04], 0.012, 0.009));
  g.add(ball(0.011, marble, 0.022, gy + 0.034, 0.042, null, 6, 4));
  g.add(limb(marble, [0.012, gy + 0.024, 0.04], [0.03, gy + 0.062, 0.03], 0.006, 0.005));
  // somebody walking round with a guide book, and a child running through
  g.add(...put(folk('#e98a3c', { head: SKIN[0], hat: K.white, hands: [[-0.012, 0.09, 0.03], [0.012, 0.09, 0.03]] }), 0.15, 0.019, 0.07, -1.1, 0.8));
  g.add(...put([box(0.024, 0.004, 0.016, K.white, 0, 0.092, 0.034, FLAT)], 0.15, 0.019, 0.07, -1.1, 0.8));
  g.add(...put(folk('#4fb7d6', { head: SKIN[1], hands: [[-0.04, 0.11, 0], [0.04, 0.11, 0]] }), -0.12, 0.019, -0.1, 0.7, 0.55, 0.2));
  g.userData.tick = (env) => {
    const s = sinceOf(env) < 0 ? -1 : sinceOf(env) - start;
    // after the scale has run round, a wave keeps going round the ring
    for (const { m, on, i } of jets) poseJet(m, risen(s, on) * (0.8 + 0.3 * Math.max(0, Math.sin(env.t * 1.6 - (i / N) * TAU))));
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- basins

const RAINBOW = ['#ff5a4f', '#ff9a3c', '#ffd24d', '#4fd07a', '#4f9bf0', '#9a6cf0'];

/**
 * A round basin with a marble kerb, `r` in radius. kind: 'jet' (one jet from a gilded cluster of
 * reeds), 'gerbe' (a sheaf of five), 'bell' (a low bell of water over a gilded shell on a stem).
 * The water comes on `start` seconds after the face is finished. With `big` (seconds after the
 * finish) the jet then climbs to three times its height and a rainbow, `bow` across, stands up
 * behind it.
 */
export function vbBasin({ r = 0.15, kind = 'jet', start = 0.3, big = 0, bow = 0.42 } = {}) {
  const g = group();
  const R = Number(r) || 0.15;
  g.add(cyl(R + 0.022, R + 0.026, 0.006, 20, K.stoneShade, 0, 0, 0, FLAT));
  g.add(P(turned([[R - 0.03, 0], [R - 0.03, 0.026], [R - 0.022, 0.032], [R - 0.006, 0.032], [R, 0.024], [R + 0.006, 0.01], [R + 0.006, 0]].map(([a, b]) => [mm(a), b]), 20), K.marble));
  const WY = 0.02;
  g.add(cyl(R - 0.027, R - 0.027, WY, 20, wet(), 0, 0, 0, FLAT));
  const gold = gilt();
  const jets = [];
  if (kind === 'gerbe') {
    g.add(cyl(0.014, 0.02, 0.012, 6, gold, 0, WY - 0.002, 0));
    for (let i = 0; i < 5; i++) {
      const a = (i / 4) * TAU;
      const lean = i === 4 ? 0 : 0.42;
      const m = jet(0.008, i === 4 ? R * 1.5 : R * 1.05, 0, WY + 0.008, 0, 4);
      m.rotation.set(Math.cos(a) * lean, 0, -Math.sin(a) * lean);
      g.add(m);
      jets.push({ m, on: i === 4 ? 0 : 0.25 + i * 0.1, i });
    }
  } else if (kind === 'bell') {
    g.add(cyl(0.008, 0.014, 0.05, 6, K.marble, 0, WY - 0.002, 0));
    g.add(P(G.cone(0.036, 0.016, 8), gold, 0, WY + 0.054, 0, { r: [Math.PI, 0, 0] }));
    const bell = ghost(live(P(G.dome(1, 9, 4), spray(), 0, WY + 0.056, 0, FLAT)));
    bell.receiveShadow = false;
    g.add(bell);
    jets.push({ bell, on: 0, i: 0 });
  } else {
    g.add(cyl(0.01, 0.016, 0.01, 6, gold, 0, WY - 0.002, 0));
    for (let i = 0; i < 5; i++) g.add(P(spike(3), gold, Math.sin(i * 1.26) * 0.01, WY + 0.004, Math.cos(i * 1.26) * 0.01, { r: [Math.cos(i * 1.26) * 0.35, 0, -Math.sin(i * 1.26) * 0.35], s: [0.004, 0.03, 0.004], noCast: true }));
    const m = jet(0.011, R * 1.9, 0, WY + 0.008, 0, 5);
    g.add(m);
    jets.push({ m, on: 0, i: 0, main: true });
  }
  // rings spreading on the water where it falls back
  const rings = [0, 1].map(() => {
    const ring = ghost(live(P(G.tor(1, 0.05, 3, 14), K.waterPale, 0, WY + 0.001, 0, { r: [RIGHT, 0, 0], noCast: true })));
    ring.receiveShadow = false;
    g.add(ring);
    return ring;
  });
  let rainbow = null;
  let veil = null;
  if (big > 0) {
    veil = ghost(live(P(spike(8), mat('#f2fbff', { transparent: true, opacity: 0.4, depthWrite: false, emissive: '#bfe9fb', emissiveIntensity: 0.5 }), 0, WY, 0, FLAT)));
    veil.receiveShadow = false;
    g.add(veil);
    rainbow = ghost(fuse(`vb|rainbow|${bow}`, () => RAINBOW.map((tint, i) => P(G.tor(mm(bow - i * 0.02), 0.011, 4, 26, Math.PI),
      mat(tint, { transparent: true, opacity: 0.8, depthWrite: false, emissive: tint, emissiveIntensity: 0.45 }), 0, 0, 0, FLAT))));
    rainbow.traverse((n) => {
      n.receiveShadow = false;
    });
    rainbow.position.set(0, -0.03, -0.03);
    g.add(rainbow);
    span(g, [[-bow, bow, -0.03], [bow, R * 6, 0.03]]);
  }
  g.userData.tick = (env, ph = 0) => {
    const since = sinceOf(env);
    const s = since < 0 ? -1 : since - start;
    const grand = big > 0 && since >= 0 ? smooth((since - big) / 1.6) : 0;
    let level = 0;
    for (const j of jets) {
      const k = risen(s, j.on) * breath(env.t + ph, j.i);
      level = Math.max(level, k);
      if (j.bell) {
        j.bell.visible = k > 0.02;
        j.bell.scale.set(Math.max(0.001, 0.07 * k), Math.max(0.001, 0.03 * k), Math.max(0.001, 0.07 * k));
      } else {
        poseJet(j.m, k * (j.main ? 1 + grand * 2.1 : 1));
        if (j.main) {
          j.m.scale.x = j.m.scale.z = 0.011 * (1 + grand * 1.3);
          if (veil) {
            veil.visible = grand > 0.03;
            const wide = (R - 0.04) * (0.7 + 0.08 * Math.sin(env.t * 3.1));
            veil.scale.set(wide * grand, Math.max(0.001, j.m.scale.y * 0.86), wide * grand);
          }
        }
      }
    }
    rings.forEach((ring, k) => {
      const u = (env.t * 0.7 + k / 2 + ph) % 1;
      ring.visible = level > 0.5;
      const rr = 0.03 + u * (R - 0.07);
      ring.scale.set(rr, rr, 0.03);
    });
    if (rainbow) {
      const up = big > 0 && since >= 0 ? smooth((since - big - 0.8) / 2.4) : 0;
      rainbow.visible = up > 0.01;
      rainbow.scale.setScalar(Math.max(0.001, up));
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: the Queen's hamlet

/**
 * The walls of a cottage as a shell with real openings: a dark core and four skins round it,
 * w × d on plan about (x, z), `h` high from `y`. `holes[k]` are the openings of side k (0 the
 * front toward +z, 1 the east, 2 the back, 3 the west), as for `holedPoly`, x measured along the
 * wall from its middle. `gable[k]` lifts side k into a gable that much higher. Returns the four
 * frames (z = 0 on the wall's face, +z out of it) for what is fixed on the walls.
 */
function shell(g, { x = 0, z = 0, y = 0, w, d, h, c, holes = {}, gable = {}, t = 0.012, dark = K.window }) {
  g.add(blk(w - t * 2, h, d - t * 2, dark, x, y, z));
  const frames = [];
  for (let k = 0; k < 4; k++) {
    const wide = k % 2 ? d - t * 2 : w;
    const f = sideOf(x, z, (k % 2 ? w : d) / 2, k, y);
    const top = gable[k] ? [[wide / 2, h], [0, h + gable[k]], [-wide / 2, h]] : [[wide / 2, h], [-wide / 2, h]];
    f.add(P(holedPoly([[-wide / 2, 0], [wide / 2, 0], ...top].map(([a, b]) => [mm(a), mm(b)]), holes[k] || [], t, 4), c, 0, 0, -t));
    g.add(f);
    frames.push(f);
  }
  return frames;
}

/**
 * Timber framing for a wall `w` wide and `h` high, as parts for its frame: sill, plate, `posts`
 * uprights, a rail at `rail` of the height (0 for none), and braces by `style`: 'x' crosses in the
 * end bays, 'v' chevrons, 'z' all leaning one way, 'k' short knee braces at the top.
 */
function timbers(w, h, { posts = 4, rail = 0.5, style = 'z', c = K.timber, t = 0.009, y = 0 } = {}) {
  const z = 0.002;
  const parts = [
    box(w, t, 0.006, c, 0, y + t / 2, z, FLAT),
    box(w, t, 0.006, c, 0, y + h - t / 2, z, FLAT),
  ];
  const xs = Array.from({ length: posts }, (_, i) => -w / 2 + t / 2 + (i * (w - t)) / (posts - 1));
  for (const x of xs) parts.push(box(t, h, 0.006, c, x, y + h / 2, z, FLAT));
  if (rail) parts.push(box(w, t * 0.8, 0.005, c, 0, y + h * rail, z, FLAT));
  const y0 = y + (rail ? h * rail : 0) + t / 2;
  const y1 = y + h - t / 2;
  for (let i = 0; i < posts - 1; i++) {
    const a = xs[i];
    const b = xs[i + 1];
    const end = i === 0 || i === posts - 2;
    if (style === 'x' && end) {
      parts.push(stick(c, [a, y0, z], [b, y1, z], t * 0.7, FLAT), stick(c, [b, y0, z], [a, y1, z], t * 0.7, FLAT));
    } else if (style === 'v') {
      parts.push(stick(c, [a, y1, z], [(a + b) / 2, y0, z], t * 0.7, FLAT), stick(c, [b, y1, z], [(a + b) / 2, y0, z], t * 0.7, FLAT));
    } else if (style === 'z') {
      parts.push(i % 2 ? stick(c, [a, y0, z], [b, y1, z], t * 0.7, FLAT) : stick(c, [b, y0, z], [a, y1, z], t * 0.7, FLAT));
    } else if (style === 'k') {
      const reach = Math.min((b - a) * 0.45, (y1 - y0) * 0.6);
      parts.push(stick(c, [a, y1 - reach, z], [a + reach, y1, z], t * 0.6, FLAT), stick(c, [b, y1 - reach, z], [b - reach, y1, z], t * 0.6, FLAT));
    }
  }
  return parts;
}

/** What goes round a window opening (x its middle, y its foot): a timber frame, a cross, shutters, and by `pots` a box of flowers under it. */
function windowTrim(x, y, w, h, { shutter = K.shutterBlue, flowers = null, open = 0.5, frame = K.white } = {}) {
  const parts = [
    box(w + 0.008, 0.005, 0.006, frame, x, y + h + 0.002, 0.002, FLAT),
    box(w + 0.012, 0.006, 0.01, frame, x, y - 0.003, 0.003, FLAT),
    box(0.004, h, 0.003, frame, x, y + h / 2, -0.004, FLAT),
    box(w, 0.004, 0.003, frame, x, y + h * 0.55, -0.004, FLAT),
  ];
  if (shutter) {
    for (const s of [-1, 1]) {
      const leaf = box(w * 0.5, h, 0.004, shutter, x + s * (w / 2 + w * 0.25 * Math.cos(open)), y + h / 2, 0.003 + w * 0.25 * Math.sin(open), { r: [0, -s * open, 0], noCast: true });
      parts.push(leaf);
    }
  }
  if (flowers) {
    parts.push(box(w + 0.01, 0.012, 0.016, K.plank, x, y - 0.011, 0.01, FLAT));
    flowers.forEach((c, i) => parts.push(bloom(c, x + (i - (flowers.length - 1) / 2) * ((w + 0.004) / flowers.length), y + 0.001, 0.012, 0.008)));
  }
  return parts;
}

/** A plank door for an opening w × h whose foot is on y: boards, two ledges, a latch. `ajar` swings it out on its left edge. */
function plankDoor(x, y, w, h, c = K.plank, ajar = 0) {
  const d = group(x - w / 2, y, 0.002);
  d.rotation.y = -ajar;
  d.add(box(w, h, 0.005, c, w / 2, h / 2, 0));
  for (const yy of [0.22, 0.75]) d.add(box(w, 0.008, 0.003, K.plankDark, w / 2, h * yy, 0.004, FLAT));
  d.add(box(0.006, 0.006, 0.006, K.iron, w * 0.86, h * 0.5, 0.005, FLAT));
  return d;
}

/**
 * A thatched roof over a w × d rectangle, its foot on y = 0 and its ridge along X: a thick eave
 * that overhangs by `over`, slopes that swell, hips that pull the ridge in by `hip` at each end,
 * and a cap of paler straw pegged down along the ridge. `k` picks the thatch of this roof.
 */
function thatchRoof(w, d, h, { hip = 0.06, over = 0.028, overEnd = null, k = 0, spars = true, cap: capped = true } = {}) {
  const [c, dark, cap] = [[K.thatch, K.thatchDark, K.straw], [K.thatchShade, K.thatchDark, K.thatch], ['#e3c66e', '#b99445', '#f8e7a2']][k % 3];
  const W = mm(w + (overEnd == null ? over : overEnd) * 2);
  const D = mm(d + over * 2);
  const L = (t) => mm(W - hip * 2 * t);
  const parts = [
    blk(W - 0.016, 0.006, D - 0.016, dark, 0, -0.008, 0, FLAT),
    P(loft([[W - 0.012, D - 0.012, -0.004], [W, D, 0.002], [W, D, 0.018], [L(0.3), mm(D * 0.74), mm(h * 0.42)], [L(0.72), mm(D * 0.4), mm(h * 0.8)], [L(1), 0.02, h]]), c),
  ];
  if (capped) parts.push(P(loft([[L(0.72) + 0.012, mm(D * 0.3), mm(h * 0.84)], [L(0.9) + 0.014, mm(D * 0.16), mm(h * 0.96)], [L(1) + 0.012, 0.024, mm(h + 0.014)]]), cap));
  if (spars && capped) {
    const n = Math.max(2, Math.round(L(1) / 0.07));
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (L(1) / n);
      for (const s of [-1, 1]) parts.push(stick(K.timberDark, [x, h * 0.86, s * D * 0.14], [x + s * 0.008, h + 0.03, -s * 0.012], 0.005, FLAT));
    }
  }
  return parts;
}

/** A tiled roof of the same sort: straight slopes, courses marked, a ridge of half-round tiles. */
function tileRoof(w, d, h, { hip = 0.06, over = 0.022 } = {}) {
  const W = mm(w + over * 2);
  const D = mm(d + over * 2);
  const parts = [
    P(loft([[W, D, 0], [W, D, 0.008], [mm(W - hip * 2), 0.016, h]]), K.tile),
    box(mm(W - hip * 2 + 0.01), 0.012, 0.022, K.tileDark, 0, h + 0.002, 0),
  ];
  for (const t of [0.3, 0.58]) {
    parts.push(P(loft([[mm(W - hip * 2 * t + 0.006), mm(D * (1 - t) + 0.008), mm(0.008 + (h - 0.008) * t - 0.002)], [mm(W - hip * 2 * (t + 0.04) + 0.004), mm(D * (1 - t - 0.04) + 0.006), mm(0.008 + (h - 0.008) * (t + 0.04))]]), K.tileDark, 0, 0, 0, FLAT));
  }
  return parts;
}

/** A brick chimney standing on y at x, z, `h` high, with its pots. */
function chimney(x, y, z, h, c = K.brick) {
  return [
    blk(0.04, h, 0.034, c, x, y, z),
    blk(0.05, 0.008, 0.044, K.brickDark, x, y + h, z),
    cyl(0.008, 0.01, 0.022, 6, K.tile, x - 0.01, y + h + 0.008, z),
    cyl(0.008, 0.01, 0.016, 6, K.tileDark, x + 0.011, y + h + 0.008, z),
  ];
}

const PUFF = () => mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false });
/** Smoke from a chimney top at x, y, z: three puffs that rise, drift and thin. Returns its tick. */
function smoke(g, x, y, z, drift = 0.05) {
  const puffs = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(1, 0), PUFF(), x, y, z, FLAT)));
    m.receiveShadow = false;
    g.add(m);
    return m;
  });
  return (env, ph = 0) => {
    puffs.forEach((m, i) => {
      const u = (env.t * 0.22 + i / 3 + ph * 0.1) % 1;
      m.position.set(x + drift * u * u + Math.sin(u * 5 + i) * 0.008, y + 0.01 + u * 0.19, z + Math.cos(u * 4 + i) * 0.006);
      m.scale.setScalar(0.011 + 0.024 * u * (1 - u * 0.55));
      m.visible = u < 0.94;
    });
  };
}

/** A flower pot of the Queen's blue-and-white faience with something in bloom, standing on y. */
function faiencePot(x, y, z, flower, k = 1) {
  return [
    cyl(0.011 * k, 0.008 * k, 0.016 * k, 6, K.white, x, y, z),
    cyl(0.0115 * k, 0.0105 * k, 0.005 * k, 6, K.faience, x, y + 0.007 * k, z, FLAT),
    lump(K.boxLight, x, y + 0.024 * k, z, 0.011 * k, 0.009 * k, 0.011 * k, 0, FLAT),
    bloom(flower, x + 0.004 * k, y + 0.033 * k, z + 0.002 * k, 0.007 * k),
    bloom(flower, x - 0.006 * k, y + 0.029 * k, z - 0.003 * k, 0.006 * k),
  ];
}

/** A hollyhock against a wall: a tall stem hung with flowers. */
function hollyhock(x, z, h, c) {
  const parts = [stick(K.boxLight, [x, 0, z], [x + 0.004, h, z], 0.005, FLAT), lump(K.box, x, 0.012, z, 0.014, 0.01, 0.014, 0, FLAT)];
  for (let i = 0; i < 4; i++) parts.push(bloom(c, x + (i % 2 ? 0.007 : -0.005), h * (0.45 + i * 0.16), z + 0.004, 0.009 - i * 0.001));
  return parts;
}

/**
 * The Queen's House: two houses joined by a wooden gallery. On the west the house itself, rose
 * brick below and timber above under a tiled roof with dormers; on the east the smaller billiard
 * house under thatch; between them the gallery on its posts, a row of blue-and-white pots along
 * its rail, and the stair that winds up to it round a post. The lady of the house is watering
 * her pots. About 0.95 wide and 0.34 deep; front toward +z.
 */
export function vbQueensHouse() {
  const g = group();
  const ticks = [];
  // the house
  const MX = -0.27;
  const MW = 0.36;
  const MD = 0.26;
  const H0 = 0.15;
  const H1 = 0.13;
  g.add(blk(MW + 0.016, 0.02, MD + 0.016, K.rough, MX, 0, 0));
  const low = shell(g, {
    x: MX, w: MW, d: MD, h: H0, c: K.brick,
    holes: { 0: [[-0.09, 0.05, 0.05, 0.06, 0], [0.07, 0, 0.056, 0.1, 1]], 3: [[0, 0.05, 0.05, 0.06, 0]], 2: [[-0.08, 0.05, 0.05, 0.06, 0], [0.08, 0.05, 0.05, 0.06, 0]] },
  });
  // stone quoins and a band where the storeys meet
  for (const sx of [-1, 1]) for (let j = 0; j < 4; j++) g.add(box(0.026, 0.018, 0.006, K.rough, MX + sx * (MW / 2 - 0.013 + (j % 2 ? 0.004 : 0)), 0.03 + j * 0.036, MD / 2 + 0.002, FLAT));
  low[0].add(...windowTrim(-0.09, 0.05, 0.05, 0.06, { shutter: K.shutterGreen, flowers: [K.red, K.pink, K.red] }));
  low[0].add(plankDoor(0.07, 0, 0.056, 0.1, K.shutterGreen, 0.5));
  low[3].add(...windowTrim(0, 0.05, 0.05, 0.06, { shutter: K.shutterGreen }));
  low[2].add(...windowTrim(-0.08, 0.05, 0.05, 0.06, { shutter: K.shutterGreen }), ...windowTrim(0.08, 0.05, 0.05, 0.06, { shutter: null }));
  g.add(blk(MW + 0.03, 0.012, MD + 0.03, K.timber, MX, H0, 0));
  const up = shell(g, {
    x: MX, y: H0 + 0.012, w: MW + 0.022, d: MD + 0.022, h: H1, c: K.plaster,
    holes: { 0: [[-0.1, 0.04, 0.046, 0.056, 0], [0.04, 0.04, 0.046, 0.056, 0]], 3: [[0.03, 0.04, 0.046, 0.056, 0]], 2: [[0, 0.04, 0.046, 0.056, 0]], 1: [[-0.04, 0, 0.05, 0.096, 0]] },
  });
  up[0].add(...timbers(MW + 0.022, H1, { posts: 5, rail: 0.3, style: 'x' }));
  up[2].add(...timbers(MW + 0.022, H1, { posts: 5, rail: 0.3, style: 'v' }));
  up[3].add(...timbers(MD - 0.002, H1, { posts: 3, rail: 0.3, style: 'z' }));
  up[1].add(...timbers(MD - 0.002, H1, { posts: 3, rail: 0, style: 'k' }));
  up[0].add(...windowTrim(-0.1, 0.04, 0.046, 0.056, { shutter: K.shutterGreen, open: 1.2 }), ...windowTrim(0.04, 0.04, 0.046, 0.056, { shutter: K.shutterGreen, open: 0.3, flowers: [K.yellow, K.white] }));
  up[3].add(...windowTrim(0.03, 0.04, 0.046, 0.056, { shutter: K.shutterGreen, open: 0.9 }));
  up[2].add(...windowTrim(0, 0.04, 0.046, 0.056, { shutter: K.shutterGreen }));
  up[1].add(plankDoor(-0.04, 0, 0.05, 0.096, K.shutterGreen, 1.3));
  const roofY = H0 + 0.012 + H1;
  g.add(...put(tileRoof(MW + 0.022, MD + 0.022, 0.2, { hip: 0.11 }), MX, roofY, 0));
  // two dormers in the tiles, and moss
  for (const dx of [-0.07, 0.06]) {
    g.add(blk(0.05, 0.05, 0.07, K.plaster, MX + dx, roofY + 0.03, 0.085));
    g.add(box(0.03, 0.03, 0.004, K.window, MX + dx, roofY + 0.056, 0.121, FLAT));
    g.add(box(0.004, 0.03, 0.003, K.white, MX + dx, roofY + 0.056, 0.123, FLAT));
    g.add(P(ridgeRoof(0.066, 0.086, 0.03), K.tileDark, MX + dx, roofY + 0.08, 0.082));
  }
  g.add(lump(K.moss, MX + 0.13, roofY + 0.06, 0.1, 0.03, 0.008, 0.02, 0, FLAT));
  g.add(lump(K.moss, MX - 0.14, roofY + 0.1, -0.07, 0.024, 0.008, 0.02, 0, FLAT));
  g.add(...chimney(MX - 0.08, roofY + 0.1, -0.04, 0.15));
  ticks.push(smoke(g, MX - 0.08, roofY + 0.27, -0.04, 0.06));

  // the billiard house: lower, plastered, under thatch
  const BX = 0.345;
  const BW = 0.25;
  const BD = 0.22;
  const BH = 0.19;
  g.add(blk(BW + 0.014, 0.016, BD + 0.014, K.rough, BX, 0, -0.01));
  const bil = shell(g, {
    x: BX, z: -0.01, w: BW, d: BD, h: BH, c: K.plasterShade,
    holes: { 0: [[0.05, 0, 0.05, 0.09, 0], [-0.06, 0.045, 0.046, 0.05, 0], [-0.06, 0.125, 0.04, 0, 2]], 1: [[0, 0.045, 0.05, 0.055, 0]], 2: [[0, 0.045, 0.05, 0.055, 0]], 3: [[0.02, 0.105, 0.046, 0.075, 0]] },
  });
  bil[0].add(...timbers(BW, BH, { posts: 4, rail: 0.52, style: 'k', c: K.timberDark }));
  bil[1].add(...timbers(BD - 0.024, BH, { posts: 3, rail: 0.52, style: 'x', c: K.timberDark }));
  bil[2].add(...timbers(BW, BH, { posts: 4, rail: 0.52, style: 'z', c: K.timberDark }));
  bil[0].add(plankDoor(0.05, 0, 0.05, 0.09, K.shutterRed, 0), ...windowTrim(-0.06, 0.045, 0.046, 0.05, { shutter: K.shutterRed, flowers: [K.white, K.violet, K.white] }));
  bil[1].add(...windowTrim(0, 0.045, 0.05, 0.055, { shutter: K.shutterRed, open: 1 }));
  bil[2].add(...windowTrim(0, 0.045, 0.05, 0.055, { shutter: K.shutterRed }));
  g.add(...put(thatchRoof(BW, BD, 0.17, { hip: 0.08, k: 0 }), BX, BH, -0.01));
  g.add(...chimney(BX + 0.07, BH + 0.06, -0.04, 0.14, K.rough));
  // irises grow along the ridge, as they do in Normandy
  for (let i = 0; i < 4; i++) {
    const x = BX - 0.05 + i * 0.028;
    g.add(P(spike(3), K.boxLight, x, BH + 0.178, -0.01, { s: [0.004, 0.026, 0.004], noCast: true }));
    if (i % 2) g.add(bloom(K.violet, x, BH + 0.206, -0.01, 0.006));
  }

  // the gallery between them, at the level of the upper floor
  const GY = H0 + 0.012;
  const GX0 = MX + MW / 2 + 0.011;
  const GX1 = BX - BW / 2;
  const GL = GX1 - GX0;
  const GC = (GX0 + GX1) / 2;
  const GZ = 0.045;
  g.add(box(GL, 0.01, 0.11, K.plank, GC, GY - 0.005, GZ));
  for (let i = 0; i < 4; i++) g.add(box(0.004, 0.011, 0.11, K.plankDark, GX0 + (i + 0.5) * (GL / 4), GY - 0.005, GZ, FLAT));
  for (const x of [GX0 + 0.012, GC, GX1 - 0.012]) {
    g.add(blk(0.014, GY - 0.01, 0.014, K.timber, x, 0, GZ + 0.046));
    g.add(stick(K.timber, [x, GY - 0.05, GZ + 0.046], [x + 0.03, GY - 0.012, GZ + 0.046], 0.008, FLAT));
    g.add(stick(K.timber, [x, GY - 0.05, GZ + 0.046], [x - 0.03, GY - 0.012, GZ + 0.046], 0.008, FLAT));
    g.add(blk(0.012, 0.15, 0.012, K.timber, x, GY, GZ + 0.046));
  }
  const RX0 = GX0 + 0.08;
  const RL = GX1 - RX0;
  g.add(...railing(RL, 0.034, K.plank, { pitch: 0.018, bar: 0.005, x: RX0 + RL / 2, y: GY, z: GZ + 0.05 }));
  // an open trellis over it instead of a roof, so the lady shows: beams, rafters, and a vine with grapes
  const TY = GY + 0.15;
  g.add(box(GL + 0.02, 0.008, 0.012, K.timber, GC, TY, GZ + 0.046));
  g.add(box(GL + 0.02, 0.008, 0.01, K.timber, GC, TY, GZ - 0.05));
  for (let i = 0; i < 6; i++) g.add(box(0.007, 0.006, 0.13, i % 2 ? K.timber : K.timberDark, GX0 + 0.014 + i * ((GL - 0.028) / 5), TY + 0.007, GZ, FLAT));
  g.add(P(bar([[GX0 + 0.012, GY + 0.02, GZ + 0.056], [GX0 + 0.016, TY - 0.02, GZ + 0.056], [GX0 + GL * 0.3, TY + 0.014, GZ + 0.03], [GC, TY + 0.012, GZ - 0.01], [GX0 + GL * 0.75, TY + 0.014, GZ + 0.036], [GX1 - 0.01, TY + 0.012, GZ - 0.03]], 0.004, { sides: 3, seg: 14 }), K.timberDark, 0, 0, 0, FLAT));
  [[0.1, 0.03, 0.02], [0.24, 0.02, 0.016], [0.36, -0.012, 0.022], [0.52, -0.02, 0.016], [0.63, 0.03, 0.02], [0.78, 0.036, 0.024], [0.9, -0.02, 0.018], [0.44, 0.05, 0.014]].forEach(([u, dz, r], i) =>
    g.add(lump(i % 3 ? K.boxLight : K.box, GX0 + GL * u, TY + 0.014, GZ + dz, r, 0.008, r * 0.8, 0, FLAT)));
  [[0.3, 0.04, K.violet], [0.7, 0.03, '#7a4fb0'], [0.86, -0.02, K.violet]].forEach(([u, dz, c]) => g.add(P(G.cone(0.007, 0.018, 5), c, GX0 + GL * u, TY - 0.008, GZ + dz, { r: [Math.PI, 0, 0], noCast: true })));
  // the pots along the rail: no two the same flower
  const POTS = [K.red, K.pink, K.white, K.orange, K.violet, K.yellow];
  POTS.forEach((c, i) => g.add(...faiencePot(RX0 + 0.014 + i * ((RL - 0.028) / 5), GY + 0.034, GZ + 0.05, c, i % 2 ? 0.9 : 1.05)));
  // the lady with her watering can
  const LS = 0.74;
  g.add(...put([...folk('#bfe0f2', { head: SKIN[0], skirt: '#d8ecf8', sleeve: '#bfe0f2', hands: [null, [0.028, 0.092, 0.036]] }),
    lump('#f4f0ea', 0, 0.16, -0.002, 0.026, 0.03, 0.026, 0),
    cyl(0.03, 0.032, 0.005, 8, K.straw, 0, 0.176, -0.002, { r: [0.2, 0, 0.1], noCast: true }),
    bloom(K.pink, 0.014, 0.186, 0.004, 0.006),
    cyl(0.01, 0.01, 0.018, 6, '#7fb9a8', 0.03, 0.082, 0.04),
    stick('#7fb9a8', [0.034, 0.094, 0.046], [0.05, 0.108, 0.062], 0.005, FLAT)], GC + 0.02, GY, GZ - 0.004, 0.15, LS));

  // the stair that winds up round its post to the west end of the gallery
  const SX = GX0 + 0.03;
  const SZ = GZ + 0.115;
  g.add(cyl(0.006, 0.007, GY + 0.1, 6, K.timber, SX, 0, SZ));
  g.add(P(G.cone(0.03, 0.04, 8), K.thatch, SX, GY + 0.1, SZ));
  const STEPS = 10;
  const rail = [];
  for (let i = 0; i < STEPS; i++) {
    const a = -0.3 - i * 0.52;
    const y = ((i + 1) / STEPS) * (GY - 0.004);
    const tread = box(0.05, 0.006, 0.026, i % 2 ? K.plank : K.plankDark, 0, 0, 0);
    const arm = group(SX, y, SZ);
    arm.rotation.y = a;
    tread.position.set(0.03, 0, 0);
    arm.add(tread);
    g.add(arm);
    const ox = SX + Math.cos(a) * 0.054;
    const oz = SZ - Math.sin(a) * 0.054;
    rail.push([mm(ox), mm(y + 0.04), mm(oz)]);
    if (i % 2 === 0) g.add(stick(K.timber, [ox, y, oz], [ox, y + 0.04, oz], 0.004, FLAT));
  }
  g.add(P(bar(rail, 0.004, { sides: 4, seg: 20 }), K.timber, 0, 0, 0, FLAT));
  // hollyhocks at the foot of the house, a bench under the gallery, a barrel for the rain
  [[-0.2, K.pink, 0.13], [-0.15, K.red, 0.1], [0.0, K.white, 0.12]].forEach(([dx, c, h]) => g.add(...hollyhock(MX + dx, MD / 2 + 0.016, h, c)));
  g.add(box(0.09, 0.006, 0.026, K.plank, GC + 0.02, 0.036, -0.02));
  for (const s of [-1, 1]) g.add(blk(0.006, 0.034, 0.022, K.plankDark, GC + 0.02 + s * 0.036, 0, -0.02));
  g.add(cyl(0.02, 0.018, 0.045, 8, K.plank, BX - BW / 2 - 0.03, 0, 0.13));
  for (const y of [0.01, 0.034]) g.add(cyl(0.0215, 0.0215, 0.004, 8, K.iron, BX - BW / 2 - 0.03, y, 0.13, FLAT));
  g.userData.tick = (env, ph) => {
    for (const t of ticks) t(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the mill

/** The wheel of a water mill about its axle (along X at the origin): two rims, spokes, paddles. */
function millWheel(r, w) {
  const c = K.plank;
  const parts = [cyl(0.012, 0.012, w + 0.04, 6, K.timber, 0, -(w + 0.04) / 2, 0, { r: [0, 0, RIGHT] })];
  parts[0].position.set(0, 0, 0);
  for (const s of [-1, 1]) {
    parts.push(P(G.tor(mm(r - 0.008), 0.007, 4, 14), K.timber, s * w / 2, 0, 0, { r: [0, RIGHT, 0] }));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      parts.push(box(0.005, mm(r * 2 - 0.02), 0.009, K.plankDark, s * w / 2, 0, 0, { r: [a, 0, 0], noCast: true }));
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    parts.push(box(w, 0.03, 0.005, i % 2 ? c : K.plankDark, 0, Math.cos(a) * (r - 0.004), Math.sin(a) * (r - 0.004), { r: [a + 0.35, 0, 0] }));
  }
  return parts;
}

/**
 * The mill: rough stone below, timber above, a half-hipped thatch, a wash-house leaning on its
 * west end, and on the east the wheel, which turns. Stand it with its east wall on the bank: the
 * wheel (x 0.15 to 0.21, 0.13 in radius about y = 0.05) hangs over the water and dips into it.
 * The miller is carrying a sack in. About 0.5 wide; front toward +z.
 */
export function vbMill() {
  const g = group();
  const W = 0.27;
  const D = 0.22;
  const H0 = 0.13;
  const H1 = 0.11;
  // its footing goes down into the bank
  g.add(blk(W + 0.02, 0.12, D + 0.02, K.roughDark, 0, -0.1, 0));
  const low = shell(g, { w: W, d: D, h: H0, c: K.rough, holes: { 0: [[-0.05, 0, 0.056, 0.09, 1], [0.07, 0.05, 0.04, 0.04, 0]], 2: [[0, 0.05, 0.04, 0.04, 0]], 3: [[0.03, 0.06, 0.036, 0.036, 0]] } });
  // a few stones picked out in the wall
  [[-0.1, 0.03], [0.02, 0.1], [0.1, 0.02], [-0.02, 0.045], [0.11, 0.105]].forEach(([x, y], i) => low[0].add(box(0.03, 0.016, 0.004, i % 2 ? K.roughDark : K.plasterShade, x, y, 0.001, FLAT)));
  low[0].add(plankDoor(-0.05, 0, 0.056, 0.1, K.plank, 0.9), ...windowTrim(0.07, 0.05, 0.04, 0.04, { shutter: K.shutterBlue, open: 0.2 }));
  low[2].add(...windowTrim(0, 0.05, 0.04, 0.04, { shutter: K.shutterBlue }));
  g.add(blk(W + 0.026, 0.01, D + 0.026, K.timberDark, 0, H0, 0));
  const up = shell(g, { y: H0 + 0.01, w: W + 0.02, d: D + 0.02, h: H1, c: K.plaster, holes: { 0: [[0.05, 0.035, 0.044, 0.05, 0]], 1: [[0, 0.02, 0.05, 0.07, 0]], 2: [[-0.05, 0.035, 0.044, 0.05, 0]], 3: [[0, 0.04, 0.036, 0.04, 0]] } });
  up[0].add(...timbers(W + 0.02, H1, { posts: 5, rail: 0, style: 'z' }));
  up[2].add(...timbers(W + 0.02, H1, { posts: 4, rail: 0.5, style: 'x' }));
  up[1].add(...timbers(D - 0.004, H1, { posts: 3, rail: 0, style: 'k' }));
  up[3].add(...timbers(D - 0.004, H1, { posts: 3, rail: 0.5, style: 'v' }));
  up[0].add(...windowTrim(0.05, 0.035, 0.044, 0.05, { shutter: K.shutterBlue, open: 1.1, flowers: [K.red, K.yellow, K.red] }));
  up[2].add(...windowTrim(-0.05, 0.035, 0.044, 0.05, { shutter: K.shutterBlue }));
  // the loft door over the wheel, a beam and a sack going up on its rope
  up[1].add(plankDoor(0, 0.02, 0.05, 0.07, K.plankDark, 1.4));
  const RY = H0 + 0.01 + H1;
  g.add(...put(thatchRoof(W + 0.02, D + 0.02, 0.21, { hip: 0.06, k: 1, over: 0.03 }), 0, RY, 0));
  up[3].add(...windowTrim(0, 0.04, 0.036, 0.04, { shutter: K.shutterBlue, open: 0.7 }));
  g.add(stick(K.timber, [W / 2, RY - 0.014, 0.01], [W / 2 + 0.1, RY - 0.01, 0.01], 0.01));
  g.add(stick(K.plasterShade, [W / 2 + 0.094, RY - 0.016, 0.01], [W / 2 + 0.094, RY - 0.05, 0.01], 0.003, FLAT));
  g.add(box(0.008, 0.008, 0.008, K.iron, W / 2 + 0.094, RY - 0.054, 0.01, FLAT));
  g.add(...chimney(-0.06, RY + 0.08, -0.05, 0.14, K.rough));
  // the wash-house
  const wash = shell(g, { x: -W / 2 - 0.06, z: 0.02, w: 0.12, d: 0.15, h: 0.085, c: K.plasterShade, holes: { 0: [[0, 0, 0.05, 0.06, 0]], 3: [[0, 0.03, 0.04, 0.03, 0]] } });
  wash[0].add(...timbers(0.12, 0.085, { posts: 2, rail: 0, style: 'k', c: K.timberDark }));
  g.add(P(loft([[0.15, 0.19, 0], [0.15, 0.19, 0.008], [0.03, 0.17, 0.07, 0.06, 0]]), K.tile, -W / 2 - 0.066, 0.085, 0.02));
  g.add(cyl(0.024, 0.02, 0.02, 8, K.plank, -W / 2 - 0.06, 0, 0.13));
  g.add(lump(K.white, -W / 2 - 0.06, 0.024, 0.13, 0.016, 0.008, 0.014, 0, FLAT));
  // the wheel and the trough that feeds it
  const AY = 0.05;
  const wheel = fuse('vb|millwheel', () => millWheel(0.13, 0.05));
  wheel.position.set(W / 2 + 0.045, AY, 0.01);
  g.add(wheel);
  g.add(blk(0.016, 0.07, 0.03, K.roughDark, W / 2 + 0.084, AY - 0.06, 0.01));
  g.add(blk(0.016, 0.03, 0.03, K.timber, W / 2 + 0.084, AY, 0.01));
  g.add(box(0.03, 0.006, 0.2, K.plank, W / 2 + 0.045, AY + 0.158, -0.11));
  for (const s of [-1, 1]) g.add(box(0.004, 0.016, 0.2, K.plankDark, W / 2 + 0.045 + s * 0.017, AY + 0.166, -0.11));
  g.add(box(0.026, 0.004, 0.19, wet(), W / 2 + 0.045, AY + 0.164, -0.11, FLAT));
  for (const z of [-0.205, -0.155]) {
    g.add(stick(K.timber, [W / 2 + 0.03, -0.09, z], [W / 2 + 0.04, AY + 0.155, z], 0.008));
    g.add(stick(K.timber, [W / 2 + 0.062, -0.09, z], [W / 2 + 0.05, AY + 0.155, z], 0.008));
  }
  const fall = ghost(live(box(0.022, 0.05, 0.006, spray(), W / 2 + 0.045, AY + 0.14, -0.006, FLAT)));
  fall.receiveShadow = false;
  g.add(fall);
  // the miller, floury, with a sack on his shoulder; more sacks by the door; a broom
  g.add(...put(folk('#f1ece0', { head: SKIN[1], hat: '#f8f4ea', hands: [[-0.02, 0.13, 0.01], [0.03, 0.12, 0.0]] }), 0.02, 0, D / 2 + 0.07, 2.6, 0.85));
  g.add(...put([lump('#e9dcc0', 0, 0.14, -0.008, 0.026, 0.02, 0.036, 0)], 0.02, 0, D / 2 + 0.07, 2.6, 0.85, 0.3));
  g.add(lump('#e9dcc0', -0.12, 0.022, D / 2 + 0.03, 0.024, 0.022, 0.02, 0));
  g.add(lump('#dccfb0', -0.095, 0.02, D / 2 + 0.05, 0.022, 0.02, 0.02, 0));
  g.add(lump('#e9dcc0', -0.11, 0.054, D / 2 + 0.036, 0.02, 0.014, 0.018, 0));
  g.add(stick(K.plank, [0.12, 0, D / 2 + 0.012], [0.11, 0.1, D / 2 + 0.006], 0.005, FLAT));
  g.add(lump(K.straw, 0.12, 0.012, D / 2 + 0.014, 0.012, 0.014, 0.008, 0, FLAT));
  const puff = smoke(g, -0.06, RY + 0.24, -0.05, -0.05);
  g.userData.tick = (env, ph = 0) => {
    wheel.rotation.x = env.t * 0.9 + ph;
    fall.scale.x = 0.8 + 0.2 * Math.sin(env.t * 9);
    puff(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Marlborough Tower

/**
 * The Marlborough Tower by the water: a round tower of pale stone banded with rose brick, a
 * wooden stair winding round it to a gallery, a turret with a tiled cap and a pennant above,
 * and the low fishery at its foot. Somebody at the top is looking out through a glass. The
 * tower stands on the origin, 0.8 high; the fishery reaches to x = -0.26.
 */
export function vbMarlboroughTower() {
  const g = group();
  const R0 = 0.088;
  const R1 = 0.072;
  const TH = 0.52;
  g.add(cyl(R0 + 0.022, R0 + 0.03, 0.03, 12, K.roughDark, 0, 0, 0));
  g.add(cyl(R1, R0, TH, 12, K.plaster, 0, 0.03, 0));
  // bands of brick, and slit windows that climb with the stair
  [0.12, 0.26, 0.4].forEach((y) => {
    const r = R0 - (R0 - R1) * ((y - 0.03) / TH) + 0.002;
    g.add(cyl(r - 0.001, r, 0.016, 12, K.brick, 0, y, 0, FLAT));
  });
  [[0.6, 0.17], [2.6, 0.3], [4.4, 0.42], [5.6, 0.2]].forEach(([a, y]) => {
    const r = R0 - (R0 - R1) * ((y - 0.03) / TH) - 0.002;
    const f = group(Math.sin(a) * r, y, Math.cos(a) * r);
    f.rotation.y = a;
    f.add(box(0.018, 0.04, 0.008, K.window, 0, 0, 0, FLAT), box(0.026, 0.006, 0.012, K.rough, 0, -0.023, 0.002, FLAT), box(0.026, 0.006, 0.012, K.rough, 0, 0.023, 0.002, FLAT));
    g.add(f);
  });
  // the door at the foot
  const door = group(0, 0.03, R0 - 0.002);
  door.add(P(holedPoly([[-0.03, 0], [0.03, 0], [0.03, 0.07], [0.018, 0.088], [-0.018, 0.088], [-0.03, 0.07]], [], 0.008), K.plankDark));
  door.add(box(0.006, 0.006, 0.004, K.iron, 0.016, 0.04, 0.009, FLAT));
  g.add(door);
  // the stair: treads on brackets round the tower, a rail, pots on the way up
  const N = 24;
  const TURN = 1.45 * TAU;
  const GY = TH + 0.03;
  const rail = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const a = 0.7 + u * TURN;
    const y = 0.045 + u * (GY - 0.06);
    const r = R0 - (R0 - R1) * (y / GY);
    const arm = group(0, y, 0);
    arm.rotation.y = a;
    arm.add(box(0.03, 0.006, 0.056, i % 2 ? K.plank : K.plankDark, 0, 0, r + 0.024));
    if (i % 3 === 0) arm.add(stick(K.timber, [0, -0.004, r + 0.046], [0, -0.05, r - 0.002], 0.006, FLAT));
    if (i % 2 === 0) arm.add(stick(K.timber, [0, 0, r + 0.048], [0, 0.044, r + 0.048], 0.004, FLAT));
    g.add(arm);
    rail.push([mm(Math.sin(a) * (r + 0.048)), mm(y + 0.044), mm(Math.cos(a) * (r + 0.048))]);
    if (i % 5 === 2) g.add(...faiencePot(Math.sin(a) * (r + 0.036), y + 0.003, Math.cos(a) * (r + 0.036), [K.red, K.pink, K.yellow, K.white, K.violet][(i / 5) | 0], 0.8));
  }
  g.add(P(bar(rail, 0.0045, { sides: 4, seg: 48 }), K.timber, 0, 0, 0, FLAT));
  // somebody half way up, a hand on the rail
  {
    const u = 11.5 / (N - 1);
    const a = 0.7 + u * TURN;
    const y = 0.045 + u * (GY - 0.06) + 0.004;
    const r = R0 - (R0 - R1) * (y / GY) + 0.022;
    g.add(...put(folk('#e98a3c', { head: SKIN[2], hat: K.straw }), Math.sin(a) * r, y, Math.cos(a) * r, a + RIGHT, 0.6));
  }
  // the gallery, its rail, the turret and its cap
  g.add(cyl(R1 + 0.064, R1 + 0.04, 0.02, 12, K.rough, 0, GY - 0.02, 0));
  g.add(cyl(R1 + 0.066, R1 + 0.066, 0.006, 12, K.plank, 0, GY, 0));
  ringOf(g, 12, R1 + 0.058, { y: GY + 0.006 }, (i) => (i === 7 ? [] : [blk(0.006, 0.04, 0.006, K.timber, 0, 0, 0, FLAT)]));
  g.add(P(G.tor(R1 + 0.058, 0.004, 4, 12, TAU * 0.9), K.timber, 0, GY + 0.046, 0, { r: [RIGHT, 0, -1.78], noCast: true }));
  g.add(cyl(0.05, 0.054, 0.13, 10, K.plaster, 0, GY + 0.006, 0));
  g.add(cyl(0.052, 0.052, 0.01, 10, K.brick, 0, GY + 0.09, 0, FLAT));
  ringOf(g, 4, 0.05, { y: GY + 0.03, turn: 0.4 }, () => [box(0.02, 0.05, 0.006, K.window, 0, 0.025, 0, FLAT), box(0.026, 0.005, 0.01, K.rough, 0, 0.052, 0.001, FLAT)]);
  g.add(P(turned([[0, 0], [0.074, 0], [0.066, 0.012], [0.04, 0.05], [0.016, 0.11], [0.006, 0.15], [0, 0.15]], 10), K.tile, 0, GY + 0.136, 0));
  g.add(cyl(0.07, 0.074, 0.006, 10, K.tileDark, 0, GY + 0.134, 0, FLAT));
  g.add(cyl(0.003, 0.003, 0.09, 4, K.iron, 0, GY + 0.28, 0, FLAT));
  g.add(ball(0.008, gilt(), 0, GY + 0.286, 0, FLAT, 6, 4));
  const pennant = live(group(0, GY + 0.35, 0));
  pennant.add(P(geo('vb|pennant', () => polySlab([[0, -0.016], [0.07, 0], [0, 0.016]], -0.002, 0.004)), K.white, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  pennant.add(P(geo('vb|pennant2', () => polySlab([[0, -0.008], [0.036, 0], [0, 0.008]], -0.003, 0.006)), K.faience, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(pennant);
  // the look-out with a spy-glass
  g.add(...put(folk('#3a6fd4', { head: SKIN[0], hat: K.dark, hands: [[-0.012, 0.126, 0.04], [0.014, 0.12, 0.03]] }), Math.sin(2.2) * (R1 + 0.034), GY + 0.006, Math.cos(2.2) * (R1 + 0.034), 2.2, 0.7));
  g.add(...put([stick(gilt(), [-0.004, 0.124, 0.03], [-0.004, 0.128, 0.075], 0.008, FLAT)], Math.sin(2.2) * (R1 + 0.034), GY + 0.006, Math.cos(2.2) * (R1 + 0.034), 2.2, 0.7));
  // the fishery: a low thatched room against the tower, nets drying on a pole, a creel
  const FX = -0.17;
  const fish = shell(g, { x: FX, z: 0.0, w: 0.17, d: 0.15, h: 0.09, c: K.rough, holes: { 0: [[0.01, 0, 0.044, 0.062, 1]], 3: [[0, 0.03, 0.04, 0.034, 0]], 2: [[0, 0.03, 0.04, 0.034, 0]] } });
  fish[0].add(plankDoor(0.01, 0, 0.044, 0.07, K.shutterBlue, 0.7));
  fish[3].add(...windowTrim(0, 0.03, 0.04, 0.034, { shutter: K.shutterBlue, open: 0.8 }));
  g.add(...put(thatchRoof(0.17, 0.15, 0.11, { hip: 0.05, k: 2, over: 0.024 }), FX, 0.09, 0));
  g.add(stick(K.timber, [FX - 0.07, 0, 0.11], [FX - 0.07, 0.11, 0.11], 0.006));
  g.add(stick(K.timber, [FX + 0.03, 0, 0.12], [FX + 0.03, 0.11, 0.12], 0.006));
  g.add(stick(K.timber, [FX - 0.08, 0.106, 0.109], [FX + 0.04, 0.106, 0.121], 0.005));
  g.add(P(loft([[0.09, 0.004, 0], [0.08, 0.004, 0.03], [0.09, 0.03, 0.06, 0, 0.012]]), '#8fb7a8', FX - 0.02, 0.044, 0.115, { r: [0, 0.1, 0], noCast: true }));
  g.add(cyl(0.016, 0.02, 0.026, 7, '#d9a45c', FX + 0.075, 0, 0.1));
  g.add(egg('#9fb6d8', FX + 0.075, 0.03, 0.1, 0.014, 0.005, 0.007, FLAT, 5, 3));
  g.userData.tick = (env, ph = 0) => {
    pennant.rotation.y = 0.5 + Math.sin(env.t * 1.3 + ph) * 0.35;
    pennant.rotation.z = Math.sin(env.t * 6.1 + ph) * 0.08;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the beasts of the hamlet
// Each is a list of parts about its own origin, feet on y = 0, nose toward +X (as `trot` and
// `along` want them), to be `put` somewhere or fused into a moving figure.

/** A sheep, washed and combed, with a ribbon round its neck. About 0.11 long, 0.09 high. */
function sheepParts(ribbon = K.ribbonPink, k = 0, coat = null) {
  const wool = coat || (k % 2 ? K.woolShade : K.wool);
  const fleece = coat || K.wool;
  return [
    lump(wool, -0.004, 0.052, 0, 0.046, 0.032, 0.033, 1),
    lump(fleece, -0.03, 0.062, 0, 0.026, 0.024, 0.028, 0),
    lump(fleece, 0.026, 0.066, 0, 0.024, 0.022, 0.026, 0),
    egg(K.face, 0.056, 0.068, 0, 0.017, 0.015, 0.013, null, 6, 4),
    lump(fleece, 0.046, 0.084, 0, 0.014, 0.01, 0.014, 0, FLAT),
    ...[-1, 1].map((s) => box(0.008, 0.005, 0.014, K.face, 0.046, 0.074, s * 0.018, { r: [s * 0.5, 0, 0], noCast: true })),
    ...[[-0.026, 0.014], [-0.026, -0.014], [0.024, 0.014], [0.024, -0.014]].map(([x, z]) => box(0.008, 0.03, 0.008, K.face, x, 0.015, z)),
    lump(fleece, -0.052, 0.058, 0, 0.01, 0.012, 0.01, 0, FLAT),
    // the ribbon: a band and a bow
    cyl(0.017, 0.019, 0.006, 7, ribbon, 0.04, 0.05, 0, { r: [0, 0, -0.9], noCast: true }),
    ...[-1, 1].map((s) => bloom(ribbon, 0.036, 0.082, s * 0.008, 0.007, 0.8)),
  ];
}

/** A goat: lean, bearded, horned, a patch on its flank. About 0.11 long. */
function goatParts(coat = '#f1e6d2', patch = '#9a6a48') {
  return [
    box(0.07, 0.034, 0.03, coat, 0, 0.056, 0),
    box(0.03, 0.03, 0.031, patch, -0.018, 0.058, 0, FLAT),
    stick(coat, [0.03, 0.062, 0], [0.046, 0.088, 0], 0.018),
    box(0.03, 0.02, 0.02, coat, 0.058, 0.094, 0),
    box(0.006, 0.02, 0.006, coat, 0.064, 0.076, 0, FLAT),
    ...[-1, 1].flatMap((s) => [
      stick(K.timberDark, [0.05, 0.102, s * 0.006], [0.036, 0.126, s * 0.012], 0.005, FLAT),
      box(0.012, 0.005, 0.008, patch, 0.046, 0.098, s * 0.014, FLAT),
    ]),
    ...[[-0.026, 0.01], [-0.026, -0.01], [0.026, 0.01], [0.026, -0.01]].map(([x, z]) => box(0.007, 0.04, 0.007, coat, x, 0.02, z)),
    stick(coat, [-0.034, 0.07, 0], [-0.044, 0.084, 0], 0.006, FLAT),
  ];
}

/** A cow, its bell on a strap. pose 0 standing with its head up, 1 grazing, 2 lying down. About 0.16 long. */
function cowParts(coat = '#fff6e6', patch = '#a8603a', pose = 0) {
  const lie = pose === 2;
  const by = lie ? 0.034 : 0.07;
  const parts = [
    box(0.11, 0.05, 0.05, coat, 0, by, 0),
    box(0.04, 0.03, 0.052, patch, -0.022, by + 0.008, 0, FLAT),
    box(0.03, 0.022, 0.052, patch, 0.03, by - 0.01, 0, FLAT),
    box(0.03, 0.006, 0.03, patch, 0.004, by + 0.0255, 0.004, FLAT),
    box(0.02, 0.012, 0.03, '#f2a7a0', -0.03, by - 0.03, 0, FLAT),
    stick(patch, [-0.054, by + 0.02, 0], [-0.062, by - 0.03, 0.004], 0.005, FLAT),
    lump(patch, -0.062, by - 0.034, 0.004, 0.006, 0.008, 0.006, 0, FLAT),
  ];
  // the head: up, or down in the grass
  const [hx, hy] = pose === 1 ? [0.082, 0.03] : [0.076, by + 0.03];
  parts.push(stick(coat, [0.046, by + 0.01, 0], [hx - 0.008, hy, 0], 0.03));
  parts.push(box(0.04, 0.03, 0.034, coat, hx, hy, 0, { r: [0, 0, pose === 1 ? -0.9 : -0.2] }));
  parts.push(box(0.016, 0.02, 0.028, '#f2b8a8', hx + (pose === 1 ? 0.012 : 0.022), hy - (pose === 1 ? 0.016 : 0.006), 0, { r: [0, 0, pose === 1 ? -0.9 : -0.2], noCast: true }));
  for (const s of [-1, 1]) {
    parts.push(stick('#f4ead0', [hx - 0.012, hy + 0.014, s * 0.014], [hx - 0.016, hy + 0.034, s * 0.024], 0.005, FLAT));
    parts.push(box(0.008, 0.006, 0.014, patch, hx - 0.016, hy + 0.008, s * 0.022, FLAT));
  }
  parts.push(box(0.01, 0.012, 0.01, gilt(), hx - 0.022, hy - 0.026, 0, FLAT));
  if (lie) {
    for (const [x, z] of [[-0.03, 0.03], [0.036, 0.03], [0.04, -0.028]]) parts.push(box(0.04, 0.012, 0.012, coat, x, 0.008, z));
  } else {
    for (const [x, z] of [[-0.04, 0.016], [-0.04, -0.016], [0.04, 0.016], [0.04, -0.016]]) {
      parts.push(box(0.014, 0.05, 0.014, coat, x, 0.025, z));
      parts.push(box(0.015, 0.008, 0.015, K.timberDark, x, 0.004, z, FLAT));
    }
  }
  return parts;
}

/** A hen (or with `cock` a rooster: comb, wattles, a sickle tail), about 0.05 long. */
function henParts(coat = '#c9794a', cock = false) {
  const k = cock ? 1.2 : 1;
  const parts = [
    egg(coat, 0, 0.026 * k, 0, 0.022 * k, 0.018 * k, 0.016 * k, null, 6, 4),
    ball(0.011 * k, coat, 0.02 * k, 0.046 * k, 0, null, 5, 4),
    P(G.cone(0.004, 0.012, 4), K.orange, 0.034 * k, 0.045 * k, 0, { r: [0, 0, -RIGHT], noCast: true }),
    box(0.008 * k, 0.007 * k, 0.003, K.red, 0.02 * k, 0.059 * k, 0, FLAT),
    ...[-1, 1].map((s) => box(0.003, 0.012 * k, 0.003, K.orange, 0.002, 0.006 * k, s * 0.007, FLAT)),
  ];
  if (cock) {
    parts.push(box(0.012, 0.012, 0.003, K.red, 0.022, 0.068, 0, FLAT), box(0.005, 0.01, 0.004, K.red, 0.032, 0.044, 0, FLAT));
    [['#2f8f6a', 0.9], ['#25506e', 0.5], [K.orange, 0.2]].forEach(([c, lean], i) => parts.push(P(bar([[-0.02, 0.036, 0], [-0.036, 0.062 - i * 0.008, 0], [-0.05, 0.05 - i * 0.012, 0]], 0.004, { sides: 3, seg: 5 }), c, 0, 0, (i - 1) * 0.004, FLAT)));
  } else {
    parts.push(box(0.014, 0.016, 0.01, coat, -0.02, 0.036, 0, { r: [0, 0, 0.7] }));
  }
  return parts;
}

/** A duck on its feet, bill toward +X. */
function duckOnFoot(body = K.white, k = 1) {
  return [
    egg(body, 0, 0.03 * k, 0, 0.04 * k, 0.024 * k, 0.028 * k),
    ball(0.018 * k, body, 0.03 * k, 0.062 * k, 0, null, 6, 5),
    box(0.02 * k, 0.008 * k, 0.016 * k, K.orange, 0.052 * k, 0.058 * k, 0, FLAT),
    box(0.02 * k, 0.014 * k, 0.02 * k, body, -0.042 * k, 0.044 * k, 0, { r: [0, 0, 0.6] }),
    ...[-1, 1].map((s) => box(0.016 * k, 0.004, 0.012 * k, K.orange, 0.006 * k, 0.002, s * 0.012 * k, FLAT)),
    ...[-1, 1].map((s) => box(0.004, 0.012 * k, 0.004, K.orange, 0.002, 0.008 * k, s * 0.012 * k, FLAT)),
  ];
}

/** A cat sitting up, looking toward +X, its tail left out for whoever wants to twitch it. */
function catParts(coat = '#8d8a94', bib = '#fffaf0') {
  return [
    egg(coat, 0, 0.022, 0, 0.016, 0.022, 0.015, null, 6, 4),
    egg(bib, 0.01, 0.02, 0, 0.008, 0.014, 0.01, FLAT, 5, 3),
    ball(0.013, coat, 0.008, 0.05, 0, null, 6, 4),
    ...[-1, 1].map((s) => P(G.cone(0.005, 0.01, 3), coat, 0.006, 0.064, s * 0.008, FLAT)),
    ...[-1, 1].map((s) => box(0.005, 0.016, 0.005, bib, 0.014, 0.008, s * 0.006, FLAT)),
  ];
}

/** A white dove sitting, head toward +X. */
function doveParts(c = K.white) {
  return [
    egg(c, 0, 0.012, 0, 0.016, 0.011, 0.011, null, 6, 4),
    ball(0.007, c, 0.013, 0.024, 0, FLAT, 5, 3),
    box(0.016, 0.004, 0.012, c, -0.018, 0.012, 0, { r: [0, 0, 0.3], noCast: true }),
    P(G.cone(0.0025, 0.007, 3), K.orange, 0.022, 0.023, 0, { r: [0, 0, -RIGHT], noCast: true }),
  ];
}

/** A ladder from a to b ([x, y, z] each, the feet at a), `w` wide across `side` ([x, z], a unit). */
function ladder(a, b, w = 0.03, side = [1, 0], c = K.plank) {
  const parts = [];
  for (const s of [-1, 1]) {
    const o = [side[0] * s * w / 2, 0, side[1] * s * w / 2];
    parts.push(stick(c, [a[0] + o[0], a[1], a[2] + o[2]], [b[0] + o[0], b[1], b[2] + o[2]], 0.005));
  }
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.03));
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
    parts.push(stick(c, [p[0] - side[0] * w / 2, p[1], p[2] - side[1] * w / 2], [p[0] + side[0] * w / 2, p[1], p[2] + side[1] * w / 2], 0.004, FLAT));
  }
  return parts;
}

// ---------------------------------------------------------------- the dovecote

/**
 * The dovecote: a small square house of timber and plaster under a thatch as steep as a hat,
 * the pigeon loft sitting on top with a round door in each side and a perch under it. White
 * doves sit about on it and two flights of them go round and round over the roof. A child at
 * the door is throwing grain. 0.28 across, 0.56 high; front toward +z.
 */
export function vbDovecote() {
  const g = group();
  const W = 0.2;
  const D = 0.19;
  const H = 0.15;
  g.add(blk(W + 0.02, 0.024, D + 0.02, K.rough, 0, 0, 0));
  const wall = shell(g, { y: 0.024, w: W, d: D, h: H, c: K.plaster, holes: { 0: [[0, 0, 0.05, 0.08, 1], [-0.066, 0.09, 0.03, 0, 2], [0.066, 0.09, 0.03, 0, 2]], 1: [[0, 0.05, 0.04, 0.04, 0]], 3: [[0, 0.05, 0.04, 0.04, 0]] } });
  wall[0].add(...timbers(W, H, { posts: 4, rail: 0, style: 'x' }));
  wall[1].add(...timbers(D - 0.024, H, { posts: 3, rail: 0.36, style: 'v' }));
  wall[2].add(...timbers(W, H, { posts: 5, rail: 0.5, style: 'z' }));
  wall[3].add(...timbers(D - 0.024, H, { posts: 3, rail: 0.36, style: 'x' }));
  wall[0].add(plankDoor(0, 0, 0.05, 0.088, K.shutterBlue, 1.0));
  wall[1].add(...windowTrim(0, 0.05, 0.04, 0.04, { shutter: K.shutterBlue, open: 0.4 }));
  wall[3].add(...windowTrim(0, 0.05, 0.04, 0.04, { shutter: null, flowers: [K.pink, K.white] }));
  for (const sx of [-1, 1]) wall[0].add(box(0.03, 0.004, 0.02, K.plank, sx * 0.066, 0.086, 0.01, FLAT));
  const RY = 0.024 + H;
  g.add(...put(thatchRoof(W, D, 0.2, { hip: 0.105, k: 2, over: 0.034, spars: false, cap: false }), 0, RY, 0));
  // the loft
  const LY = RY + 0.15;
  const LW = 0.09;
  g.add(blk(LW + 0.03, 0.008, LW + 0.03, K.timber, 0, LY - 0.008, 0));
  const loftWalls = shell(g, { y: LY, w: LW, d: LW, h: 0.085, c: K.plasterShade, t: 0.008, holes: { 0: [[0, 0.03, 0.03, 0, 2]], 1: [[0, 0.03, 0.03, 0, 2]], 2: [[0, 0.03, 0.03, 0, 2]], 3: [[0, 0.03, 0.03, 0, 2]] } });
  loftWalls.forEach((f, k) => {
    f.add(box(k % 2 ? LW - 0.016 : LW, 0.006, 0.005, K.timber, 0, 0.003, 0.001, FLAT), box(k % 2 ? LW - 0.016 : LW, 0.006, 0.005, K.timber, 0, 0.082, 0.001, FLAT));
    f.add(box(0.05, 0.004, 0.024, K.plank, 0, 0.024, 0.012));
  });
  g.add(P(loft([[LW + 0.05, LW + 0.05, 0], [LW + 0.05, LW + 0.05, 0.012], [LW * 0.6, LW * 0.6, 0.05], [0.012, 0.012, 0.1]]), K.thatch, 0, LY + 0.085, 0));
  g.add(ball(0.009, gilt(), 0, LY + 0.19, 0, FLAT, 6, 4));
  // doves sitting about
  const sit = [[0.004, LY + 0.026, LW / 2 + 0.016, 0.3], [LW / 2 + 0.016, LY + 0.026, -0.006, 1.2], [-0.07, RY + 0.085, 0.05, -0.6], [0.05, RY + 0.11, -0.03, 2.4], [0.0, LY + 0.16, 0.02, 0.9]];
  sit.forEach(([x, y, z, a]) => g.add(...put(doveParts(), x, y, z, a)));
  // a ladder to the loft, and the child with the grain, three doves at her feet
  g.add(...ladder([-W / 2 - 0.06, 0, 0.03], [-W / 2 - 0.012, RY + 0.02, 0.03], 0.034, [0, 1]));
  g.add(...put(folk('#ff8fb0', { head: SKIN[0], hat: K.straw, hands: [[-0.02, 0.07, 0.03], [0.036, 0.1, 0.03]] }), 0.08, 0, D / 2 + 0.07, 0.4, 0.62));
  g.add(cyl(0.012, 0.009, 0.012, 6, '#d9a45c', 0.07, 0.04, D / 2 + 0.092));
  [[0.13, D / 2 + 0.11, 2.5], [0.1, D / 2 + 0.15, 1.6], [0.16, D / 2 + 0.06, 3.3]].forEach(([x, z, a]) => g.add(...put(doveParts(), x, 0, z, a)));
  [[0.12, D / 2 + 0.13], [0.14, D / 2 + 0.09], [0.105, D / 2 + 0.12]].forEach(([x, z]) => g.add(box(0.004, 0.002, 0.004, K.yellow, x, 0.001, z, FLAT)));
  const flocks = [0, 1].map((k) => {
    const f = flight({ key: 'vb|doves', n: 3, spread: 0.05, body: K.white, wing: '#e9e4d8', size: 1.1 });
    g.add(f);
    return f;
  });
  span(g, [[-0.32, 0.72, -0.32], [0.32, 0.72, 0.32]]);
  g.userData.tick = (env, ph = 0) => {
    flocks.forEach((f, k) => {
      const a = env.t * (0.9 - k * 0.2) + k * 2.6 + ph;
      const r = 0.22 + 0.05 * Math.sin(env.t * 0.5 + k * 2);
      f.position.set(Math.sin(a) * r, 0.61 + k * 0.05 + 0.03 * Math.sin(env.t * 0.7 + k), Math.cos(a) * r);
      f.rotation.set(0, a + RIGHT, 0.3);
      f.userData.flap(env.t + k * 0.06);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the dairy

/**
 * The dairy: a low white house with blue shutters under thatch, a porch on two posts and under
 * it the marble table with the day's cheeses, a jug and a bowl of cream. Churns stand by the
 * door. The cat on the window sill has its eye on the bowl somebody left on the step: its tail
 * twitches. 0.42 wide; front toward +z.
 */
export function vbDairy() {
  const g = group();
  const W = 0.34;
  const D = 0.2;
  const H = 0.125;
  g.add(blk(W + 0.02, 0.018, D + 0.02, K.marbleShade, 0, 0, 0));
  const wall = shell(g, { y: 0.018, w: W, d: D, h: H, c: K.white, holes: { 0: [[-0.02, 0, 0.05, 0.085, 1], [-0.115, 0.04, 0.05, 0.05, 0], [0.1, 0.04, 0.06, 0.05, 0]], 1: [[0, 0.04, 0.05, 0.05, 0]], 2: [[-0.08, 0.04, 0.05, 0.05, 0], [0.08, 0.04, 0.05, 0.05, 0]], 3: [[0, 0.05, 0.036, 0, 2]] } });
  wall[0].add(box(W, 0.02, 0.004, K.shutterBlue, 0, 0.01, 0.001, FLAT));
  wall[0].add(...windowTrim(-0.115, 0.04, 0.05, 0.05, { shutter: K.shutterBlue, open: 0.9 }), ...windowTrim(0.1, 0.04, 0.06, 0.05, { shutter: K.shutterBlue, open: 1.35 }));
  wall[0].add(plankDoor(-0.02, 0, 0.05, 0.09, K.shutterBlue, 1.2));
  wall[1].add(...windowTrim(0, 0.04, 0.05, 0.05, { shutter: K.shutterBlue, flowers: [K.white, K.faience, K.white] }));
  wall[2].add(...windowTrim(-0.08, 0.04, 0.05, 0.05, { shutter: K.shutterBlue }), ...windowTrim(0.08, 0.04, 0.05, 0.05, { shutter: K.shutterBlue, open: 0.2 }));
  for (const k of [1, 2, 3]) wall[k].add(box(k % 2 ? D - 0.024 : W, 0.02, 0.004, K.shutterBlue, 0, 0.01, 0.001, FLAT));
  const RY = 0.018 + H;
  g.add(...put(thatchRoof(W, D, 0.16, { hip: 0.09, k: 0, over: 0.03 }), 0, RY, 0));
  // an eyebrow in the thatch with a little round window
  g.add(P(G.dome(0.04, 8, 3), K.thatchShade, -0.06, RY + 0.035, D / 2 - 0.012, { s: [1.1, 0.8, 0.7] }));
  g.add(cyl(0.014, 0.014, 0.004, 8, K.window, -0.06, RY + 0.042, D / 2 + 0.016, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(...chimney(0.1, RY + 0.06, -0.03, 0.13, K.white));
  // the porch at the east end of the front, and the marble table under it
  const PX = 0.1;
  const PZ = D / 2 + 0.07;
  for (const sx of [-1, 1]) g.add(blk(0.012, RY - 0.004, 0.012, K.timber, PX + sx * 0.085, 0, PZ + 0.05));
  g.add(box(0.2, 0.008, 0.012, K.timber, PX, RY - 0.004, PZ + 0.05));
  g.add(P(loft([[0.22, 0.15, 0], [0.22, 0.15, 0.01], [0.2, 0.02, 0.05, 0, -0.065]]), K.thatchShade, PX, RY, PZ - 0.004));
  g.add(box(0.13, 0.008, 0.06, K.marble, PX, 0.052, PZ));
  for (const sx of [-1, 1]) g.add(blk(0.012, 0.048, 0.05, K.marbleShade, PX + sx * 0.048, 0, PZ));
  g.add(cyl(0.016, 0.016, 0.012, 9, '#f6d77a', PX - 0.04, 0.056, PZ + 0.004));
  g.add(cyl(0.012, 0.012, 0.01, 9, '#fff3c4', PX - 0.038, 0.068, PZ + 0.004));
  g.add(cyl(0.02, 0.02, 0.014, 9, '#f2b84a', PX + 0.002, 0.056, PZ - 0.008));
  g.add(P(G.cyl(0.02, 0.02, 0.0145, 9, TAU / 8), '#fff3c4', PX + 0.002, 0.0632, PZ - 0.008, { r: [0, 0.6, 0], noCast: true }));
  g.add(P(turned([[0, 0], [0.008, 0], [0.011, 0.012], [0.007, 0.024], [0.009, 0.03], [0, 0.03]], 7), K.white, PX + 0.04, 0.056, PZ + 0.008));
  g.add(cyl(0.0112, 0.0112, 0.005, 7, K.faience, PX + 0.04, 0.064, PZ + 0.008, FLAT));
  g.add(cyl(0.012, 0.008, 0.008, 7, K.faience, PX + 0.018, 0.056, PZ + 0.018));
  g.add(cyl(0.01, 0.01, 0.002, 7, K.white, PX + 0.018, 0.063, PZ + 0.018, FLAT));
  // churns, a yoke with its pails set down, the butter churn with its staff
  g.add(P(turned([[0, 0], [0.016, 0], [0.018, 0.04], [0.01, 0.052], [0.012, 0.062], [0, 0.062]], 8), '#c9d6de', -0.085, 0, D / 2 + 0.04));
  g.add(P(turned([[0, 0], [0.014, 0], [0.016, 0.034], [0.009, 0.044], [0.011, 0.052], [0, 0.052]], 8), '#b4c4cf', -0.12, 0, D / 2 + 0.058));
  g.add(cyl(0.014, 0.018, 0.05, 8, K.plank, -0.16, 0, D / 2 + 0.03));
  for (const y of [0.012, 0.036]) g.add(cyl(0.0185, 0.0185, 0.004, 8, K.iron, -0.16, y, D / 2 + 0.03, FLAT));
  g.add(stick(K.plankDark, [-0.16, 0.05, D / 2 + 0.03], [-0.156, 0.11, D / 2 + 0.03], 0.005, FLAT));
  // the cat on the sill of the open window, and the bowl
  const cat = put(catParts(), 0.1, 0.018 + 0.04, D / 2 + 0.008, -RIGHT - 0.6, 0.9);
  g.add(...cat);
  const tail = live(group(0.112, 0.018 + 0.046, D / 2 + 0.006));
  tail.add(P(bar([[0, 0, 0], [0.012, -0.006, 0.004], [0.022, -0.02, 0.006], [0.02, -0.034, 0.008]], 0.0035, { sides: 4, seg: 6 }), '#8d8a94', 0, 0, 0, FLAT));
  g.add(tail);
  g.add(cyl(0.014, 0.01, 0.008, 8, K.faience, 0.0, 0, D / 2 + 0.085));
  g.add(cyl(0.012, 0.012, 0.002, 8, K.white, 0.0, 0.007, D / 2 + 0.085, FLAT));
  const puff = smoke(g, 0.1, RY + 0.21, -0.03, 0.04);
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t * 0.45 + ph) % 1;
    tail.rotation.z = (hump(u, 0.1, 0.25) - hump(u, 0.25, 0.4) + hump(u, 0.6, 0.72)) * 0.5;
    tail.rotation.x = Math.sin(env.t * 1.3 + ph) * 0.15;
    puff(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the farm

/**
 * The farm: the farmer's house, brick between its timbers, and at right angles to it the barn
 * with its great door open on the hay, both under thatch. A goat has got onto the barn roof and
 * looks about from the ridge. In the yard: a haystack with a ladder and a fork stuck in it, a
 * cart of pumpkins, the dung heap and the cock crowing on it. 0.75 wide; front toward +z.
 */
export function vbFarm() {
  const g = group();
  // the house, on the west
  const HX = -0.22;
  const HZ = -0.03;
  const HW = 0.25;
  const HD = 0.2;
  const HH = 0.13;
  g.add(blk(HW + 0.016, 0.016, HD + 0.016, K.rough, HX, 0, HZ));
  const house = shell(g, { x: HX, z: HZ, y: 0.016, w: HW, d: HD, h: HH, c: K.brick, holes: { 0: [[-0.06, 0, 0.05, 0.085, 0], [0.05, 0.04, 0.05, 0.05, 0]], 3: [[0, 0.04, 0.05, 0.05, 0]], 2: [[0, 0.04, 0.05, 0.05, 0]] } });
  house[0].add(...timbers(HW, HH, { posts: 5, rail: 0, style: 'v', c: K.timberDark }));
  house[3].add(...timbers(HD - 0.024, HH, { posts: 3, rail: 0.3, style: 'x', c: K.timberDark }));
  house[2].add(...timbers(HW, HH, { posts: 4, rail: 0.3, style: 'z', c: K.timberDark }));
  house[0].add(plankDoor(-0.06, 0, 0.05, 0.09, K.shutterRed, 0.3), ...windowTrim(0.05, 0.04, 0.05, 0.05, { shutter: K.shutterRed, open: 0.6, flowers: [K.yellow, K.orange, K.yellow] }));
  house[3].add(...windowTrim(0, 0.04, 0.05, 0.05, { shutter: K.shutterRed, open: 1.2 }));
  house[2].add(...windowTrim(0, 0.04, 0.05, 0.05, { shutter: K.shutterRed }));
  g.add(...put(thatchRoof(HW, HD, 0.17, { hip: 0.05, k: 1 }), HX, 0.016 + HH, HZ));
  g.add(...chimney(HX - 0.07, 0.016 + HH + 0.07, HZ - 0.02, 0.15));
  const puff = smoke(g, HX - 0.07, 0.016 + HH + 0.24, HZ - 0.02, 0.07);
  // the barn, on the east, its ridge running back from the yard
  const BX = 0.15;
  const BZ = -0.06;
  const BW = 0.26;
  const BD = 0.32;
  const BH = 0.17;
  g.add(blk(BW + 0.016, 0.016, BD + 0.016, K.rough, BX, 0, BZ));
  const barn = shell(g, { x: BX, z: BZ, y: 0.016, w: BW, d: BD, h: BH, c: K.plasterShade, gable: { 0: 0.18, 2: 0.18 }, holes: { 0: [[0, 0, 0.11, 0.12, 0], [0, 0.185, 0.04, 0.05, 0]], 1: [[-0.06, 0.07, 0.04, 0.03, 0], [0.07, 0.07, 0.04, 0.03, 0]] } });
  barn[0].add(...timbers(BW, BH, { posts: 4, rail: 0.76, style: 'k', c: K.timberDark }));
  barn[0].add(stick(K.timberDark, [-BW / 2 + 0.006, BH, 0.002], [0, BH + 0.172, 0.002], 0.009, FLAT), stick(K.timberDark, [BW / 2 - 0.006, BH, 0.002], [0, BH + 0.172, 0.002], 0.009, FLAT), box(0.008, 0.11, 0.005, K.timberDark, 0.04, BH + 0.03, 0.002, FLAT), box(0.008, 0.11, 0.005, K.timberDark, -0.04, BH + 0.03, 0.002, FLAT));
  barn[1].add(...timbers(BD - 0.024, BH, { posts: 5, rail: 0.36, style: 'z', c: K.timberDark }));
  barn[3].add(...timbers(BD - 0.024, BH, { posts: 4, rail: 0.36, style: 'x', c: K.timberDark }));
  // both leaves of the great door thrown back, hay to the rafters inside, a hoist over the loft door
  for (const s of [-1, 1]) {
    const leaf = group(s * 0.055, 0, 0.002);
    leaf.rotation.y = s * 1.25;
    leaf.add(box(0.055, 0.12, 0.005, K.plank, s * 0.0275, 0.06, 0));
    leaf.add(stick(K.plankDark, [s * 0.004, 0.01, 0.004], [s * 0.05, 0.11, 0.004], 0.006, FLAT));
    barn[0].add(leaf);
  }
  g.add(lump(K.straw, BX - 0.01, 0.05, BZ + BD / 2 - 0.05, 0.05, 0.05, 0.04, 1));
  g.add(lump(K.thatch, BX + 0.03, 0.03, BZ + BD / 2 - 0.02, 0.03, 0.03, 0.03, 0));
  barn[0].add(stick(K.timber, [0, 0.25, 0], [0, 0.262, 0.05], 0.008), box(0.006, 0.02, 0.006, K.iron, 0, 0.246, 0.046, FLAT));
  const RY = 0.016 + BH;
  // the barn's thatch: gabled toward the yard, so the roof is turned and its hips are slight
  g.add(...put(thatchRoof(BD, BW, 0.2, { hip: 0.0, k: 0, over: 0.026, overEnd: -0.006 }), BX, RY, BZ, RIGHT));
  // the goat on the ridge
  const goatAt = [BX, RY + 0.213, BZ - 0.02];
  g.add(...put(goatParts().slice(0, 2).concat(goatParts().slice(5)), ...goatAt, -RIGHT + 0.25));
  const head = fuse('vb|goat|head', () => goatParts().slice(2, 5));
  const neck = live(group(goatAt[0], goatAt[1], goatAt[2], head));
  neck.rotation.y = -RIGHT + 0.25;
  g.add(neck);
  // the yard
  const SX = -0.03;
  const SZ = 0.19;
  g.add(P(loft([[0.13, 0.13, 0], [0.15, 0.15, 0.05], [0.12, 0.12, 0.11], [0.05, 0.05, 0.16], [0.012, 0.012, 0.18]]), K.straw, SX, 0, SZ, { r: [0, 0.5, 0] }));
  g.add(P(loft([[0.07, 0.07, 0], [0.012, 0.012, 0.03]]), K.thatch, SX, 0.165, SZ, { r: [0, 0.5, 0], noCast: true }));
  g.add(...ladder([SX - 0.1, 0, SZ + 0.03], [SX - 0.045, 0.13, SZ + 0.01], 0.03, [0, 1]));
  g.add(stick(K.plank, [SX + 0.06, 0.07, SZ + 0.04], [SX + 0.09, 0.16, SZ + 0.07], 0.004, FLAT));
  for (const s of [-1, 0, 1]) g.add(stick(K.iron, [SX + 0.06, 0.07, SZ + 0.04 + s * 0.006], [SX + 0.05, 0.048, SZ + 0.032 + s * 0.008], 0.003, FLAT));
  // the cart: two wheels, shafts down on the ground, pumpkins and a cabbage aboard
  const cart = group(0.19, 0, 0.22);
  cart.rotation.y = -0.5;
  cart.add(box(0.1, 0.008, 0.06, K.plank, 0, 0.04, 0, { r: [0, 0, -0.14] }));
  for (const s of [-1, 1]) {
    cart.add(box(0.1, 0.022, 0.005, K.plankDark, 0, 0.054, s * 0.03, { r: [0, 0, -0.14] }));
    cart.add(P(G.tor(0.03, 0.005, 4, 10), K.timber, 0, 0.034, s * 0.038));
    cart.add(box(0.004, 0.058, 0.004, K.timber, 0, 0.034, s * 0.038, FLAT), box(0.058, 0.004, 0.004, K.timber, 0, 0.034, s * 0.038, FLAT));
    cart.add(stick(K.plank, [0.05, 0.034, s * 0.024], [0.13, 0.004, s * 0.02], 0.006));
  }
  cart.add(lump(K.orange, -0.02, 0.066, 0.004, 0.02, 0.016, 0.02, 1), lump('#f07f2c', 0.016, 0.058, -0.008, 0.015, 0.012, 0.015, 1), lump(K.boxPale, 0.014, 0.06, 0.014, 0.012, 0.011, 0.012, 0), box(0.004, 0.008, 0.004, K.box, -0.02, 0.084, 0.004, FLAT));
  g.add(cart);
  // the dung heap and the cock on it
  g.add(lump('#a8794a', -0.2, 0.01, 0.2, 0.06, 0.032, 0.045, 1));
  g.add(lump(K.straw, -0.18, 0.03, 0.21, 0.03, 0.012, 0.02, 0, FLAT));
  g.add(...put(henParts('#f4ead0', true), -0.2, 0.04, 0.2, -0.4));
  g.add(box(0.1, 0.02, 0.03, K.plankDark, -0.3, 0.014, 0.12, { r: [0, 0.3, 0] }));
  g.add(box(0.09, 0.003, 0.02, wet(), -0.3, 0.024, 0.12, { r: [0, 0.3, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    // the goat looks one way, then the other, and now and then throws its head up to bleat
    const u = (env.t * 0.2 + ph) % 1;
    neck.rotation.y = -RIGHT + 0.25 + Math.sin(env.t * 0.6 + ph) * 0.35;
    neck.rotation.z = hump(u, 0.7, 0.86) * 0.3;
    puff(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: the small things of the gardens

const rectPts = (hw, hd) => [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [mm(x), mm(z)]);
const spiral = (cx, cz, r0, r1, turns, a0, dir, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n;
  const a = a0 + dir * u * turns * TAU;
  const r = r0 + (r1 - r0) * u;
  return [mm(cx + Math.sin(a) * r), mm(cz + Math.cos(a) * r)];
});

/** The drawings of the embroidery beds: lines of clipped box (points, closed?) and discs of coloured gravel, for a bed hw × hd about its middle. */
const BRODERIE = {
  volutes: (hw, hd) => ({
    ground: K.gravelRed,
    flowers: [K.white, K.yellow, K.white, K.blue],
    lines: [
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [spiral(sx * hw * 0.56, sz * hd * 0.4, hd * 0.52, hd * 0.1, 1.35, sx > 0 ? -RIGHT : RIGHT, sx * sz, 14), false]),
      [[[0, -hd * 0.62], [hw * 0.15, 0], [0, hd * 0.62], [-hw * 0.15, 0]].map(([x, z]) => [mm(x), mm(z)]), true],
    ],
    fills: [[0, 0, hd * 0.2, K.gravelYellow], [-hw * 0.56, -hd * 0.4, hd * 0.12, K.gravel], [hw * 0.56, hd * 0.4, hd * 0.12, K.gravel]],
  }),
  sun: (hw, hd) => ({
    ground: K.gravelBlue,
    flowers: [K.red, K.orange, K.yellow],
    lines: [
      [arcPts(hd * 0.36, 0, TAU * 0.9, 9), true],
      ...Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * TAU + 0.26;
        const k = i % 2 ? 0.6 : 0.96;
        return [[[mm(Math.sin(a) * hd * 0.5), mm(Math.cos(a) * hd * 0.5)], [mm(Math.sin(a) * hw * k), mm(Math.cos(a) * hd * k)]], false];
      }),
    ],
    fills: [[0, 0, hd * 0.3, K.gravelYellow]],
  }),
  knot: (hw, hd) => ({
    ground: K.gravelYellow,
    flowers: [K.violet, K.white, K.pink],
    lines: [
      [Array.from({ length: 24 }, (_, i) => [mm(Math.sin((i / 24) * TAU) * hw * 0.9), mm(Math.sin((i / 12) * TAU) * hd * 0.8)]), true],
      [Array.from({ length: 14 }, (_, i) => [mm(Math.cos((i / 14) * TAU) * hw * 0.42), mm(Math.sin((i / 14) * TAU) * hd * 0.9)]), true],
    ],
    fills: [[-hw * 0.6, 0, hd * 0.2, K.gravelRed], [hw * 0.6, 0, hd * 0.2, K.gravelBlue], [0, 0, hd * 0.16, K.gravelBlack]],
  }),
  fleur: (hw, hd) => ({
    ground: K.gravelBlack,
    flowers: [K.pink, K.white, K.red, K.white],
    lines: [-0.64, 0, 0.64].flatMap((u, j) => [-1.1, -0.55, 0, 0.55, 1.1].map((a) => {
      const x = u * hw;
      const z0 = hd * (j === 1 ? 0.8 : -0.8);
      const way = j === 1 ? -1 : 1;
      const len = hd * (a === 0 ? 1.5 : 1.15);
      return [[[mm(x), mm(z0)], [mm(x + Math.sin(a) * len * 0.5), mm(z0 + way * Math.cos(a) * len * 0.62)], [mm(x + Math.sin(a * 1.5) * len * 0.62), mm(z0 + way * Math.cos(a * 1.5) * len)]], false];
    })),
    fills: [[-hw * 0.32, hd * 0.5, hd * 0.14, K.gravelRed], [hw * 0.32, hd * 0.5, hd * 0.14, K.gravelRed], [-hw * 0.64, -hd * 0.86, hd * 0.1, K.gravelYellow], [hw * 0.64, -hd * 0.86, hd * 0.1, K.gravelYellow], [0, hd * 0.86, hd * 0.1, K.gravelYellow]],
  }),
};

/**
 * An embroidery bed: scrolls of clipped box drawn on coloured gravel inside a frame of box and a
 * band of flowers. kind: 'volutes' (four scrolls about a lozenge, on brick dust), 'sun' (rays, on
 * slate), 'knot' (a figure of eight through an oval, on yellow sand), 'fleur' (three palmettes, on
 * coal). `w` by `d`; the seed chooses the corners and what is happening on it.
 */
export function vbBroderie({ kind = 'volutes', w = 0.44, d = 0.26, seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 7 + 3);
  const W = Number(w) || 0.44;
  const D = Number(d) || 0.26;
  const design = (BRODERIE[kind] || BRODERIE.volutes)(W / 2 - 0.04, D / 2 - 0.04);
  g.add(blk(W, 0.004, D, K.earth, 0, 0, 0, FLAT));
  g.add(blk(W - 0.05, 0.006, D - 0.05, design.ground, 0, 0, 0, FLAT));
  g.add(P(hedgeLine(rectPts(W / 2 - 0.007, D / 2 - 0.007), 0.014, 0.018, true), K.box));
  g.add(P(hedgeLine(rectPts(W / 2 - 0.03, D / 2 - 0.03), 0.008, 0.012, true), K.boxLight));
  // the band of flowers between the two lines of box
  const hw = W / 2 - 0.0185;
  const hd = D / 2 - 0.0185;
  const round = 4 * (hw + hd);
  const count = Math.round(round / 0.036);
  for (let i = 0; i < count; i++) {
    let s = (i / count) * round;
    let x;
    let z;
    if (s < 2 * hw) [x, z] = [-hw + s, hd];
    else if ((s -= 2 * hw) < 2 * hd) [x, z] = [hw, hd - s];
    else if ((s -= 2 * hd) < 2 * hw) [x, z] = [hw - s, -hd];
    else [x, z] = [-hw, -hd + (s - 2 * hw)];
    g.add(bloom(design.flowers[i % design.flowers.length], x, 0.012 + (i % 3) * 0.002, z, 0.006 + (i % 2) * 0.0015, 1.2));
  }
  for (const [x, z, r, c] of design.fills) g.add(cyl(mm(r), mm(r), 0.003, 10, c, x, 0.005, z, FLAT));
  for (const [pts, closed] of design.lines) g.add(P(hedgeLine(pts, 0.011, 0.011, closed, 0.006, 0.7), K.boxPale));
  // the corners: clipped box, no two cut alike
  rectPts(W / 2 - 0.007, D / 2 - 0.007).forEach(([x, z], i) => {
    const r = between(q, 0.012, 0.016);
    if ((i + n) % 4 === 0) g.add(P(spike(6), K.yew, x, 0.012, z, { s: [r, 0.05, r] }));
    else if ((i + n) % 4 === 1) g.add(ball(r, K.yewLight, x, 0.026, z, null, 7, 5));
    else if ((i + n) % 4 === 2) g.add(blk(r * 1.5, 0.032, r * 1.5, K.yew, x, 0.012, z), ball(r * 0.6, K.yewLight, x, 0.05, z, FLAT, 6, 4));
    else g.add(cyl(r * 0.5, r, 0.03, 6, K.yewLight, x, 0.012, z), cyl(r * 0.9, r * 0.9, 0.008, 6, K.yew, x, 0.04, z, FLAT));
  });
  // what is happening on it
  if (n % 3 === 0) {
    // a blackbird has a worm
    const x = W * 0.2;
    const z = D * 0.12;
    g.add(egg('#2b2630', x, 0.02, z, 0.012, 0.009, 0.008, null, 6, 4), ball(0.006, '#2b2630', x + 0.01, 0.03, z, FLAT, 5, 3));
    g.add(P(G.cone(0.003, 0.008, 3), K.orange, x + 0.018, 0.029, z, { r: [0, 0, -RIGHT], noCast: true }));
    g.add(stick(K.pink, [x + 0.02, 0.028, z], [x + 0.03, 0.012, z + 0.006], 0.003, FLAT));
  } else if (n % 3 === 1) {
    // a trug of weeds and a trowel left behind
    const x = -W * 0.22;
    const z = D * 0.1;
    g.add(blk(0.03, 0.012, 0.02, K.plank, x, 0.008, z), P(G.tor(0.012, 0.002, 3, 8, Math.PI), K.plankDark, x, 0.02, z, FLAT));
    g.add(lump(K.boxPale, x, 0.022, z, 0.012, 0.006, 0.008, 0, FLAT));
    g.add(stick(K.plankDark, [x + 0.03, 0.011, z + 0.01], [x + 0.045, 0.011, z + 0.016], 0.004, FLAT), box(0.012, 0.002, 0.008, K.iron, x + 0.052, 0.01, z + 0.019, FLAT));
  } else {
    // two butterflies about the flowers
    const flit = [0, 1].map((i) => {
      const b = ghost(fuse(`vb|butterfly|${i}`, () => [-1, 1].map((s) => box(0.01, 0.001, 0.012, i ? K.yellow : K.white, s * 0.006, 0, 0, { r: [0, 0, s * 0.5], noCast: true }))));
      g.add(b);
      return b;
    });
    g.userData.tick = (env, ph = 0) => {
      flit.forEach((b, i) => {
        const t = env.t * 0.7 + ph + i * 2.6;
        b.position.set(Math.sin(t) * W * 0.3, 0.05 + Math.sin(t * 3.1 + i) * 0.014, Math.sin(t * 1.7 + i) * D * 0.3);
        b.rotation.y = t * 2;
        b.scale.x = 0.5 + 0.5 * Math.abs(Math.sin(env.t * 14 + i));
      });
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

/**
 * A clipped yew in its ring of earth, about 0.2 high. Nine cuts (the seed picks one unless `cut`
 * says which): a cone, two balls on a stem, a corkscrew, a cake stand, a cube under a pyramid,
 * an obelisk, a goblet, a bird, a mushroom.
 */
export function vbYew({ seed = 0, cut = null } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 13 + 5);
  const c = [K.yew, K.yewLight, K.boxDark][n % 3];
  const c2 = [K.yewLight, K.box, K.yew][n % 3];
  const p = [];
  const stem = (h) => p.push(cyl(0.006, 0.008, h, 5, K.timberDark, 0, 0, 0));
  let top = 0.18;
  switch (((cut == null ? n : whole(cut)) % 9 + 9) % 9) {
    case 0:
      // a spire cut in three steps, each skirt flared a little over the one below
      stem(0.02);
      p.push(cyl(0.03, 0.05, 0.07, 8, c, 0, 0.016, 0), cyl(0.02, 0.038, 0.06, 8, c2, 0, 0.086, 0), P(spike(8), c, 0, 0.146, 0, { s: [0.026, 0.06, 0.026] }));
      top = 0.206;
      break;
    case 1:
      stem(0.15);
      p.push(ball(0.042, c, 0, 0.066, 0, null, 8, 6), ball(0.028, c2, 0, 0.13, 0, null, 7, 5), ball(0.014, c, 0, 0.17, 0, null, 6, 4));
      top = 0.184;
      break;
    case 2: {
      p.push(P(spike(6), c2, 0, 0, 0, { s: [0.018, 0.2, 0.018] }));
      const pts = [];
      for (let i = 0; i <= 22; i++) {
        const r = 0.046 * (1 - i / 26);
        pts.push([mm(Math.sin(i * 0.8) * r), mm(0.016 + i * 0.0076), mm(Math.cos(i * 0.8) * r)]);
      }
      p.push(P(bar(pts, 0.013, { sides: 5, seg: 40 }), c));
      top = 0.2;
      break;
    }
    case 3:
      stem(0.17);
      p.push(cyl(0.05, 0.056, 0.03, 8, c, 0, 0.02, 0), cyl(0.036, 0.042, 0.028, 8, c2, 0, 0.076, 0), cyl(0.024, 0.03, 0.026, 8, c, 0, 0.128, 0), ball(0.014, c2, 0, 0.176, 0, null, 6, 4));
      top = 0.19;
      break;
    case 4:
      p.push(blk(0.074, 0.062, 0.074, c, 0, 0, 0));
      p.push(P(spike(4), c2, 0, 0.062, 0, { s: [0.05, 0.09, 0.05], r: [0, RIGHT / 2, 0] }), ball(0.012, c, 0, 0.158, 0, null, 6, 4));
      top = 0.17;
      break;
    case 5:
      p.push(cyl(0.012, 0.04, 0.18, 4, c, 0, 0, 0, { r: [0, RIGHT / 2, 0] }));
      p.push(P(spike(4), c2, 0, 0.18, 0, { s: [0.019, 0.03, 0.019], r: [0, RIGHT / 2, 0] }));
      top = 0.21;
      break;
    case 6:
      p.push(P(turned([[0, 0], [0.024, 0], [0.012, 0.03], [0.012, 0.062], [0.05, 0.1], [0.054, 0.132], [0.03, 0.152], [0, 0.166]], 8), c));
      p.push(ball(0.012, c2, 0, 0.172, 0, null, 6, 4));
      top = 0.184;
      break;
    case 7:
      p.push(cyl(0.03, 0.036, 0.05, 8, c2, 0, 0, 0));
      p.push(egg(c, 0, 0.082, 0, 0.042, 0.028, 0.026));
      p.push(stick(c, [0.026, 0.09, 0], [0.04, 0.124, 0], 0.014), ball(0.014, c, 0.044, 0.134, 0, null, 6, 4));
      p.push(P(G.cone(0.005, 0.016, 4), c2, 0.062, 0.132, 0, { r: [0, 0, -RIGHT] }));
      p.push(board(c, [-0.03, 0.086, 0], [-0.066, 0.15, 0], 0.05, 0.012));
      top = -1;
      break;
    default:
      p.push(cyl(0.02, 0.026, 0.07, 7, c2, 0, 0, 0));
      p.push(cyl(0.056, 0.056, 0.006, 9, c, 0, 0.066, 0, FLAT), P(G.dome(1, 9, 3), c, 0, 0.072, 0, { s: [0.056, 0.05, 0.056] }));
      p.push(ball(0.01, c2, 0, 0.126, 0, null, 6, 4));
      top = 0.136;
  }
  // what sits on it, by seed: a gilded finial, a blackbird, nothing; and at its foot a snail, clippings or nothing
  const k = between(q, 0.92, 1.12);
  if (top > 0 && n % 3 === 0) p.push(ball(0.009, gilt(), 0, top + 0.004, 0, FLAT, 6, 4), cyl(0.002, 0.002, 0.012, 4, gilt(), 0, top + 0.01, 0, FLAT));
  else if (top > 0 && n % 3 === 1) {
    p.push(egg('#2b2630', 0, top + 0.012, 0, 0.012, 0.01, 0.008, FLAT, 6, 4), ball(0.006, '#2b2630', 0.011, top + 0.022, 0, FLAT, 5, 3));
    p.push(P(G.cone(0.003, 0.009, 3), K.orange, 0.02, top + 0.021, 0, { r: [0, 0, -RIGHT], noCast: true }), box(0.014, 0.003, 0.006, '#2b2630', -0.014, top + 0.016, 0, { r: [0, 0, -0.4], noCast: true }));
  }
  g.add(cyl(0.04, 0.044, 0.005, 9, K.earth, 0, 0, 0, FLAT));
  g.add(P(G.tor(0.046, 0.005, 4, 12), K.stoneShade, 0, 0.004, 0, { r: [RIGHT, 0, 0], noCast: true }));
  if (n % 4 === 1) g.add(P(turned([[0, 0], [0.007, 0.001], [0.006, 0.007], [0, 0.009]], 6), '#c9a07a', 0.054, 0, 0.012), ball(0.0035, '#9a8b7a', 0.064, 0.003, 0.012, FLAT, 4, 3));
  else if (n % 4 === 2) [[0.03, 0.03], [-0.02, 0.042], [0.045, -0.01]].forEach(([x, z], i) => g.add(box(0.01, 0.003, 0.005, i ? K.boxPale : K.yewLight, x, 0.006, z, { r: [0, i * 1.3, 0], noCast: true })));
  g.add(...put(p, 0, 0.004, 0, between(q, 0, TAU), k));
  return g;
}

// ---------------------------------------------------------------- marbles

/** A marble figure in one of six poses, feet (or seat) on y = 0, front toward +z. */
function marbleParts(pose) {
  const M = K.marble;
  const S = K.marbleShade;
  const p = [];
  const L = (a, b, r0 = 0.007, r1 = r0) => p.push(limb(M, a, b, r0, r1, 5));
  const H = (x, y, z, r = 0.013) => p.push(ball(r, M, x, y, z, null, 6, 4));
  if (pose === 0) {
    // the huntress drawing her bow, a hound at her heel
    L([-0.01, 0, 0], [-0.008, 0.05, 0], 0.006, 0.008);
    L([0.014, 0, 0.012], [0.008, 0.05, 0], 0.006, 0.008);
    p.push(cyl(0.012, 0.024, 0.034, 6, S, 0, 0.034, 0));
    L([0, 0.056, 0], [0, 0.1, 0], 0.014, 0.011);
    H(0, 0.118, 0);
    L([-0.012, 0.096, 0], [-0.052, 0.102, 0.004], 0.005);
    p.push(P(bar([[-0.054, 0.058, 0.004], [-0.07, 0.102, 0.004], [-0.054, 0.146, 0.004]], 0.003, { sides: 4, seg: 8 }), M, 0, 0, 0, FLAT));
    L([0.012, 0.096, 0], [0.03, 0.104, -0.006], 0.005);
    L([0.03, 0.104, -0.006], [0.004, 0.106, 0.002], 0.005);
    p.push(egg(M, 0.034, 0.02, 0.022, 0.018, 0.01, 0.008, null, 6, 4), ball(0.008, M, 0.05, 0.03, 0.022, FLAT, 5, 3));
    for (const dx of [0.024, 0.044]) p.push(blk(0.004, 0.014, 0.004, M, dx, 0, 0.022, FLAT));
  } else if (pose === 1) {
    // a faun on a rock, piping
    p.push(lump(S, 0, 0.018, -0.004, 0.034, 0.024, 0.03, 0));
    L([0, 0.04, 0], [0, 0.086, 0.004], 0.014, 0.011);
    H(0, 0.104, 0.008);
    for (const s of [-1, 1]) p.push(P(G.cone(0.004, 0.012, 4), M, s * 0.008, 0.12, 0.006, FLAT));
    L([-0.008, 0.042, 0], [-0.014, 0.042, 0.032], 0.008);
    L([-0.014, 0.042, 0.032], [-0.014, 0.004, 0.036], 0.006);
    L([0.008, 0.042, 0], [0.006, 0.05, 0.03], 0.008);
    L([0.006, 0.05, 0.03], [-0.016, 0.04, 0.044], 0.006);
    L([-0.012, 0.08, 0.004], [-0.014, 0.094, 0.026], 0.005);
    L([0.012, 0.08, 0.004], [0.018, 0.096, 0.026], 0.005);
    p.push(stick(M, [-0.024, 0.098, 0.028], [0.034, 0.092, 0.032], 0.005, FLAT));
  } else if (pose === 2) {
    // a river god lying along his urn, an oar in his hand
    L([-0.012, 0.03, 0], [0.036, 0.06, 0], 0.016, 0.013);
    H(0.05, 0.08, 0, 0.014);
    p.push(lump(M, 0.056, 0.066, 0.004, 0.008, 0.012, 0.008, 0, FLAT));
    L([-0.012, 0.03, 0.004], [-0.052, 0.04, 0.01], 0.009);
    L([-0.052, 0.04, 0.01], [-0.082, 0.01, 0.008], 0.007);
    L([-0.012, 0.022, -0.008], [-0.08, 0.01, -0.012], 0.008, 0.006);
    p.push(P(turned([[0, 0], [0.012, 0], [0.02, 0.016], [0.016, 0.034], [0.01, 0.04], [0.014, 0.046], [0, 0.046]], 7), S, 0.05, 0.02, -0.004, { r: [0, 0, -RIGHT] }));
    p.push(box(0.03, 0.004, 0.016, K.waterPale, 0.108, 0.006, -0.004, FLAT));
    L([0.03, 0.058, 0.006], [0.058, 0.04, 0.012], 0.005);
    L([0.02, 0.056, -0.01], [-0.004, 0.07, -0.022], 0.005);
    p.push(stick(M, [-0.01, 0.004, -0.026], [0.0, 0.13, -0.022], 0.005), board(M, [0.0, 0.118, -0.022], [0.002, 0.156, -0.021], 0.016, 0.004));
  } else if (pose === 3) {
    // a dancer on one foot, her veil over her head
    L([0, 0, 0], [0, 0.06, 0], 0.006, 0.009);
    L([0.004, 0.058, 0], [0.012, 0.05, -0.036], 0.008, 0.006);
    L([0.012, 0.05, -0.036], [0.014, 0.078, -0.052], 0.005);
    p.push(cyl(0.011, 0.03, 0.034, 6, S, 0, 0.032, -0.004, { r: [-0.25, 0, 0] }));
    L([0, 0.06, 0], [0, 0.106, 0.008], 0.013, 0.01);
    H(0, 0.123, 0.012);
    L([-0.012, 0.1, 0.008], [-0.036, 0.136, 0.004], 0.005);
    L([0.012, 0.1, 0.008], [0.032, 0.142, 0], 0.005);
    p.push(P(bar([[-0.036, 0.136, 0.004], [-0.022, 0.168, -0.012], [0.012, 0.172, -0.014], [0.032, 0.142, 0], [0.046, 0.1, -0.012]], 0.004, { sides: 4, seg: 12 }), S, 0, 0, 0, FLAT));
  } else if (pose === 4) {
    // a kneeling giant with the sphere of the heavens on his back
    L([0, 0.03, 0], [0, 0.072, 0.012], 0.017, 0.014);
    L([-0.01, 0.03, 0], [-0.014, 0.032, 0.036], 0.009);
    L([-0.014, 0.032, 0.036], [-0.014, 0, 0.032], 0.007);
    L([0.01, 0.03, 0], [0.014, 0.008, 0.03], 0.009);
    L([0.014, 0.008, 0.03], [0.014, 0.006, -0.02], 0.007);
    H(0, 0.082, 0.026);
    L([-0.014, 0.07, 0.01], [-0.034, 0.102, 0.004], 0.006);
    L([0.014, 0.07, 0.01], [0.034, 0.102, 0.004], 0.006);
    p.push(ball(0.036, S, 0, 0.126, -0.002, null, 8, 6));
    p.push(P(G.tor(0.037, 0.003, 4, 12), gilt(), 0, 0.126, -0.002, { r: [RIGHT, 0, 0.4], noCast: true }));
    p.push(P(G.tor(0.037, 0.003, 4, 12), gilt(), 0, 0.126, -0.002, { r: [0.3, 0, 0], noCast: true }));
  } else {
    // a hunter resting on his spear, the boar at his feet
    L([-0.012, 0, 0], [-0.006, 0.054, 0], 0.007, 0.009);
    L([0.016, 0, 0.006], [0.006, 0.054, 0], 0.007, 0.009);
    L([0, 0.054, 0], [0, 0.102, 0], 0.014, 0.012);
    H(0, 0.12, 0);
    p.push(cyl(0.01, 0.015, 0.006, 6, S, 0, 0.13, 0, FLAT));
    L([0.013, 0.096, 0], [0.034, 0.074, 0], 0.005);
    L([0.034, 0.074, 0], [0.012, 0.06, 0.004], 0.005);
    L([-0.013, 0.096, 0], [-0.04, 0.104, 0.01], 0.005);
    p.push(stick(M, [-0.042, 0, 0.012], [-0.04, 0.17, 0.01], 0.004), P(spike(4), M, -0.04, 0.17, 0.01, { s: [0.006, 0.02, 0.006], noCast: true }));
    p.push(egg(S, 0.006, 0.011, 0.022, 0.016, 0.01, 0.009, null, 6, 4), P(G.cone(0.006, 0.012, 5), S, 0.024, 0.011, 0.022, { r: [0, 0, -RIGHT] }));
  }
  return p;
}

/**
 * A white marble on its pedestal. pose 0 a huntress with her bow, 1 a faun piping on a rock, 2 a
 * river god lying by his urn (a long low base), 3 a dancer under her veil, 4 a giant carrying
 * the heavens, 5 a hunter and his boar. The seed chooses the pedestal and its coloured panel.
 */
export function vbStatue({ pose = 0, seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const k = ((whole(pose) % 6) + 6) % 6;
  const panel = [K.rose, K.turquin, K.sea, K.breche][n % 4];
  let top;
  if (k === 2) {
    g.add(blk(0.24, 0.012, 0.09, K.stoneShade), blk(0.22, 0.034, 0.072, K.stoneLight, 0, 0.012, 0), blk(0.232, 0.008, 0.082, K.stone, 0, 0.046, 0));
    g.add(box(0.12, 0.018, 0.002, panel, 0, 0.03, 0.037, FLAT));
    top = 0.054;
  } else if ((n + k) % 3 === 0) {
    g.add(blk(0.078, 0.012, 0.078, K.stoneShade), blk(0.054, 0.058, 0.054, K.stoneLight, 0, 0.012, 0), blk(0.068, 0.01, 0.068, K.stone, 0, 0.07, 0));
    for (let i = 0; i < 4; i++) g.add(P(G.box(0.03, 0.034, 0.002), panel, Math.sin(i * RIGHT) * 0.0275, 0.042, Math.cos(i * RIGHT) * 0.0275, { r: [0, i * RIGHT, 0], noCast: true }));
    top = 0.08;
  } else if ((n + k) % 3 === 1) {
    g.add(cyl(0.04, 0.044, 0.012, 10, K.stoneShade), cyl(0.027, 0.03, 0.066, 10, K.stoneLight, 0, 0.012, 0), cyl(0.036, 0.03, 0.01, 10, K.stone, 0, 0.078, 0));
    g.add(cyl(0.0285, 0.0285, 0.012, 10, panel, 0, 0.05, 0, FLAT));
    top = 0.088;
  } else {
    g.add(cyl(0.04, 0.046, 0.014, 8, K.stoneShade), cyl(0.024, 0.032, 0.09, 8, K.stoneLight, 0, 0.014, 0), cyl(0.036, 0.026, 0.012, 8, K.stone, 0, 0.104, 0));
    g.add(P(G.tor(0.03, 0.004, 4, 8), gilt(), 0, 0.07, 0, { r: [RIGHT, 0, 0], noCast: true }));
    top = 0.116;
  }
  g.add(...put(marbleParts(k), 0, top, 0, k === 2 ? 0 : ((n % 5) - 2) * 0.2, 1.05));
  return g;
}

// ---------------------------------------------------------------- tub trees of the Orangerie's other kinds

/** A white Versailles tub: panels, corner posts with balls, iron straps. 0.06 square, the earth at y = 0.056. */
function tubParts() {
  const p = [blk(0.052, 0.046, 0.052, K.tub, 0, 0.008, 0), blk(0.046, 0.004, 0.046, K.earth, 0, 0.054, 0, FLAT)];
  for (let i = 0; i < 4; i++) {
    const a = i * RIGHT;
    p.push(P(G.box(0.034, 0.028, 0.002), K.tubPanel, Math.sin(a) * 0.0265, 0.031, Math.cos(a) * 0.0265, { r: [0, a, 0], noCast: true }));
    const [x, z] = [(i % 2 ? 1 : -1) * 0.026, (i < 2 ? 1 : -1) * 0.026];
    p.push(blk(0.009, 0.062, 0.009, K.tub, x, 0, z), ball(0.006, K.tub, x, 0.066, z, FLAT, 5, 3));
  }
  for (const y of [0.014, 0.048]) p.push(blk(0.054, 0.003, 0.054, K.iron, 0, y, 0, FLAT));
  return p;
}

/**
 * A tub tree of the kinds the park's own tubs do not have: 'pomegranate' (a bushy head, scarlet
 * flowers, fruit), 'oleander' (stems in a sheaf, pink or white flowers), 'fig' (big leaves, purple
 * figs), 'jasmine' (trained up an obelisk of laths). The seed shapes it.
 */
export function vbTub({ kind = 'pomegranate', seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  const q = rng(n * 11 + 2);
  g.add(...tubParts());
  const Y = 0.056;
  if (kind === 'oleander') {
    const tint = n % 2 ? K.white : K.pink;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + q();
      const lean = between(q, 0.012, 0.03);
      const h = between(q, 0.08, 0.12);
      const tip = [Math.sin(a) * lean, Y + h, Math.cos(a) * lean];
      g.add(stick(K.boxDark, [Math.sin(a) * 0.006, Y, Math.cos(a) * 0.006], tip, 0.004, FLAT));
      for (let j = 0; j < 3; j++) g.add(P(spike(3), j % 2 ? K.boxLight : K.box, tip[0] * (0.5 + j * 0.25), Y + h * (0.45 + j * 0.2), tip[2] * (0.5 + j * 0.25), { s: [0.007, 0.04, 0.007], r: [Math.cos(a + j * 2) * 0.9, 0, -Math.sin(a + j * 2) * 0.9], noCast: true }));
      g.add(bloom(tint, tip[0], tip[1] + 0.006, tip[2], 0.01), bloom(i % 2 ? K.white : tint, tip[0] * 1.3, tip[1] - 0.01, tip[2] * 1.3, 0.007));
    }
  } else if (kind === 'fig') {
    g.add(stick(K.rough, [0, Y, 0], [0.006, Y + 0.06, -0.004], 0.008));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + q();
      const r = between(q, 0.02, 0.04);
      const y = Y + between(q, 0.05, 0.1);
      g.add(P(G.cyl(0.02, 0.02, 0.004, 5), i % 2 ? K.boxLight : K.boxPale, Math.sin(a) * r, y, Math.cos(a) * r, { r: [Math.cos(a) * 0.6, a, -Math.sin(a) * 0.6], noCast: i % 2 === 0 }));
      if (i % 3 === 0) g.add(egg('#7a4fb0', Math.sin(a) * r * 0.7, y - 0.012, Math.cos(a) * r * 0.7, 0.005, 0.007, 0.005, FLAT, 5, 3));
    }
    g.add(lump(K.box, 0.004, Y + 0.08, -0.002, 0.024, 0.022, 0.024, 0));
  } else if (kind === 'jasmine') {
    for (let i = 0; i < 4; i++) {
      const [x, z] = [(i % 2 ? 1 : -1) * 0.02, (i < 2 ? 1 : -1) * 0.02];
      g.add(stick('#7fb59a', [x, Y, z], [x * 0.1, Y + 0.14, z * 0.1], 0.004, FLAT));
    }
    for (const y of [0.04, 0.085]) g.add(blk(0.04 * (1 - y / 0.15), 0.003, 0.04 * (1 - y / 0.15), '#7fb59a', 0, Y + y, 0, FLAT));
    g.add(ball(0.006, gilt(), 0, Y + 0.146, 0, FLAT, 5, 3));
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const r = 0.026 * (1 - i / 19);
      pts.push([mm(Math.sin(i * 0.9 + n) * r), mm(Y + 0.004 + i * 0.008), mm(Math.cos(i * 0.9 + n) * r)]);
    }
    g.add(P(bar(pts, 0.007, { sides: 4, seg: 26 }), K.boxLight, 0, 0, 0));
    for (let i = 2; i < 16; i += 2) g.add(bloom(i % 4 ? K.white : K.yellow, pts[i][0] * 1.3, pts[i][1] + 0.004, pts[i][2] * 1.3, 0.006));
  } else {
    g.add(stick(K.timberDark, [0, Y, 0], [0.004, Y + 0.05, 0.002], 0.007));
    const heads = [[0.004, 0.078, 0.002, 0.034], [-0.02, 0.066, 0.012, 0.022], [0.022, 0.07, -0.01, 0.024], [0.002, 0.104, -0.004, 0.02]];
    heads.forEach(([x, y, z, r], i) => g.add(lump(i % 2 ? K.boxLight : K.box, x + (q() - 0.5) * 0.008, Y + y, z, r, r * 0.86, r, i === 0 ? 1 : 0)));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + q();
      const r = between(q, 0.026, 0.036);
      const y = Y + between(q, 0.06, 0.1);
      if (i % 3 === 2) g.add(ball(0.008, K.red, Math.sin(a) * r, y - 0.014, Math.cos(a) * r, FLAT, 6, 4), P(spike(4), K.red, Math.sin(a) * r, y - 0.024, Math.cos(a) * r, { s: [0.004, 0.006, 0.004], noCast: true }));
      else g.add(bloom(i % 2 ? K.orange : K.red, Math.sin(a) * r, y, Math.cos(a) * r, 0.007));
    }
  }
  return g;
}

// ---------------------------------------------------------------- gardeners and visitors

const APRON = ['#5fae7a', '#4f8fd0', '#c9794a', '#8a6fb8'];
const gardenerParts = (i, hands) => {
  const p = folk(APRON[i % APRON.length], { head: SKIN[i % 3], hat: K.straw, brim: K.straw, sleeve: K.white, hands });
  p.push(P(G.box(0.03, 0.05, 0.004), K.plasterShade, 0, 0.05, 0.026, { r: [-0.1, 0, 0], noCast: true }));
  return p;
};

/** A wheel in the YZ plane (its axle along X), spokes and all. */
const cartWheel = (r, x, y, z) => [
  P(G.tor(r, r * 0.12, 4, 12), K.timberDark, x, y, z, { r: [0, RIGHT, 0] }),
  ...[0, 1, 2].map((i) => P(G.box(0.004, r * 2, 0.005), K.plank, x, y, z, { r: [i * (Math.PI / 3), 0, 0], noCast: true })),
  P(G.cyl(0.006, 0.006, 0.01, 6), K.iron, x, y, z, { r: [0, 0, RIGHT], noCast: true }),
];

/**
 * A gardener at his work. kind: 'cart' (wheeling an orange tree in its tub on the two-wheeled
 * cart that carries them in and out of the Orangerie, the tree rocking), 'ladder' (up a ladder
 * clipping a tall yew), 'rake' (raking the gravel into stripes), 'shears' (bent over a ball of
 * box that is half done). Each faces +z.
 */
export function vbGardener({ kind = 'cart' } = {}) {
  const g = group();
  if (kind === 'ladder') {
    g.add(cyl(0.04, 0.044, 0.005, 8, K.earth, 0, 0, 0, FLAT));
    g.add(cyl(0.012, 0.058, 0.25, 8, K.yew, 0, 0.004, 0), ball(0.016, K.yewLight, 0, 0.262, 0, null, 6, 4));
    // the unclipped side still bristles
    for (let i = 0; i < 6; i++) g.add(P(spike(3), K.yewLight, -0.03 + i * 0.002, 0.04 + i * 0.03, -0.02 - (i % 2) * 0.012, { s: [0.005, 0.03, 0.005], r: [-0.5, 0, 0.7], noCast: true }));
    g.add(...ladder([0.15, 0, 0.012], [0.058, 0.22, 0.004], 0.04, [0, 1]));
    g.add(stick(K.plank, [0.06, 0.216, 0.004], [0.05, 0, 0.1], 0.005));
    const man = fuse('vb|gardener|ladder', () => put(gardenerParts(1, [[-0.016, 0.1, 0.04], [0.014, 0.112, 0.04]]), 0, 0, 0, -RIGHT, 0.82));
    man.position.set(0.108, 0.104, 0.008);
    g.add(man);
    const blades = [-1, 1].map((s) => {
      const b = live(group(0.062, 0.196, 0.008, stick(K.iron, [0, 0, 0], [-0.034, 0.006, 0], 0.004, FLAT), stick(K.plankDark, [0, 0, 0], [0.014, -0.002, 0], 0.005, FLAT)));
      b.userData.s = s;
      g.add(b);
      return b;
    });
    // clippings on a sheet
    g.add(blk(0.09, 0.003, 0.07, K.plaster, 0.02, 0, 0.09, FLAT));
    [[0.0, 0.08], [0.03, 0.1], [0.05, 0.075], [0.015, 0.11]].forEach(([x, z], i) => g.add(lump(i % 2 ? K.yewLight : K.yew, x, 0.008, z, 0.012, 0.006, 0.01, 0, FLAT)));
    g.userData.tick = (env, ph = 0) => {
      const snip = Math.max(0, Math.sin(env.t * 5 + ph));
      for (const b of blades) b.rotation.z = b.userData.s * (0.08 + snip * 0.4);
      man.rotation.z = Math.sin(env.t * 5 + ph) * 0.03;
    };
  } else if (kind === 'rake') {
    for (let i = 0; i < 6; i++) g.add(blk(0.004, 0.003, 0.15 - (i % 3) * 0.02, K.stoneLight, -0.05 + i * 0.012, 0, 0.14, FLAT));
    const man = fuse('vb|gardener|rake', () => [
      ...gardenerParts(2, [[-0.01, 0.07, 0.036], [0.012, 0.094, 0.03]]),
      stick(K.plank, [0.004, 0.11, 0.02], [0, 0.006, 0.12], 0.005),
      box(0.05, 0.005, 0.005, K.plankDark, 0, 0.007, 0.122),
      ...[-2, -1, 0, 1, 2].map((i) => box(0.003, 0.01, 0.003, K.iron, i * 0.011, 0.003, 0.124, FLAT)),
    ]);
    g.add(man);
    // the heap of leaves he has made, and his basket
    [[0.09, 0.06, K.orange], [0.1, 0.08, K.yellow], [0.085, 0.085, '#c9794a'], [0.105, 0.065, K.red]].forEach(([x, z, c], i) => g.add(lump(c, x, 0.008 + (i % 2) * 0.006, z, 0.016, 0.008, 0.014, 0, FLAT)));
    g.add(cyl(0.024, 0.018, 0.03, 7, K.plank, -0.08, 0, 0.02), cyl(0.02, 0.02, 0.004, 7, K.orange, -0.08, 0.028, 0.02, FLAT));
    g.userData.tick = (env, ph = 0) => {
      const u = Math.sin(env.t * 2.6 + ph);
      man.rotation.x = 0.08 + u * 0.07;
      man.position.z = u * 0.008;
    };
  } else if (kind === 'shears') {
    g.add(cyl(0.04, 0.044, 0.005, 8, K.earth, 0, 0, 0.09, FLAT));
    g.add(ball(0.042, K.box, 0, 0.044, 0.09, null, 8, 6));
    for (let i = 0; i < 7; i++) {
      const a = 1.2 + i * 0.5;
      g.add(P(spike(3), K.boxPale, Math.sin(a) * 0.03, 0.05 + (i % 3) * 0.014, 0.09 + Math.cos(a) * 0.03, { s: [0.005, 0.03, 0.005], r: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], noCast: true }));
    }
    const man = fuse('vb|gardener|shears', () => put(gardenerParts(3, [[-0.012, 0.09, 0.044], [0.012, 0.09, 0.044]]), 0, 0, 0, 0, 1, 0.3));
    g.add(man);
    const blades = [-1, 1].map((s) => {
      const b = live(group(0, 0.074, 0.058, stick(K.iron, [0, 0, 0], [0, 0.004, 0.03], 0.004, FLAT), stick(K.plankDark, [0, 0, 0], [0, 0, -0.012], 0.005, FLAT)));
      b.userData.s = s;
      g.add(b);
      return b;
    });
    [[-0.05, 0.05], [0.06, 0.07], [0.05, 0.13], [-0.04, 0.12]].forEach(([x, z], i) => g.add(lump(i % 2 ? K.boxPale : K.boxLight, x, 0.005, z, 0.008, 0.004, 0.006, 0, FLAT)));
    g.add(stick(K.plank, [-0.07, 0.004, 0.0], [-0.07, 0.004, 0.1], 0.005, FLAT), box(0.03, 0.004, 0.004, K.plank, -0.07, 0.004, 0.1, FLAT));
    g.userData.tick = (env, ph = 0) => {
      const snip = Math.max(0, Math.sin(env.t * 6 + ph));
      for (const b of blades) b.rotation.y = b.userData.s * (0.1 + snip * 0.45);
    };
  } else {
    // the cart: an axle, two tall wheels, a frame the tub hangs in, two shafts back to his hands
    const cart = fuse('vb|gardener|cart', () => [
      ...cartWheel(0.036, -0.046, 0, 0), ...cartWheel(0.036, 0.046, 0, 0),
      stick(K.iron, [-0.046, 0, 0], [0.046, 0, 0], 0.005),
      ...[-1, 1].flatMap((s) => [stick(K.plank, [s * 0.034, 0.006, -0.05], [s * 0.028, 0.05, 0.13], 0.006), box(0.006, 0.006, 0.07, K.plankDark, s * 0.034, 0.004, -0.02)]),
      box(0.074, 0.005, 0.006, K.plankDark, 0, 0.004, -0.052), box(0.066, 0.005, 0.006, K.plankDark, 0, 0.012, 0.014),
      ...put(tubParts(), 0, -0.012, -0.02),
      stick(K.timberDark, [0, 0.044, -0.02], [0.004, 0.11, -0.022], 0.007),
      lump(K.box, 0.004, 0.138, -0.022, 0.042, 0.038, 0.042, 1),
      ...[[0.03, 0.15, 0.0], [-0.024, 0.128, 0.008], [0.01, 0.166, -0.04], [-0.02, 0.156, -0.048], [0.036, 0.124, -0.04], [0.0, 0.11, 0.012]].map(([x, y, z]) => ball(0.008, K.orange, x, y, z, FLAT, 6, 4)),
    ]);
    cart.position.set(0, 0.036, 0);
    g.add(cart);
    const man = fuse('vb|gardener|carter', () => put(gardenerParts(0, [[-0.028, 0.086, 0.036], [0.028, 0.086, 0.036]]), 0, 0, 0, Math.PI, 1, 0.12));
    man.position.set(0, 0, 0.17);
    g.add(man);
    // a boy walks ahead with a wedge for the wheel
    g.add(...put(folk('#c9794a', { head: SKIN[1], hat: K.thatchShade, hands: [null, [0.03, 0.08, 0.02]] }), 0.085, 0, -0.07, Math.PI - 0.5, 0.66));
    g.userData.tick = (env, ph = 0) => {
      const u = Math.sin(env.t * 1.7 + ph);
      cart.rotation.x = u * 0.035;
      man.position.y = Math.abs(Math.sin(env.t * 3.4 + ph)) * 0.004;
    };
  }
  if (g.userData.tick) g.userData.tick(STILL, 0);
  return g;
}

/**
 * Visitors to the gardens, in the dress of the court. seed 0 a lady under her parasol and a
 * gentleman showing her something with his cane; 1 a nurse and two children, one bowling a hoop;
 * 2 a painter at his easel and someone looking over his shoulder.
 */
export function vbVisitors({ seed = 0 } = {}) {
  const g = group();
  const n = ((whole(seed) % 3) + 3) % 3;
  if (n === 0) {
    g.add(...put(folk('#f2a7c0', { head: SKIN[0], skirt: '#f7c6d8', hands: [null, [0.03, 0.1, 0.016]] }), -0.04, 0, 0, 0.3));
    g.add(lump('#f4f0ea', -0.04, 0.15, 0, 0.026, 0.03, 0.026, 0));
    g.add(stick(K.plank, [-0.012, 0.09, 0.02], [0.0, 0.2, 0.014], 0.004, FLAT), P(G.cone(0.06, 0.026, 8), '#fff3dc', 0.0, 0.208, 0.014, { r: [0.1, 0, -0.1] }));
    g.add(...put(folk('#4f6fb8', { head: SKIN[0], hat: K.dark, hands: [[-0.046, 0.11, 0.03], [0.024, 0.07, 0.02]] }), 0.05, 0, 0.012, -0.5));
    g.add(P(G.cone(0.036, 0.006, 3), K.dark, 0.05, 0.158, 0.012, FLAT));
    g.add(stick(K.dark, [0.012, 0.104, 0.052], [-0.03, 0.14, 0.09], 0.004, FLAT));
  } else if (n === 1) {
    g.add(...put(folk('#8a8ab0', { head: SKIN[1], skirt: '#a4a4c8', hat: K.white, hands: [[-0.03, 0.08, 0.02], null] }), 0.05, 0, -0.02, -0.4));
    g.add(...put(folk(K.yellow, { head: SKIN[0], hands: [null, [0.03, 0.07, 0.03]] }), -0.03, 0, 0.02, 1.2, 0.62));
    g.add(...put(folk(K.teal, { head: SKIN[0], skirt: '#6fd0c4' }), 0.0, 0, -0.03, 0.4, 0.56));
    const hoop = live(P(G.tor(0.026, 0.003, 4, 12), K.plank, -0.075, 0.028, 0.04, { r: [0, 0.4, 0] }));
    g.add(hoop);
    g.add(stick(K.plankDark, [-0.04, 0.046, 0.034], [-0.07, 0.04, 0.04], 0.003, FLAT));
    g.userData.tick = (env, ph = 0) => {
      hoop.rotation.z = env.t * 3 + ph;
      hoop.position.y = 0.029 + Math.abs(Math.sin(env.t * 4 + ph)) * 0.004;
    };
    g.userData.tick(STILL, 0);
  } else {
    for (const [x, z] of [[-0.03, -0.01], [0.03, -0.01], [0, -0.05]]) g.add(stick(K.plank, [x, 0, z + 0.01], [0, 0.14, -0.02], 0.005, FLAT));
    g.add(box(0.07, 0.056, 0.004, K.white, 0, 0.1, -0.008, { r: [-0.2, 0, 0] }));
    [[-0.018, 0.108, K.boxLight], [0.012, 0.112, K.water], [0.004, 0.09, K.gravelYellow], [-0.01, 0.086, K.rose]].forEach(([x, y, c]) => g.add(box(0.02, 0.014, 0.002, c, x, y, -0.004 - (0.1 - y) * 0.2, { r: [-0.2, 0, 0], noCast: true })));
    g.add(...put(folk('#7a4a2e', { head: SKIN[2], hat: '#3a6fd4', hands: [[-0.02, 0.1, 0.04], [0.03, 0.07, 0.02]] }), 0.01, 0, 0.07, Math.PI));
    g.add(cyl(0.016, 0.016, 0.003, 7, K.plank, 0.046, 0.072, 0.052, FLAT));
    g.add(...put(folk('#d9694f', { head: SKIN[0], skirt: '#e88a70', hands: [[-0.02, 0.11, 0.03], null] }), -0.07, 0, 0.1, Math.PI - 0.5, 0.9));
    g.add(blk(0.03, 0.03, 0.03, K.plankDark, 0.07, 0, 0.02), box(0.032, 0.004, 0.032, K.plank, 0.07, 0.032, 0.02, FLAT));
  }
  return g;
}

/**
 * The tall clipped hedge round a grove: a ring `r` in radius with `gates` ways in (the first
 * `turn` radians round from +z), a trellis arch over each, and between them a bust in a niche, a
 * vase, a bench, so that no stretch is the same as the next.
 */
export function vbPalissade({ r = 0.42, gates = 3, turn = -RIGHT } = {}) {
  const g = group();
  const R = Number(r) || 0.42;
  const n = Math.max(1, whole(gates));
  const gap = 0.075 / R;
  const TRELLIS = '#7fb59a';
  for (let i = 0; i < n; i++) {
    const a0 = turn + (i / n) * TAU;
    const a1 = turn + ((i + 1) / n) * TAU;
    const h = 0.12 + (i % 3) * 0.012;
    g.add(P(hedgeLine(arcPts(R, a0 + gap, a1 - gap, 9), 0.056, h, false, 0, 0.8), i % 2 ? K.box : K.boxDark));
    g.add(P(hedgeLine(arcPts(R, a0 + gap * 1.6, a1 - gap * 1.6, 9), 0.03, 0.012, false, h, 0.6), i % 2 ? K.boxDark : K.box, 0, 0, 0, FLAT));
    // clipped piers stand out of it, their heads cut differently on every stretch
    for (let j = 1; j <= 3; j++) {
      const ap = a0 + ((a1 - a0) * j) / 4;
      const pier = group(Math.sin(ap) * (R + 0.022), 0, Math.cos(ap) * (R + 0.022));
      pier.rotation.y = ap;
      pier.add(blk(0.04, h + 0.02, 0.03, K.yew, 0, 0, 0));
      if (i % 3 === 0) pier.add(ball(0.02, K.yewLight, 0, h + 0.036, 0, null, 7, 5));
      else if (i % 3 === 1) pier.add(P(spike(4), K.yewLight, 0, h + 0.02, 0, { s: [0.024, 0.05, 0.024], r: [0, RIGHT / 2, 0] }));
      else pier.add(cyl(0.012, 0.022, 0.02, 6, K.yewLight, 0, h + 0.02, 0), cyl(0.024, 0.024, 0.008, 6, K.yewLight, 0, h + 0.04, 0));
      g.add(pier);
    }
    // the gate: two posts of trellis and a round arch
    const gateFrame = group(Math.sin(a0) * R, 0, Math.cos(a0) * R);
    gateFrame.rotation.y = a0;
    for (const s of [-1, 1]) {
      gateFrame.add(blk(0.012, 0.13, 0.05, TRELLIS, s * 0.064, 0, 0));
      gateFrame.add(ball(0.009, gilt(), s * 0.064, 0.138, 0, FLAT, 6, 4));
    }
    gateFrame.add(P(G.tor(0.064, 0.006, 4, 9, Math.PI), TRELLIS, 0, 0.11, 0));
    g.add(gateFrame);
    // in the middle of the stretch, inside the ring
    const am = (a0 + a1) / 2;
    const f = group(Math.sin(am) * (R - 0.046), 0, Math.cos(am) * (R - 0.046));
    f.rotation.y = am + Math.PI;
    if (i % 3 === 0) {
      f.add(cyl(0.012, 0.018, 0.07, 6, K.stoneLight, 0, 0, 0), ball(0.014, K.marble, 0, 0.09, 0, null, 6, 4), cyl(0.012, 0.016, 0.014, 6, K.marble, 0, 0.068, 0));
    } else if (i % 3 === 1) {
      f.add(blk(0.03, 0.03, 0.03, K.stoneLight, 0, 0, 0), vase(0.05, 0.016, K.marble, 0, 0.03, 0), bloom(K.red, 0, 0.086, 0, 0.008));
    } else {
      f.add(box(0.09, 0.006, 0.026, K.marble, 0, 0.032, 0));
      for (const s of [-1, 1]) f.add(blk(0.008, 0.03, 0.022, K.marbleShade, s * 0.034, 0, 0));
      f.add(...put(folk('#ffd24d', { head: SKIN[1], skirt: '#ffe08a', hands: [[-0.024, 0.07, 0.03], [0.024, 0.07, 0.03]] }), 0.01, 0.01, 0.004, 0, 0.8));
      f.add(box(0.03, 0.004, 0.022, K.white, 0.01, 0.068, 0.034, { r: [0.4, 0, 0], noCast: true }));
    }
    g.add(f);
  }
  return g;
}

/**
 * A hired rowing boat going round on the Pièce d'eau des Suisses: a man in shirt sleeves at the
 * oars, a lady in the stern under a parasol, a dog in the bow. It rows a long oval, `a` by `b`
 * (half axes), about where it is put. For water.
 */
export function vbRowBoat({ a = 0.3, b = 0.09 } = {}) {
  const g = group();
  const A = Number(a) || 0.3;
  const B = Number(b) || 0.09;
  const boat = live(group());
  boat.rotation.order = 'YXZ';
  boat.add(fuse('vb|rowboat', () => [
    P(G.cyl(1, 0.72, 1, 6), '#fffaf0', 0, 0.014, 0, { s: [0.04, 0.036, 0.1], r: [0, RIGHT, 0] }),
    P(G.cyl(1, 1, 1, 6), K.plank, 0, 0.0315, 0, { s: [0.032, 0.004, 0.088], r: [0, RIGHT, 0], noCast: true }),
    P(G.cyl(1, 1, 1, 6), K.red, 0, 0.026, 0, { s: [0.042, 0.006, 0.102], r: [0, RIGHT, 0], noCast: true }),
    box(0.012, 0.006, 0.062, K.plankDark, 0.006, 0.037, 0), box(0.012, 0.006, 0.05, K.plankDark, -0.05, 0.037, 0),
    // the rower, his back to the bow
    ...put(folk(K.white, { head: SKIN[0], hat: K.straw, brim: K.straw, hands: [[-0.03, 0.07, 0.026], [0.03, 0.07, 0.026]] }), 0.006, 0.02, 0, -RIGHT, 0.72),
    // the lady in the stern
    ...put(folk('#b594ff', { head: SKIN[1], skirt: '#cdb6ff', hands: [null, [0.026, 0.1, 0.01]] }), -0.052, 0.02, 0, RIGHT, 0.7),
    stick(K.plank, [-0.05, 0.09, 0.02], [-0.046, 0.16, 0.016], 0.004, FLAT),
    P(G.cone(0.046, 0.02, 8), '#ffe08a', -0.046, 0.166, 0.016, { r: [0.12, 0, 0.1] }),
    // the dog looking over the bow
    ...put(dogParts('#fffaf0', '#8a5a3c'), 0.056, 0.03, 0, 0, 0.42),
    box(0.022, 0.014, 0.018, K.plank, -0.022, 0.04, 0.014),
  ]));
  const oars = [-1, 1].map((s) => {
    const o = live(group(0.02, 0.04, s * 0.036, stick(K.plank, [0, 0, 0], [0, -0.024, s * 0.07], 0.005, FLAT), box(0.012, 0.003, 0.028, K.plankDark, 0, -0.028, s * 0.082, { r: [s * 0.33, 0, 0], noCast: true }), stick(K.plank, [0, 0, 0], [0, 0.008, -s * 0.024], 0.005, FLAT)));
    o.userData.s = s;
    boat.add(o);
    return o;
  });
  const wake = [0, 1].map(() => {
    const w = ghost(live(P(G.tor(1, 0.06, 3, 12), K.waterPale, 0, 0.003, 0, { r: [RIGHT, 0, 0], noCast: true })));
    w.receiveShadow = false;
    g.add(w);
    return w;
  });
  g.add(boat);
  span(g, [[-A - 0.12, 0, -B - 0.08], [A + 0.12, 0.2, B + 0.08]]);
  const W = 0.2;
  const at = (t) => [Math.cos(t * W) * A, Math.sin(t * W) * B];
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 5;
    const [x, z] = at(t);
    const [x2, z2] = at(t + 0.1);
    boat.position.set(x, Math.sin(t * 1.3) * 0.002, z);
    boat.rotation.set(Math.sin(t * 1.3) * 0.02, Math.atan2(x2 - x, z2 - z) - RIGHT, Math.sin(t * 2.4) * 0.03);
    const pull = Math.sin(t * 2.4);
    for (const o of oars) {
      o.rotation.y = o.userData.s * pull * 0.5;
      o.rotation.x = o.userData.s * Math.max(0, Math.cos(t * 2.4)) * 0.22;
    }
    wake.forEach((w, i) => {
      const u = (t * 0.5 + i / 2) % 1;
      const [wx, wz] = at(t - 0.6 - u * 1.6);
      w.position.set(wx, 0.003, wz);
      const r = 0.015 + u * 0.03;
      w.scale.set(r, r, 0.02);
      w.visible = u < 0.9;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
vbRowBoat.level = 'water';

/** For the viewer only: the small things side by side. */
export function vbSampler({ set = 0 } = {}) {
  const g = group();
  const row = (list, gap, z = 0) => list.forEach((o, i) => {
    o.position.set((i - (list.length - 1) / 2) * gap, 0, z);
    g.add(o);
  });
  if (set === 0) {
    row([0, 1, 2, 3, 4].map((i) => vbYew({ seed: i })), 0.16, -0.2);
    row([5, 6, 7, 8].map((i) => vbYew({ seed: i })), 0.16, 0);
    row(['pomegranate', 'oleander', 'fig', 'jasmine'].map((kind, i) => vbTub({ kind, seed: i })), 0.16, 0.2);
  } else if (set === 1) {
    row([0, 1, 2].map((i) => vbStatue({ pose: i, seed: i })), 0.28, -0.14);
    row([3, 4, 5].map((i) => vbStatue({ pose: i, seed: i })), 0.28, 0.14);
  } else if (set === 2) {
    row(['volutes', 'sun'].map((kind, i) => vbBroderie({ kind, seed: i })), 0.5, -0.16);
    row(['knot', 'fleur'].map((kind, i) => vbBroderie({ kind, seed: i + 2 })), 0.5, 0.16);
  } else if (set === 3) {
    row(['cart', 'ladder', 'rake', 'shears'].map((kind) => vbGardener({ kind })), 0.3, -0.16);
    row([0, 1, 2].map((seed) => vbVisitors({ seed })), 0.3, 0.2);
  }
  const ticks = [];
  g.traverse((o) => {
    if (o !== g && o.userData.tick) ticks.push(o.userData.tick);
  });
  g.userData.tick = (env, ph) => ticks.forEach((t) => t(env, ph));
  return g;
}

// ---------------------------------------------------------------- the scene of the gardens: les Grandes Eaux

/** The way the gardener runs with his barrow, about Latona's middle: round the basin to the west and up the long walk. */
const GE_PATH = [[0.02, 0.52], [-0.1, 0.55], [-0.24, 0.56], [-0.38, 0.555], [-0.5, 0.52], [-0.61, 0.45], [-0.7, 0.34], [-0.74, 0.2], [-0.745, 0.02]];
const geSpot = { x: 0, y: 0, z: 0, heading: 0 };

/**
 * The scene of the gardens. It stands on Latona's own origin and adds what the fountain does to
 * a gardener: he is weeding the gravel south of the basin, his barrow beside him; `start`
 * seconds after the face is finished (Latona's own start) the one frog that looks outward spits
 * a long arc that catches him in the back, his hat flies off, and he runs for it with the
 * barrow, round the basin and up the long walk, where he stops and looks back, dripping. The
 * frog goes on spitting on the gravel where he was. (The fountains themselves come on by their
 * own `start`, one after another across the face; the great jet and its rainbow are `vbBasin`'s.)
 */
export function vbGrandesEaux({ start = 1.4 } = {}) {
  const g = group();
  const mouth = [0, LATONA_ROGUE[1], LATONA_ROGUE[0] + 0.022];
  const HIT = [0, 0.08, 0.51];
  const LAND = [0, 0.004, 0.565];
  const HAT = [0.13, 0.004, 0.62];
  const W = GE_PATH[0];
  const arc = (to, lift) => {
    const m = ghost(live(P(arcOf(mm(to[2] - mouth[2]), mm(to[1] - mouth[1]), lift, 0.005), spray(), mouth[0], mouth[1], mouth[2], FLAT)));
    m.receiveShadow = false;
    g.add(m);
    return m;
  };
  const arcA = arc(HIT, 0.085);
  const arcB = arc(LAND, 0.1);
  const puddle = live(cyl(0.05, 0.05, 0.003, 10, '#dcc7a0', LAND[0], 0.001, LAND[2], FLAT));
  g.add(puddle);
  const splash = burst('vb|ge|splash', WATER_DROPS, 0.2);
  const patter = burst('vb|ge|patter', WATER_DROPS.slice(0, 4), 0.16);
  g.add(splash, patter);
  const man = fuse('vb|ge|man', () => [
    ...folk(APRON[0], { head: SKIN[1], sleeve: K.white, hands: [[-0.028, 0.078, 0.036], [0.028, 0.078, 0.036]] }),
    P(G.box(0.03, 0.05, 0.004), K.plasterShade, 0, 0.05, 0.026, { r: [-0.1, 0, 0], noCast: true }),
    lump(K.timberDark, 0, 0.14, -0.006, 0.027, 0.018, 0.027, 0, FLAT),
  ]);
  man.rotation.order = 'YXZ';
  const hat = fuse('vb|ge|hat', () => [cyl(0.02, 0.023, 0.018, 7, K.straw, 0, 0.003, 0), cyl(0.046, 0.05, 0.005, 9, K.straw, 0, 0, 0), cyl(0.0235, 0.0235, 0.005, 7, K.red, 0, 0.005, 0, FLAT)]);
  hat.rotation.order = 'YXZ';
  const barrow = fuse('vb|ge|barrow', () => [
    ...cartWheel(0.022, 0, 0.022, 0.06),
    P(loft([[0.04, 0.05, 0], [0.062, 0.084, 0.03]]), K.plank, 0, 0.032, -0.004),
    box(0.05, 0.004, 0.07, K.plankDark, 0, 0.062, -0.004, FLAT),
    ...[-1, 1].flatMap((s) => [
      blk(0.005, 0.034, 0.005, K.plankDark, s * 0.022, 0, -0.034),
      stick(K.plankDark, [s * 0.014, 0.024, 0.06], [s * 0.028, 0.076, -0.076], 0.005),
    ]),
    lump(K.boxPale, -0.006, 0.07, 0.004, 0.024, 0.012, 0.028, 0), lump(K.boxLight, 0.01, 0.074, -0.016, 0.016, 0.012, 0.018, 0),
    bloom(K.yellow, 0.012, 0.086, 0.01, 0.006), bloom(K.white, -0.014, 0.084, -0.006, 0.005),
    stick(K.plank, [0.018, 0.066, -0.03], [0.03, 0.1, 0.07], 0.004, FLAT), box(0.016, 0.003, 0.012, K.iron, 0.031, 0.102, 0.076, FLAT),
  ]);
  g.add(man, hat, barrow);
  // the weeds he has not got to yet
  [[0.05, 0.6], [-0.03, 0.62], [0.09, 0.56]].forEach(([x, z], i) => g.add(P(spike(3), i % 2 ? K.boxPale : K.boxLight, x, 0, z, { s: [0.006, 0.016 + i * 0.004, 0.006], noCast: true })));
  span(g, [[-0.82, 0, -0.06], [0.2, 0.26, 0.7]]);
  const L = pathLength(GE_PATH);
  const REST = 0.11;
  const SPEED = 0.48;
  const END = 1 + (L - REST) / SPEED;
  const first = Math.atan2(GE_PATH[1][0] - W[0], GE_PATH[1][1] - W[1]);
  g.userData.tick = (env, ph = 0) => {
    const since = sinceOf(env);
    const s = since < 0 ? -1 : since - start;
    const t = env.t;
    // the water
    const kA = s >= 0 && s < 1.05 ? risen(s, 0.25) : 0;
    arcA.visible = kA > 0.03;
    arcA.scale.setScalar(Math.max(0.001, kA));
    arcB.visible = s >= 1.05;
    arcB.scale.setScalar(0.95 + 0.05 * Math.sin(t * 2.3));
    puddle.visible = s >= 1.05;
    const wide = 0.3 + 0.7 * smooth((s - 1.05) / 2);
    puddle.scale.set(wide, 1, wide);
    burstPose(splash, s < 0 ? 0 : (s - 0.58) / 0.5, HIT[0], HIT[1] + 0.01, HIT[2] + 0.02, { size: 0.1, height: 0.07 });
    burstPose(patter, s >= 1.05 ? 0.05 + ((t * 1.3) % 1) * 0.9 : 0, LAND[0], 0.008, LAND[2], { size: 0.045, height: 0.03 });
    // the gardener and his barrow
    const d = s < 1 ? 0 : Math.min(L - REST, SPEED * (s - 1));
    if (s < 0.6) {
      man.position.set(W[0], 0, W[1]);
      man.rotation.set(0.45 + Math.sin(t * 3.2 + ph) * 0.07, -0.2, 0);
    } else if (s < 1) {
      const u = (s - 0.6) / 0.4;
      man.position.set(W[0], hump(s, 0.6, 0.96) * 0.05, W[1]);
      man.rotation.set(lerp(0.45, -0.12, smooth(u * 2)), lerp(-0.2, first, smooth(u)), 0);
    } else if (s < END) {
      runAlong(man, GE_PATH, d, 0.014, 0.22);
    } else {
      along(GE_PATH, L - REST, geSpot);
      man.position.set(geSpot.x, 0, geSpot.z);
      const shiver = 1 - clamp01((s - END - 0.6) / 4);
      man.rotation.set(0, geSpot.heading - 1.7 * smooth((s - END) / 0.7), Math.sin(t * 13) * 0.035 * shiver);
    }
    if (s < 1) {
      along(GE_PATH, REST, geSpot);
      barrow.position.set(geSpot.x, 0, geSpot.z);
      barrow.rotation.set(0, geSpot.heading, 0);
    } else {
      runAlong(barrow, GE_PATH, d + REST, s < END ? 0.004 : 0, 0);
    }
    // his hat
    if (s < 0.6) {
      const rx = man.rotation.x;
      const ry = man.rotation.y;
      hat.position.set(W[0] + Math.sin(ry) * Math.sin(rx) * 0.15, Math.cos(rx) * 0.15, W[1] + Math.cos(ry) * Math.sin(rx) * 0.15);
      hat.rotation.set(rx, ry, 0);
    } else {
      const u = clamp01((s - 0.6) / 0.7);
      hat.position.set(lerp(W[0], HAT[0], u), lerp(0.15, HAT[1], u) + Math.sin(u * Math.PI) * 0.12, lerp(W[1] + 0.06, HAT[2], u));
      hat.rotation.set(u < 1 ? u * 6.4 : 0.06, u * 5, 0);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: the small things of the hamlet

/** A bed of dug earth inside low boards, w × d, with furrows across it. */
function bedParts(w, d, furrows = 4) {
  const p = [blk(w, 0.008, d, K.earth, 0, 0, 0, FLAT)];
  for (const s of [-1, 1]) {
    p.push(blk(w + 0.008, 0.014, 0.006, K.plankDark, 0, 0, s * (d / 2 + 0.001)));
    p.push(blk(0.006, 0.014, d + 0.004, K.plank, s * (w / 2 + 0.001), 0, 0));
  }
  for (let i = 0; i < furrows; i++) p.push(blk(w - 0.016, 0.003, 0.008, '#7a4c30', 0, 0.008, -d / 2 + ((i + 0.5) / furrows) * d + d / furrows / 2 - 0.004, FLAT));
  return p;
}

/** A rabbit sitting up, nose toward +X. */
const rabbitParts = (c = '#b9a08a') => [
  egg(c, 0, 0.016, 0, 0.014, 0.014, 0.011, null, 6, 4), ball(0.009, c, 0.01, 0.034, 0, null, 5, 4),
  ...[-1, 1].map((s) => box(0.004, 0.02, 0.006, c, 0.006, 0.05, s * 0.005, { r: [0, 0, 0.2], noCast: true })),
  ball(0.005, K.white, -0.014, 0.012, 0, FLAT, 4, 3),
];

/**
 * A plot of the kitchen garden, w × d. kind: 'cabbage' (rows of green, blue and red cabbages, and
 * a rabbit helping itself), 'pumpkin' (a vine sprawling over the bed, pumpkins of three sorts, a
 * scarecrow with a crow on its arm), 'beans' (wigwams of poles in flower, leeks, a watering can),
 * 'lettuce' (lettuces, carrots, two glass bells, a spade left standing, a basket of carrots).
 */
export function vbPlot({ kind = 'cabbage', seed = 0, w = 0.26, d = 0.18 } = {}) {
  const g = group();
  const W = Number(w) || 0.26;
  const D = Number(d) || 0.18;
  const n = whole(seed);
  const q = rng(n * 17 + 9);
  g.add(...bedParts(W, D, kind === 'pumpkin' ? 0 : 4));
  const Y = 0.008;
  if (kind === 'pumpkin') {
    const pts = [];
    for (let i = 0; i <= 12; i++) pts.push([mm(-W * 0.4 + (i / 12) * W * 0.8), mm(Y + 0.004), mm(Math.sin(i * 1.1 + n) * D * 0.3)]);
    g.add(P(bar(pts, 0.004, { sides: 3, seg: 24 }), K.boxLight, 0, 0, 0, FLAT));
    const sorts = [[K.orange, 0.03, 0.022], ['#ffd24d', 0.02, 0.018], ['#7fb85a', 0.024, 0.014], [K.orange, 0.018, 0.016], ['#f47a3a', 0.036, 0.026]];
    sorts.forEach(([c, r, h], i) => {
      const x = pts[1 + i * 2 + (i % 2)][0];
      const z = pts[1 + i * 2 + (i % 2)][2] + (i % 2 ? 0.03 : -0.026);
      g.add(egg(c, x, Y + h, z, r, h, r, null, 8, 5), blk(0.004, 0.008, 0.004, K.boxDark, x, Y + h * 2 - 0.002, z, FLAT));
    });
    for (let i = 0; i < 9; i++) {
      const [x, , z] = pts[1 + i];
      g.add(P(G.cyl(0.018, 0.018, 0.003, 5), i % 2 ? K.boxLight : K.boxPale, x + (q() - 0.5) * 0.03, Y + 0.014 + (i % 3) * 0.004, z + (i % 2 ? -0.03 : 0.034), { r: [(q() - 0.5) * 0.6, q() * 3, (q() - 0.5) * 0.6], noCast: true }));
    }
    // the scarecrow
    const sx = W * 0.3;
    const sz = -D * 0.26;
    g.add(stick(K.plank, [sx, Y, sz], [sx, 0.15, sz], 0.006), stick(K.plank, [sx - 0.05, 0.11, sz], [sx + 0.05, 0.114, sz], 0.005));
    g.add(P(frustum(0.05, 0.02, 0.07, 0.03, 0.06), '#4f6fb8', sx, 0.062, sz));
    g.add(ball(0.018, K.straw, sx, 0.14, sz, null, 6, 4), cyl(0.014, 0.016, 0.014, 6, K.dark, sx, 0.153, sz), cyl(0.03, 0.03, 0.004, 8, K.dark, sx, 0.151, sz, FLAT));
    for (const s of [-1, 1]) g.add(lump(K.straw, sx + s * 0.054, 0.108, sz, 0.008, 0.012, 0.006, 0, FLAT));
    g.add(...put(doveParts('#2b2630'), sx - 0.036, 0.116, sz, 0.4, 1.1));
  } else if (kind === 'beans') {
    for (let k = 0; k < 3; k++) {
      const cx = -W * 0.3 + k * W * 0.3;
      const cz = -D * 0.16 + (k % 2) * 0.016;
      const h = 0.13 + (k % 2) * 0.02;
      for (let i = 0; i < 4; i++) {
        const a = i * RIGHT + 0.6 + k;
        g.add(stick(K.plank, [cx + Math.sin(a) * 0.03, Y, cz + Math.cos(a) * 0.03], [cx - Math.sin(a) * 0.004, h, cz - Math.cos(a) * 0.004], 0.004, FLAT));
      }
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const r = 0.03 * (1 - i / 17);
        pts.push([mm(cx + Math.sin(i * 0.95 + k) * r), mm(Y + 0.006 + i * (h - 0.03) / 14), mm(cz + Math.cos(i * 0.95 + k) * r)]);
      }
      g.add(P(bar(pts, 0.007, { sides: 4, seg: 22 }), k % 2 ? K.boxLight : K.boxPale));
      for (let i = 2; i < 14; i += 3) g.add(bloom([K.red, K.white, K.violet][k], pts[i][0] * 1.0, pts[i][1] + 0.006, pts[i][2] + 0.008, 0.006));
    }
    // a row of leeks in front, and the can
    for (let i = 0; i < 7; i++) {
      const x = -W * 0.4 + i * (W * 0.62 / 6);
      g.add(blk(0.006, 0.014, 0.006, K.white, x, Y, D * 0.28, FLAT), P(spike(3), i % 2 ? '#6fb8a0' : '#5aa890', x, Y + 0.012, D * 0.28, { s: [0.008, 0.03 + (i % 3) * 0.006, 0.004], noCast: true }));
    }
    const cx = W * 0.38;
    g.add(cyl(0.014, 0.016, 0.026, 7, '#7fb9a8', cx, Y, D * 0.24), stick('#7fb9a8', [cx - 0.012, Y + 0.012, D * 0.24], [cx - 0.034, Y + 0.03, D * 0.24], 0.005, FLAT));
    g.add(P(G.tor(0.012, 0.002, 3, 8, Math.PI), '#6aa594', cx + 0.004, Y + 0.026, D * 0.24, FLAT));
  } else if (kind === 'lettuce') {
    for (let i = 0; i < 6; i++) {
      const x = -W * 0.4 + i * (W * 0.8 / 5);
      const r = 0.014 + (i % 3) * 0.002;
      g.add(lump(i % 2 ? '#9ad86a' : '#7cc85a', x, Y + 0.008, -D * 0.3, r, 0.009, r, 0));
      if (i === 1 || i === 4) {
        const bell = P(G.dome(1, 7, 3), mat('#dff4ff', { transparent: true, opacity: 0.5 }), x, Y, -D * 0.3, { s: [0.022, 0.03, 0.022], noCast: true });
        g.add(bell, ball(0.004, K.glass, x, Y + 0.032, -D * 0.3, FLAT, 4, 3));
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = -W * 0.42 + i * (W * 0.84 / 8);
      g.add(P(spike(3), '#58b24a', x, Y + 0.004, 0, { s: [0.008, 0.022 + (i % 2) * 0.008, 0.008], noCast: true }), cyl(0.005, 0.004, 0.006, 5, K.orange, x, Y, 0, FLAT));
    }
    for (let i = 0; i < 8; i++) {
      const x = -W * 0.4 + i * (W * 0.6 / 7);
      g.add(ball(0.006, i % 3 ? '#e4486a' : K.white, x, Y + 0.004, D * 0.3, FLAT, 5, 3), bloom('#7cc85a', x, Y + 0.014, D * 0.3, 0.006, 0.7));
    }
    g.add(stick(K.plank, [W * 0.4, Y, D * 0.2], [W * 0.41, 0.1, D * 0.18], 0.005), box(0.02, 0.026, 0.003, K.iron, W * 0.4, Y + 0.012, D * 0.2, FLAT), box(0.018, 0.004, 0.004, K.plankDark, W * 0.41, 0.1, D * 0.18, FLAT));
    g.add(cyl(0.02, 0.016, 0.018, 7, K.plank, W * 0.34, Y, D * 0.36));
    for (let i = 0; i < 3; i++) g.add(P(G.cone(0.005, 0.022, 5), K.orange, W * 0.34 - 0.008 + i * 0.008, Y + 0.022, D * 0.36, { r: [0.4, 0, 1.2 - i * 0.3], noCast: true }));
  } else {
    const tints = ['#8fd0a0', '#7cc85a', '#a0609a'];
    for (let r = 0; r < 3; r++) {
      const z = -D * 0.3 + r * D * 0.3;
      const count = 5 - (r % 2);
      for (let i = 0; i < count; i++) {
        if (r === 1 && i === 2) continue;
        const x = -W * 0.38 + (i + (r % 2) * 0.5) * (W * 0.76 / 4);
        const k = between(q, 0.85, 1.15);
        g.add(lump(tints[r], x, Y + 0.012 * k, z, 0.016 * k, 0.012 * k, 0.016 * k, 0));
        g.add(P(G.cyl(0.022 * k, 0.014 * k, 0.006, 6), r === 2 ? '#8a4f86' : '#6fb86a', x, Y + 0.005, z, { r: [0, q() * 3, 0], noCast: true }));
      }
    }
    // the rabbit, where a cabbage used to be
    g.add(...put(rabbitParts(), -W * 0.38 + 2.5 * (W * 0.76 / 4), Y, 0, 0.5 + n));
    g.add(lump('#7cc85a', -W * 0.38 + 2.5 * (W * 0.76 / 4) + 0.022, Y + 0.006, 0.012, 0.008, 0.005, 0.008, 0, FLAT));
  }
  return g;
}

/**
 * A vine pergola, `length` long along x: stone pillars in pairs, beams over them, the vine
 * running along the top with bunches hanging through; under it a bench, a basket, and a girl on
 * a stool cutting a bunch.
 */
export function vbVinePergola({ length = 0.5 } = {}) {
  const g = group();
  const L = Number(length) || 0.5;
  const bays = Math.max(2, Math.round(L / 0.16));
  const H = 0.17;
  for (let i = 0; i <= bays; i++) {
    const x = -L / 2 + (i / bays) * L;
    for (const s of [-1, 1]) {
      g.add(cyl(0.012, 0.015, H, 6, i % 2 ? K.rough : K.stoneLight, x, 0, s * 0.07), blk(0.034, 0.008, 0.034, K.roughDark, x, 0, s * 0.07), blk(0.03, 0.006, 0.03, K.roughDark, x, H, s * 0.07, FLAT));
    }
    g.add(box(0.012, 0.012, 0.2, K.timber, x, H + 0.018, 0));
  }
  for (const s of [-1, 1]) g.add(box(L + 0.06, 0.012, 0.014, K.timberDark, 0, H + 0.008, s * 0.07));
  for (let i = 0; i < bays * 2; i++) g.add(box(0.006, 0.006, 0.19, K.plank, -L / 2 + ((i + 0.5) / (bays * 2)) * L, H + 0.026, 0, FLAT));
  // the vine: an old trunk up one pillar, leaves along the top, bunches hanging
  g.add(P(bar([[-L / 2 + 0.02, 0, 0.09], [-L / 2 + 0.006, 0.07, 0.084], [-L / 2 + 0.026, 0.13, 0.08], [-L / 2 + 0.01, H + 0.02, 0.06]], 0.006, { sides: 4, seg: 10 }), K.timberDark));
  const q = rng(Math.round(L * 100));
  const leaves = Math.round(L / 0.045);
  for (let i = 0; i < leaves; i++) {
    const x = -L / 2 + ((i + 0.5) / leaves) * L + (q() - 0.5) * 0.02;
    const z = (q() - 0.5) * 0.15;
    const r = between(q, 0.02, 0.034);
    g.add(lump([K.boxLight, K.boxPale, K.box, '#9ad86a'][i % 4], x, H + 0.036 + q() * 0.008, z, r, 0.009, r * 0.9, 0, i % 3 ? FLAT : null));
    if (i % 3 === 1) g.add(P(G.cone(0.009, 0.026, 5), i % 2 ? K.violet : '#7a4fb0', x, H - 0.006, z * 0.7, { r: [Math.PI, 0, 0], noCast: true }));
    if (i % 5 === 0) g.add(P(G.cone(0.008, 0.022, 5), '#c8e07a', x + 0.02, H - 0.004, -z * 0.6, { r: [Math.PI, 0, 0], noCast: true }));
  }
  // the bench and the basket
  g.add(box(0.11, 0.006, 0.03, K.plank, L * 0.2, 0.034, -0.02));
  for (const s of [-1, 1]) g.add(blk(0.006, 0.032, 0.026, K.plankDark, L * 0.2 + s * 0.044, 0, -0.02));
  g.add(cyl(0.022, 0.016, 0.02, 7, K.plank, L * 0.2 - 0.02, 0.037, -0.02), lump('#7a4fb0', L * 0.2 - 0.02, 0.058, -0.02, 0.016, 0.008, 0.016, 0, FLAT));
  // the girl on her stool
  const gx = -L * 0.16;
  g.add(blk(0.04, 0.034, 0.03, K.plankDark, gx, 0, 0.01), box(0.046, 0.005, 0.036, K.plank, gx, 0.036, 0.01, FLAT));
  g.add(...put(folk('#e88a70', { head: SKIN[0], skirt: '#f2b8a8', hat: K.white, hands: [[-0.016, 0.146, 0.01], [0.02, 0.15, 0.006]] }), gx, 0.038, 0.01, 0.4, 0.74));
  g.add(P(G.cone(0.008, 0.022, 5), K.violet, gx + 0.012, H - 0.014, 0.012, { r: [Math.PI, 0, 0], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- fences and the little bridge

/** A split-rail fence from a to b ([x, z] each): posts of uneven height, two rails, and with `slip` one rail fallen at one end. */
function fenceParts(a, b, { slip = -1, c = K.plank } = {}) {
  const p = [];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / 0.1));
  const at = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  for (let i = 0; i <= n; i++) {
    const [x, z] = at(i / n);
    p.push(blk(0.009, 0.056 + dice(i + len * 31) * 0.014, 0.009, K.plankDark, x, 0, z));
  }
  for (let i = 0; i < n; i++) {
    const [x0, z0] = at(i / n);
    const [x1, z1] = at((i + 1) / n);
    p.push(stick(c, [x0, 0.046, z0], [x1, 0.046, z1], 0.006, FLAT));
    p.push(stick(c, [x0, 0.024, z0], [x1, i === slip ? 0.004 : 0.024, z1], 0.006, FLAT));
  }
  return p;
}

/**
 * A run of split-rail fence through `points` ([x, z] each, about where the prop is put), for
 * meadows and yards. `slip` names a span whose lower rail has dropped.
 */
export function vbFence({ points = [[-0.3, 0], [0.3, 0]], slip = 1 } = {}) {
  const g = group();
  let k = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const spans = Math.max(1, Math.round(Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]) / 0.1));
    g.add(...fenceParts(points[i], points[i + 1], { slip: slip - k }));
    k += spans;
  }
  return g;
}

const BRIDGE_HALF = 0.17;
const BRIDGE_RISE = 0.052;
/** How high the deck of the little bridge is, x from its middle. */
const deckY = (x) => BRIDGE_RISE * Math.max(0, 1 - (x / BRIDGE_HALF) ** 2);

/** The little stone bridge: one arch, a humped deck 0.34 long along x and 0.11 wide, low parapets; its footings go down into the stream. */
function bridgeParts() {
  const p = [];
  const xs = [-0.17, -0.125, -0.08, -0.04, 0, 0.04, 0.08, 0.125, 0.17];
  const outline = [[-0.2, -0.11], [0.2, -0.11], [0.2, 0], ...xs.slice().reverse().map((x) => [x, mm(deckY(x))]), [-0.2, 0]];
  p.push(P(holedPoly(outline, [[0, -0.11, 0.17, 0.035, 1]], 0.11, 6), K.rough, 0, 0, -0.055));
  // the ring of the arch, picked out, and a keystone
  for (const z of [-0.0555, 0.0555]) {
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI;
      p.push(P(G.box(0.022, 0.012, 0.004), i % 2 ? K.roughDark : K.plasterShade, Math.cos(a) * 0.092, -0.075 + Math.sin(a) * 0.092, z, { r: [0, 0, a + RIGHT], noCast: true }));
    }
  }
  // the parapets follow the hump; cobbles on the deck
  for (const s of [-1, 1]) {
    for (let i = 0; i < xs.length - 1; i++) {
      p.push(stick(i % 2 ? K.rough : K.roughDark, [xs[i], deckY(xs[i]) + 0.012, s * 0.05], [xs[i + 1], deckY(xs[i + 1]) + 0.012, s * 0.05], 0.011));
    }
    for (const x of [-0.185, 0.185]) p.push(blk(0.02, 0.034, 0.02, K.roughDark, x, 0, s * 0.05), ball(0.008, K.rough, x, 0.04, s * 0.05, FLAT, 5, 3));
  }
  p.push(lump(K.moss, -0.1, deckY(-0.1) + 0.02, 0.052, 0.022, 0.006, 0.008, 0, FLAT), lump(K.moss, 0.06, -0.03, 0.057, 0.02, 0.016, 0.004, 0, FLAT));
  return p;
}

/** The little stone bridge on its own (the sheep's scene brings its own). */
export function vbRusticBridge() {
  const g = group();
  g.add(...bridgeParts());
  return g;
}

// ---------------------------------------------------------------- on the pond

/**
 * A fishing punt moored to its pole: a man sitting on a box with a rod, his float bobbing (now
 * and then it goes under), a pail with a tail sticking out of it, and a kingfisher on the top of
 * the pole. For water.
 */
export function vbPunt() {
  const g = group();
  g.add(P(loft([[0.13, 0.04, 0], [0.19, 0.056, 0.024]]), K.plank, 0, -0.004, 0));
  g.add(box(0.17, 0.003, 0.044, K.plankDark, 0, 0.021, 0, FLAT));
  for (const x of [-0.05, 0.03]) g.add(box(0.008, 0.006, 0.05, K.plank, x, 0.023, 0, FLAT));
  g.add(blk(0.03, 0.022, 0.03, K.shutterBlue, -0.02, 0.022, 0));
  g.add(...put(folk('#6f9c86', { head: SKIN[1], hat: K.thatchShade, brim: K.thatchShade, hands: [[-0.018, 0.08, 0.04], [0.02, 0.076, 0.04]] }), -0.02, 0.034, 0, 0, 0.74));
  const tip = [0.0, 0.11, 0.17];
  g.add(stick(K.plankDark, [-0.02, 0.09, 0.03], tip, 0.004, FLAT));
  g.add(cyl(0.012, 0.01, 0.018, 6, K.iron, 0.05, 0.022, -0.006), box(0.004, 0.012, 0.01, '#f47a3a', 0.05, 0.044, -0.006, { r: [0.3, 0, 0], noCast: true }));
  // the pole it is tied to, and the kingfisher
  g.add(cyl(0.004, 0.005, 0.2, 5, K.timberDark, -0.108, -0.01, 0.02), stick(K.plasterShade, [-0.108, 0.03, 0.02], [-0.09, 0.022, 0.012], 0.003, FLAT));
  g.add(egg('#2f8fd0', -0.108, 0.2, 0.02, 0.009, 0.008, 0.007, null, 5, 4), ball(0.006, '#2f8fd0', -0.1, 0.208, 0.02, FLAT, 5, 3), egg(K.orange, -0.104, 0.197, 0.02, 0.006, 0.005, 0.0072, FLAT, 5, 3));
  g.add(P(G.cone(0.002, 0.012, 3), K.dark, -0.09, 0.208, 0.02, { r: [0, 0, -RIGHT], noCast: true }));
  const line = live(stick(K.white, [0, 0, 0], [0, -0.1, 0], 0.002, FLAT));
  line.position.set(tip[0], tip[1] - 0.05, tip[2]);
  const float = live(group(tip[0], 0.004, tip[2], cyl(0.005, 0.005, 0.008, 5, K.red, 0, 0, 0, FLAT), cyl(0.004, 0.004, 0.006, 5, K.white, 0, 0.008, 0, FLAT)));
  const ring = ghost(live(P(G.tor(1, 0.06, 3, 12), K.waterPale, tip[0], 0.002, tip[2], { r: [RIGHT, 0, 0], noCast: true })));
  ring.receiveShadow = false;
  g.add(line, float, ring);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3;
    const bite = hump(t % 7, 5.2, 6.1);
    float.position.y = 0.003 + Math.sin(t * 2.2) * 0.002 - bite * 0.012;
    const u = (t % 7) > 5.2 ? clamp01(((t % 7) - 5.2) / 1.6) : 0;
    ring.visible = u > 0 && u < 1;
    const r = 0.008 + u * 0.03;
    ring.scale.set(r, r, 0.02);
  };
  g.userData.tick(STILL, 0);
  return g;
}
vbPunt.level = 'water';

/**
 * Carp rising: `n` fish, red, white and gold, each coming up in its turn to break the surface
 * and roll under again, a ring spreading where it was; and three lily pads, one in flower, one
 * with a frog on it. For water.
 */
export function vbCarp({ n = 3, seed = 0 } = {}) {
  const g = group();
  const q = rng(whole(seed) * 23 + 4);
  const count = Math.max(1, Math.min(5, whole(n)));
  const TINTS = ['#f47a3a', K.white, '#ffcb47', '#e4483c', '#f6b08a'];
  const fish = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + q() * 0.8;
    const r = 0.05 + q() * 0.05;
    const c = TINTS[(i + whole(seed)) % TINTS.length];
    const f = ghost(fuse(`vb|carp|${c}|${i % 2}`, () => [
      egg(c, 0, 0, 0, 0.026, 0.011, 0.01, null, 7, 4),
      P(G.cone(0.01, 0.018, 4), c, -0.034, 0, 0, { r: [0, 0, RIGHT], s: [1, 1, 0.3] }),
      box(0.012, 0.008, 0.002, i % 2 ? K.orange : c, 0.002, 0.012, 0, { r: [0, 0, -0.3], noCast: true }),
      ...(i % 2 ? [egg(K.white, 0.008, 0.004, 0, 0.01, 0.008, 0.0104, FLAT, 5, 3)] : []),
    ]));
    f.rotation.order = 'YXZ';
    const ring = ghost(live(P(G.tor(1, 0.06, 3, 12), K.waterPale, 0, 0.002, 0, { r: [RIGHT, 0, 0], noCast: true })));
    ring.receiveShadow = false;
    g.add(f, ring);
    fish.push({ f, ring, x: Math.sin(a) * r, z: Math.cos(a) * r, turn: a + 1.3, i });
  }
  // lily pads
  [[0.1, 0.06, 0.03, 0], [-0.09, 0.08, 0.024, 1], [0.03, -0.12, 0.027, 2]].forEach(([x, z, r, k]) => {
    g.add(P(G.cyl(r, r, 0.003, 7, TAU - 0.9), k % 2 ? '#58b24a' : '#7ccf5c', x, 0.002, z, { r: [0, k * 2.1, 0], noCast: true }));
    if (k === 0) g.add(bloom(K.white, x, 0.01, z, 0.011, 0.7), bloom(K.yellow, x, 0.014, z, 0.005));
    if (k === 2) g.add(...put(frogParts('#58b24a'), x, 0.004, z, 2.2, 0.9));
    if (k === 1) g.add(bloom(K.pink, x + 0.004, 0.009, z, 0.008, 0.9));
  });
  const EVERY = 2.3;
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 4;
    for (const { f, ring, x, z, turn, i } of fish) {
      const u = ((t - i * EVERY) % (count * EVERY) + count * EVERY) % (count * EVERY);
      const up = hump(u, 0, 1.5);
      f.position.set(x + Math.sin(turn) * (u - 0.75) * 0.03, -0.034 + up * 0.036, z + Math.cos(turn) * (u - 0.75) * 0.03);
      f.rotation.set(0, turn - RIGHT, (0.75 - Math.min(1.5, u)) * 0.9);
      f.visible = u < 1.6;
      const k = clamp01((u - 0.5) / 1.6);
      ring.visible = k > 0 && k < 1;
      ring.position.set(x, 0.002, z);
      const rr = 0.012 + k * 0.045;
      ring.scale.set(rr, rr, 0.02);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}
vbCarp.level = 'water';

// ---------------------------------------------------------------- beasts and people about the hamlet

/**
 * A cow in the meadow. seed 0 stands with her head up, a wagtail on her back; 1 grazes among the
 * buttercups; 2 lies chewing, the milking stool and the pail beside her. Her tail swishes.
 */
export function vbCow({ seed = 0 } = {}) {
  const g = group();
  const n = ((whole(seed) % 3) + 3) % 3;
  const [coat, patch] = [['#fff6e6', '#a8603a'], ['#b9703f', '#fff6e6'], ['#fff6e6', '#3d2b35']][n];
  g.add(...cowParts(coat, patch, n));
  const by = n === 2 ? 0.034 : 0.07;
  const tail = live(group(-0.056, by + 0.02, 0, stick(patch, [0, 0, 0], [-0.006, -0.046, 0], 0.005, FLAT), lump(patch, -0.006, -0.05, 0, 0.006, 0.009, 0.006, 0, FLAT)));
  g.add(tail);
  if (n === 0) {
    g.add(egg(K.white, -0.01, 0.103, 0.004, 0.009, 0.007, 0.006, FLAT, 5, 3), ball(0.005, K.dark, -0.002, 0.11, 0.004, FLAT, 4, 3), stick(K.dark, [-0.016, 0.104, 0.004], [-0.03, 0.11, 0.004], 0.003, FLAT));
    g.add(P(spike(3), K.boxPale, 0.11, 0, 0.03, { s: [0.006, 0.02, 0.006], noCast: true }));
  } else if (n === 1) {
    [[0.12, 0.02, K.yellow], [0.1, -0.03, K.yellow], [0.14, -0.01, K.white], [0.06, 0.05, K.yellow], [-0.02, -0.06, K.white]].forEach(([x, z, c]) => g.add(stick(K.boxPale, [x, 0, z], [x, 0.014, z], 0.003, FLAT), bloom(c, x, 0.018, z, 0.006)));
  } else {
    g.add(cyl(0.016, 0.014, 0.024, 7, K.plank, 0.02, 0, 0.08), cyl(0.0145, 0.0145, 0.003, 7, K.white, 0.02, 0.022, 0.08, FLAT), P(G.tor(0.013, 0.002, 3, 8, Math.PI), K.iron, 0.02, 0.024, 0.08, FLAT));
    g.add(cyl(0.018, 0.018, 0.005, 7, K.plankDark, -0.04, 0.03, 0.085));
    for (let i = 0; i < 3; i++) g.add(stick(K.plankDark, [-0.04 + Math.sin(i * 2.1) * 0.014, 0, 0.085 + Math.cos(i * 2.1) * 0.014], [-0.04 + Math.sin(i * 2.1) * 0.008, 0.03, 0.085 + Math.cos(i * 2.1) * 0.008], 0.004, FLAT));
  }
  g.userData.tick = (env, ph = 0) => {
    tail.rotation.x = Math.sin(env.t * 2.4 + ph * 3 + n) * 0.5 * Math.max(0, Math.sin(env.t * 0.6 + n));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The poultry yard: a cock crowing on an upturned tub, three hens of different feather pecking
 * at the grain somebody has thrown down, chicks, a basket on its side.
 */
export function vbHens({ seed = 0 } = {}) {
  const g = group();
  const n = whole(seed);
  g.add(cyl(0.024, 0.028, 0.034, 8, K.plank, -0.06, 0, -0.03), cyl(0.0285, 0.0285, 0.004, 8, K.iron, -0.06, 0.008, -0.03, FLAT));
  const cock = fuse('vb|cock', () => henParts('#b5482f', true));
  cock.position.set(-0.06, 0.034, -0.03);
  cock.rotation.y = 0.5;
  g.add(cock);
  const COATS = ['#c9794a', '#fffaf0', '#3d2b35', '#d9b27a'];
  const hens = [[0.02, 0.01, 2.6], [0.07, -0.04, -2.2], [-0.01, 0.07, 1.0]].map(([x, z, ry], i) => {
    const coat = COATS[(i + n) % COATS.length];
    const h = fuse(`vb|hen|${coat}`, () => henParts(coat));
    h.position.set(x, 0, z);
    h.rotation.y = ry;
    g.add(h);
    return h;
  });
  for (let i = 0; i < 9; i++) g.add(box(0.004, 0.002, 0.004, K.gold, 0.03 + Math.sin(i * 2.4) * 0.03, 0.001, 0.02 + Math.cos(i * 1.7) * 0.03, FLAT));
  [[0.09, 0.03], [0.1, 0.05], [0.075, 0.06]].forEach(([x, z], i) => g.add(ball(0.007, K.yellow, x, 0.008, z, FLAT, 5, 3), ball(0.004, K.yellow, x + (i % 2 ? 0.005 : -0.005), 0.016, z + 0.003, FLAT, 4, 3)));
  g.add(P(G.cyl(0.022, 0.016, 0.03, 7), K.plankDark, -0.04, 0.02, 0.07, { r: [RIGHT, 0, 0.5] }), lump(K.straw, -0.03, 0.006, 0.05, 0.014, 0.004, 0.01, 0, FLAT));
  g.userData.tick = (env, ph = 0) => {
    hens.forEach((h, i) => {
      h.rotation.z = -Math.max(0, Math.sin(env.t * (5 + i) + ph * 3 + i * 2)) * 0.5;
    });
    const crow = hump((env.t + ph * 5) % 6, 4.2, 5.4);
    cock.rotation.z = crow * 0.4;
    cock.position.y = 0.034 + crow * 0.006;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** The milkmaid coming from the cows with her yoke and two pails, which swing; the cat comes after the milk. */
export function vbMilkmaid() {
  const g = group();
  g.add(...folk('#4f8fd0', { head: SKIN[0], hat: K.white, skirt: '#e4483c', hands: [[-0.05, 0.1, 0.006], [0.05, 0.1, 0.006]] }));
  g.add(P(G.box(0.03, 0.04, 0.004), K.white, 0, 0.036, 0.034, { r: [-0.28, 0, 0], noCast: true }));
  g.add(P(bar([[-0.08, 0.1, 0], [-0.04, 0.108, 0], [0, 0.1, -0.012], [0.04, 0.108, 0], [0.08, 0.1, 0]], 0.005, { sides: 4, seg: 10 }), K.plank, 0, 0, 0));
  const pails = [-1, 1].map((s) => {
    const p = live(group(s * 0.078, 0.1, 0,
      stick(K.plasterShade, [0, 0, 0], [0, -0.05, 0], 0.003, FLAT),
      cyl(0.015, 0.012, 0.024, 7, K.plank, 0, -0.074, 0), cyl(0.0155, 0.0155, 0.003, 7, K.iron, 0, -0.058, 0, FLAT), cyl(0.013, 0.013, 0.002, 7, K.white, 0, -0.051, 0, FLAT)));
    p.userData.s = s;
    g.add(p);
    return p;
  });
  const cat = fuse('vb|milkcat', () => [...catParts('#f0a85a', '#fffaf0'), stick('#f0a85a', [-0.012, 0.01, 0], [-0.024, 0.04, 0], 0.005, FLAT)]);
  cat.position.set(-0.03, 0, -0.09);
  cat.rotation.y = -RIGHT + 0.3;
  g.add(cat);
  // a drop or two she has spilt
  g.add(cyl(0.008, 0.008, 0.002, 6, K.white, 0.06, 0, -0.05, FLAT), cyl(0.005, 0.005, 0.002, 6, K.white, 0.085, 0, -0.1, FLAT));
  g.userData.tick = (env, ph = 0) => {
    for (const p of pails) p.rotation.x = Math.sin(env.t * 2.2 + ph * 3 + p.userData.s) * 0.16;
    cat.position.y = Math.abs(Math.sin(env.t * 2.2 + ph)) * 0.004;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The shepherd's dog: a black-and-white collie, nose toward +x like `dogParts`, about 0.17 long:
 * white ruff, blaze and socks, ears pricked, the tail low with its white tip.
 */
function collieParts() {
  const B = '#2b2630';
  const Wt = K.white;
  const p = [
    egg(B, 0, 0.058, 0, 0.052, 0.025, 0.022, null, 7, 5),
    egg(Wt, 0.038, 0.06, 0, 0.022, 0.026, 0.024, null, 6, 4),
    egg(Wt, -0.01, 0.04, 0, 0.03, 0.01, 0.016, FLAT, 6, 4),
    egg(B, 0.064, 0.086, 0, 0.022, 0.019, 0.018, null, 7, 5),
    P(G.cone(0.011, 0.03, 5), Wt, 0.088, 0.08, 0, { r: [0, 0, -RIGHT] }),
    ball(0.005, '#1d1a26', 0.104, 0.08, 0, FLAT, 5, 3),
    box(0.012, 0.004, 0.026, Wt, 0.07, 0.1, 0, FLAT),
    ...[-1, 1].map((sz) => P(G.cone(0.008, 0.024, 4), B, 0.058, 0.11, sz * 0.011, { r: [sz * 0.25, 0, 0.2] })),
    ...[-1, 1].map((sz) => ball(0.0032, '#fff3c4', 0.08, 0.092, sz * 0.012, FLAT, 4, 3)),
    stick(B, [-0.046, 0.06, 0], [-0.07, 0.036, 0], 0.012),
    stick(B, [-0.07, 0.036, 0], [-0.082, 0.024, 0], 0.01),
    ball(0.008, Wt, -0.086, 0.02, 0, FLAT, 5, 3),
  ];
  for (const [x, z] of [[0.034, 0.012], [0.034, -0.012], [-0.032, 0.012], [-0.032, -0.012]]) {
    p.push(limb(B, [x, 0.05, z], [x, 0.016, z], 0.008, 0.006, 5), cyl(0.006, 0.0065, 0.017, 5, Wt, x, 0, z));
  }
  return p;
}

// ---------------------------------------------------------------- the scene of the hamlet: the sheep get out

// Where everybody goes, about the middle of the little bridge (x east, z south). Plain numbers,
// so that a tool can lift this block out and run it.
//<sheep-plan>
const SE_HUMP = [0.205, 0.17, 0.125, 0.08, 0.04, 0, -0.04, -0.08, -0.125, -0.17, -0.195].map((x) => [x, 0, deckY(x)]);
/** Where each sheep stands in the pen, and the cabbage it goes for. */
const SE_SPOTS = [[0.56, -0.26], [0.62, -0.4], [0.76, -0.3], [0.74, -0.47], [0.88, -0.38]];
const SE_STALLS = [-0.955, -0.835, -0.715, -0.595, -0.475];
const sePath = (i) => [SE_SPOTS[i], [0.48, -0.22], [0.415, -0.22], [0.315, -0.1], ...SE_HUMP, [-0.335, -0.06], [SE_STALLS[i] + 0.06, -0.1], [SE_STALLS[i], -0.11], [SE_STALLS[i], -0.14]];
const SE_V = 0.6;
const SE_VB = 0.65;
const seOut = (i) => 0.4 + 0.45 * i;
const seBack = (i) => 6.2 + 0.4 * (4 - i);
/** How far along its way out sheep i is at s (0 at home, `len` at the cabbages), and whether it is coming back. */
function seSheep(i, s, len) {
  if (s < seOut(i)) return { d: 0, back: false };
  if (s < seBack(i)) return { d: Math.min(len, SE_V * (s - seOut(i))), back: false };
  return { d: Math.max(0, len - SE_VB * (s - seBack(i))), back: true };
}
const SE_DOG_HOME = [0.7, -0.05];
const SE_DOG_OUT = [SE_DOG_HOME, [0.5, -0.04], [0.32, 0.03], ...SE_HUMP, [-1.075, 0], [-1.105, -0.13]];
const SE_DOG_BACK = [[-1.105, -0.13], [-0.9, -0.1], [-0.335, -0.06], ...SE_HUMP.slice().reverse(), [0.315, -0.1], [0.245, -0.2]];
const SE_DOG_T0 = 3.6;
const SE_DOG_T1 = 8.1;
const SE_DOG_V = 0.85;
const SE_GIRL_A = [0.565, -0.1];
const SE_GIRL_B = [0.41, 0.1];
const SE_GIRL_C = [0.375, -0.12];
const SE_GIRL_UP = 2.4;
const SE_GIRL_GO = 10.6;
const SE_SHUT = 11.4;
//</sheep-plan>

/**
 * The scene of the hamlet, and the things it happens among: the sheep pen (a fence, a gate, a
 * trough, a black lamb), the little stone bridge over the mill stream, five sheep in ribbons, the
 * shepherdess in her wide hat and her dog. It stands on the middle of the bridge; the pen is to
 * the east of it (x 0.42 to 0.97, z -0.55 to -0.15) and the cabbages a tile to the west.
 *
 * When the face is finished the first sheep noses the gate open and they go out one by one, over
 * the bridge and along the path to the kitchen garden, where each takes a place at the edge of
 * the cabbages. The shepherdess, dozing against the fence, wakes and runs to the bridge; the dog
 * goes over, round the far end of the row, and barks; the sheep turn for home one after another
 * from the near end, the dog behind the last; she shuts the gate after them. Then it is calm:
 * sheep grazing in the pen, the dog by the gate.
 */
export function vbSheepEscape({ start = 0.3 } = {}) {
  const g = group();
  g.add(...bridgeParts());
  // the pen
  const X0 = 0.415;
  const X1 = 0.965;
  const Z0 = -0.55;
  const Z1 = -0.15;
  g.add(...fenceParts([X0, Z0], [X1, Z0], { slip: 3 }), ...fenceParts([X1, Z0], [X1, Z1]), ...fenceParts([X1, Z1], [X0, Z1], { slip: 1 }), ...fenceParts([X0, Z0], [X0, -0.28]));
  g.add(blk(0.011, 0.07, 0.011, K.timberDark, X0, 0, -0.28), blk(0.011, 0.07, 0.011, K.timberDark, X0, 0, Z1));
  const gate = fuse('vb|se|gate', () => [
    stick(K.plank, [0, 0.05, 0.004], [0, 0.05, 0.114], 0.006), stick(K.plank, [0, 0.018, 0.004], [0, 0.018, 0.114], 0.006),
    stick(K.plankDark, [0, 0.016, 0.006], [0, 0.052, 0.112], 0.005),
    blk(0.007, 0.046, 0.007, K.plankDark, 0, 0.012, 0.008), blk(0.007, 0.046, 0.007, K.plankDark, 0, 0.012, 0.112),
  ]);
  gate.position.set(X0, 0, -0.28);
  g.add(gate);
  // a trough, a rack of hay, straw on the ground
  g.add(blk(0.1, 0.02, 0.03, K.plankDark, 0.88, 0, -0.51), box(0.09, 0.004, 0.022, wet(), 0.88, 0.019, -0.51, FLAT));
  for (const s of [-1, 1]) g.add(stick(K.plank, [0.6 + s * 0.03, 0, -0.53], [0.6 - s * 0.012, 0.06, -0.53], 0.005));
  g.add(lump(K.straw, 0.6, 0.05, -0.53, 0.036, 0.016, 0.012, 0), lump(K.straw, 0.7, 0.004, -0.2, 0.03, 0.004, 0.02, 0, FLAT), lump(K.thatch, 0.83, 0.004, -0.45, 0.026, 0.004, 0.03, 0, FLAT));
  const lamb = fuse('vb|se|lamb', () => put(sheepParts(K.red, 1, '#4b3a36'), 0, 0, 0, 0, 0.62));
  lamb.position.set(0.47, 0, -0.42);
  lamb.rotation.y = Math.PI - 0.2;
  g.add(lamb);
  // the flock
  const RIBBONS = [K.ribbonPink, K.ribbonBlue, K.yellow, K.red, K.violet];
  const flock = SE_SPOTS.map((spot, i) => {
    const f = fuse(`vb|se|sheep|${i}`, () => put(sheepParts(RIBBONS[i], i), 0, 0, 0, 0, 0.92 + (i % 3) * 0.06));
    g.add(f);
    const path = sePath(i);
    return { f, path, home: path.slice().reverse(), len: pathLength(path), i };
  });
  const girl = fuse('vb|se|girl', () => [
    ...folk('#bfe0f2', { head: SKIN[0], skirt: '#ffc2d6', sleeve: K.white, hands: [[-0.034, 0.09, 0.02], [0.024, 0.07, 0.024]] }),
    cyl(0.062, 0.066, 0.005, 10, K.straw, 0, 0.148, 0), cyl(0.022, 0.026, 0.018, 7, K.straw, 0, 0.15, 0), cyl(0.0265, 0.0265, 0.006, 7, K.ribbonPink, 0, 0.151, 0, FLAT),
    bloom(K.pink, 0.022, 0.158, 0.012, 0.007), lump('#f4f0ea', 0, 0.126, -0.012, 0.026, 0.024, 0.022, 0, FLAT),
    P(G.box(0.03, 0.036, 0.004), K.white, 0, 0.034, 0.036, { r: [-0.32, 0, 0], noCast: true }),
    stick(K.plank, [-0.036, 0, 0.022], [-0.036, 0.19, 0.022], 0.005),
    P(G.tor(0.012, 0.003, 4, 8, Math.PI), K.plank, -0.024, 0.19, 0.022, FLAT),
    bloom(K.ribbonBlue, -0.036, 0.16, 0.026, 0.007),
  ]);
  girl.rotation.order = 'YXZ';
  const dog = fuse('vb|se|dog', () => collieParts());
  g.add(girl, dog);
  span(g, [[-1.15, 0, -0.56], [0.98, 0.2, 0.14]]);
  const dogOut = pathLength(SE_DOG_OUT);
  const dogBack = pathLength(SE_DOG_BACK);
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const face = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
  g.userData.tick = (env, ph = 0) => {
    const since = sinceOf(env);
    const s = since < 0 ? -1 : since - start;
    const t = env.t;
    gate.rotation.y = -1.75 * (smooth((s - 0.15) / 0.35) - smooth((s - SE_SHUT) / 0.6));
    for (const { f, path, home, len, i } of flock) {
      const w = seSheep(i, s, len);
      if (w.back) {
        trot(f, home, len - w.d, w.d > 0 ? 0.014 : 0);
        f.rotation.y += Math.PI * (1 - smooth((s - seBack(i)) / 0.4));
      }
      else trot(f, path, w.d, w.d > 0 && w.d < len ? 0.014 : 0);
      if (w.d <= 0) f.rotation.z = -0.16 - 0.05 * Math.sin(t * 1.9 + i * 1.3 + ph);
      else if (w.d >= len) f.rotation.z = -0.22 - 0.07 * Math.sin(t * 7 + i);
    }
    lamb.position.y = s > 0.5 && s < SE_SHUT ? Math.abs(Math.sin(t * 6)) * 0.016 : 0;
    // the shepherdess
    if (s < SE_GIRL_UP) {
      girl.position.set(SE_GIRL_A[0], 0, SE_GIRL_A[1]);
      girl.rotation.set(-0.22 + Math.sin(t * 1.2 + ph) * 0.02, 0.2, 0);
    } else if (s < SE_GIRL_UP + 0.5) {
      girl.position.set(SE_GIRL_A[0], hump(s, SE_GIRL_UP, SE_GIRL_UP + 0.4) * 0.04, SE_GIRL_A[1]);
      girl.rotation.set(lerp(-0.22, 0, smooth((s - SE_GIRL_UP) / 0.2)), lerp(0.2, face(SE_GIRL_A, SE_GIRL_B), smooth((s - SE_GIRL_UP) / 0.5)), 0);
    } else if (s < SE_GIRL_GO) {
      const u = smooth((s - SE_GIRL_UP - 0.5) / 0.7);
      const run = u > 0 && u < 1;
      girl.position.set(lerp(SE_GIRL_A[0], SE_GIRL_B[0], u), run ? Math.abs(Math.sin(s * 16)) * 0.014 : 0, lerp(SE_GIRL_A[1], SE_GIRL_B[1], u));
      const wave = u >= 1 ? Math.sin(t * 7) * 0.12 : 0;
      girl.rotation.set(run ? 0.2 : 0, lerp(face(SE_GIRL_A, SE_GIRL_B), -2.0, smooth((s - SE_GIRL_UP - 1.2) / 0.4)), wave);
    } else {
      const u = smooth((s - SE_GIRL_GO) / 0.7);
      girl.position.set(lerp(SE_GIRL_B[0], SE_GIRL_C[0], u), u < 1 ? Math.abs(Math.sin(s * 12)) * 0.008 : 0, lerp(SE_GIRL_B[1], SE_GIRL_C[1], u));
      girl.rotation.set(0, lerp(-2.0, -3.4, u) + smooth((s - SE_SHUT - 1) / 0.8) * 2.7, 0);
    }
    // the dog
    if (s < SE_DOG_T0) {
      trot(dog, SE_DOG_OUT, 0, 0);
      dog.rotation.z = 0;
      dog.position.y = s > SE_GIRL_UP ? Math.abs(Math.sin(t * 12)) * 0.01 : 0;
    } else if (s < SE_DOG_T1) {
      const d = Math.min(dogOut, SE_DOG_V * (s - SE_DOG_T0));
      trot(dog, SE_DOG_OUT, d, d < dogOut ? 0.016 : 0);
      if (d >= dogOut) {
        dog.rotation.set(0, face(SE_DOG_OUT[SE_DOG_OUT.length - 1], [SE_STALLS[0], -0.14]) - RIGHT, 0.1);
        dog.position.y = Math.abs(Math.sin(t * 13)) * 0.014;
      }
    } else {
      const d = Math.min(dogBack, SE_VB * (s - SE_DOG_T1));
      trot(dog, SE_DOG_BACK, d, d < dogBack ? 0.014 : 0);
      if (d >= dogBack) {
        dog.rotation.set(0, -0.3, 0);
        dog.position.y = 0;
      }
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the ducks go in

//<duck-plan>
/** The ducks' way over the grass to the bank, about the place they jump from, and where they land. */
const DM_LAND = [[-0.54, 0.37], [-0.34, 0.27], [-0.16, 0.13], [0, 0]];
const DM_SPLASH = [0.17, -0.01];
const DM_WATER = -0.079;
/** Their round on the pond: a long oval, joined from the splash. */
const DM_LOOP = Array.from({ length: 25 }, (_, i) => {
  const a = Math.PI + (i / 24) * Math.PI * 2;
  return [0.48 + Math.cos(a) * 0.29, -0.05 - Math.sin(a) * 0.12];
});
const DM_GAP = 0.085;
const DM_LEAD = 0.2;
const DM_V = 0.26;
const DM_SWIM = 0.2;
const DM_HOP = 0.42;
const DM_N = 6;
/** When duck i reaches the edge, how long it dithers there, when it is afloat. */
const dmEdge = (i) => (DM_LEAD + DM_GAP * i) / DM_V;
const dmDither = (i) => (i === DM_N - 1 ? 1.3 : 0);
const dmAfloat = (i) => dmEdge(i) + dmDither(i) + DM_HOP;
//</duck-plan>

/**
 * A duck and her five ducklings. Until the face is finished they wait in a line on the grass;
 * then they march to the bank and plop into the pond one after another, the last and smallest
 * dithering on the edge before it dares, and after that they go round and round their end of the
 * pond in a line, the little one paddling hard until it has caught up. The prop stands where
 * they jump from, on the bank, the water 0.17 to the east of it.
 */
export function vbDuckMarch({ start = 0.6 } = {}) {
  const g = group();
  const landLen = pathLength(DM_LAND);
  const join = Math.hypot(DM_LOOP[0][0] - DM_SPLASH[0], DM_LOOP[0][1] - DM_SPLASH[1]);
  const loopLen = pathLength(DM_LOOP);
  const LOOK = [[K.white, 1], ['#ffe08a', 0.62], ['#ffd24d', 0.58], ['#ffe08a', 0.66], ['#f6e3a0', 0.6], ['#c9a05a', 0.5]];
  const ducks = LOOK.map(([c, k], i) => {
    const foot = fuse(`vb|dm|foot|${c}|${k}`, () => duckOnFoot(c, k));
    const swim = fuse(`vb|dm|swim|${c}|${k}`, () => duckParts(c, 0, 0, k));
    const drops = burst(`vb|dm|splash|${i}`, WATER_DROPS, 0.2);
    g.add(foot, swim, drops);
    return { foot, swim, drops, i, k };
  });
  // the trodden way down to the water, a feather, and the reeds they go in beside
  [[-0.1, 0.07], [-0.24, 0.2], [-0.42, 0.32]].forEach(([x, z], i) => g.add(cyl(0.02, 0.02, 0.002, 6, K.lawnDark, x, 0.001, z, FLAT), box(0.012, 0.002, 0.004, K.white, x + 0.03, 0.002, z + 0.02 * (i - 1), { r: [0, i, 0], noCast: true })));
  span(g, [[-0.6, 0, -0.2], [0.8, 0.12, 0.42]]);
  const here = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env, ph = 0) => {
    const since = sinceOf(env);
    const s = since < 0 ? -1 : since - start;
    const t = env.t;
    for (const { foot, swim, drops, i, k } of ducks) {
      const rest = landLen - DM_LEAD - DM_GAP * i;
      const tE = dmEdge(i);
      const tW = dmAfloat(i);
      const afloat = s >= tW;
      foot.visible = !afloat;
      swim.visible = afloat;
      if (s < tE) {
        // waiting, then marching
        const d = rest + Math.max(0, s) * DM_V;
        trot(foot, DM_LAND, d, s > 0 ? 0.008 * k : 0);
        if (s <= 0) foot.rotation.z = Math.sin(t * 2.3 + i * 1.9 + ph) * 0.1;
      } else if (s < tE + dmDither(i)) {
        // on the edge, not sure
        trot(foot, DM_LAND, landLen, 0);
        const u = (s - tE) / dmDither(i);
        foot.rotation.z = -0.25 * Math.sin(u * Math.PI * 3) ** 2;
        foot.rotation.y += Math.sin(u * 9) * 0.3;
      } else if (!afloat) {
        const u = (s - tE - dmDither(i)) / DM_HOP;
        foot.position.set(lerp(0, DM_SPLASH[0], u), lerp(0, DM_WATER, u * u) + Math.sin(u * Math.PI) * 0.05, lerp(0, DM_SPLASH[1], u));
        foot.rotation.set(0, Math.atan2(DM_SPLASH[0], DM_SPLASH[1]) - RIGHT, 0.5 - u * 1.1);
      } else {
        let d = DM_SWIM * (s - tW);
        if (dmDither(i)) d += DM_SWIM * dmDither(i) * (1 - Math.exp(-(s - tW) / 2.5));
        if (d < join) {
          const u = d / join;
          swim.position.set(lerp(DM_SPLASH[0], DM_LOOP[0][0], u), DM_WATER, lerp(DM_SPLASH[1], DM_LOOP[0][1], u));
          swim.rotation.set(0, Math.atan2(DM_LOOP[0][0] - DM_SPLASH[0], DM_LOOP[0][1] - DM_SPLASH[1]) - RIGHT, 0);
        } else {
          along(DM_LOOP, (d - join) % loopLen, here);
          swim.position.set(here.x, DM_WATER + Math.sin(t * 3 + i) * 0.002, here.z);
          swim.rotation.set(0, here.heading - RIGHT, Math.sin(t * 4 + i * 2) * 0.05);
        }
      }
      burstPose(drops, s < 0 ? 0 : (s - tW + 0.06) / 0.5, DM_SPLASH[0], DM_WATER + 0.01, DM_SPLASH[1], { size: 0.05 + k * 0.05, height: 0.05 + k * 0.03 });
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: farm and cottage things (the second round)

/** A cart horse, nose toward +x, about 0.19 long and 0.16 to the ears: feathered feet, a collar and blinkers. */
function horseParts(coat = '#9a5a34', mane = '#4a2e22') {
  const p = [
    egg(coat, 0, 0.088, 0, 0.068, 0.034, 0.03, null, 8, 5),
    egg(coat, -0.04, 0.094, 0, 0.034, 0.032, 0.032, null, 6, 4),
    limb(coat, [0.05, 0.1, 0], [0.078, 0.14, 0], 0.022, 0.016, 6),
    box(0.05, 0.024, 0.024, coat, 0.096, 0.136, 0, { r: [0, 0, -0.5] }),
    box(0.02, 0.018, 0.022, '#f1e6d2', 0.114, 0.122, 0, { r: [0, 0, -0.5], noCast: true }),
    box(0.012, 0.006, 0.026, K.white, 0.1, 0.148, 0, { r: [0, 0, -0.5], noCast: true }),
    ...[-1, 1].map((s) => P(G.cone(0.005, 0.016, 4), coat, 0.078, 0.16, s * 0.008, { r: [0, 0, 0.2] })),
    ...[-1, 1].map((s) => box(0.016, 0.012, 0.003, K.dark, 0.094, 0.144, s * 0.014, FLAT)),
    board(mane, [0.04, 0.108, 0], [0.074, 0.156, 0], 0.012, 0.008),
    // the collar and the hames, the harness over the back
    P(G.tor(0.02, 0.006, 4, 10), K.timberDark, 0.054, 0.112, 0, { r: [0, RIGHT, -0.6] }),
    ...[-1, 1].map((s) => P(G.cone(0.003, 0.016, 4), K.gold, 0.06, 0.134, s * 0.012, FLAT)),
    box(0.016, 0.004, 0.064, K.timberDark, -0.006, 0.12, 0, FLAT),
    ...[-1, 1].map((s) => stick(K.timberDark, [0.05, 0.1, s * 0.03], [-0.04, 0.09, s * 0.031], 0.004, FLAT)),
    // a red ribbon where the tail begins
    box(0.006, 0.006, 0.014, K.red, -0.07, 0.1, 0, FLAT),
  ];
  for (const [x, z] of [[0.04, 0.016], [0.04, -0.016], [-0.044, 0.016], [-0.044, -0.016]]) {
    p.push(limb(coat, [x, 0.07, z], [x, 0.016, z], 0.01, 0.008, 5));
    p.push(cyl(0.012, 0.014, 0.018, 6, '#f6eee0', x, 0, z), cyl(0.012, 0.012, 0.003, 6, K.dark, x, 0, z, FLAT));
  }
  return p;
}

/**
 * The haywain at work in the pasture: a four-wheeled wagon along x, its ladders at either end,
 * the hay piled on its back half and the front still bare; the farmer up on the load treading it,
 * his boy forking up another tuft from the windrow beside the wheels, the horse in the shafts
 * swishing its tail. About 0.42 long; the horse toward +x.
 */
export function vbHayWain() {
  const g = group();
  const BY = 0.062;
  for (const [x, r] of [[-0.1, 0.044], [0.07, 0.034]]) {
    for (const s of [-1, 1]) g.add(...cartWheel(r, x, r, s * 0.058));
    g.add(stick(K.iron, [x, r, -0.066], [x, r, 0.066], 0.006, FLAT));
  }
  // the bed, its sides of rails and the ladders at the ends
  g.add(blk(0.26, 0.01, 0.1, K.plank, -0.015, BY, 0));
  for (const s of [-1, 1]) {
    g.add(stick(K.plankDark, [-0.145, BY + 0.03, s * 0.052], [0.115, BY + 0.03, s * 0.052], 0.006));
    for (let i = 0; i < 6; i++) g.add(stick(K.plankDark, [-0.14 + i * 0.05, BY, s * 0.052], [-0.14 + i * 0.05, BY + 0.032, s * 0.052], 0.004, FLAT));
  }
  for (const [x, lean] of [[-0.15, -1], [0.12, 1]]) {
    for (const s of [-1, 1]) g.add(stick(K.plank, [x, BY, s * 0.044], [x + lean * 0.03, BY + 0.11, s * 0.054], 0.005));
    for (let i = 1; i < 4; i++) g.add(stick(K.plank, [x + lean * 0.0075 * i, BY + i * 0.027, -0.048], [x + lean * 0.0075 * i, BY + i * 0.027, 0.048], 0.004, FLAT));
  }
  // the load: a hump on the back half, wisps hanging over the rails
  g.add(P(loft([[0.15, 0.12, 0, -0.07], [0.17, 0.13, 0.03, -0.07], [0.14, 0.11, 0.07, -0.075], [0.08, 0.07, 0.1, -0.08]]), K.straw, 0, BY + 0.008, 0));
  [[-0.12, 0.062], [-0.03, -0.064], [-0.1, -0.064], [0.0, 0.06]].forEach(([x, z], i) => g.add(lump(i % 2 ? K.thatch : K.straw, x, BY + 0.03, z, 0.018, 0.014, 0.008, 0, FLAT)));
  g.add(lump(K.straw, 0.06, BY + 0.016, 0.0, 0.03, 0.01, 0.03, 0, FLAT));
  // the shafts out to the horse
  for (const s of [-1, 1]) g.add(stick(K.plankDark, [0.1, BY - 0.004, s * 0.034], [0.27, 0.1, s * 0.034], 0.006));
  const horse = fuse('vb|wain|horse', () => horseParts());
  horse.position.set(0.25, 0, 0);
  g.add(horse);
  const tail = live(group(0.18, 0.1, 0, stick('#4a2e22', [0, 0, 0], [-0.012, -0.05, 0], 0.01, FLAT)));
  g.add(tail);
  // the windrow along the ground beside it
  for (let i = 0; i < 6; i++) g.add(lump(i % 2 ? K.straw : K.thatchShade, -0.16 + i * 0.06, 0.004, 0.11 + Math.sin(i * 1.7) * 0.01, 0.034, 0.012, 0.022, 0, FLAT));
  // the farmer on the load, treading it down
  const farmer = fuse('vb|wain|farmer', () => put(folk('#4f8fd0', { head: SKIN[1], hat: K.straw, brim: K.straw, sleeve: K.white, hands: [[-0.03, 0.07, 0.03], [0.03, 0.09, 0.02]] }), 0, 0, 0, 0, 0.9));
  farmer.position.set(-0.08, BY + 0.1, 0);
  g.add(farmer);
  // the boy with his fork and the tuft going up
  g.add(...put(folk('#e4483c', { head: SKIN[0], hat: '#5e3822', sleeve: '#fff3dc', hands: [[-0.02, 0.07, -0.03], [0.02, 0.09, -0.04]] }), -0.04, 0, 0.13, Math.PI, 0.78));
  const fork = live(group(-0.04, 0.05, 0.1, stick(K.plank, [0, 0, 0], [0, 0.11, -0.03], 0.004), ...[-1, 0, 1].map((s) => stick(K.iron, [s * 0.006, 0.11, -0.03], [s * 0.006, 0.13, -0.036], 0.002, FLAT)), lump(K.straw, 0, 0.14, -0.04, 0.02, 0.012, 0.016, 0, FLAT)));
  g.add(fork);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const u = (t * 0.5) % 1;
    fork.rotation.x = -0.5 * Math.sin(Math.min(1, u * 2.2) * Math.PI) ** 2;
    farmer.position.y = BY + 0.1 + Math.abs(Math.sin(t * 2.6)) * 0.008;
    farmer.rotation.y = Math.sin(t * 0.7) * 0.6;
    tail.rotation.x = Math.sin(t * 2.2) * 0.45 * Math.max(0, Math.sin(t * 0.5));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A haystack, thatched against the rain: seed 0 round with a ladder and a hen sitting on top,
 * 1 a long rick with its end cut square and a hay knife left in it, 2 small and half used, a
 * cat asleep in the hollow.
 */
export function vbHaystack({ seed = 0 } = {}) {
  const g = group();
  const n = ((whole(seed) % 3) + 3) % 3;
  if (n === 0) {
    g.add(P(turned([[0, 0], [0.08, 0], [0.095, 0.05], [0.09, 0.1], [0.07, 0.13], [0, 0.14]], 9), K.straw));
    g.add(P(turned([[0, 0], [0.076, 0], [0.04, 0.05], [0.006, 0.075], [0, 0.08]], 9), K.thatch, 0, 0.12, 0));
    g.add(stick(K.plankDark, [0, 0.19, 0], [0, 0.23, 0], 0.005), ball(0.008, K.thatchDark, 0, 0.232, 0, FLAT, 5, 3));
    g.add(...ladder([0.14, 0, 0.03], [0.075, 0.15, 0.02], 0.03, [0, 1]));
    g.add(...put(henParts('#fff6e6'), 0.045, 0.148, 0.03, 0.6, 0.9));
  } else if (n === 1) {
    g.add(P(loft([[0.24, 0.12, 0], [0.26, 0.13, 0.06], [0.24, 0.11, 0.1], [0.2, 0.03, 0.15]]), K.straw));
    g.add(P(loft([[0.25, 0.13, 0], [0.21, 0.01, 0.06]]), K.thatch, 0, 0.1, 0));
    g.add(blk(0.004, 0.09, 0.1, K.thatchShade, 0.122, 0.004, 0, FLAT));
    g.add(stick(K.iron, [0.11, 0.06, 0.01], [0.11, 0.1, 0.01], 0.006), stick(K.plank, [0.11, 0.1, 0.01], [0.13, 0.12, 0.01], 0.008));
    for (const s of [-1, 1]) g.add(stick(K.plankDark, [s * 0.08, 0.15, 0.07], [s * 0.1, 0, 0.09], 0.004, FLAT));
  } else {
    g.add(P(turned([[0, 0], [0.06, 0], [0.065, 0.05], [0.04, 0.08], [0, 0.088]], 8), K.straw));
    g.add(...put(catParts('#f19a3c', K.white), 0.07, 0, 0.05, 2.4, 0.9));
    g.add(lump(K.straw, -0.07, 0.004, 0.04, 0.03, 0.008, 0.02, 0, FLAT));
  }
  g.add(cyl(0.11, 0.12, 0.003, 9, K.straw, 0, 0, 0, FLAT));
  return g;
}

/**
 * A stone trough with a pump at one end: water brimming, a drip from the spout, a sparrow
 * bathing in it, a wooden pail on the ground and a puddle. About 0.18 long along x.
 */
export function vbTrough() {
  const g = group();
  g.add(cyl(0.05, 0.05, 0.002, 9, '#bca27c', 0.03, 0, 0.04, FLAT));
  g.add(blk(0.16, 0.035, 0.05, K.rough, 0, 0, 0));
  g.add(box(0.14, 0.003, 0.034, wet(), 0, 0.034, 0, FLAT));
  g.add(...[-1, 1].map((s) => blk(0.012, 0.004, 0.056, K.plasterShade, s * 0.074, 0.035, 0, FLAT)));
  // the pump: a post, the spout, the handle up
  g.add(blk(0.026, 0.11, 0.026, K.timberDark, 0.094, 0, 0), P(G.cone(0.02, 0.018, 4), K.timber, 0.094, 0.12, 0, { r: [0, RIGHT / 2, 0] }));
  g.add(stick(K.iron, [0.082, 0.08, 0], [0.06, 0.07, 0], 0.006), stick(K.iron, [0.1, 0.1, 0], [0.13, 0.13, 0], 0.004));
  const drip = live(ball(0.004, K.waterPale, 0.06, 0.05, 0, FLAT, 4, 3));
  g.add(drip);
  // a sparrow in the water, a pail
  const bird = live(group(-0.03, 0.034, 0, egg('#a8774e', 0, 0.008, 0, 0.01, 0.007, 0.007, FLAT, 5, 3), ball(0.006, '#7a5034', 0.009, 0.015, 0, FLAT, 4, 3)));
  g.add(bird);
  g.add(cyl(0.018, 0.015, 0.026, 7, K.plank, -0.03, 0, 0.06), cyl(0.016, 0.016, 0.002, 7, K.water, -0.03, 0.024, 0.06, FLAT), P(G.tor(0.016, 0.002, 3, 8, Math.PI), K.iron, -0.03, 0.026, 0.06, FLAT));
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t * 0.8 + ph) % 1;
    drip.position.y = 0.068 - u * 0.032;
    drip.visible = u < 0.95;
    const b = env.t * 2.2 + ph;
    bird.position.y = 0.032 + Math.abs(Math.sin(b * 3)) * 0.004;
    bird.rotation.z = Math.sin(b * 6) * 0.25 * Math.max(0, Math.sin(b * 0.7));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A five-barred field gate left open: two posts, the gate swung back on its hinge post (the
 * origin), the ground trodden bare in the gateway and a goose standing in it, neck out, hissing
 * at whoever comes. The gateway runs along x from the origin to x = 0.15.
 */
export function vbFieldGate({ open = 1.9 } = {}) {
  const g = group();
  g.add(P(polySlab([[-0.04, -0.07], [0.2, -0.07], [0.22, 0.07], [-0.03, 0.08]], 0, 0.003), '#c9a476', 0, 0, 0, FLAT));
  for (const x of [0, 0.15]) g.add(blk(0.018, 0.08, 0.018, K.timberDark, x, 0, 0), P(G.cone(0.012, 0.01, 4), K.timberDark, x, 0.085, 0, { r: [0, RIGHT / 2, 0] }));
  const L = 0.14;
  const leaf = group(0, 0, 0);
  for (let i = 0; i < 5; i++) leaf.add(stick(K.plank, [0.008, 0.012 + i * 0.012, 0], [L, 0.012 + i * 0.012, 0], 0.005, FLAT));
  leaf.add(stick(K.plankDark, [0.01, 0.06, 0], [0.01, 0.006, 0], 0.007), stick(K.plankDark, [L, 0.06, 0], [L, 0.006, 0], 0.007), stick(K.plank, [0.012, 0.008, 0], [L - 0.004, 0.06, 0], 0.005, FLAT));
  leaf.rotation.y = Number(open) || 0;
  g.add(leaf);
  // the goose
  const goose = group(0.085, 0, 0.0);
  goose.add(egg(K.white, 0, 0.034, 0, 0.032, 0.02, 0.02, null, 6, 4), box(0.02, 0.01, 0.026, K.woolShade, -0.024, 0.04, 0, { r: [0, 0, 0.5] }));
  goose.add(...[-1, 1].map((s) => box(0.004, 0.016, 0.004, K.orange, 0, 0.008, s * 0.008, FLAT)));
  const neck = live(group(0.024, 0.04, 0, stick(K.white, [0, 0, 0], [0.018, 0.034, 0], 0.009), ball(0.01, K.white, 0.02, 0.038, 0, null, 5, 4), P(G.cone(0.005, 0.016, 4), K.orange, 0.032, 0.036, 0, { r: [0, 0, -RIGHT], noCast: true })));
  goose.add(neck);
  goose.rotation.y = -2.4;
  g.add(goose);
  g.userData.tick = (env, ph = 0) => {
    const k = Math.max(0, Math.sin(env.t * 0.9 + ph));
    neck.rotation.z = -0.9 * k * k;
    neck.position.x = 0.024 + k * 0.008;
  };
  g.userData.tick(STILL, 0);
  return g;
}

const FRUIT = {
  apple: { leaf: '#5fae4a', leaf2: '#7cc455', fruit: '#e4483c' },
  pear: { leaf: '#4f9e52', leaf2: '#6db85c', fruit: '#d9c74a' },
  cherry: { leaf: '#3f8f4a', leaf2: '#5aa85a', fruit: '#c2185b' },
  plum: { leaf: '#3c8058', leaf2: '#4f9a66', fruit: '#7a3f9a' },
};

/**
 * A fruit tree of the orchard, about 0.22 high. kind: 'apple' (a wide round head), 'pear' (tall
 * and narrow), 'cherry' (spreading in flat tiers), 'plum' (an egg, leaning). `extra`: 'ladder'
 * (a ladder into the crown, a girl up it picking), 'basket' (a basket of fruit under it) or
 * none; whitewashed trunk and windfalls either way.
 */
export function vbOrchardTree({ kind = 'apple', seed = 0, extra = '' } = {}) {
  const g = group();
  const c = FRUIT[kind] || FRUIT.apple;
  const q = rng(whole(seed) * 17 + 3);
  const lean = between(q, -0.12, 0.12);
  const crown = [];
  let top = 0.2;
  g.add(limb(K.timber, [0, 0, 0], [lean * 0.3, 0.1, 0], 0.012, 0.009, 6), cyl(0.0125, 0.013, 0.04, 6, K.white, 0, 0, 0));
  if (kind === 'pear') {
    crown.push(egg(c.leaf, 0, 0.15, 0, 0.05, 0.08, 0.05, null, 7, 5), egg(c.leaf2, 0.014, 0.2, 0.01, 0.032, 0.04, 0.03, null, 6, 4));
    top = 0.24;
  } else if (kind === 'cherry') {
    crown.push(egg(c.leaf, 0, 0.12, 0, 0.09, 0.03, 0.08, null, 8, 4), egg(c.leaf2, 0.01, 0.16, 0.01, 0.065, 0.026, 0.06, null, 7, 4), egg(c.leaf, -0.01, 0.19, 0, 0.035, 0.02, 0.035, null, 6, 4));
  } else if (kind === 'plum') {
    crown.push(egg(c.leaf, 0, 0.15, 0, 0.06, 0.065, 0.055, null, 7, 5), egg(c.leaf2, -0.03, 0.12, 0.03, 0.035, 0.03, 0.03, null, 6, 4));
    top = 0.21;
  } else {
    crown.push(egg(c.leaf, 0, 0.14, 0, 0.08, 0.055, 0.075, null, 8, 5), egg(c.leaf2, 0.03, 0.17, -0.02, 0.045, 0.035, 0.04, null, 6, 4), egg(c.leaf2, -0.04, 0.13, 0.03, 0.035, 0.03, 0.03, null, 6, 4));
  }
  // fruit on the outside of the crown
  const R = kind === 'pear' ? 0.048 : kind === 'cherry' ? 0.078 : 0.068;
  for (let i = 0; i < 12; i++) {
    const a = between(q, 0, TAU);
    const y = between(q, 0.11, top - 0.05);
    crown.push(bloom(c.fruit, Math.sin(a) * R, y, Math.cos(a) * R, kind === 'cherry' ? 0.006 : 0.009, kind === 'pear' ? 1.5 : 1));
  }
  g.add(...put(crown, lean * 0.3, 0, 0, between(q, 0, TAU)));
  for (let i = 0; i < 4; i++) g.add(ball(0.006, c.fruit, between(q, -0.07, 0.07), 0.005, between(q, 0.02, 0.08), FLAT, 5, 3));
  if (extra === 'ladder') {
    g.add(...ladder([0.15, 0, 0.05], [0.07, 0.17, 0.02], 0.03, [0.35, 0.94]));
    g.add(...put(folk('#ffc2d6', { head: SKIN[2], hat: K.straw, brim: K.straw, sleeve: K.white, skirt: '#4f8fd0', hands: [[-0.02, 0.1, -0.03], [0.02, 0.13, -0.04]] }), 0.115, 0.07, 0.04, -1.9, 0.8));
    g.add(cyl(0.016, 0.012, 0.016, 7, K.plank, 0.17, 0, 0.1), P(G.tor(0.014, 0.002, 3, 8, Math.PI), K.plankDark, 0.17, 0.016, 0.1, FLAT));
  } else if (extra === 'basket') {
    g.add(cyl(0.026, 0.02, 0.026, 8, K.plank, 0.08, 0, 0.07), P(G.tor(0.022, 0.003, 3, 8, Math.PI), K.plankDark, 0.08, 0.026, 0.07, { r: [0, 0.4, 0] }));
    for (let i = 0; i < 6; i++) g.add(ball(0.008, c.fruit, 0.08 + Math.sin(i * 1.1) * 0.012, 0.028, 0.07 + Math.cos(i * 1.1) * 0.012, FLAT, 5, 3));
  }
  return g;
}

/**
 * A woodpile under its own little lean-to: logs stacked end-on in rows, a chopping block with
 * the axe in it, split billets about, and a robin on the top log. About 0.25 long along x.
 */
export function vbWoodpile() {
  const g = group();
  g.add(blk(0.25, 0.003, 0.15, '#c9a476', 0, 0, 0.02, FLAT));
  for (const x of [-0.11, 0.11]) g.add(blk(0.012, 0.13, 0.012, K.timberDark, x, 0, -0.045));
  g.add(P(G.box(0.26, 0.008, 0.09), K.plankDark, 0, 0.125, -0.012, { r: [-0.3, 0, 0] }));
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 9 - row; i++) {
      const x = -0.088 + (i + row * 0.5) * 0.022;
      const r = 0.009 + ((i * 7 + row * 3) % 4) * 0.0008;
      g.add(P(G.cyl(mm(r), mm(r), 0.06, 6), (i + row) % 3 ? K.plank : K.plankDark, x, 0.011 + row * 0.019, -0.01, { r: [RIGHT, 0, 0] }));
      g.add(P(G.cyl(mm(r * 0.8), mm(r * 0.8), 0.002, 6), '#f0d09a', x, 0.011 + row * 0.019, 0.021, { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  g.add(cyl(0.022, 0.024, 0.03, 7, K.plank, 0.07, 0, 0.07), cyl(0.02, 0.02, 0.002, 7, '#f0d09a', 0.07, 0.03, 0.07, FLAT));
  g.add(stick(K.plankDark, [0.07, 0.032, 0.07], [0.1, 0.07, 0.08], 0.005), box(0.016, 0.014, 0.004, K.iron, 0.068, 0.034, 0.07, { r: [0, 0.3, 0.5] }));
  [[0.115, 0.05], [0.02, 0.09], [0.1, 0.11]].forEach(([x, z], i) => g.add(box(0.03, 0.01, 0.012, i % 2 ? '#f0d09a' : K.plank, x, 0.008, z, { r: [0, i * 1.1, 0] })));
  g.add(egg('#8a6a50', -0.04, 0.093, -0.01, 0.009, 0.008, 0.007, FLAT, 5, 3), ball(0.006, '#e4683c', -0.033, 0.094, -0.01, FLAT, 4, 3), ball(0.005, '#8a6a50', -0.031, 0.104, -0.01, FLAT, 4, 3));
  return g;
}

/**
 * A washing line between two posts along x, `length` long, sagging under a sheet, a shirt, an
 * apron, red stockings and a pink petticoat, each flapping on its own; a basket of washing under
 * it and the washerwoman reaching up to peg the sheet.
 */
export function vbWashingLine({ length = 0.42 } = {}) {
  const g = group();
  const L = Number(length) || 0.42;
  const H = 0.17;
  const sag = (x) => H - 0.018 * (1 - (2 * x / L) ** 2);
  for (const s of [-1, 1]) g.add(blk(0.01, H + 0.01, 0.01, K.timberDark, s * L / 2, 0, 0), stick(K.timberDark, [s * L / 2, H - 0.03, 0], [s * L / 2 + s * 0.03, 0, 0.0], 0.006, FLAT));
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const x = -L / 2 + (i / 8) * L;
    pts.push([mm(x), mm(sag(x)), 0]);
  }
  g.add(P(bar(pts, 0.0015, { sides: 3, seg: 8 }), K.white, 0, 0, 0, FLAT));
  const things = [[-0.13, 'sheet', K.white], [-0.04, 'shirt', '#bfe0f2'], [0.03, 'apron', '#ffd24d'], [0.09, 'socks', '#e4483c'], [0.15, 'petticoat', '#ff7fb0']]
    .filter(([x]) => Math.abs(x) < L / 2 - 0.03);
  const flaps = things.map(([x, what, c], i) => {
    const parts = [];
    if (what === 'sheet') parts.push(box(0.08, 0.08, 0.003, c, 0, -0.04, 0));
    else if (what === 'shirt') parts.push(box(0.036, 0.042, 0.004, c, 0, -0.023, 0), ...[-1, 1].map((s) => box(0.016, 0.03, 0.004, c, s * 0.024, -0.016, 0, { r: [0, 0, s * 0.5] })));
    else if (what === 'apron') parts.push(box(0.04, 0.05, 0.003, c, 0, -0.026, 0), box(0.03, 0.006, 0.004, K.white, 0, -0.044, 0, FLAT));
    else if (what === 'socks') parts.push(...[-1, 1].map((s) => box(0.01, 0.04, 0.004, c, s * 0.01, -0.02, 0)), ...[-1, 1].map((s) => box(0.016, 0.01, 0.004, c, s * 0.01 + 0.004, -0.04, 0)));
    else parts.push(P(G.cyl(0.014, 0.028, 0.045, 6), c, 0, -0.024, 0, { s: [1, 1, 0.2] }));
    parts.push(...[-1, 1].map((s) => box(0.003, 0.008, 0.004, K.plank, s * 0.012, 0.002, 0, FLAT)));
    const f = live(group(x, sag(x), 0, ...parts));
    g.add(f);
    return [f, i];
  });
  g.add(cyl(0.026, 0.02, 0.022, 8, K.plank, L / 2 - 0.06, 0, 0.07), egg(K.white, L / 2 - 0.06, 0.026, 0.07, 0.02, 0.008, 0.016, FLAT, 6, 3));
  g.add(...put(folk('#8a6fb8', { head: SKIN[0], hat: K.white, sleeve: '#f1dfbf', skirt: '#5e3822', hands: [[-0.02, 0.15, -0.04], [0.02, 0.15, -0.04]] }), -0.13, 0, 0.06, Math.PI, 0.95));
  g.userData.tick = (env, ph = 0) => {
    for (const [f, i] of flaps) f.rotation.x = -0.2 - 0.15 * Math.sin(env.t * 2.1 + i * 0.9 + ph) * (0.6 + 0.4 * Math.sin(env.t * 0.5));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A bench and an old woman shelling peas into the bowl in her lap, a basket of pods beside her,
 * the empty pods in a heap and a brown hen waiting for one to fall. Her hands go to the basket
 * and back. About 0.16 long, facing +z.
 */
export function vbPeaBench() {
  const g = group();
  g.add(blk(0.16, 0.008, 0.044, K.plank, 0, 0.044, 0), blk(0.16, 0.034, 0.006, K.plankDark, 0, 0.06, -0.02));
  for (const s of [-1, 1]) g.add(blk(0.01, 0.044, 0.036, K.plankDark, s * 0.065, 0, 0));
  g.add(...put(folk('#5f7fa8', { head: SKIN[2], hat: K.white, sleeve: '#f1dfbf', skirt: '#4b3a36' }), -0.02, 0.02, 0, 0, 0.95));
  g.add(blk(0.04, 0.012, 0.03, '#4b3a36', -0.02, 0.052, 0.026), cyl(0.024, 0.018, 0.012, 8, K.white, -0.02, 0.064, 0.034), cyl(0.02, 0.02, 0.002, 8, '#7cc455', -0.02, 0.075, 0.034, FLAT));
  const hands = live(group(-0.02, 0, 0, ...[-1, 1].map((s) => stick('#f1dfbf', [s * 0.02, 0.1, 0], [s * 0.008, 0.086, 0.034], 0.009)), ...[-1, 1].map((s) => ball(0.007, SKIN[2], s * 0.008, 0.086, 0.036, FLAT, 5, 3)), bloom('#7cc455', 0, 0.09, 0.04, 0.008, 2)));
  g.add(hands);
  g.add(cyl(0.022, 0.018, 0.026, 8, K.plank, 0.045, 0.052, 0), P(G.tor(0.02, 0.002, 3, 8, Math.PI), K.plankDark, 0.045, 0.078, 0, FLAT));
  for (let i = 0; i < 5; i++) g.add(bloom('#5fae4a', 0.045 + Math.sin(i * 1.3) * 0.01, 0.082, Math.cos(i * 1.3) * 0.01, 0.008, 2));
  for (let i = 0; i < 6; i++) g.add(box(0.018, 0.004, 0.006, i % 2 ? '#8fcb5c' : '#c4e486', -0.03 + Math.sin(i * 2.1) * 0.02, 0.003, 0.07 + Math.cos(i * 2.1) * 0.012, { r: [0, i, 0], noCast: true }));
  g.add(...put(henParts('#8a5a3c'), 0.05, 0, 0.08, 2.4, 0.9));
  g.userData.tick = (env, ph = 0) => {
    const u = Math.sin(env.t * 1.6 + ph);
    hands.rotation.y = -0.5 * Math.max(0, u);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A little landing stage: planks on posts out over the water toward +z, a mooring post with a
 * coil of rope, a lantern on an iron pole, and a boy lying on his front at the end fishing for
 * tadpoles with a net, his jar beside him. The deck is 0.24 long; stand its foot on the bank.
 */
export function vbLanding() {
  const g = group();
  const Y = 0.012;
  for (let i = 0; i < 8; i++) g.add(box(0.09, 0.006, 0.026, i % 3 ? K.plank : K.plankDark, (i % 2) * 0.002, Y, -0.09 + i * 0.03));
  for (const z of [-0.02, 0.08, 0.14]) for (const s of [-1, 1]) g.add(cyl(0.007, 0.007, 0.16, 6, K.timberDark, s * 0.04, -0.15, z));
  for (const s of [-1, 1]) g.add(box(0.008, 0.008, 0.24, K.timberDark, s * 0.04, Y - 0.007, 0.03, FLAT));
  g.add(cyl(0.008, 0.008, 0.07, 6, K.timberDark, 0.045, Y, 0.13), P(G.tor(0.01, 0.003, 3, 8), K.straw, 0.045, Y + 0.03, 0.13, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(stick(K.iron, [-0.045, Y, -0.06], [-0.045, Y + 0.12, -0.06], 0.004), box(0.016, 0.02, 0.016, glow('#ffe7a0', '#ffcf5a', 0.5), -0.045, Y + 0.11, -0.06));
  // the boy lying along the deck, head toward the water
  g.add(...put(folk('#4f9bf0', { head: SKIN[1], sleeve: K.white }), -0.008, Y + 0.025, -0.02, 0, 0.8, RIGHT, 0));
  const net = live(group(0.0, Y + 0.02, 0.12, stick(K.plank, [0, 0, -0.03], [0, -0.05, 0.05], 0.004), P(G.tor(0.014, 0.002, 3, 8), K.white, 0, -0.056, 0.06, { r: [RIGHT, 0, 0], noCast: true })));
  g.add(net);
  g.add(cyl(0.01, 0.01, 0.022, 6, K.waterPale, 0.03, Y + 0.003, -0.02), cyl(0.011, 0.011, 0.004, 6, K.plankDark, 0.03, Y + 0.025, -0.02, FLAT));
  g.userData.tick = (env, ph = 0) => {
    net.rotation.x = 0.12 * Math.sin(env.t * 1.3 + ph);
    net.rotation.z = 0.2 * Math.sin(env.t * 0.9 + ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}
