// Japan: what both levels share (docs/japan.md). Kinds start with jp.
//
// Conventions as in London: a prop stands on y = 0 with its origin at the centre of its footprint,
// its front to +z; a row or a bridge runs along X. Vehicles and boats have their nose toward +X and,
// given a `path` of [x, z] points relative to their origin, travel it at an even pace, turned the
// way they go. Whatever moves is a plain function of env.t (and env.since), and is marked live or is
// a fused figure. No letters or characters of any script anywhere: lanterns, curtains and banners
// carry crests and colour.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, bar, ridgeRoof, polySlab, openings } from '../../kit.js';
import { fuse, live, ghost, SKIN, smooth, hump, clamp01, span, sinceOf } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
const egg = (sx, sy, sz, c, x = 0, y = 0, z = 0, o = {}) => P(G.sph(1, o.w || 7, o.h || 5), c, x, y, z, { ...o, s: [mm(sx), mm(sy), mm(sz)] });
const STILL = { t: 0, since: -1, party: 0 };

function rng(seed) {
  let a = (Math.imul((seed | 0) + 41, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];
function dealt(Q, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Q() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function tone(hex, lightness) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, lightness);
  return `#${c.getHexString()}`;
}
const wrap = (v, n) => ((v % n) + n) % n;

/** Japan's own colours: vermilion and black lacquer, cedar, plaster, blue-grey tiles, cherry and maple. */
const J = {
  verm: '#e8452c', vermDark: '#bf3322', black: '#27232b', ink: '#1d1b22', white: '#fffaf0', paper: '#fff3d6',
  plaster: '#f7f0e1', plasterShade: '#e4d9c3', wood: '#9a5a32', woodDark: '#5e3622', woodLight: '#d39a62', cedar: '#7a4a2e',
  bengara: '#8e3a2a', tile: '#5b6276', tileDark: '#444a5d', tileLight: '#7a829a',
  stone: '#d2ccbf', stoneDark: '#aaa395', stoneLight: '#e8e3d7', moss: '#7cc255', mossDark: '#58a046',
  pine: '#2e8a52', pineDark: '#1f6e44', pineLight: '#57b468', bark: '#8a4a32', barkDark: '#55332a',
  sakura: '#ffb3cc', sakuraDeep: '#ff8db3', sakuraPale: '#ffe0ea', cherryBark: '#5c3a3c',
  maple: '#e8402c', mapleDeep: '#c4262a', mapleOrange: '#f77b2a', mapleGold: '#ffb52e',
  bamboo: '#74c450', bambooDark: '#4f9e3c', bambooLight: '#b4dc6c',
  gold: '#ffc93c', bronze: '#4f9a86', bronzeDark: '#357a68', indigo: '#24427e', navy: '#1c2c56',
  glass: '#3e4f70', concrete: '#dcd8d0', concreteDark: '#b8b3aa', straw: '#e3c77e', strawDark: '#c4a55c',
  leaf: '#4fb85a', leafDark: '#33994a', leafLight: '#93d65a', iris: '#7a5cd6',
};
const COATS = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#1f3f7a', '#8a6a4a'];
const KIMONO = [['#e8577a', '#ffd34d'], ['#4a7fd6', '#ffffff'], ['#7a5cc9', '#ffcb47'], ['#2fa88a', '#ff8fb0'], ['#f5a8c4', '#c8232c'], ['#ffcb47', '#e8452c']];
const lit = () => glow('#ffe9b0', '#ffbf4a', 0.6);
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false });

// ---------------------------------------------------------------- shapes of our own

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/** Flat strokes in the XY plane, facing +z: each [x0, y0, x1, y1, thickness]. Two triangles apiece. */
function strokes(list) {
  return geo(`jpStrokes|${JSON.stringify(list)}`, () => {
    const out = [];
    for (const [x0, y0, x1, y1, t] of list) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = ((-dy / len) * t) / 2;
      const ny = ((dx / len) * t) / 2;
      out.push(x0 - nx, y0 - ny, 0, x1 - nx, y1 - ny, 0, x1 + nx, y1 + ny, 0, x0 - nx, y0 - ny, 0, x1 + nx, y1 + ny, 0, x0 + nx, y0 + ny, 0);
    }
    return solid(out);
  });
}
const inked = (list, color, x, y, z, o = FLAT) => P(strokes(list.map((r) => r.map((v, i) => (i < 4 ? mm(v) : v)))), color, x, y, z, o);

/** A flat plate in the XY plane from an outline, `t` thick about z = 0: boards, flags, fins. */
function plate(points, t = 0.003) {
  return geo(`jpPlate|${JSON.stringify(points)}|${t}`, () => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -t / 2);
  });
}

/**
 * A loft along X through rounded-square sections: each ring [x, yc, halfZ, halfY]. `from`..`to`
 * takes only part of the section (a stripe), `grow` swells it; full rings get end caps.
 */
function loft(rings, { seg = 14, from = 0, to = TAU, grow = 1, e = 0.55 } = {}) {
  return geo(`jpLoft|${JSON.stringify(rings)}|${seg}|${from}|${to}|${grow}|${e}`, () => {
    const full = Math.abs(to - from - TAU) < 1e-6;
    const cols = full ? seg : seg + 1;
    const ringPts = rings.map(([x, yc, hz, hy]) => {
      const pts = [];
      for (let j = 0; j < cols; j++) {
        const a = from + ((to - from) * j) / seg;
        const c = Math.cos(a);
        const s = Math.sin(a);
        pts.push([x, yc + hy * grow * Math.sign(s) * Math.abs(s) ** e, hz * grow * Math.sign(c) * Math.abs(c) ** e]);
      }
      return pts;
    });
    const out = [];
    const tri = (a, b, c) => out.push(...a, ...b, ...c);
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const j2 = full ? (j + 1) % seg : j + 1;
        tri(ringPts[i][j], ringPts[i + 1][j], ringPts[i + 1][j2]);
        tri(ringPts[i][j], ringPts[i + 1][j2], ringPts[i][j2]);
      }
    }
    if (full) {
      for (const [i, sgn] of [[0, -1], [rings.length - 1, 1]]) {
        const r = rings[i];
        if (r[2] < 1e-4 && r[3] < 1e-4) continue;
        const ctr = [r[0], r[1], 0];
        for (let j = 0; j < seg; j++) {
          const p = ringPts[i][j];
          const q = ringPts[i][(j + 1) % seg];
          if (sgn < 0) tri(ctr, p, q);
          else tri(ctr, q, p);
        }
      }
    }
    return solid(out);
  });
}

/**
 * A beam seen from the front (XY), `len` long and `th` thick, its ends swept up by `lift`, `d`
 * deep about z = 0: the black cap of a gate, the ridge of a temple roof.
 */
function sweptBeam(len, th, lift, d, { cut = 0.6 } = {}) {
  return geo(`jpBeam|${len}|${th}|${lift}|${d}|${cut}`, () => {
    const N = 12;
    const lower = [];
    const upper = [];
    for (let i = 0; i <= N; i++) {
      const x = -len / 2 + (len * i) / N;
      const k = Math.abs((2 * x) / len) ** 2.6;
      lower.push([x, lift * k]);
      upper.push([x, lift * k + th * (1 + 0.25 * k)]);
    }
    // The ends are cut on a slant, longer at the top.
    upper[0][0] -= th * cut;
    upper[N][0] += th * cut;
    const pts = [...lower, ...upper.reverse()];
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  });
}

// ---------------------------------------------------------------- following a path

/**
 * A route through [x, z] points for something that travels at `speed` tiles a second: a closed
 * loop is gone round, an open line along, turned on the spot at its end, and back. Returns
 * at(t, out) -> out { x, z, turn } (rotation about Y for a nose toward +X) and `corners` for span().
 */
function route(path, speed, turnTime = 1.6) {
  const pts = (Array.isArray(path) ? path : []).filter((p) => Array.isArray(p) && p.length >= 2).map((p) => [Number(p[0]) || 0, Number(p[1]) || 0]);
  if (pts.length < 2) return null;
  const closed = pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-3;
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-4) continue;
    segs.push({ ax, az, bx, bz, len, start: total, turn: Math.atan2(-(bz - az), bx - ax) });
    total += len;
  }
  if (!segs.length) return null;
  const blend = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  const ROUND = 0.07;
  const place = (d, out) => {
    let s = segs[segs.length - 1];
    let index = segs.length - 1;
    for (let i = 0; i < segs.length; i++) {
      if (d <= segs[i].start + segs[i].len) {
        s = segs[i];
        index = i;
        break;
      }
    }
    const u = Math.min(s.len, Math.max(0, d - s.start));
    out.x = s.ax + ((s.bx - s.ax) * u) / s.len;
    out.z = s.az + ((s.bz - s.az) * u) / s.len;
    out.turn = s.turn;
    const next = segs[index + 1] || (closed ? segs[0] : null);
    const prev = segs[index - 1] || (closed ? segs[segs.length - 1] : null);
    const r = Math.min(ROUND, s.len / 2);
    if (next && s.len - u < r) out.turn = blend(s.turn, next.turn, 0.5 * smooth(1 - (s.len - u) / r));
    else if (prev && u < r) out.turn = blend(prev.turn, s.turn, 0.5 + 0.5 * smooth(u / r));
    return out;
  };
  const run = total / speed;
  const at = (time, out) => {
    const t = Math.max(0, time);
    if (closed) return place((t * speed) % total, out);
    const u = t % ((run + turnTime) * 2);
    if (u < run) return place(u * speed, out);
    if (u < run + turnTime) {
      place(total, out);
      out.turn += Math.PI * smooth((u - run) / turnTime);
      return out;
    }
    if (u < run * 2 + turnTime) {
      place(total - (u - run - turnTime) * speed, out);
      out.turn += Math.PI;
      return out;
    }
    place(0, out);
    out.turn += Math.PI * (1 + smooth((u - run * 2 - turnTime) / turnTime));
    return out;
  };
  return { at, place, corners: pts.map(([x, z]) => [x, 0.02, z]), total, pts };
}
const SPOT = { x: 0, z: 0, turn: 0 };

/** Sets a vehicle on its route and returns its tick, or null when it has no route. */
function drive(g, craft, path, speed, { offset = 0, bounce = 0.0015, rate = 9 } = {}) {
  const way = route(path, speed);
  if (!way) return null;
  span(g, way.corners);
  return (env) => {
    way.at(env.t + offset, SPOT);
    craft.position.set(SPOT.x, Math.abs(Math.sin(env.t * rate)) * bounce, SPOT.z);
    craft.rotation.y = SPOT.turn;
  };
}

/** A wheel standing in the XY plane at x, z: tyre and hub. */
const wheelParts = (r, wide, hub, x, z, tyre = J.ink) => [
  cyl(r, r, wide, 10, tyre, x, r, z, { r: [RIGHT, 0, 0] }),
  cyl(r * 0.5, r * 0.5, wide + 0.002, 6, hub, x, r, z, { r: [RIGHT, 0, 0], noCast: true }),
];

// ================================================================ the bullet train

const SK = { white: '#fbfbf6', shade: '#e3e6ee', blue: '#1f5fd0', navy: '#17307a', glass: '#1e2638', skirt: '#9aa0ae', under: '#3a3d4a' };
const SK_W = 0.032; // half width
const SK_Y0 = 0.016; // floor of the body
const SK_Y1 = 0.074; // roof
const SK_YC = (SK_Y0 + SK_Y1) / 2;
const SK_HY = (SK_Y1 - SK_Y0) / 2;
const SK_MID = 0.15; // a middle car
const SK_BODY = 0.1; // the straight part of an end car
const SK_NOSE = 0.095; // its nose
const SK_GAP = 0.006;

/** The rings of the long nose, from where it leaves the body (x = 0) to the tip (x = SK_NOSE). */
function noseRings() {
  const us = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.73, 0.83, 0.91, 0.97, 1];
  return us.map((u) => {
    const bottom = SK_Y0 + 0.005 * u;
    const top = SK_Y1 - (SK_Y1 - 0.026) * u ** 0.85;
    const hz = Math.max(0.002, SK_W * Math.sqrt(Math.max(0, 1 - u ** 2.6)));
    const hy = Math.max(0.0015, (top - bottom) / 2);
    return [mm(u * SK_NOSE), mm((top + bottom) / 2), mm(hz), mm(hy)];
  });
}

/** One car of the train, nose toward +X if it is an end car. Laid out about its own middle. */
function shinkansenCarParts(kind) {
  const p = [];
  const end = kind === 'end';
  const len = end ? SK_BODY + SK_NOSE : SK_MID;
  const x0 = -len / 2; // the back of the car
  const bodyEnd = end ? x0 + SK_BODY : len / 2;
  p.push(P(loft([[x0, SK_YC, SK_W, SK_HY], [bodyEnd, SK_YC, SK_W, SK_HY]], { seg: 16 }), SK.white));
  // The blue stripe and its thin navy line, and the grey skirt, as bands of the section.
  const bands = [[-0.5, -0.1, SK.blue, 1.012], [-1.25, -0.85, SK.skirt, 1.006]];
  for (const [a, b, c, k] of bands) {
    for (const [f, t] of [[a, b], [Math.PI - b, Math.PI - a]]) {
      p.push(P(loft([[x0, SK_YC, SK_W, SK_HY], [bodyEnd, SK_YC, SK_W, SK_HY]], { seg: 3, from: f, to: t, grow: k }), c, 0, 0, 0, FLAT));
    }
  }
  if (end) {
    const rings = noseRings().map(([x, y, hz, hy]) => [mm(bodyEnd + x), y, hz, hy]);
    p.push(P(loft(rings, { seg: 16 }), SK.white));
    for (const [a, b, c, k] of bands) {
      for (const [f, t] of [[a, b], [Math.PI - b, Math.PI - a]]) {
        p.push(P(loft(rings.slice(0, 9), { seg: 3, from: f, to: t, grow: k }), c, 0, 0, 0, FLAT));
      }
    }
    // The cockpit: a dark canopy that bulges from the slope of the nose, with its frame.
    const cx = bodyEnd + SK_NOSE * 0.24;
    p.push(egg(0.034, 0.013, 0.025, SK.glass, cx, SK_Y1 - 0.009, 0, { w: 10, h: 6 }));
    p.push(box(0.003, 0.012, 0.042, SK.white, cx + 0.008, SK_Y1 - 0.006, 0, { r: [0, 0, -0.5], noCast: true }));
    // Headlamps low on the cheeks, and the coupler hatch on the tip.
    for (const s of [-1, 1]) {
      p.push(egg(0.009, 0.0035, 0.004, lit(), bodyEnd + SK_NOSE * 0.6, 0.031, s * 0.017, { r: [0, s * 0.5, 0], noCast: true }));
    }
    p.push(egg(0.01, 0.004, 0.006, SK.shade, bodyEnd + SK_NOSE * 0.92, 0.025, 0, FLAT));
  }
  // The windows: a long row of small dark panes, a door at each end of the body.
  const run = bodyEnd - x0 - 0.04;
  const n = Math.round(run / 0.0145);
  for (const s of [-1, 1]) {
    const panes = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + 0.027 + (i + 0.5) * (run / n);
      panes.push([s * x - 0.0052, 0, s * x + 0.0052, 0, 0.0085]);
    }
    p.push(inked(panes, SK.glass, 0, 0.052, s * (SK_W + 0.0006), { r: [0, s > 0 ? 0 : Math.PI, 0], noCast: true }));
    for (const dx of end ? [x0 + 0.012] : [x0 + 0.012, bodyEnd - 0.012]) {
      p.push(inked([[-0.006, 0, -0.006, 0.036, 0.0012], [0.006, 0, 0.006, 0.036, 0.0012], [-0.006, 0.036, 0.006, 0.036, 0.0012]], SK.skirt, dx, 0.024, s * (SK_W + 0.0006), { r: [0, s > 0 ? 0 : Math.PI, 0], noCast: true }));
      p.push(box(0.006, 0.01, 0.002, SK.glass, dx, 0.052, s * (SK_W + 0.0004), FLAT));
    }
  }
  // The gangway bellows at each joint, the underframe and the two bogies with their wheels.
  const joins = end ? [x0] : [x0, bodyEnd];
  for (const jx of joins) p.push(box(0.008, 0.048, 0.05, SK.under, jx + (jx < 0 ? -0.002 : 0.002), 0.044, 0));
  p.push(box(bodyEnd - x0 - 0.01, 0.008, 0.052, SK.under, (x0 + bodyEnd) / 2, 0.013, 0));
  const bogies = end ? [x0 + 0.03, bodyEnd + 0.02] : [x0 + 0.03, bodyEnd - 0.03];
  for (const bx of bogies) {
    p.push(box(0.04, 0.008, 0.05, SK.under, bx, 0.008, 0));
    for (const dx of [-0.012, 0.012]) for (const s of [-1, 1]) p.push(cyl(0.0065, 0.0065, 0.004, 6, SK.under, bx + dx, 0.0065, s * 0.024, { r: [RIGHT, 0, 0], noCast: true }));
  }
  return p;
}

/** The pantograph on the roof of a middle car: a folded diamond of struts on insulators. */
function pantographParts() {
  const p = [box(0.03, 0.004, 0.03, SK.skirt, 0, SK_Y1 + 0.002, 0)];
  for (const dx of [-0.01, 0.01]) p.push(cyl(0.003, 0.003, 0.008, 5, '#e8ecf4', dx, SK_Y1 + 0.007, 0, FLAT));
  p.push(P(bar([[-0.012, SK_Y1 + 0.011, 0], [0.006, SK_Y1 + 0.024, 0], [-0.004, SK_Y1 + 0.037, 0]], 0.0013, { sides: 3 }), '#55596a', 0, 0, 0, FLAT));
  p.push(box(0.004, 0.003, 0.04, '#55596a', -0.004, SK_Y1 + 0.038, 0, FLAT));
  return p;
}

/**
 * The bullet train: `cars` cars (two nose cars and the rest between), about 0.16 a car, white
 * with a blue stripe, its long nose low to the rails. With a `path` of [x, z] points it runs there
 * and back along it, gathering speed and slowing, and waits at each end; where it is is a function
 * of env.t alone, so two levels that lay the same line in the city see one train. Every car keeps
 * its front and back on the line, so the train bends round a corner instead of kinking.
 * Without a path it stands, nose toward +X, its tail at the origin's west.
 */
export function jpShinkansen({ path = null, cars = 5 } = {}) {
  const g = group();
  const n = Math.max(2, Math.min(8, Math.round(cars) || 5));
  const lens = [];
  const figures = [];
  for (let i = 0; i < n; i++) {
    const end = i === 0 || i === n - 1;
    const car = ghost(fuse(`jpShinkansen|${end ? 'end' : 'mid'}|${!end && i % 2 === 0 ? 'panto' : ''}`, () => [
      ...shinkansenCarParts(end ? 'end' : 'mid'),
      ...(!end && i % 2 === 0 ? pantographParts() : []),
    ]));
    car.rotation.order = 'YXZ';
    g.add(car);
    figures.push(car);
    lens.push(end ? SK_BODY + SK_NOSE : SK_MID);
  }
  const trainLen = lens.reduce((a, b) => a + b, 0) + SK_GAP * (n - 1);
  const way = route(path, 1);
  const line = way || route([[-trainLen / 2, 0], [trainLen / 2 + 0.001, 0]], 1);
  if (way) span(g, way.corners);
  const total = line.total;
  const runway = Math.max(0, total - trainLen);
  // Speed, starting and stopping, and the wait at each end.
  const V = 0.5;
  const ACC = 1.6;
  const WAIT = 3;
  const dAcc = 0.5 * V * ACC;
  const tRun = runway >= 2 * dAcc ? ACC * 2 + (runway - 2 * dAcc) / V : 2 * Math.sqrt(runway / (V / ACC));
  const gone = (tau) => {
    const T = Math.max(0, Math.min(tRun, tau));
    if (runway < 2 * dAcc) {
      const half = tRun / 2;
      const a = runway / (half * half);
      return T < half ? 0.5 * a * T * T : runway - 0.5 * a * (tRun - T) ** 2;
    }
    const a = V / ACC;
    if (T < ACC) return 0.5 * a * T * T;
    if (T < tRun - ACC) return dAcc + V * (T - ACC);
    return runway - 0.5 * a * (tRun - T) ** 2;
  };
  const front = { x: 0, z: 0, turn: 0 };
  const back = { x: 0, z: 0, turn: 0 };
  const place = (head) => {
    // The first car's nose is at `head` along the line; each car hangs on its two ends.
    let d = head;
    for (let i = 0; i < n; i++) {
      // Car 0 is the first on the line's way out, nose to the far end.
      line.place(Math.min(total, Math.max(0, d)), front);
      line.place(Math.min(total, Math.max(0, d - lens[i])), back);
      const car = figures[i];
      car.position.set((front.x + back.x) / 2, 0.004, (front.z + back.z) / 2);
      car.rotation.y = Math.atan2(-(front.z - back.z), front.x - back.x) + (i === n - 1 ? Math.PI : 0);
      d -= lens[i] + SK_GAP;
    }
  };
  if (way && runway > 0) {
    const cycleLen = 2 * (tRun + WAIT);
    g.userData.tick = (env) => {
      const c = wrap(env.t, cycleLen);
      let head;
      if (c < tRun) head = trainLen + gone(c);
      else if (c < tRun + WAIT) head = total;
      else if (c < tRun * 2 + WAIT) head = total - gone(c - tRun - WAIT);
      else head = trainLen;
      place(head);
      // The hum of the rails: the faintest sway.
      const moving = c < tRun || (c > tRun + WAIT && c < tRun * 2 + WAIT);
      for (let i = 0; i < n; i++) figures[i].rotation.x = moving ? Math.sin(env.t * 13 + i * 1.7) * 0.012 : 0;
    };
    g.userData.tick(STILL, 0);
  } else {
    place(way ? Math.min(total, trainLen) : total);
  }
  return g;
}

// ================================================================ trees

/** Little flakes for petals or leaves drifting down: one fused figure of `n` flakes on a ring. */
function flakes(key, n, tints, r0, r1, size = 0.008, star = false) {
  return ghost(fuse(`jpFlakes|${key}`, () => {
    const p = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + i * 0.7;
      const r = r0 + ((i * 0.37) % 1) * (r1 - r0);
      const y = ((i * 0.53) % 1) * 0.09;
      const geom = star ? G.cyl(mm(size * 0.75), mm(size * 0.75), 0.0016, 5) : G.box(mm(size), 0.0016, mm(size * 0.7));
      p.push(P(geom, tints[i % tints.length], mm(Math.sin(a) * r), mm(y), mm(Math.cos(a) * r), { r: [i * 0.9, i * 1.3, i * 0.6], noCast: true }));
    }
    return p;
  }));
}

/** Two clusters of flakes falling round a tree from `top` to the ground, turning as they come. */
function drifting(g, key, tints, top, r0, r1, star = false) {
  // Every flake stays within 0.2 of the trunk (well inside a quarter tile, so none leaves the
  // cube), turns only about the upright, and lands just above the ground before it starts again
  // at the top; nothing ever sinks below the ground.
  const hi = Math.min(r1, 0.2);
  const lo = Math.min(r0, hi - 0.03);
  const sets = [0, 1].map((i) => {
    const f = flakes(`${key}|${i}`, 5, i ? [...tints].reverse() : tints, lo, hi, 0.009, star);
    g.add(f);
    return f;
  });
  return (env, ph = 0) => sets.forEach((f, i) => {
    const u = wrap(env.t * 0.11 + i * 0.5 + ph * 0.3, 1);
    f.position.y = mm(0.006 + Math.max(0, top - 0.006) * (1 - u));
    f.rotation.set(0, env.t * 0.35 + i * 2 + Math.sin(env.t * 1.3 + i) * 0.15, 0);
    const k = Math.min(1, u * 6, (1 - u) * 8);
    f.scale.setScalar(Math.max(0.001, k));
  });
}

/** A bark trunk that leans and kinks: a tube through points, thick at the foot. */
function trunkParts(points, r, color, { sides = 6 } = {}) {
  const pts = points.map((q) => q.map(mm));
  const p = [P(bar(pts, mm(r), { sides, seg: (pts.length - 1) * 3 }), color)];
  // The root flare, so the trunk sits on the ground rather than in it.
  p.push(cyl(r * 1.15, r * 1.9, 0.014, sides, color, pts[0][0], 0.007, pts[0][2]));
  return p;
}

/**
 * A cherry in bloom, never two alike. By seed it is a spreading tree of pale blossom, a weeping
 * cherry whose pink falls in strands to the ground, or a round double cherry in deep pink; one
 * long limb rests on a wooden crutch, or a red lantern hangs in it, or a green warbler hops along a
 * branch, or a fortune paper is knotted to a twig. With `fall`, petals drift down round it.
 */
export function jpSakura({ seed = 0, fall = true } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 11 + 3);
  const add = (...m) => g.add(...m);
  const form = s % 3;
  const pinks = form === 0 ? [J.sakuraPale, J.sakura, '#fff2f6', '#ffc6d8'] : form === 1 ? [J.sakura, J.sakuraDeep, J.sakuraPale, '#ff9fc0'] : [J.sakuraDeep, '#ff74a4', J.sakura, '#ff9fc0'];
  const lean = (Q() - 0.5) * 0.08;
  const TH = form === 1 ? mm(0.22 + Q() * 0.05) : mm(0.16 + Q() * 0.05);
  add(...trunkParts([[0, 0, 0], [lean * 0.4, TH * 0.45, 0.005], [lean, TH, 0]], 0.017, J.cherryBark));
  // The cherry's banded bark: pale rings round the trunk.
  for (let i = 0; i < 3; i++) add(cyl(0.0185, 0.0185, 0.003, 6, '#7a5658', lean * (0.2 + i * 0.25), 0.03 + i * TH * 0.24, 0.002, FLAT));
  const limbs = [];
  const nLimbs = form === 1 ? 5 : 4;
  for (let i = 0; i < nLimbs; i++) {
    const a = (i / nLimbs) * TAU + Q() * 0.6;
    const reach = form === 0 ? 0.15 + Q() * 0.06 : form === 1 ? 0.09 + Q() * 0.04 : 0.1 + Q() * 0.04;
    const rise = form === 0 ? 0.05 + Q() * 0.04 : 0.05 + Q() * 0.05;
    const tip = [lean + Math.sin(a) * reach, TH + rise, Math.cos(a) * reach];
    limbs.push({ a, tip });
    add(P(bar([[lean, TH - 0.01, 0], [lean + Math.sin(a) * reach * 0.45, TH + rise * 0.65, Math.cos(a) * reach * 0.45], tip].map((q) => q.map(mm)), 0.007, { sides: 4, seg: 6 }), J.cherryBark));
  }
  // The crown: lumps of blossom over the limbs, wide and flat-bottomed.
  const crownY = TH + (form === 0 ? 0.08 : 0.07);
  const spread = form === 0 ? 0.17 : form === 1 ? 0.11 : 0.12;
  add(P(G.ico(mm(spread * 0.85), 1), pinks[0], lean, crownY, 0, { s: [1.25, form === 2 ? 0.95 : 0.62, 1.2] }));
  for (const { a, tip } of limbs) {
    add(P(G.ico(mm(0.055 + Q() * 0.025), 0), pinks[1 + Math.floor(Q() * 3)], tip[0], tip[1] + 0.02, tip[2], { s: [1.2, 0.8, 1.2], r: [0, a, 0] }));
    add(P(G.ico(mm(0.04 + Q() * 0.02), 0), pinks[Math.floor(Q() * 4)], mm((tip[0] + lean) / 2 + Math.sin(a + 0.8) * 0.04), tip[1] + 0.05, mm(tip[2] / 2 + Math.cos(a + 0.8) * 0.04), { s: [1.2, 0.8, 1.2] }));
  }
  add(P(G.ico(mm(spread * 0.5), 0), pinks[2], lean + 0.01, crownY + 0.06, -0.01, { s: [1.2, 0.8, 1.1] }));
  // A dusting of single flowers proud of the crown.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39 + Q();
    const r = spread * (0.9 + Q() * 0.35);
    add(box(0.011, 0.011, 0.011, i % 3 ? J.white : '#ff6f9e', mm(lean + Math.sin(a) * r), mm(crownY - 0.01 + Q() * 0.07), mm(Math.cos(a) * r), { r: [a, a * 2, 0.4], noCast: true }));
  }
  if (form === 1) {
    // The weeping strands, falling from the crown nearly to the ground.
    // Each strand is a thin twig arching out of the crown and hanging, beaded with blossom
    // that thins toward its tip.
    // Where a lantern will hang in it (quirks 0 and 1), the curtain parts to leave it room.
    const lanternA = Math.floor(s / 3) % 4 <= 1 ? limbs[1].a : null;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + Q() * 0.3;
      const r = spread * (0.8 + Q() * 0.3);
      const len = 0.13 + Q() * 0.08;
      if (lanternA !== null && Math.abs(Math.atan2(Math.sin(a - lanternA), Math.cos(a - lanternA))) < 0.45) continue;
      const pts = [];
      for (let j = 0; j <= 4; j++) {
        const u = j / 4;
        const rr = r + 0.03 * Math.sin(u * 2.2);
        pts.push([mm(lean + Math.sin(a) * rr), mm(crownY - 0.005 - len * u * u * 0.4 - len * u * 0.6), mm(Math.cos(a) * rr)]);
      }
      add(P(bar(pts, 0.0018, { sides: 3, seg: 6 }), J.cherryBark, 0, 0, 0, FLAT));
      for (let j = 1; j <= 4; j++) {
        const [x, y, z] = pts[j];
        add(P(G.ico(mm(0.021 - j * 0.0028), 0), pinks[(i + j) % 4], x, y, z, { s: [1, 1.55, 1], r: [j, a, 0], noCast: j > 2 }));
      }
    }
  }
  // Fallen petals on the ground under it, in two pinks.
  add(cyl(spread * 1.25, spread * 1.25, 0.003, 12, J.sakuraPale, lean * 0.5, 0.0015, 0.01, { s: [1, 1, 0.85], noCast: true }));
  add(cyl(spread * 0.6, spread * 0.6, 0.004, 9, J.sakura, lean * 0.5 + 0.05, 0.002, 0.04, FLAT));
  for (let i = 0; i < 5; i++) add(box(0.01, 0.002, 0.008, pinks[i % 4], mm(Math.sin(i * 2.1) * spread * 1.4), 0.004, mm(Math.cos(i * 2.1) * spread * 1.3), { r: [0, i, 0], noCast: true }));

  const ticks = [];
  const quirk = Math.floor(s / 3) % 4;
  const longest = limbs[0];
  if (quirk === 0 && form !== 1) {
    // An old limb resting on a wooden crutch, its padding tied on with straw.
    const [tx, ty, tz] = longest.tip;
    const fx = mm(tx * 0.85);
    const fz = mm(tz * 0.85);
    const fy = mm(ty - 0.02);
    add(P(bar([[fx * 1.05, 0, fz * 1.05], [fx, fy, fz]], 0.0045, { sides: 4 }), J.woodLight));
    add(box(0.03, 0.006, 0.012, J.woodLight, fx, fy, fz, { r: [0, longest.a, 0] }));
    add(cyl(0.008, 0.008, 0.01, 6, J.straw, fx, fy + 0.006, fz, FLAT));
  } else if (quirk === 1 || (quirk === 0 && form === 1)) {
    // A red paper lantern hung on a limb.
    const [tx, ty, tz] = limbs[1].tip;
    // Inside the curtain of a weeping cherry, out near the tip on the others.
    const inward = form === 1 ? 0.64 : 0.8;
    const lx = mm(tx * inward);
    const lz = mm(tz * inward);
    add(box(0.0015, 0.04, 0.0015, J.ink, lx, ty - 0.035, lz, FLAT));
    add(P(turned([[0, 0], [0.009, 0.002], [0.013, 0.01], [0.013, 0.022], [0.009, 0.03], [0, 0.032]], 8), glow('#ff5a3c', '#ff3a1a', 0.5), lx, ty - 0.088, lz));
    add(cyl(0.008, 0.008, 0.004, 8, J.ink, lx, ty - 0.088, lz, FLAT), cyl(0.008, 0.008, 0.004, 8, J.ink, lx, ty - 0.056, lz, FLAT));
  } else if (quirk === 2) {
    // A green warbler on a limb, hopping along it and looking about.
    const [tx, ty, tz] = longest.tip;
    const bird = ghost(fuse('jpWarbler', () => [
      egg(0.008, 0.008, 0.012, '#8fb43a', 0, 0.01, 0),
      ball(0.0065, '#a2c64a', 0, 0.02, 0.007, FLAT),
      box(0.003, 0.0025, 0.006, '#3a3030', 0, 0.019, 0.014, FLAT),
      box(0.006, 0.003, 0.012, '#6e9430', 0, 0.011, -0.013, { r: [-0.4, 0, 0], noCast: true }),
      ball(0.0022, J.white, 0.004, 0.022, 0.011, FLAT),
    ]));
    add(bird);
    const ax = mm(lean + (tx - lean) * 0.55);
    const az = mm(tz * 0.55);
    const ay = mm(TH + (ty - TH) * 0.6 + 0.006);
    ticks.push((env, ph) => {
      const c = wrap(env.t + ph * 3, 6);
      const k = smooth(c / 0.4) - smooth((c - 3) / 0.4);
      bird.position.set(ax + (tx - ax) * 0.25 * k, ay + (ty - TH) * 0.1 * k + hump(c, 0, 0.4) * 0.02 + hump(c, 3, 3.4) * 0.02, az + (tz - az) * 0.25 * k);
      bird.rotation.y = longest.a + (c > 3 ? Math.PI : 0) + Math.sin(Math.floor(env.t * 1.5) * 2.3) * 0.5;
    });
  } else {
    // A fortune paper knotted to a low twig, and another.
    const [tx, ty, tz] = limbs[2 % limbs.length].tip;
    for (const k of [0.55, 0.75]) {
      add(box(0.006, 0.014, 0.003, J.white, mm(lean + (tx - lean) * k), mm(TH + (ty - TH) * k - 0.012), mm(tz * k), { r: [0, 0.3, 0.2], noCast: true }));
      add(box(0.009, 0.004, 0.004, J.white, mm(lean + (tx - lean) * k), mm(TH + (ty - TH) * k - 0.004), mm(tz * k), FLAT));
    }
  }
  if (fall) ticks.push(drifting(g, `sakura|${form}`, pinks, crownY - 0.02, spread * 1.05 + (form === 1 ? 0.06 : 0), spread * 1.35 + (form === 1 ? 0.07 : 0)));
  if (ticks.length) {
    g.userData.tick = (env, ph = 0) => {
      for (const t of ticks) t(env, ph);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

/**
 * A garden pine pruned into cloud tiers on a leaning, twisting trunk, about 0.3 to 0.4 tall. By
 * seed: a long arm held out on a crutch; the snow ropes of a winter garden fanned from a mast; a
 * straw wrap round the trunk with a crow on top; a tall black pine on two trunks.
 */
export function jpPine({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 13 + 7);
  const add = (...m) => g.add(...m);
  const form = s % 4;
  const barkC = form === 3 ? '#5a4436' : J.bark;
  const greens = form === 3 ? ['#1f6e4a', '#2a8256', '#3f9a62'] : [J.pineDark, J.pine, J.pineLight];
  // A mossy mound and a rock at its foot.
  add(P(G.dome(0.09, 9, 3), J.moss, 0, 0, 0, { s: [1, 0.25, 0.85], noCast: true }));
  add(P(G.dod(0.022), J.stoneDark, 0.06, 0.008, 0.035, { s: [1.3, 0.7, 1] }));
  const dir = Q() < 0.5 ? 1 : -1;
  const H = form === 3 ? 0.36 : mm(0.26 + Q() * 0.06);
  const trunks = form === 3 ? [-1, 1] : [0];
  const pads = [];
  for (const t of trunks) {
    const ox = t * 0.022;
    const top = form === 3 ? H * (t < 0 ? 1 : 0.78) : H;
    const pts = [[ox, 0, 0], [ox + dir * 0.05, top * 0.3, 0.01], [ox + dir * 0.02, top * 0.6, -0.01], [ox + dir * 0.06 + t * 0.03, top, 0]];
    add(...trunkParts(pts, form === 3 ? 0.012 : 0.016, barkC, { sides: 5 }));
    // The apex pad.
    pads.push([pts[3][0], top + 0.02, 0, 0.085, 1]);
    // Side branches, each ending in a pad, alternating and getting shorter toward the top.
    const levels = form === 3 ? 2 : 3;
    for (let i = 0; i < levels; i++) {
      const k = (i + 1) / (levels + 1);
      const side = (i % 2 ? 1 : -1) * (form === 3 ? t || 1 : 1);
      const base = [pts[1][0] + (pts[3][0] - pts[1][0]) * k, top * (0.3 + 0.6 * k), 0];
      const reach = (0.13 - i * 0.025) * (form === 0 && i === 0 ? 1.6 : 1) * (form === 3 ? 0.8 : 1);
      const a = side > 0 ? 0.3 + Q() * 0.5 : Math.PI - 0.3 - Q() * 0.5;
      const tip = [base[0] + Math.cos(a) * reach, base[1] - 0.01 + Q() * 0.02, -Math.sin(a) * reach * 0.6];
      add(P(bar([base, [(base[0] + tip[0]) / 2, base[1] + 0.012, (base[2] + tip[2]) / 2], tip].map((q) => q.map(mm)), 0.006, { sides: 4, seg: 5 }), barkC));
      pads.push([tip[0], tip[1] + 0.012, tip[2], 0.095 - i * 0.012, 0]);
      // A smaller pad nearer the trunk on the same limb.
      if (i < 2) pads.push([(base[0] + tip[0] * 1.4) / 2.4, base[1] + 0.035, (tip[2] - 0.03) / 2, 0.055, 0]);
    }
  }
  pads.forEach(([x, y, z, r, top], i) => {
    // A cloud pad: a dark flat cushion, a lighter one on it, and needles bristling at its rim.
    add(egg(r, r * 0.34, r * 0.82, greens[0], mm(x), mm(y), mm(z), { w: 8, h: 4 }));
    add(egg(r * 0.78, r * 0.32, r * 0.62, greens[1], mm(x - 0.004), mm(y + r * 0.14), mm(z + 0.004), { w: 7, h: 4 }));
    add(egg(r * 0.42, r * 0.24, r * 0.36, greens[2], mm(x + 0.008), mm(y + r * 0.3), mm(z - 0.006), { w: 6, h: 3, noCast: true }));
    if (top) add(egg(r * 0.5, r * 0.4, r * 0.45, greens[1], mm(x + 0.01), mm(y + r * 0.38), mm(z), { w: 6, h: 3 }));
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + i;
      add(P(G.cone(0.007, 0.018, 3), greens[2], mm(x + Math.cos(a) * r * 0.95), mm(y), mm(z + Math.sin(a) * r * 0.78), { r: [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2], noCast: true }));
    }
  });
  const ticks = [];
  if (form === 0) {
    // The long arm on its crutch: a forked post padded with straw.
    const [x, y, z] = pads[1];
    add(P(bar([[x, 0, z], [x, y - 0.022, z]].map((q) => q.map(mm)), 0.004, { sides: 4 }), J.woodLight));
    add(cyl(0.007, 0.007, 0.012, 6, J.straw, mm(x), mm(y - 0.024), mm(z), FLAT));
  } else if (form === 1) {
    // Yukitsuri: a mast from the apex, and straw ropes fanned to the rim of every pad.
    const [ax, ay] = pads[0];
    const topY = mm(ay + 0.16);
    add(cyl(0.003, 0.004, topY - ay + 0.04, 5, J.woodLight, mm(ax), mm((topY + ay - 0.04) / 2), 0));
    add(P(G.cone(0.006, 0.014, 5), J.straw, mm(ax), topY + 0.008, 0, FLAT));
    const lines = [];
    for (let i = 0; i < 12; i++) {
      const pad = pads[1 + (i % (pads.length - 1))];
      const a = (i / 12) * TAU;
      lines.push([mm(pad[0] + Math.cos(a) * pad[3] * 0.85), mm(pad[1] + 0.004), mm(pad[2] + Math.sin(a) * pad[3] * 0.7)]);
    }
    for (const end of lines) add(P(bar([[mm(ax), topY, 0], end], 0.0012, { sides: 3 }), J.straw, 0, 0, 0, FLAT));
  } else if (form === 2) {
    // A straw wrap round the trunk, tied twice, and a crow on the apex who looks about.
    add(cyl(0.022, 0.024, 0.04, 7, J.straw, dir * 0.035, 0.09, 0.003));
    for (const y of [0.075, 0.105]) add(cyl(0.025, 0.025, 0.004, 7, J.strawDark, dir * 0.035, y, 0.003, FLAT));
    const [ax, ay] = pads[0];
    const crow = ghost(fuse('jpCrow', () => [
      egg(0.011, 0.011, 0.018, J.ink, 0, 0.013, 0),
      ball(0.0085, J.ink, 0, 0.027, 0.011, FLAT),
      P(G.cone(0.003, 0.012, 4), '#3a3640', 0, 0.026, 0.023, { r: [RIGHT, 0, 0], noCast: true }),
      box(0.009, 0.003, 0.016, J.ink, 0, 0.012, -0.02, { r: [-0.3, 0, 0], noCast: true }),
      box(0.002, 0.008, 0.002, '#3a3640', 0.004, 0.003, 0, FLAT), box(0.002, 0.008, 0.002, '#3a3640', -0.004, 0.003, 0, FLAT),
    ]));
    crow.position.set(mm(ax + 0.01), mm(ay + 0.04), 0);
    add(crow);
    ticks.push((env, ph) => {
      const c = wrap(env.t + ph * 4, 7);
      crow.rotation.y = Math.sin(Math.floor(env.t * 0.8) * 2.7) * 1.4;
      crow.position.y = mm(ay + 0.04) + hump(c, 5, 5.35) * 0.02;
    });
  }
  if (ticks.length) {
    g.userData.tick = (env, ph = 0) => {
      for (const t of ticks) t(env, ph);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

/**
 * A Japanese maple in its autumn fire, about 0.3 tall: a slender grey trunk forking low, and tiers
 * of lacy red crown, the tips orange and gold. By seed the reds run deeper or brighter, one side
 * still green, and below it a little stone figure in a red bib, a bench under a red parasol, or a
 * mossy rock. Leaves come down round it.
 */
export function jpMaple({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 17 + 5);
  const add = (...m) => g.add(...m);
  const sets = [
    [J.maple, J.mapleDeep, J.mapleOrange, '#ff5a3c'],
    [J.mapleDeep, '#a81f2e', J.maple, J.mapleOrange],
    [J.mapleOrange, J.mapleGold, J.maple, '#ff9a2e'],
  ];
  const reds = sets[s % 3];
  const greenSide = s % 4 === 1;
  const barkC = '#7a6460';
  const TH = mm(0.07 + Q() * 0.03);
  const lean = (Q() - 0.5) * 0.06;
  add(...trunkParts([[0, 0, 0], [lean * 0.5, TH * 0.6, 0], [lean, TH, 0]], 0.012, barkC, { sides: 5 }));
  const tiers = [[0.075, 0.13, 5], [0.135, 0.105, 5], [0.19, 0.075, 4], [0.235, 0.04, 2]];
  tiers.forEach(([y, r, n], ti) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ti * 0.7 + Q() * 0.4;
      const tx = mm(lean + Math.sin(a) * r);
      const tz = mm(Math.cos(a) * r);
      const ty = mm(TH + y);
      if (ti < 2) add(P(bar([[lean, TH + (ti ? 0.04 : -0.005), 0], [mm(lean + Math.sin(a) * r * 0.5), mm(ty - 0.015), mm(Math.cos(a) * r * 0.5)], [tx, ty - 0.01, tz]], 0.0045, { sides: 4, seg: 5 }), barkC));
      let tint = reds[(i + ti) % 4];
      if (greenSide && Math.sin(a) > 0.3 && ti < 2) tint = i % 2 ? '#9acb4a' : '#c8c43a';
      // A lacy tier: a flat cluster and a smaller one standing proud of it.
      add(P(G.dod(mm(0.05 - ti * 0.006)), tint, tx, ty, tz, { s: [1.35, 0.5, 1.35], r: [0, a, 0] }));
      add(P(G.dod(mm(0.03 - ti * 0.003)), reds[(i + ti + 2) % 4], mm(tx + Math.sin(a) * 0.025), mm(ty + 0.014), mm(tz + Math.cos(a) * 0.025), { s: [1.3, 0.55, 1.3], r: [0, a + 1, 0], noCast: true }));
    }
  });
  add(P(G.dod(0.06), reds[0], lean, TH + 0.14, 0, { s: [1.3, 0.75, 1.3] }));
  // Single leaves, star-shaped, scattered over the crown and fallen in a ring on the ground.
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39;
    add(cyl(0.008, 0.008, 0.0018, 5, reds[i % 4], mm(lean + Math.sin(a) * 0.14), mm(TH + 0.08 + (i % 3) * 0.05), mm(Math.cos(a) * 0.13), { r: [0.6, a, 0.3], noCast: true }));
  }
  add(cyl(0.15, 0.15, 0.003, 12, '#e86a3a', 0, 0.0015, 0.01, { s: [1, 1, 0.8], noCast: true }));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.1 + Q();
    add(cyl(0.009, 0.009, 0.002, 5, reds[i % 4], mm(Math.sin(a) * (0.08 + Q() * 0.1)), 0.004, mm(Math.cos(a) * (0.07 + Q() * 0.08)), { r: [0, a, 0], noCast: true }));
  }
  const quirk = Math.floor(s / 3) % 3;
  if (quirk === 0) {
    // A little stone figure in a red bib and cap.
    const x = 0.1;
    const z = 0.09;
    add(cyl(0.016, 0.018, 0.012, 7, J.stoneDark, x, 0.006, z));
    add(cyl(0.011, 0.014, 0.034, 7, J.stone, x, 0.029, z));
    add(ball(0.011, J.stone, x, 0.053, z, null, 7, 5));
    add(P(G.cone(0.016, 0.016, 6), J.verm, x, 0.034, z + 0.004, { r: [Math.PI, 0, 0], s: [1, 1, 0.7], noCast: true }));
    add(cyl(0.0115, 0.012, 0.007, 7, J.verm, x, 0.064, z, FLAT));
    add(box(0.008, 0.008, 0.004, J.paper, x - 0.022, 0.004, z + 0.012, FLAT));
  } else if (quirk === 1) {
    // A bench in red felt under a red parasol, with a cup of tea left on it.
    const x = 0.11;
    const z = 0.08;
    add(box(0.08, 0.006, 0.034, J.verm, x, 0.034, z));
    for (const dx of [-0.032, 0.032]) for (const dz of [-0.012, 0.012]) add(box(0.005, 0.031, 0.005, J.woodDark, x + dx, 0.0155, z + dz, FLAT));
    add(cyl(0.008, 0.006, 0.01, 7, '#4a6a5a', x + 0.02, 0.042, z, FLAT));
    add(cyl(0.0022, 0.0022, 0.16, 4, J.woodLight, x - 0.045, 0.08, z - 0.02, FLAT));
    add(P(turned([[0, 0], [0.075, 0], [0.05, 0.018], [0.004, 0.032], [0, 0.034]], 12), J.verm, x - 0.045, 0.15, z - 0.02));
    add(P(turned([[0, -0.001], [0.074, -0.001], [0.002, 0.03]], 12), J.paper, x - 0.045, 0.15, z - 0.02, FLAT));
  } else {
    add(P(G.dod(0.03), J.stoneDark, 0.1, 0.014, 0.07, { s: [1.3, 0.7, 1] }));
    add(P(G.dome(0.03, 7, 2), J.moss, 0.1, 0.022, 0.07, { s: [1.2, 0.35, 0.9], noCast: true }));
  }
  const fall = drifting(g, `maple|${s % 3}`, reds, TH + 0.12, 0.15, 0.19, true);
  g.userData.tick = (env, ph = 0) => fall(env, ph);
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ the gate and the lanterns

/**
 * A vermilion gate, `w` between its pillars and a little taller than wide: black-socked pillars on
 * stone feet, the tie beam through them, a plain black plaque framed in gold under the black cap,
 * whose ends sweep up. By seed a straw rope with paper zigzags hangs across it, or a crow sits on
 * the cap and hops along it, or a pair of fox guardians in red bibs keep it.
 */
export function jpTorii({ w = 0.3, seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const add = (...m) => g.add(...m);
  const W = Math.max(0.12, Number(w) || 0.3);
  const r = mm(Math.max(0.009, W * 0.055));
  const H = mm(W * 1.02 + 0.03);
  const nukiY = mm(H * 0.7);
  const shimaY = mm(H * 0.86);
  // Pillars: stone feet, black socks, vermilion shafts that lean in a touch.
  for (const sx of [-1, 1]) {
    const x = mm((sx * W) / 2);
    add(cyl(r * 1.55, r * 1.95, 0.012, 8, J.stone, x, 0.006, 0));
    add(cyl(r * 1.12, r * 1.15, 0.03, 8, J.black, x, 0.027, 0));
    add(cyl(r * 0.9, r, H - 0.04, 8, J.verm, x, 0.012 + (H - 0.04) / 2, 0));
    add(cyl(r * 1.15, r * 1.15, 0.004, 8, J.gold, x, 0.042, 0, FLAT));
  }
  // The tie beam runs through the pillars and out past them, wedged.
  add(box(W + r * 5, r * 1.1, r * 0.95, J.verm, 0, nukiY, 0));
  for (const sx of [-1, 1]) add(box(r * 0.5, r * 1.5, r * 0.5, J.vermDark, mm((sx * W) / 2 + sx * r * 1.25), nukiY, mm(r * 0.6), FLAT));
  // The strut in the middle with its plaque: black, framed in gold, a gold crest instead of words.
  add(box(r * 1.2, shimaY - nukiY, r * 0.9, J.verm, 0, (nukiY + shimaY) / 2, 0));
  const ph = mm((shimaY - nukiY) * 0.92);
  add(box(mm(ph * 0.72), ph, 0.008, J.gold, 0, (nukiY + shimaY) / 2 + 0.006, mm(r * 0.5 + 0.004)));
  add(box(mm(ph * 0.58), mm(ph * 0.84), 0.003, J.black, 0, (nukiY + shimaY) / 2 + 0.006, mm(r * 0.5 + 0.009), FLAT));
  add(cyl(mm(ph * 0.14), mm(ph * 0.14), 0.002, 10, J.gold, 0, (nukiY + shimaY) / 2 + 0.006, mm(r * 0.5 + 0.011), { r: [RIGHT, 0, 0], noCast: true }));
  // The upper beams: a vermilion one and the black cap on it, both swept up at the ends.
  const L1 = mm(W + r * 7);
  const L2 = mm(W + r * 10);
  add(P(sweptBeam(L1, mm(r * 1.1), mm(r * 0.9), mm(r * 1.2), { cut: 0.2 }), J.verm, 0, shimaY, 0));
  add(P(sweptBeam(L2, mm(r * 1.3), mm(r * 1.9), mm(r * 1.7)), J.black, 0, mm(shimaY + r * 1.1), 0));
  add(P(sweptBeam(mm(L2 - 0.004), mm(r * 0.35), mm(r * 1.9), mm(r * 1.9), { cut: 0 }), '#3c3742', 0, mm(shimaY + r * 2.4), 0, FLAT));
  const capTop = mm(shimaY + r * 2.8);
  const kind = s % 3;
  if (kind === 1) {
    // The straw rope, thick in the middle, with paper zigzags hanging from it.
    const y = mm(nukiY - r * 1.3);
    add(P(bar([[-W / 2 + r, y, 0], [-W * 0.2, y - 0.018, 0], [0, y - 0.024, 0], [W * 0.2, y - 0.018, 0], [W / 2 - r, y, 0]].map((q) => q.map(mm)), mm(r * 0.55), { sides: 5, seg: 16 }), J.straw));
    for (const x of [-W * 0.22, 0, W * 0.22]) {
      const yy = y - (x ? 0.018 : 0.024) - 0.004;
      add(inked([[0, 0, 0.004, -0.008, 0.005], [0.004, -0.008, -0.002, -0.015, 0.005], [-0.002, -0.015, 0.004, -0.024, 0.005]], J.white, mm(x), mm(yy), mm(r * 0.6)));
      add(inked([[0, 0, 0.004, -0.008, 0.005], [0.004, -0.008, -0.002, -0.015, 0.005], [-0.002, -0.015, 0.004, -0.024, 0.005]], J.white, mm(x), mm(yy), mm(-r * 0.6), { r: [0, Math.PI, 0], noCast: true }));
    }
  } else if (kind === 2) {
    // A pair of fox guardians on plinths before it, in red bibs, one with a key in its mouth.
    for (const sx of [-1, 1]) {
      const x = mm(sx * (W / 2 + 0.03));
      const z = 0.07;
      add(box(0.034, 0.03, 0.034, J.stoneDark, x, 0.015, z));
      add(box(0.04, 0.005, 0.04, J.stone, x, 0.0325, z, FLAT));
      add(egg(0.012, 0.02, 0.014, J.stoneLight, x, 0.054, z));
      add(ball(0.01, J.stoneLight, x, 0.078, z + 0.004, null, 6, 4));
      add(P(G.cone(0.0055, 0.016, 4), J.stoneLight, x, 0.076, z + 0.016, { r: [RIGHT, 0, 0] }));
      for (const e of [-1, 1]) add(P(G.cone(0.0045, 0.012, 3), J.stoneLight, x + e * 0.006, 0.091, z + 0.002, FLAT));
      add(P(G.cone(0.006, 0.026, 4), J.stoneLight, x - sx * 0.012, 0.06, z - 0.014, { r: [-0.6, 0, -sx * 0.4] }));
      add(P(G.cone(0.014, 0.014, 6), J.verm, x, 0.062, z + 0.006, { r: [Math.PI, 0, 0], s: [1, 1, 0.7], noCast: true }));
      if (sx > 0) add(box(0.014, 0.003, 0.003, J.gold, x, 0.074, z + 0.02, FLAT));
    }
  }
  const ticks = [];
  if (kind === 2 || s % 4 === 3) {
    const crow = ghost(fuse('jpCrow', () => [
      egg(0.011, 0.011, 0.018, J.ink, 0, 0.013, 0),
      ball(0.0085, J.ink, 0, 0.027, 0.011, FLAT),
      P(G.cone(0.003, 0.012, 4), '#3a3640', 0, 0.026, 0.023, { r: [RIGHT, 0, 0], noCast: true }),
      box(0.009, 0.003, 0.016, J.ink, 0, 0.012, -0.02, { r: [-0.3, 0, 0], noCast: true }),
      box(0.002, 0.008, 0.002, '#3a3640', 0.004, 0.003, 0, FLAT), box(0.002, 0.008, 0.002, '#3a3640', -0.004, 0.003, 0, FLAT),
    ]));
    add(crow);
    ticks.push((env, p) => {
      const c = wrap(env.t * 0.6 + p, 2);
      const k = c < 1 ? smooth(c) : 1 - smooth(c - 1);
      const x = mm(-W * 0.25 + k * W * 0.4);
      const lift = Math.abs((2 * x) / L2) ** 2.6 * r * 1.9;
      crow.position.set(x, capTop + lift + Math.abs(Math.sin(env.t * 6)) * 0.008 * (c % 1 > 0.1 && c % 1 < 0.9 ? 1 : 0), 0);
      crow.rotation.y = c < 1 ? RIGHT : -RIGHT;
    });
  }
  if (ticks.length) {
    g.userData.tick = (env, p = 0) => {
      for (const t of ticks) t(env, p);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

/** A hexagonal roof with corners curled up, standing on y = 0: for lanterns and pavilions. */
function curlRoof(r, h, color, curl = J.stone, seg = 6) {
  const p = [P(turned([[0, 0], [r, 0.002], [r * 0.92, h * 0.25], [r * 0.4, h * 0.75], [r * 0.12, h], [0, h]].map((q) => q.map(mm)), seg), color)];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * TAU;
    p.push(P(G.ico(mm(r * 0.12), 0), curl, mm(Math.sin(a) * r * 0.97), mm(r * 0.1), mm(Math.cos(a) * r * 0.97), FLAT));
  }
  return p;
}

/**
 * A stone garden lantern. `kind` 0: the tall one, a hexagonal post on a base and a firebox with
 * its windows lit under a curled roof and a jewel on top, moss on its shoulders and a small frog on
 * its base; 1: the snow-viewing one, low on three bowed legs under a wide cap; 2: a bronze
 * lantern gone green, hanging from a wooden post by its chain and swinging a little.
 */
export function jpStoneLantern({ kind = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const k = Math.max(0, Math.min(2, Math.round(kind) || 0));
  const flame = () => glow('#ffe39a', '#ffb43a', 0.9);
  if (k === 0) {
    add(cyl(0.04, 0.046, 0.016, 6, J.stoneDark, 0, 0.008, 0));
    add(P(turned([[0.035, 0], [0.03, 0.012], [0.02, 0.02], [0, 0.02]], 6), J.stone, 0, 0.016, 0));
    add(cyl(0.013, 0.015, 0.11, 6, J.stone, 0, 0.09, 0));
    for (const y of [0.06, 0.12]) add(cyl(0.017, 0.017, 0.005, 6, J.stoneDark, 0, y, 0, FLAT));
    add(P(turned([[0, 0], [0.018, 0], [0.04, 0.012], [0.042, 0.02], [0, 0.02]], 6), J.stone, 0, 0.144, 0));
    // The firebox: four posts round a lit core, a window front and back.
    add(box(0.044, 0.042, 0.044, J.stone, 0, 0.185, 0));
    add(box(0.024, 0.024, 0.046, flame(), 0, 0.188, 0, FLAT));
    add(box(0.046, 0.024, 0.024, flame(), 0, 0.188, 0, FLAT));
    add(P(G.cyl(0.006, 0.006, 0.0025, 12), J.ink, 0, 0.188, 0.023, { r: [RIGHT, 0, 0], noCast: true }));
    add(...curlRoof(0.058, 0.038, J.stone, J.stoneDark).map((m) => {
      m.position.y += 0.206;
      return m;
    }));
    add(P(turned([[0, 0], [0.012, 0.002], [0.014, 0.01], [0.008, 0.02], [0.002, 0.03], [0, 0.032]], 8), J.stone, 0, 0.244, 0));
    // Moss on the shoulders and the base, and a small green frog on the base.
    add(P(G.dome(0.024, 7, 2), J.moss, 0.022, 0.212, 0.01, { s: [1, 0.35, 0.8], noCast: true }));
    add(P(G.dome(0.03, 7, 2), J.mossDark, -0.02, 0.016, 0.018, { s: [1, 0.3, 0.7], noCast: true }));
    add(egg(0.008, 0.006, 0.009, '#6fce58', 0.026, 0.02, 0.03));
    for (const e of [-1, 1]) add(ball(0.0028, '#6fce58', 0.026 + e * 0.004, 0.026, 0.036, FLAT, 5, 3));
    return g;
  }
  if (k === 1) {
    // Three bowed legs on a flat stone.
    add(P(G.dod(0.05), J.stoneDark, 0, 0.004, 0, { s: [1.2, 0.18, 1.1] }));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      add(P(bar([[Math.sin(a) * 0.05, 0.008, Math.cos(a) * 0.05], [Math.sin(a) * 0.045, 0.03, Math.cos(a) * 0.045], [Math.sin(a) * 0.026, 0.05, Math.cos(a) * 0.026]].map((q) => q.map(mm)), 0.006, { sides: 4, seg: 6 }), J.stone));
    }
    add(cyl(0.034, 0.03, 0.008, 6, J.stone, 0, 0.054, 0));
    add(P(G.cyl(0.024, 0.024, 0.032, 6), J.stone, 0, 0.074, 0));
    add(box(0.016, 0.02, 0.05, flame(), 0, 0.074, 0, FLAT));
    add(box(0.05, 0.02, 0.016, flame(), 0, 0.074, 0, FLAT));
    // The wide cap, much wider than the lantern, and its little knob.
    add(...curlRoof(0.085, 0.04, J.stone, J.stoneDark).map((m) => {
      m.position.y += 0.09;
      return m;
    }));
    add(P(turned([[0, 0], [0.01, 0.002], [0.011, 0.008], [0.004, 0.016], [0, 0.018]], 7), J.stone, 0, 0.128, 0));
    add(P(G.dome(0.04, 8, 2), J.moss, -0.02, 0.112, 0.01, { s: [1, 0.25, 0.8], noCast: true }));
    return g;
  }
  // The hanging bronze lantern on its post.
  add(box(0.016, 0.3, 0.016, J.woodDark, -0.07, 0.15, 0));
  add(cyl(0.016, 0.02, 0.012, 6, J.stoneDark, -0.07, 0.006, 0));
  add(box(0.1, 0.014, 0.014, J.woodDark, -0.03, 0.29, 0));
  add(box(0.006, 0.05, 0.006, J.woodDark, -0.055, 0.265, 0, { r: [0, 0, -0.8] }));
  add(box(0.018, 0.004, 0.018, J.bronzeDark, 0.0, 0.282, 0, FLAT));
  const lamp = live(group(0, 0.28, 0));
  for (let i = 0; i < 4; i++) lamp.add(P(G.tor(0.003, 0.0009, 3, 6), J.bronzeDark, 0, -0.004 - i * 0.0055, 0, { r: [0, i * RIGHT, 0], noCast: true }));
  const top = -0.027;
  lamp.add(...curlRoof(0.034, 0.024, J.bronze, J.gold).map((m) => {
    m.position.y += top - 0.024 + 0.002;
    m.noCast = false;
    return m;
  }));
  lamp.add(P(G.cyl(0.02, 0.02, 0.04, 6), flame(), 0, top - 0.048, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + TAU / 12;
    lamp.add(box(0.004, 0.042, 0.004, J.bronze, mm(Math.sin(a) * 0.021), top - 0.048, mm(Math.cos(a) * 0.021), FLAT));
  }
  lamp.add(cyl(0.024, 0.02, 0.008, 6, J.bronze, 0, top - 0.072, 0));
  lamp.add(P(G.cone(0.006, 0.012, 6), J.gold, 0, top - 0.082, 0, { r: [Math.PI, 0, 0], noCast: true }));
  add(ghost(lamp));
  g.userData.tick = (env, ph = 0) => {
    lamp.rotation.set(Math.sin(env.t * 1.1 + ph) * 0.06, 0, Math.sin(env.t * 0.8 + ph * 2) * 0.05);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ the street

const FRONT = 0.085; // the front wall of a house
const BACK = -0.1;
const TW = 0.01; // a wall's thickness
const DARK_IN = '#3a2a26'; // the dark inside behind a lattice or an open front
const LATTICE = ['#5e3622', '#7a4a2e', '#8e3a2a', '#4e3028'];
const PLASTERS = ['#f7f0e1', '#f2e6cf', '#ece3d3', '#f6ead2'];
const TILES = ['#5b6276', '#4f566a', '#66708a', '#585a68'];
const NOREN = [['#24427e', '#fffaf0'], ['#8e3a2a', '#fffaf0'], ['#2f5a3a', '#fffaf0'], ['#4a2f5e', '#ffcb47'], ['#e8d9b0', '#24427e'], ['#c8232c', '#fffaf0']];

/**
 * A tiled roof whose ridge runs along the row: `w` wide, from the back wall to the eave over
 * `front`, rising `rise`, with rows of round tiles down both slopes, a ridge cap and its end tiles.
 */
function kawara(add, w, y, rise, color, { front = FRONT, back = BACK, over = 0.028, side = 0.012, ribs = true } = {}) {
  const z0 = back - 0.012;
  const z1 = front + over;
  const d = mm(z1 - z0);
  const cz = mm((z0 + z1) / 2);
  const W = mm(w + side * 2);
  add(P(ridgeRoof(d, W, mm(rise)), color, 0, y, cz, { r: [0, RIGHT, 0] }));
  const half = d / 2;
  const slope = Math.atan2(rise, half);
  const sl = mm(Math.hypot(rise, half) + 0.006);
  if (ribs) {
    const n = Math.max(3, Math.round(W / 0.017));
    for (let i = 0; i < n; i++) {
      const x = mm(-W / 2 + (W * (i + 0.5)) / n);
      for (const s of [1, -1]) {
        add(P(G.cyl(0.0034, 0.0034, sl, 3), tone(color, 0.05), x, mm(y + rise / 2 + 0.002), mm(cz + (s * half) / 2), { r: [RIGHT + s * slope, 0, 0], noCast: true }));
      }
    }
  }
  // The ridge cap, its two end tiles, and the dark fascia under the eave.
  add(box(W + 0.004, 0.012, 0.016, tone(color, -0.08), 0, y + rise + 0.003, cz));
  for (const s of [-1, 1]) add(box(0.012, 0.024, 0.022, tone(color, -0.08), mm((s * W) / 2), y + rise + 0.004, cz));
  add(box(W, 0.006, 0.006, J.woodDark, 0, y + 0.001, mm(z1 - 0.003), FLAT));
}

/** A pent roof of tiles over the ground floor: from the wall at `front` out by `out`, dropping as it goes. */
function pentRoof(add, w, y, out, color, front = FRONT) {
  const drop = out * 0.55;
  const slope = Math.atan2(drop, out);
  const len = mm(Math.hypot(out, drop) + 0.004);
  add(box(w, 0.007, len, color, 0, mm(y - drop / 2), mm(front + out / 2), { r: [slope, 0, 0] }));
  const n = Math.max(3, Math.round(w / 0.017));
  for (let i = 0; i < n; i++) {
    add(P(G.cyl(0.003, 0.003, len, 3), tone(color, 0.05), mm(-w / 2 + (w * (i + 0.5)) / n), mm(y - drop / 2 + 0.005), mm(front + out / 2), { r: [RIGHT + slope, 0, 0], noCast: true }));
  }
  add(box(w, 0.006, 0.006, J.woodDark, 0, mm(y - drop - 0.001), mm(front + out - 0.002), FLAT));
  // The bracket under each end.
  for (const s of [-1, 1]) add(box(0.005, 0.005, mm(out * 0.8), J.woodDark, mm(s * (w / 2 - 0.006)), mm(y - drop - 0.004), mm(front + out * 0.4), FLAT));
}

/** Upright lattice bars over an opening `w` by `h`, its foot at y: the front of a townhouse. */
function lattice(add, x, y, w, h, color, front = FRONT, pitch = 0.0075) {
  add(box(w, h, 0.003, DARK_IN, x, y + h / 2, front - 0.004, FLAT));
  const list = [];
  const n = Math.max(2, Math.round(w / pitch));
  for (let i = 0; i <= n; i++) {
    const bx = -w / 2 + (w * i) / n;
    list.push([bx, 0, bx, h, i % 4 === 0 ? 0.003 : 0.002]);
  }
  list.push([-w / 2, h * 0.86, w / 2, h * 0.86, 0.003], [-w / 2, 0.002, w / 2, 0.002, 0.004]);
  add(inked(list, color, x, y, front + 0.001));
}

/** A door curtain of three panels hung from a rod, a crest on the middle one. */
function norenParts(add, x, y, w, h, [cloth, mark], front = FRONT) {
  add(cyl(0.002, 0.002, mm(w + 0.012), 4, J.woodDark, x, y, mm(front + 0.008), { r: [0, 0, RIGHT], noCast: true }));
  for (let i = 0; i < 3; i++) {
    const px = mm(x + (i - 1) * (w / 3));
    add(box(mm(w / 3 - 0.002), h, 0.002, cloth, px, mm(y - h / 2), mm(front + 0.008 + (i === 1 ? 0.001 : 0)), { r: [(i - 1) * 0.06, 0, 0] }));
  }
  add(P(G.tor(mm(h * 0.18), mm(h * 0.035), 3, 10), mark, x, mm(y - h * 0.42), mm(front + 0.0105), FLAT));
}

/** A paper lantern, hanging with its top at y: a ribbed body between black caps. */
function chochinParts(x, y, z, r, body, { cap = J.ink, mark = null } = {}) {
  const h = r * 2.6;
  const p = [
    P(turned([[0, 0], [r * 0.7, 0.002], [r, h * 0.3], [r, h * 0.7], [r * 0.7, h - 0.002], [0, h]].map((q) => q.map(mm)), 8), body, x, mm(y - h), z),
    cyl(r * 0.72, r * 0.72, 0.004, 8, cap, x, mm(y - 0.002), z, FLAT),
    cyl(r * 0.72, r * 0.72, 0.004, 8, cap, x, mm(y - h + 0.002), z, FLAT),
  ];
  if (mark) {
    // A crest on the front: a ring round three small dots, no writing.
    const cz = mm(z + r + 0.0006);
    p.push(P(G.tor(mm(r * 0.48), mm(Math.max(0.0007, r * 0.09)), 3, 12), mark, x, mm(y - h / 2), cz, { noCast: true }));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + RIGHT;
      p.push(P(G.cyl(mm(r * 0.12), mm(r * 0.12), 0.0015, 5), mark, mm(x + Math.cos(a) * r * 0.22), mm(y - h / 2 + Math.sin(a) * r * 0.22), cz, { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  return p;
}
const redLantern = () => glow('#ff4a32', '#ff2a10', 0.55);
const paperLantern = () => glow('#fff1d0', '#ffcf7a', 0.5);

/** A curved fence of split bamboo at the foot of a wall, keeping dogs and rain off it. */
function inuyarai(add, x, w, front = FRONT) {
  add(P(G.cyl(0.026, 0.026, mm(w), 7, Math.PI / 2), '#9a7444', x, 0.0, mm(front - 0.002), { r: [0, 0, RIGHT], noCast: true }));
  const list = [];
  const n = Math.max(2, Math.round(w / 0.012));
  for (let i = 0; i <= n; i++) list.push([-w / 2 + (w * i) / n, 0, -w / 2 + (w * i) / n, 0.024, 0.0016]);
  add(inked(list, '#6e5030', x, 0.0, mm(front + 0.0262)));
}

/** A pyramid of red fire buckets on a stand. */
function buckets(add, x, z) {
  add(box(0.04, 0.012, 0.018, J.woodDark, x, 0.006, z));
  for (const [dx, y] of [[-0.012, 0.012], [0, 0.012], [0.012, 0.012], [-0.006, 0.024], [0.006, 0.024], [0, 0.036]]) add(cyl(0.0065, 0.005, 0.012, 7, J.verm, mm(x + dx), mm(y + 0.006), z, FLAT));
}

/** A potted plant on the street: by `k` a small pine, a morning glory up a cane, or a round shrub. */
function potParts(add, x, z, k) {
  add(cyl(0.011, 0.008, 0.016, 7, ['#6a4a3a', '#3d5a7a', '#a8603a'][k % 3], x, 0.008, z));
  if (k % 3 === 0) {
    add(cyl(0.002, 0.002, 0.02, 4, J.bark, x, 0.026, z, FLAT));
    add(egg(0.015, 0.006, 0.012, J.pine, x + 0.004, 0.036, z, { w: 6, h: 3 }));
  } else if (k % 3 === 1) {
    add(cyl(0.0012, 0.0012, 0.05, 3, J.woodLight, x, 0.04, z, FLAT));
    for (let i = 0; i < 3; i++) add(cyl(0.0045, 0.0015, 0.004, 6, i % 2 ? '#5a7af0' : '#c06ae8', mm(x + (i - 1) * 0.005), mm(0.03 + i * 0.012), mm(z + 0.004), { r: [1.2, 0, 0], noCast: true }));
    add(P(G.ico(0.01, 0), J.leaf, x, 0.024, z, FLAT));
  } else {
    add(P(G.ico(0.014, 0), J.leafDark, x, 0.026, z));
  }
}

/** The back of a house: a plaster band with a window or two, and a drainpipe. */
function backWall(H, h, plaster = J.plaster) {
  const { w, add, i } = H;
  const y = mm(h * 0.55);
  add(box(mm(w - 0.014), mm(h * 0.4), 0.003, plaster, 0, mm(y + h * 0.2), BACK - 0.0015, FLAT));
  const list = [];
  const cols = w > 0.22 ? 2 : 1;
  for (let c = 0; c < cols; c++) {
    const x = cols > 1 ? (c - 0.5) * w * 0.45 : 0;
    list.push([x - 0.014, 0, x + 0.014, 0, 0.026]);
  }
  add(inked(list, J.glass, 0, mm(y + h * 0.2), BACK - 0.0035, { r: [0, Math.PI, 0], noCast: true }));
  add(cyl(0.003, 0.003, h, 4, '#7a7a86', mm((i % 2 ? 1 : -1) * (w / 2 - 0.01)), h / 2, BACK - 0.005, FLAT));
}

// ---- the four styles: each builds one house about x = 0 in H.house, w wide

function machiyaHouse(H) {
  const { w, Q, add } = H;
  const wood = pick(Q, LATTICE);
  const plaster = pick(Q, PLASTERS);
  const tile = pick(Q, TILES);
  const storeys = Q() < 0.18 ? 1 : 2;
  const g0 = mm(0.1 + Q() * 0.02);
  const up = storeys === 2 ? mm(0.075 + Q() * 0.03) : 0;
  const h = mm(g0 + up);
  // The body, and the posts that frame the front.
  add(box(w, h, mm(FRONT - TW - BACK), wood, 0, h / 2, mm((FRONT - TW + BACK) / 2)));
  for (const s of [-1, 1]) add(box(0.008, h, 0.012, J.woodDark, mm(s * (w / 2 - 0.004)), h / 2, FRONT - 0.004));
  add(box(w, 0.008, 0.012, J.woodDark, 0, g0 - 0.004, FRONT - 0.004));
  // The ground floor: a door with its curtain, the rest lattice.
  const doorW = 0.05;
  const dx = mm((Q() < 0.5 ? -1 : 1) * (w / 2 - doorW / 2 - 0.012));
  const lw = mm(w - doorW - 0.03);
  const lx = mm(dx > 0 ? -w / 2 + 0.008 + lw / 2 : w / 2 - 0.008 - lw / 2);
  lattice(add, lx, 0.012, lw, mm(g0 - 0.022), wood);
  add(box(lw, 0.012, 0.006, J.stoneDark, lx, 0.006, FRONT + 0.002, FLAT));
  add(box(doorW, mm(g0 - 0.014), 0.003, DARK_IN, dx, mm((g0 - 0.014) / 2), FRONT - 0.003, FLAT));
  add(box(0.02, mm(g0 - 0.03), 0.002, '#f6e9c8', mm(dx - 0.012), mm((g0 - 0.03) / 2 + 0.004), FRONT - 0.001, FLAT));
  norenParts(add, dx, mm(g0 - 0.016), doorW, 0.034, pick(Q, NOREN));
  if (Q() < 0.5) inuyarai(add, lx, lw);
  else add(box(mm(lw * 0.6), 0.004, 0.022, J.woodLight, lx, 0.024, FRONT + 0.014), box(0.004, 0.022, 0.004, J.woodDark, mm(lx - lw * 0.25), 0.011, FRONT + 0.02, FLAT), box(0.004, 0.022, 0.004, J.woodDark, mm(lx + lw * 0.25), 0.011, FRONT + 0.02, FLAT));
  pentRoof(add, mm(w + 0.004), mm(g0 + 0.012), 0.038, tile);
  if (storeys === 2) {
    const uw = mm(w * 0.62);
    const kind = Math.floor(Q() * 3);
    if (kind === 0) {
      // Plaster with the slatted windows of the low upper storey.
      add(box(mm(w - 0.012), mm(up - 0.012), 0.004, plaster, 0, mm(g0 + 0.012 + (up - 0.012) / 2), FRONT - 0.002));
      const slots = [];
      const n = Math.max(3, Math.round(uw / 0.014));
      for (let i = 0; i < n; i++) slots.push([mm(-uw / 2 + (uw * (i + 0.5)) / n), 0.018, 0.0055, mm(up - 0.048), 0]);
      add(P(pierced(uw, mm(up - 0.012), 0.004, slots), plaster, 0, mm(g0 + 0.012), FRONT + 0.001));
      add(box(mm(uw + 0.006), mm(up - 0.038), 0.002, DARK_IN, 0, mm(g0 + 0.03 + (up - 0.048) / 2), FRONT + 0.0005, FLAT));
    } else if (kind === 1) {
      // A wooden lattice window with a bamboo blind half down.
      lattice(add, 0, mm(g0 + 0.02), uw, mm(up - 0.03), wood, FRONT, 0.009);
      add(box(mm(uw * 0.9), mm((up - 0.03) * 0.5), 0.002, J.straw, 0, mm(g0 + 0.02 + (up - 0.03) * 0.75), FRONT + 0.004, FLAT));
      add(cyl(0.004, 0.004, mm(uw * 0.9), 5, J.strawDark, 0, mm(g0 + 0.02 + (up - 0.03) * 0.5), FRONT + 0.006, { r: [0, 0, RIGHT], noCast: true }));
    } else {
      // A little railed balcony with a futon airing over the rail.
      add(box(mm(w - 0.012), mm(up - 0.012), 0.004, plaster, 0, mm(g0 + 0.012 + (up - 0.012) / 2), FRONT - 0.004));
      add(box(uw, mm(up - 0.03), 0.003, pane(), 0, mm(g0 + 0.035), FRONT - 0.001, FLAT));
      add(box(mm(uw + 0.01), 0.004, 0.024, wood, 0, mm(g0 + 0.016), FRONT + 0.012));
      add(box(mm(uw + 0.01), 0.004, 0.004, wood, 0, mm(g0 + 0.044), FRONT + 0.022));
      for (let i = 0; i <= 6; i++) add(box(0.003, 0.028, 0.003, wood, mm(-uw / 2 - 0.005 + ((uw + 0.01) * i) / 6), mm(g0 + 0.03), FRONT + 0.022, FLAT));
      const futon = pick(Q, ['#ff9fb8', '#8fd3f4', '#ffe27a', '#a6e3b8']);
      add(box(mm(uw * 0.55), 0.006, 0.03, futon, mm(-uw * 0.12), mm(g0 + 0.047), FRONT + 0.022));
      add(box(mm(uw * 0.55), 0.028, 0.005, futon, mm(-uw * 0.12), mm(g0 + 0.034), FRONT + 0.036));
      add(box(mm(uw * 0.55), 0.024, 0.005, futon, mm(-uw * 0.12), mm(g0 + 0.036), FRONT + 0.009));
    }
  }
  kawara(add, w, h, mm(0.045 + Q() * 0.015), tile);
  backWall(H, h, plaster);
  H.top = h + 0.05;
  H.ledge = [mm(-dx * 0.6), mm(g0 + 0.012 - 0.01), mm(FRONT + 0.02)];
  if (Q() < 0.4) buckets(add, mm(-dx * 0.7), FRONT + 0.02);
  else if (Q() < 0.6) potParts(add, mm(-dx * 0.7), FRONT + 0.02, H.i + 1);
  if (Q() < 0.5) {
    // A paper lantern sign at the door, standing on its foot.
    const sx = mm(dx - Math.sign(dx) * (doorW * 0.5 + 0.016));
    add(box(0.022, 0.044, 0.022, paperLantern(), sx, 0.034, FRONT + 0.022));
    add(box(0.026, 0.004, 0.026, J.ink, sx, 0.058, FRONT + 0.022, FLAT));
    add(box(0.018, 0.012, 0.018, J.ink, sx, 0.006, FRONT + 0.022, FLAT));
    add(P(G.cyl(0.006, 0.006, 0.002, 8), J.verm, sx, 0.036, FRONT + 0.0335, { r: [RIGHT, 0, 0], noCast: true }));
  }
}

const GOODS = ['greens', 'sweets', 'bowls', 'parasols', 'fish', 'tea'];
function shopHouse(H) {
  const { w, Q, add } = H;
  const wood = pick(Q, LATTICE);
  const plaster = pick(Q, PLASTERS);
  const tile = pick(Q, TILES);
  const g0 = mm(0.105 + Q() * 0.015);
  const up = mm(0.07 + Q() * 0.025);
  const h = mm(g0 + up);
  add(box(w, h, mm(FRONT - TW - BACK), plaster, 0, h / 2, mm((FRONT - TW + BACK) / 2)));
  for (const s of [-1, 1]) add(box(0.009, g0, 0.014, J.woodDark, mm(s * (w / 2 - 0.0045)), g0 / 2, FRONT - 0.003));
  add(box(w, 0.012, 0.014, J.woodDark, 0, g0 - 0.006, FRONT - 0.003));
  // The open front: the shop's dark inside, its counter, its goods on stepped shelves.
  const ow = mm(w - 0.018);
  add(box(ow, mm(g0 - 0.012), 0.003, '#4a3630', 0, mm((g0 - 0.012) / 2), FRONT - 0.03, FLAT));
  add(box(ow, 0.006, 0.03, J.woodDark, 0, 0.003, FRONT - 0.015, FLAT));
  add(box(ow, 0.026, 0.026, J.woodLight, 0, 0.013, FRONT + 0.004));
  add(box(ow, 0.016, 0.02, J.woodLight, 0, 0.034, FRONT - 0.016));
  const goods = GOODS[(H.deal + H.i) % GOODS.length];
  const n = Math.max(3, Math.round(ow / 0.026));
  for (let i = 0; i < n; i++) {
    const x = mm(-ow / 2 + (ow * (i + 0.5)) / n);
    if (goods === 'greens') {
      add(box(0.02, 0.008, 0.018, '#c99b63', x, 0.03, FRONT + 0.004, FLAT));
      const c = ['#7ed65a', '#ff9a3c', '#f2f0e0', '#c8232c', '#ffcb47'][i % 5];
      if (i % 5 === 2) for (const dz of [-0.004, 0.004]) add(P(G.cone(0.004, 0.026, 5), c, x, 0.036, mm(FRONT + 0.004 + dz), { r: [RIGHT, 0, 0.3], noCast: true }));
      else for (const dx of [-0.005, 0.005]) add(ball(0.006, c, mm(x + dx), 0.038, FRONT + 0.004, FLAT));
      add(ball(0.007, ['#4fb85a', '#ffcb47', '#ff9a3c'][i % 3], x, 0.049, FRONT - 0.016, FLAT));
    } else if (goods === 'sweets') {
      add(box(0.022, 0.01, 0.018, '#e8f6ff', x, 0.031, FRONT + 0.004, FLAT));
      for (const [k, dx] of [-0.006, 0, 0.006].entries()) add(ball(0.0035, ['#ff9fb8', '#ffffff', '#a6e3b8', '#ffe27a'][(i + k) % 4], mm(x + dx), 0.038, FRONT + 0.004, FLAT));
      add(cyl(0.007, 0.007, 0.008, 6, ['#ff9fb8', '#a6e3b8', '#c8b2f4'][i % 3], x, 0.046, FRONT - 0.016, FLAT));
    } else if (goods === 'bowls') {
      for (let k = 0; k < 3; k++) add(cyl(0.009 - k * 0.001, 0.005 - k * 0.001, 0.005, 7, ['#3f6aa8', '#e8e0d0', '#8a5a3c', '#5aa08a'][(i + k) % 4], x, mm(0.029 + k * 0.004), FRONT + 0.004, FLAT));
      add(cyl(0.006, 0.008, 0.012, 7, ['#e8e0d0', '#3f6aa8'][i % 2], x, 0.048, FRONT - 0.016, FLAT));
    } else if (goods === 'parasols') {
      add(P(turned([[0, 0], [0.012, 0], [0.002, 0.01], [0, 0.011]], 8), ['#e8452c', '#24427e', '#ffcb47', '#ff8fb0'][i % 4], x, 0.03, FRONT + 0.008, { r: [-1.1, 0, 0] }));
      add(cyl(0.0015, 0.0015, 0.04, 3, J.woodDark, x, 0.062, FRONT - 0.016, FLAT));
      add(P(G.cone(0.006, 0.03, 6), ['#ffcb47', '#e8452c', '#24427e'][i % 3], x, 0.07, FRONT - 0.016, FLAT));
    } else if (goods === 'fish') {
      add(box(0.022, 0.004, 0.018, '#dff4ff', x, 0.028, FRONT + 0.004, FLAT));
      add(egg(0.009, 0.0035, 0.004, ['#b8c4d4', '#ff8a6a', '#9aa8bc'][i % 3], x, 0.032, FRONT + 0.004, { r: [0, 0.4, 0] }));
      add(egg(0.006, 0.004, 0.004, '#c8232c', x, 0.047, FRONT - 0.016, FLAT));
    } else {
      add(cyl(0.006, 0.006, 0.016, 7, ['#2f5a3a', '#8e3a2a', '#24427e', '#c99b63'][i % 4], x, 0.034, FRONT + 0.004, FLAT));
      add(cyl(0.0062, 0.0062, 0.003, 7, J.gold, x, 0.043, FRONT + 0.004, FLAT));
      add(box(0.016, 0.012, 0.012, '#7ac25a', x, 0.048, FRONT - 0.016, FLAT));
    }
  }
  // A cloth awning over the front, and lanterns hung from its edge.
  const [cloth, mark] = pick(Q, NOREN);
  add(box(mm(w + 0.004), 0.004, 0.036, cloth, 0, mm(g0 + 0.002), mm(FRONT + 0.016), { r: [0.3, 0, 0] }));
  add(box(mm(w + 0.004), 0.012, 0.003, cloth, 0, mm(g0 - 0.008), mm(FRONT + 0.033)));
  for (const s of [-1, 1]) add(P(G.cyl(0.0045, 0.0045, 0.002, 8), mark, mm(s * w * 0.25), mm(g0 - 0.008), mm(FRONT + 0.035), { r: [RIGHT, 0, 0], noCast: true }));
  for (const s of w > 0.18 ? [-1, 1] : [1]) add(...chochinParts(mm(s * (w / 2 - 0.02)), mm(g0 - 0.016), mm(FRONT + 0.03), 0.009, Q() < 0.5 ? redLantern() : paperLantern(), { mark: s > 0 ? J.ink : null }));
  // The upper floor: plaster, a lattice window, a hanging sign board without a word on it.
  add(box(mm(w - 0.01), mm(up - 0.01), 0.004, plaster, 0, mm(g0 + (up - 0.01) / 2 + 0.006), FRONT - 0.002));
  lattice(add, 0, mm(g0 + 0.018), mm(w * 0.55), mm(up - 0.032), wood, FRONT, 0.009);
  add(box(mm(w * 0.4), 0.02, 0.006, J.woodLight, 0, mm(h - 0.008), FRONT + 0.006));
  add(box(mm(w * 0.4 - 0.008), 0.012, 0.002, J.woodDark, 0, mm(h - 0.008), FRONT + 0.0095, FLAT));
  add(P(G.cyl(0.004, 0.004, 0.002, 8), J.gold, 0, mm(h - 0.008), FRONT + 0.011, { r: [RIGHT, 0, 0], noCast: true }));
  kawara(add, w, h, mm(0.04 + Q() * 0.015), tile);
  backWall(H, h, tone(plaster, -0.04));
  H.top = h + 0.045;
  H.ledge = null;
  if (Q() < 0.6) {
    // A banner on its pole: a field of colour with a crest and a border.
    const bx = mm((Q() < 0.5 ? -1 : 1) * (w / 2 - 0.006));
    const bz = FRONT + 0.065;
    const c = pick(Q, ['#e8452c', '#24427e', '#2fa88a', '#ffcb47', '#7a5cc9']);
    add(cyl(0.0018, 0.0018, 0.17, 4, J.woodDark, bx, 0.085, bz, FLAT));
    add(box(0.003, 0.003, 0.03, J.woodDark, bx, 0.165, mm(bz - 0.015), FLAT));
    add(box(0.026, 0.12, 0.002, c, bx, 0.104, mm(bz - 0.015), { r: [0, RIGHT, 0] }));
    add(box(0.028, 0.008, 0.0025, J.white, bx, 0.16, mm(bz - 0.015), { r: [0, RIGHT, 0], noCast: true }));
    add(P(G.cyl(0.007, 0.007, 0.003, 8), J.white, bx, 0.115, mm(bz - 0.015), { r: [0, 0, RIGHT], noCast: true }));
  }
}

function izakayaHouse(H) {
  const { w, Q, add } = H;
  const wood = pick(Q, ['#5e3622', '#4e3028', '#6a3a28']);
  const tile = pick(Q, TILES);
  const g0 = mm(0.1 + Q() * 0.015);
  const up = mm(0.075 + Q() * 0.02);
  const h = mm(g0 + up);
  add(box(w, h, mm(FRONT - TW - BACK), wood, 0, h / 2, mm((FRONT - TW + BACK) / 2)));
  // A sliding door of lit paper panes in a wooden grid, and the red-and-white short curtain.
  const dw = mm(Math.min(0.08, w * 0.45));
  const dx = mm((Q() < 0.5 ? -1 : 1) * (w * 0.18));
  add(box(dw, mm(g0 - 0.018), 0.003, glow('#fff1d0', '#ffc46a', 0.55), dx, mm((g0 - 0.018) / 2 + 0.004), FRONT - 0.002, FLAT));
  const grid = [];
  for (let i = 0; i <= 4; i++) grid.push([-dw / 2 + (dw * i) / 4, 0, -dw / 2 + (dw * i) / 4, g0 - 0.018, i % 2 ? 0.0018 : 0.0035]);
  for (let i = 1; i < 5; i++) grid.push([-dw / 2, ((g0 - 0.018) * i) / 5, dw / 2, ((g0 - 0.018) * i) / 5, 0.0018]);
  add(inked(grid, J.woodDark, dx, 0.004, FRONT + 0.0005));
  norenParts(add, dx, mm(g0 - 0.012), dw, 0.024, ['#c8232c', '#fffaf0']);
  // The red lanterns either side of the door, their crests black.
  for (const s of [-1, 1]) add(...chochinParts(mm(dx + s * (dw / 2 + 0.016)), mm(g0 - 0.004), mm(FRONT + 0.016), 0.013, redLantern(), { mark: J.ink }));
  // The rest of the front: boarded, with a little barred window.
  const rest = mm((w - dw) / 2 - 0.02);
  const rx = mm(dx > 0 ? -w / 2 + 0.006 + rest / 2 : w / 2 - 0.006 - rest / 2);
  if (rest > 0.03) lattice(add, rx, mm(g0 * 0.4), rest, mm(g0 * 0.4), J.woodLight, FRONT, 0.008);
  // Crates of bottles stacked by the wall.
  const cx = mm(dx > 0 ? -w / 2 + 0.03 : w / 2 - 0.03);
  for (const [dy, ddx, c] of [[0.009, -0.011, '#ffcb47'], [0.009, 0.011, '#e8452c'], [0.027, 0, '#ffcb47']]) {
    add(box(0.022, 0.018, 0.02, c, mm(cx + ddx), dy, FRONT + 0.018));
    for (const bx of [-0.005, 0.005]) add(cyl(0.0028, 0.0028, 0.008, 5, '#5a3a20', mm(cx + ddx + bx), mm(dy + 0.012), FRONT + 0.018, FLAT));
  }
  pentRoof(add, mm(w + 0.004), mm(g0 + 0.012), 0.032, tile);
  lattice(add, 0, mm(g0 + 0.02), mm(w * 0.6), mm(up - 0.03), J.woodLight, FRONT, 0.008);
  add(box(mm(w * 0.6), mm(up - 0.03), 0.002, glow('#fff1d0', '#ffc46a', 0.35), 0, mm(g0 + 0.02 + (up - 0.03) / 2), FRONT - 0.0035, FLAT));
  kawara(add, w, h, mm(0.04 + Q() * 0.012), tile);
  backWall(H, h);
  // The stovepipe up the side, its cap above the eave.
  const px = mm((dx > 0 ? 1 : -1) * (w / 2 - 0.014));
  add(cyl(0.006, 0.006, h + 0.05, 6, '#7a7a86', px, mm((h + 0.05) / 2), FRONT + 0.034));
  for (const y of [g0 * 0.5, g0 + 0.03]) add(box(0.004, 0.004, 0.03, '#5a5a66', px, mm(y), FRONT + 0.02, FLAT));
  add(P(G.cone(0.012, 0.01, 6), '#5a5a66', px, mm(h + 0.056), FRONT + 0.034));
  H.stack = [px, mm(h + 0.065), FRONT + 0.034];
  H.top = h + 0.04;
  H.ledge = [mm(-px * 0.5), mm(g0 + 0.005), mm(FRONT + 0.022)];
}

const MODERN_WALLS = ['#e8e4dc', '#d7d2c8', '#f0e6d2', '#c9d2d8', '#e6d8cc', '#d8dccf'];
const SIGNS = [['#e8452c', '#ffcb47'], ['#2f6fd0', '#ffffff'], ['#2fb85a', '#ffffff'], ['#ff8fb0', '#7a3fa0'], ['#ffcb47', '#26252e'], ['#2fb8a8', '#ffcb47']];
function modernHouse(H) {
  const { w, Q, add } = H;
  const wall = pick(Q, MODERN_WALLS);
  const shade = tone(wall, -0.08);
  const floors = 2 + Math.floor(Q() * 5);
  const fh = 0.075;
  const g0 = 0.09;
  const h = mm(g0 + (floors - 1) * fh);
  add(box(w, h, mm(FRONT - TW - BACK), wall, 0, h / 2, mm((FRONT - TW + BACK) / 2)));
  // The shop on the ground floor: lit glass, a coloured fascia.
  add(box(mm(w - 0.014), 0.064, 0.003, glow('#fff6e0', '#ffd88a', 0.45), 0, 0.036, FRONT - 0.002, FLAT));
  add(inked([[-w / 2 + 0.007, 0.004, -w / 2 + 0.007, 0.068, 0.004], [w / 2 - 0.007, 0.004, w / 2 - 0.007, 0.068, 0.004], [0, 0.004, 0, 0.068, 0.003], [-w / 2, 0.068, w / 2, 0.068, 0.004]], '#55596a', 0, 0, FRONT + 0.0005));
  const [sc, sm] = pick(Q, SIGNS);
  add(box(mm(w - 0.004), 0.016, 0.004, sc, 0, 0.08, FRONT + 0.002));
  for (let i = 0; i < 3; i++) add(box(0.012, 0.007, 0.002, sm, mm(-w * 0.25 + i * w * 0.25), 0.08, FRONT + 0.005, FLAT));
  // The floors above, by the house's own manner: bands of glass with balconies, punched windows
  // in a grid, a brown-tiled face with slit windows, or a narrow one with its stair outside.
  const manner = (H.deal + H.i * 3) % 4;
  const frame = '#8a8e9a';
  for (let f = 1; f < floors; f++) {
    const y = mm(g0 + (f - 1) * fh);
    add(box(w, 0.006, 0.004, shade, 0, y, FRONT + 0.001, FLAT));
    if (manner === 0) {
      add(box(mm(w - 0.02), 0.04, 0.003, J.glass, 0, mm(y + 0.032), FRONT - 0.001, FLAT));
      add(inked([[-w * 0.17, 0, -w * 0.17, 0.04, 0.003], [w * 0.17, 0, w * 0.17, 0.04, 0.003]], wall, 0, mm(y + 0.012), FRONT + 0.0006));
      if (f % 2 === 1) {
        add(box(mm(w - 0.008), 0.005, 0.028, shade, 0, mm(y + 0.006), FRONT + 0.014));
        add(box(mm(w - 0.008), 0.022, 0.003, mat('#cfe6ee', { transparent: true, opacity: 0.6, depthWrite: false }), 0, mm(y + 0.019), FRONT + 0.027, FLAT));
        add(box(mm(w - 0.008), 0.003, 0.004, frame, 0, mm(y + 0.031), FRONT + 0.027, FLAT));
        add(box(0.026, 0.02, 0.014, '#eef0f2', mm(w / 2 - 0.022), mm(y + 0.018), FRONT + 0.01));
        add(cyl(0.006, 0.006, 0.002, 8, frame, mm(w / 2 - 0.022), mm(y + 0.018), FRONT + 0.0175, { r: [RIGHT, 0, 0], noCast: true }));
        if (Q() < 0.7) {
          add(cyl(0.0012, 0.0012, mm(w * 0.55), 3, frame, mm(-w * 0.1), mm(y + 0.058), FRONT + 0.016, { r: [0, 0, RIGHT], noCast: true }));
          const tints = dealt(Q, ['#ff9fb8', '#8fd3f4', '#ffffff', '#ffe27a', '#a6e3b8']);
          for (let k = 0; k < 3; k++) add(box(0.016, 0.02, 0.002, tints[k], mm(-w * 0.32 + k * w * 0.2), mm(y + 0.047), FRONT + 0.016, FLAT));
        }
      }
    } else if (manner === 1) {
      const cols = Math.max(2, Math.round(w / 0.07));
      const holes = openings(w, cols, 1, { y: 0.018, wide: mm(Math.min(0.036, w / cols - 0.016)), tall: 0.036, margin: 0.016 });
      add(P(pierced(w, fh, 0.005, holes), wall, 0, y, FRONT - 0.004));
      add(box(mm(w - 0.01), mm(fh - 0.01), 0.002, J.glass, 0, mm(y + fh / 2), FRONT - 0.006, FLAT));
      for (const [hx] of holes) {
        add(box(0.04, 0.004, 0.01, shade, hx, mm(y + 0.016), FRONT + 0.004, FLAT));
        add(inked([[0, 0, 0, 0.036, 0.0025]], frame, hx, mm(y + 0.018), FRONT - 0.004));
      }
      if (f === 1) add(box(0.024, 0.018, 0.012, '#eef0f2', mm(-w / 2 + 0.02), mm(y + 0.07), FRONT + 0.006));
    } else if (manner === 2) {
      add(box(mm(w - 0.004), mm(fh - 0.006), 0.003, '#a86a4a', 0, mm(y + fh / 2), FRONT + 0.0015, FLAT));
      const list = [];
      for (let k = 1; k < 8; k++) list.push([-w / 2 + (w * k) / 8, 0.004, -w / 2 + (w * k) / 8, fh - 0.01, 0.0012]);
      add(inked(list, '#8e5236', 0, y, FRONT + 0.0032));
      for (const s2 of [-1, 1]) add(box(0.012, 0.05, 0.002, J.glass, mm(s2 * w * 0.22), mm(y + 0.035), FRONT + 0.0035, FLAT));
      add(box(0.024, 0.01, 0.012, '#5a5a66', 0, mm(y + 0.012), FRONT + 0.008));
    } else {
      // A narrow house: a single window and the steel stair climbing outside its face.
      add(box(0.03, 0.04, 0.003, J.glass, mm(w * 0.22), mm(y + 0.032), FRONT - 0.001, FLAT));
      add(box(0.036, 0.004, 0.008, shade, mm(w * 0.22), mm(y + 0.01), FRONT + 0.003, FLAT));
      const sx = mm(-w * 0.18);
      add(box(mm(w * 0.5), 0.004, 0.026, frame, sx, mm(y + 0.002), FRONT + 0.014));
      add(P(bar([[-w * 0.24, 0.004, 0.022], [w * 0.2, fh, 0.022]].map((q) => q.map(mm)), 0.003, { sides: 4 }), '#5a5e6a', sx, y, FRONT, FLAT));
      for (let k = 0; k < 6; k++) add(box(0.02, 0.002, 0.008, frame, mm(sx - w * 0.24 + ((w * 0.44) * (k + 0.5)) / 6), mm(y + 0.004 + (fh * (k + 0.5)) / 6), FRONT + 0.016, FLAT));
      add(P(fenceGeo(mm(w * 0.5), 0.03), frame, sx, mm(y + 0.004), FRONT + 0.026, FLAT));
    }
  }
  // A sign box down the face, stood out on brackets: blocks of colour, no word on it.
  if (Q() < 0.85 && floors > 2) {
    const sx = mm((manner === 3 ? 1 : Q() < 0.5 ? -1 : 1) * (w / 2 - 0.012));
    const [a, b] = pick(Q, SIGNS);
    const top = mm(h - 0.02);
    const len = mm(Math.min(0.2, h - 0.12));
    add(box(0.012, len, 0.034, J.white, sx, mm(top - len / 2), FRONT + 0.03));
    for (let i = 0; i < 4; i++) {
      const c = i % 2 ? a : b;
      for (const s of [-1, 1]) add(box(0.0025, mm(len / 4 - 0.006), 0.028, glow(c, c, 0.45), mm(sx + s * 0.0065), mm(top - (len * (i + 0.5)) / 4), FRONT + 0.03, FLAT));
    }
  }
  // The roof: a railing, a water tank on legs, a fishbone aerial.
  add(box(w, 0.012, mm(FRONT - BACK), shade, 0, h + 0.006, mm((FRONT + BACK) / 2 - 0.005)));
  add(box(w, 0.004, 0.004, '#8a8e9a', 0, mm(h + 0.026), FRONT - 0.004, FLAT));
  for (let i = 0; i <= 4; i++) add(box(0.003, 0.02, 0.003, '#8a8e9a', mm(-w / 2 + 0.003 + ((w - 0.006) * i) / 4), mm(h + 0.016), FRONT - 0.004, FLAT));
  if (Q() < 0.5) {
    add(cyl(0.018, 0.018, 0.03, 8, '#c9d2d8', mm(-w * 0.2), mm(h + 0.046), -0.04));
    for (const dx of [-0.012, 0.012]) add(box(0.003, 0.02, 0.003, '#8a8e9a', mm(-w * 0.2 + dx), mm(h + 0.021), -0.04, FLAT));
  }
  if (floors >= 5 && w > 0.18) {
    // A billboard on a steel frame: a field of colour, a sun and a wave on it, no word.
    const [a, b] = pick(Q, SIGNS);
    const bw = mm(w * 0.8);
    for (const dx of [-bw * 0.35, bw * 0.35]) add(box(0.004, 0.05, 0.004, '#5a5e6a', mm(dx), mm(h + 0.037), -0.02, FLAT));
    add(box(bw, 0.07, 0.006, a, 0, mm(h + 0.095), -0.02));
    add(P(G.cyl(0.02, 0.02, 0.003, 12), glow(b, b, 0.3), mm(-bw * 0.25), mm(h + 0.1), -0.0155, { r: [RIGHT, 0, 0], noCast: true }));
    add(P(bar([[-bw * 0.05, 0.08, 0], [bw * 0.1, 0.095, 0], [bw * 0.25, 0.08, 0], [bw * 0.4, 0.095, 0]].map((q) => q.map(mm)), 0.004, { sides: 3 }), J.white, 0, h, -0.016, FLAT));
  }
  const ax = mm(w * 0.25);
  add(cyl(0.0016, 0.0016, 0.07, 3, '#55596a', ax, mm(h + 0.047), -0.05, FLAT));
  const fish = [];
  for (let i = 0; i < 4; i++) fish.push([-0.012 + i * 0.001, 0.05 + i * 0.006, 0.012 - i * 0.001, 0.05 + i * 0.006, 0.0016]);
  fish.push([0, 0.048, 0, 0.072, 0.002]);
  add(inked(fish, '#55596a', ax, h, -0.05, { r: [0, RIGHT, 0], noCast: true }));
  backWall(H, h, shade);
  H.top = h + 0.03;
  H.wires = [mm(w * 0.1), mm(g0 + 0.07)];
  H.ledge = null;
}

/** Railings along X standing on y = 0: a top rail, a foot rail and thin uprights, as one shape. */
function fenceGeo(length, h, pitch = 0.012, t = 0.0025) {
  return geo(`jpFence|${length}|${h}|${pitch}|${t}`, () => {
    const parts = [new THREE.BoxGeometry(length, t, t).translate(0, h - t / 2, 0), new THREE.BoxGeometry(length, t, t).translate(0, t, 0)];
    const n = Math.max(1, Math.round(length / pitch));
    for (let i = 0; i <= n; i++) parts.push(new THREE.BoxGeometry(t * 0.6, h, t * 0.6).translate((i / n - 0.5) * (length - t), h / 2, 0));
    return mergeGeometries(parts);
  });
}

/** A concrete utility pole with its cross-arms and a transformer, standing on its origin. */
function poleParts(add, x, z, h = 0.42) {
  add(cyl(0.006, 0.009, h, 6, '#a8a49c', x, h / 2, z));
  for (const [y, len] of [[h - 0.02, 0.07], [h - 0.06, 0.05]]) {
    add(box(len, 0.005, 0.006, '#6a6e7a', x, mm(y), z, FLAT));
    for (const dx of [-len / 2 + 0.006, len / 2 - 0.006, 0.012]) add(cyl(0.0025, 0.003, 0.008, 5, '#eef0f2', mm(x + dx), mm(y + 0.006), z, FLAT));
  }
  add(cyl(0.011, 0.011, 0.03, 7, '#8a8e9a', x, mm(h - 0.11), mm(z + 0.014)));
  add(cyl(0.012, 0.012, 0.003, 7, '#6a6e7a', x, mm(h - 0.094), mm(z + 0.014), FLAT));
  // The yellow-and-black guard at its foot.
  add(cyl(0.0095, 0.0095, 0.03, 6, J.gold, x, 0.03, z, FLAT));
  for (const y of [0.022, 0.038]) add(cyl(0.0098, 0.0098, 0.005, 6, J.ink, x, y, z, FLAT));
}

/** A sagging wire from a to b (each [x, y, z]), hanging `sag` at its middle. */
const wire = (a, b, sag, r = 0.0011) => P(bar([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], b].map((q) => q.map(mm)), r, { sides: 3, seg: 8 }), '#2a2830', 0, 0, 0, FLAT);

/** A crow, head toward +z, standing on its origin. */
const crowParts = () => [
  egg(0.011, 0.011, 0.018, J.ink, 0, 0.013, 0),
  ball(0.0085, J.ink, 0, 0.027, 0.011, FLAT),
  P(G.cone(0.003, 0.012, 4), '#3a3640', 0, 0.026, 0.023, { r: [RIGHT, 0, 0], noCast: true }),
  box(0.009, 0.003, 0.016, J.ink, 0, 0.012, -0.02, { r: [-0.3, 0, 0], noCast: true }),
  box(0.002, 0.008, 0.002, '#3a3640', 0.004, 0.003, 0, FLAT), box(0.002, 0.008, 0.002, '#3a3640', -0.004, 0.003, 0, FLAT),
];

const STREET = { machiya: machiyaHouse, shops: shopHouse, izakaya: izakayaHouse, modern: modernHouse };

/**
 * A row of houses along X, `length` long, fronts to +z, about 0.2 deep and 0.22 to 0.5 tall, `n`
 * houses dealt from `seed`, no two alike. `style`: machiya (dark lattice fronts, tiled eaves, door
 * curtains, slatted upper windows, fire buckets), shops (open fronts full of goods, awnings,
 * lanterns, banners), izakaya (lit paper doors, red lanterns, crates, a smoking stovepipe), modern
 * (narrow concrete and glass, balconies with washing, sign boxes of colour, aerials, and the
 * tangle of wires on the poles in front, 0.07 out from the fronts). By seed: a cat on a pent
 * roof, somebody at a window, smoke, a crow on the wires.
 */
export function jpMachiya({ length = 1.2, n = 4, seed = 1, style = 'machiya' } = {}) {
  const g = group();
  const names = Object.keys(STREET);
  const kind = STREET[style] ? style : 'machiya';
  const build = STREET[kind];
  const R = rng((seed | 0) * 37 + names.indexOf(kind) * 11);
  const len = Math.max(0.12, Number(length) || 1.2);
  const least = kind === 'modern' ? 0.11 : 0.13;
  const count = Math.max(1, Math.min(Math.round(n) || 1, Math.floor(len / least)), Math.ceil(len / 0.42));
  const weights = Array.from({ length: count }, () => 0.75 + R() * 0.6);
  const sum = weights.reduce((a, b) => a + b, 0);
  const deal = Math.floor(R() * 12);
  const houses = [];
  let x = -len / 2;
  for (let i = 0; i < count; i++) {
    const w = i === count - 1 ? mm(len / 2 - x) : mm(Math.round(((len * weights[i]) / sum) * 200) / 200);
    const house = group(mm(x + w / 2), 0, 0);
    g.add(house);
    const H = { i, w, deal, Q: rng((seed | 0) * 991 + i * 137 + names.indexOf(kind) * 19), add: (...m) => house.add(...m), x: x + w / 2, top: 0.3, ledge: null, stack: null, wires: null };
    build(H);
    houses.push(H);
    x += w;
  }
  const ticks = [];
  if (kind === 'modern') {
    // Poles in front of the row, and the wires: mains along the street, drops to every house, a coil.
    const pz = FRONT + 0.07;
    const poles = [];
    const nPoles = Math.max(2, Math.round(len / 0.55) + 1);
    for (let i = 0; i < nPoles; i++) poles.push(mm(-len / 2 + 0.03 + ((len - 0.06) * i) / (nPoles - 1)));
    for (const px of poles) poleParts((...m) => g.add(...m), px, pz);
    for (let i = 0; i < poles.length - 1; i++) {
      const a = poles[i];
      const b = poles[i + 1];
      for (const [y, dz, sag] of [[0.405, -0.03, 0.03], [0.405, 0.03, 0.035], [0.365, -0.02, 0.04], [0.365, 0.02, 0.05], [0.3, -0.004, 0.025]]) {
        g.add(wire([a + 0.006, y, pz + dz], [b - 0.006, y, pz + dz], sag));
      }
      g.add(wire([a, 0.25, pz + 0.01], [b, 0.24, pz - 0.006], 0.06, 0.0016));
    }
    for (const H of houses) {
      const near = poles.reduce((best, p) => (Math.abs(p - H.x) < Math.abs(best - H.x) ? p : best), poles[0]);
      g.add(wire([near, 0.33, pz], [H.x + H.wires[0], H.wires[1] + 0.06, FRONT + 0.002], 0.02));
      if (H.i % 2 === 0) g.add(wire([near, 0.3, pz + 0.006], [H.x - H.wires[0], H.wires[1] + 0.12, FRONT + 0.002], 0.03));
    }
    // A coil of spare cable lashed to the first pole.
    g.add(P(G.tor(0.014, 0.0028, 3, 10), '#2a2830', poles[0], 0.2, pz + 0.01, { r: [0, RIGHT, 0], noCast: true }));
    if (R() < 0.7) {
      const crow = ghost(fuse('jpCrow', crowParts));
      const cx = poles[0];
      g.add(crow);
      ticks.push((env, ph) => {
        const c = wrap(env.t + ph * 3, 8);
        crow.rotation.y = c < 4 ? 0.3 : -0.4 + Math.sin(env.t * 3) * 0.1;
        crow.position.set(cx - 0.028, 0.409 + hump(c, 4, 4.4) * 0.025, pz);
      });
    }
  }
  // The life of the row.
  const want = dealt(R, ['cat', 'smoke', 'window', 'cat', 'smoke']).slice(0, 3);
  for (const what of new Set(want)) {
    if (what === 'smoke') {
      const H = houses.find((q) => q.stack);
      if (!H) continue;
      const [sx, sy, sz] = H.stack;
      const puffs = [0, 1].map(() => {
        const m = ghost(live(P(G.ico(0.014, 0), puff(), 0, 0, 0, FLAT)));
        m.receiveShadow = false;
        g.add(m);
        return m;
      });
      ticks.push((env, ph) => puffs.forEach((m, i) => {
        const u = wrap(env.t * 0.35 + i / 2 + ph, 1);
        m.position.set(H.x + sx + Math.sin(u * 4 + i) * 0.01, sy + u * 0.16, sz + u * 0.02);
        m.scale.setScalar((0.5 + u * 1.4) * (1 - smooth((u - 0.7) / 0.3)) + 0.001);
      }));
    } else if (what === 'cat') {
      const cands = houses.filter((q) => q.ledge);
      if (!cands.length) continue;
      const H = cands[Math.floor(R() * cands.length)];
      const [lx, ly, lz] = H.ledge;
      const coat = pick(R, ['#3a3038', '#f08a3c', '#fffaf0', '#c9b08a']);
      const cx = H.x + lx;
      // The cat sits on the pent roof, its tail swishing over the edge.
      g.add(egg(0.012, 0.013, 0.01, coat, cx, ly + 0.024, lz - 0.004));
      g.add(ball(0.0085, coat, cx, ly + 0.042, lz, FLAT));
      for (const e of [-1, 1]) g.add(P(G.cone(0.0035, 0.008, 3), coat, cx + e * 0.005, ly + 0.051, lz, FLAT));
      if (coat === '#fffaf0') for (const e of [-1, 1]) g.add(ball(0.0035, '#f08a3c', cx + e * 0.006, ly + 0.03, lz - 0.003, FLAT));
      const tail = live(group(cx + 0.009, ly + 0.014, lz + 0.004, box(0.0035, 0.024, 0.0035, coat, 0, -0.011, 0, FLAT)));
      g.add(tail);
      ticks.push((env, ph) => {
        tail.rotation.z = 0.4 + Math.sin(env.t * 2.2 + ph) * 0.45 * (0.3 + 0.7 * hump(wrap(env.t + ph, 6), 0, 3.5));
      });
    } else if (what === 'window') {
      // Somebody sweeping the street in front of a house, the broom going to and fro.
      if (kind === 'modern') continue;
      const H = houses[Math.floor(R() * houses.length)];
      const coat = pick(R, ['#24427e', '#5a5a66', '#8e3a2a']);
      const sx = H.x + H.w * 0.22;
      const sz = FRONT + 0.075;
      g.add(cyl(0.017, 0.024, 0.07, 7, coat, sx, 0.035, sz), box(0.034, 0.006, 0.02, J.white, sx, 0.07, sz + 0.002, FLAT));
      g.add(ball(0.019, SKIN[1], sx, 0.093, sz), P(G.dome(0.02, 7, 3), '#d8d4cc', sx, 0.097, sz - 0.002, FLAT));
      g.add(box(0.008, 0.03, 0.008, coat, sx + 0.014, 0.058, sz + 0.012, { r: [0.6, 0, -0.3], noCast: true }));
      const broom = live(group(sx + 0.016, 0.05, sz + 0.024));
      broom.add(cyl(0.0018, 0.0018, 0.06, 4, J.woodLight, 0, -0.022, 0.006, { r: [0.4, 0, 0], noCast: true }));
      broom.add(P(G.cone(0.012, 0.022, 6), J.straw, 0, -0.045, 0.02, { r: [0.4, 0, 0], noCast: true }));
      g.add(broom);
      ticks.push((env, ph) => {
        broom.rotation.y = Math.sin(env.t * 3 + ph) * 0.5;
      });
    }
  }
  if (ticks.length) {
    g.userData.tick = (env, ph = 0) => {
      for (const t of ticks) t(env, ph);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

// ================================================================ people

const HAIR = ['#1d1b22', '#2e2228', '#4a3428', '#1d1b22'];
const SUITS = ['#2f3442', '#3a4256', '#26252e', '#4a4a52'];
const TIES = ['#c8232c', '#2f6fd0', '#2fa88a', '#ffcb47', '#7a5cc9'];
const HAPPI = [['#24427e', '#fffaf0'], ['#c8232c', '#fffaf0'], ['#2f5a3a', '#ffcb47'], ['#e8452c', '#24427e']];
const TOURIST = ['#ff8fb0', '#2fb8a8', '#ffcb47', '#f08a3c', '#8fd3f4', '#a6e3b8'];
const PARASOLS = [['#e8452c', '#fffaf0'], ['#24427e', '#fffaf0'], ['#ffcb47', '#e8452c'], ['#7a5cc9', '#ffcb47'], ['#2fa88a', '#fffaf0']];

/** Two legs, shoes and all, standing on y = 0 about x = 0, `k` the figure's size. */
function legParts(c, shoe, k = 1, apart = 0.009) {
  const p = [];
  for (const s of [-1, 1]) {
    p.push(cyl(0.0075 * k, 0.0065 * k, 0.046 * k, 5, c, s * apart * k, 0.025 * k, 0));
    p.push(box(0.011 * k, 0.006 * k, 0.017 * k, shoe, s * apart * k, 0.003 * k, 0.003 * k, FLAT));
  }
  return p;
}
/** A head with its hair: `style` 0 short, 1 a bun with a pin, 2 a bob, 3 bald. */
function headParts(y, skin, hair, style = 0, k = 1) {
  const r = 0.022 * k;
  const p = [ball(r, skin, 0, y, 0.001 * k, null, 7, 5)];
  if (style === 3) return p;
  p.push(P(G.dome(mm(r * 1.08), 7, 3), hair, 0, mm(y + r * 0.05), mm(-0.003 * k), { r: [-0.35, 0, 0] }));
  if (style === 1) {
    p.push(ball(r * 0.55, hair, 0, mm(y + r * 1.05), mm(-r * 0.55), FLAT));
    p.push(box(0.03 * k, 0.002 * k, 0.002 * k, J.gold, 0, mm(y + r * 1.1), mm(-r * 0.5), { r: [0, 0.4, 0.3], noCast: true }));
    p.push(ball(0.004 * k, '#ff8fb0', mm(r * 0.75), mm(y + r * 0.7), mm(-r * 0.2), FLAT));
  }
  if (style === 2) p.push(cyl(r * 1.1, r * 1.15, r * 0.9, 7, hair, 0, mm(y - r * 0.15), mm(-0.004 * k)));
  return p;
}
/** An arm hanging from the shoulder at (x, y), swung forward by `swing`, a hand at its end. */
function armParts(x, y, c, skin, k = 1, swing = 0, out = 0.15) {
  const len = 0.042 * k;
  const s = Math.sign(x) || 1;
  const dx = Math.sin(out) * len * s;
  const dz = Math.sin(swing) * len;
  const dy = -Math.cos(swing) * Math.cos(out) * len;
  return [
    P(bar([[x, y, 0], [x + dx, y + dy, dz]].map((q) => q.map(mm)), mm(0.0055 * k), { sides: 4 }), c),
    ball(0.0055 * k, skin, mm(x + dx), mm(y + dy - 0.003 * k), mm(dz), FLAT, 5, 3),
  ];
}

/** A paper parasol, its handle's foot at the origin, open over it. */
function wagasaParts([c, ring]) {
  return [
    cyl(0.0016, 0.0016, 0.12, 4, J.woodDark, 0, 0.06, 0, FLAT),
    P(turned([[0, 0], [0.062, 0], [0.04, 0.012], [0.006, 0.024], [0, 0.026]], 14), c, 0, 0.11, 0),
    P(G.tor(0.042, 0.0022, 3, 14), ring, 0, 0.118, 0, { r: [RIGHT, 0, 0], noCast: true }),
    P(turned([[0, 0], [0.006, 0.024], [0, 0.025]], 8), ring, 0, 0.11, 0, FLAT),
    P(turned([[0, -0.001], [0.06, -0.001], [0.004, 0.02], [0, 0.021]], 14), J.paper, 0, 0.11, 0, FLAT),
    cyl(0.004, 0.004, 0.008, 6, J.ink, 0, 0.138, 0, FLAT),
  ];
}

function kimonoParts(Q, i) {
  const [robe, obi] = KIMONO[(Math.floor(Q() * 6) + i) % 6];
  const skin = SKIN[0];
  return [
    P(turned([[0, 0], [0.025, 0], [0.023, 0.03], [0.02, 0.07], [0.022, 0.098], [0.014, 0.108], [0, 0.108]], 8), robe),
    box(0.012, 0.004, 0.018, J.ink, -0.008, 0.002, 0.012, FLAT), box(0.012, 0.004, 0.018, J.ink, 0.008, 0.002, 0.012, FLAT),
    cyl(0.0225, 0.023, 0.022, 8, obi, 0, 0.074, 0),
    box(0.034, 0.02, 0.012, obi, 0, 0.078, -0.026, { r: [0, 0, 0.12] }),
    box(0.006, 0.006, 0.004, tone(obi, -0.2), 0, 0.078, -0.033, FLAT),
    inked([[-0.009, 0.032, 0, 0.014, 0.003], [0.009, 0.032, 0, 0.014, 0.003]], J.white, 0, 0.074, 0.0205),
    // The long hanging sleeves.
    box(0.012, 0.044, 0.024, robe, -0.026, 0.068, 0.002, { r: [0, 0, 0.12] }),
    box(0.012, 0.044, 0.024, robe, 0.026, 0.068, 0.002, { r: [0, 0, -0.12] }),
    ball(0.0055, skin, 0.012, 0.068, 0.02, FLAT, 5, 3), ball(0.0055, skin, -0.004, 0.066, 0.022, FLAT, 5, 3),
    ...headParts(0.128, skin, pick(Q, HAIR), 1),
  ];
}

function schoolParts(Q, i) {
  const k = 0.72;
  const bag = ['#c8232c', '#26252e', '#ff8fb0', '#8e3a2a', '#24427e', '#7a5cc9'][(i * 2 + Math.floor(Q() * 6)) % 6];
  const girl = (i + Math.floor(Q() * 2)) % 2;
  const skin = SKIN[(i + 1) % 3 === 2 ? 1 : 0];
  const p = [
    ...legParts(skin, J.white, k),
    girl ? P(G.cone(0.03 * k, 0.03 * k, 7), '#24427e', 0, 0.06 * k, 0) : box(0.04 * k, 0.018 * k, 0.026 * k, '#24427e', 0, 0.054 * k, 0),
    box(0.038 * k, 0.04 * k, 0.026 * k, J.white, 0, 0.083 * k, 0),
    ...armParts(-0.022 * k, 0.1 * k, J.white, skin, k, 0.2),
    ...armParts(0.022 * k, 0.1 * k, J.white, skin, k, -0.15),
    // The square school bag on the back, its flap and buckle.
    box(0.036 * k, 0.04 * k, 0.02 * k, bag, 0, 0.088 * k, -0.025 * k),
    box(0.037 * k, 0.026 * k, 0.004 * k, tone(bag, 0.08), 0, 0.094 * k, -0.036 * k, FLAT),
    box(0.006 * k, 0.006 * k, 0.003 * k, J.gold, 0, 0.082 * k, -0.0385 * k, FLAT),
    box(0.004 * k, 0.03 * k, 0.006 * k, bag, -0.013 * k, 0.096 * k, 0.012 * k, FLAT), box(0.004 * k, 0.03 * k, 0.006 * k, bag, 0.013 * k, 0.096 * k, 0.012 * k, FLAT),
    ...headParts(0.125 * k, skin, J.ink, girl ? 2 : 0, k),
    // The yellow hat, round brim and crown.
    cyl(0.034 * k, 0.034 * k, 0.004 * k, 10, '#ffd23a', 0, 0.137 * k, 0),
    P(G.dome(0.022 * k, 8, 3), '#ffd23a', 0, 0.138 * k, 0),
  ];
  return p;
}

function salaryUpper(Q) {
  const suit = pick(Q, SUITS);
  const tie = pick(Q, TIES);
  const skin = SKIN[Math.floor(Q() * 2)];
  return [
    P(frustum(0.036, 0.024, 0.044, 0.026, 0.052), suit, 0, 0, 0),
    inked([[-0.008, 0.052, 0, 0.032, 0.006], [0.008, 0.052, 0, 0.032, 0.006]], J.white, 0, 0, 0.0132),
    inked([[0, 0.05, 0, 0.022, 0.004]], tie, 0, 0, 0.0136),
    ...armParts(-0.024, 0.048, suit, skin, 1, 0.5, 0.1),
    ...armParts(0.024, 0.048, suit, skin, 1, 0.5, 0.1),
    // The briefcase, held in front with both hands.
    box(0.04, 0.03, 0.009, pick(Q, ['#26252e', '#6a3a28', '#3a2a24']), 0, 0.01, 0.034),
    box(0.012, 0.004, 0.003, J.gold, 0, 0.026, 0.034, FLAT),
    ...headParts(0.074, skin, J.ink, 0),
    inked([[-0.013, 0, -0.004, 0, 0.003], [0.004, 0, 0.013, 0, 0.003], [-0.004, 0, 0.004, 0, 0.0015]], J.ink, 0, 0.076, 0.0225),
  ];
}

function monkParts(Q) {
  const robe = pick(Q, ['#2e2a30', '#3a3440', '#4a4a52']);
  const skin = SKIN[1];
  return [
    P(turned([[0, 0], [0.026, 0], [0.024, 0.04], [0.021, 0.075], [0.024, 0.1], [0.014, 0.108], [0, 0.108]], 8), robe),
    box(0.01, 0.006, 0.016, J.white, -0.008, 0.003, 0.012, FLAT), box(0.01, 0.006, 0.016, J.white, 0.008, 0.003, 0.012, FLAT),
    // The surplice over one shoulder.
    box(0.012, 0.07, 0.05, '#c98f3a', 0.004, 0.07, 0, { r: [0, RIGHT, 0.5] }),
    box(0.012, 0.04, 0.024, robe, -0.026, 0.07, 0.004, { r: [0, 0, 0.1] }), box(0.012, 0.04, 0.024, robe, 0.026, 0.07, 0.004, { r: [0, 0, -0.1] }),
    // The begging bowl in his hands, and the staff with its rings.
    cyl(0.013, 0.008, 0.01, 8, J.ink, 0, 0.074, 0.03),
    ball(0.0055, skin, -0.01, 0.068, 0.028, FLAT, 5, 3), ball(0.0055, skin, 0.01, 0.068, 0.028, FLAT, 5, 3),
    cyl(0.0018, 0.0018, 0.2, 4, J.woodDark, 0.034, 0.1, 0.012, FLAT),
    P(G.tor(0.008, 0.0016, 3, 8), J.gold, 0.034, 0.2, 0.012, FLAT),
    ...headParts(0.126, skin, J.ink, 3),
    // The deep straw hat that hides his eyes.
    P(turned([[0, 0], [0.042, 0], [0.03, 0.012], [0.008, 0.03], [0, 0.032]], 10), J.straw, 0, 0.122, 0),
    P(G.tor(0.026, 0.0016, 3, 10), J.strawDark, 0, 0.134, 0, { r: [RIGHT, 0, 0], noCast: true }),
  ];
}

function photoParts(Q, i) {
  const shirt = pick(Q, TOURIST);
  const skin = SKIN[(i + Math.floor(Q() * 3)) % 3];
  const crouch = i % 2 === 1;
  const lift = crouch ? -0.026 : 0;
  const p = [];
  if (crouch) {
    for (const s of [-1, 1]) {
      p.push(box(0.014, 0.012, 0.03, '#c9b08a', s * 0.01, 0.026, s > 0 ? 0.004 : 0.012));
      p.push(box(0.012, 0.024, 0.012, '#c9b08a', s * 0.01, 0.012, s > 0 ? 0.016 : -0.004));
      p.push(box(0.012, 0.006, 0.018, J.white, s * 0.01, 0.003, s > 0 ? 0.02 : 0, FLAT));
    }
  } else p.push(...legParts('#c9b08a', J.white, 1));
  p.push(
    P(frustum(0.036, 0.024, 0.04, 0.026, 0.05), shirt, 0, 0.05 + lift, 0),
    box(0.034, 0.04, 0.018, pick(Q, ['#2f5a3a', '#24427e', '#ff8a3c']), 0, 0.078 + lift, -0.02),
    // Arms up, the camera at the face.
    P(bar([[-0.022, 0.094 + lift, 0], [-0.018, 0.086 + lift, 0.02], [-0.012, 0.118 + lift, 0.03]].map((q) => q.map(mm)), 0.0055, { sides: 4 }), shirt),
    P(bar([[0.022, 0.094 + lift, 0], [0.018, 0.086 + lift, 0.02], [0.012, 0.118 + lift, 0.03]].map((q) => q.map(mm)), 0.0055, { sides: 4 }), shirt),
    box(0.03, 0.02, 0.014, J.ink, 0, 0.122 + lift, 0.03),
    cyl(0.007, 0.008, 0.014, 8, '#55596a', 0, 0.12 + lift, 0.044, { r: [RIGHT, 0, 0] }),
    ...headParts(0.13 + lift, skin, pick(Q, HAIR), 0),
    // A sun hat or a cap.
    i % 3 === 0 ? cyl(0.032, 0.032, 0.004, 10, '#f2e6c8', 0, 0.148 + lift, 0) : box(0.03, 0.004, 0.02, pick(Q, TOURIST), 0, 0.146 + lift, 0.016, FLAT),
    P(G.dome(0.022, 7, 3), i % 3 === 0 ? '#f2e6c8' : pick(Q, TOURIST), 0, 0.142 + lift, 0),
  );
  return { parts: p, cam: [0, 0.122 + lift, 0.052] };
}

function festivalParts(Q, i) {
  const [coat, edge] = HAPPI[(Math.floor(Q() * 4) + i) % 4];
  const skin = SKIN[i % 3 === 2 ? 1 : 0];
  return [
    ...legParts('#fffaf0', '#26252e', 1, 0.010),
    P(frustum(0.04, 0.026, 0.044, 0.028, 0.05), coat, 0, 0.046, 0),
    box(0.046, 0.012, 0.03, coat, 0, 0.05, 0),
    inked([[-0.008, 0.002, -0.006, 0.05, 0.004], [0.008, 0.002, 0.006, 0.05, 0.004]], edge, 0, 0.046, 0.0142),
    P(G.cyl(0.009, 0.009, 0.002, 10), edge, 0, 0.076, -0.0142, { r: [RIGHT, 0, 0], noCast: true }),
    box(0.044, 0.006, 0.03, '#ffcb47', 0, 0.052, 0, FLAT),
    ...armParts(-0.026, 0.092, coat, skin, 1, 0.3, 0.5),
    // The fan held high in the right hand.
    P(bar([[0.024, 0.092, 0], [0.036, 0.12, 0.008]].map((q) => q.map(mm)), 0.0055, { sides: 4 }), coat),
    cyl(0.0012, 0.0012, 0.02, 3, J.woodLight, 0.038, 0.13, 0.008, FLAT),
    P(G.cyl(0.014, 0.014, 0.002, 10), pick(Q, ['#e8452c', '#ffcb47', '#2f6fd0']), 0.038, 0.148, 0.008, { r: [RIGHT, 0, 0] }),
    ...headParts(0.126, skin, J.ink, 0),
    // The twisted headband and its knot.
    cyl(0.0212, 0.0222, 0.005, 9, J.white, 0, 0.1375, 0.001, FLAT),
    box(0.008, 0.007, 0.007, J.white, 0.004, 0.139, -0.026, { r: [0.5, 0.5, 0], noCast: true }),
    box(0.003, 0.012, 0.002, J.white, 0.008, 0.132, -0.028, { r: [0.3, 0, -0.4], noCast: true }),
  ];
}

/**
 * People of Japan, `n` of one `kind` standing in a loose row along X, fronts to +z:
 * kimono (a woman in a kimono under a paper parasol, which turns), school (children in yellow
 * hats with square bags on their backs, the last one hopping), salary (office workers in suits
 * with briefcases; two of them face each other and bow by turns), monk (a monk in his deep straw
 * hat with his bowl and ringed staff), photographer (tourists, one crouching, the camera flashing),
 * festival (dancers in short coats and headbands with fans, leaping in turn).
 */
export function jpFolk({ kind = 'kimono', n = 1, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const what = ['kimono', 'school', 'salary', 'monk', 'photographer', 'festival'].includes(kind) ? kind : 'kimono';
  const count = Math.max(1, Math.min(6, Math.round(n) || 1));
  const Q = rng(s * 29 + what.length * 7);
  const gap = what === 'school' ? 0.055 : what === 'kimono' ? 0.135 : what === 'festival' ? 0.085 : what === 'monk' ? 0.1 : 0.075;
  const spots = [];
  for (let i = 0; i < count; i++) spots.push([mm((i - (count - 1) / 2) * gap + (Q() - 0.5) * 0.012), mm((Q() - 0.5) * 0.03), (Q() - 0.5) * 0.6]);
  const ticks = [];
  const place = (o, [x, z, yaw]) => {
    o.position.set(x, 0, z);
    o.rotation.y = yaw;
    return o;
  };
  spots.forEach((spot, i) => {
    const key = `${what}|${s % 8}|${i}`;
    if (what === 'kimono') {
      const R = rng(s * 7 + i);
      const fig = place(group(), spot);
      fig.add(...kimonoParts(R, i));
      g.add(fig);
      const colours = PARASOLS[(s + i) % PARASOLS.length];
      const brolly = group(0.012, 0.064, 0.02);
      brolly.rotation.set(-0.2, 0, -0.12);
      brolly.add(...wagasaParts(colours));
      if (i === 0) {
        const spin = live(group(0.012, 0.064, 0.02));
        spin.rotation.order = 'ZXY';
        spin.add(fuse(`jpWagasa|${colours.join('')}`, () => wagasaParts(colours)));
        fig.add(spin);
        ticks.push((env, ph) => spin.rotation.set(-0.2, env.t * 0.7 + ph, -0.12));
      } else fig.add(brolly);
    } else if (what === 'school') {
      const R = rng(s * 7 + i);
      if (i === count - 1) {
        const kid = place(fuse(`jpSchool|${key}`, () => schoolParts(R, i)), spot);
        g.add(kid);
        ticks.push((env, ph) => {
          const c = wrap(env.t + ph * 2, 3);
          kid.position.y = hump(c, 0, 0.45) * 0.03 + hump(c, 0.5, 0.95) * 0.02;
        });
      } else g.add(place(group(0, 0, 0, ...schoolParts(R, i)), spot));
    } else if (what === 'salary') {
      const R = rng(s * 7 + i);
      const fig = group();
      const pair = count >= 2 && i < 2;
      if (pair) place(fig, [i ? 0.06 : -0.06, 0, i ? -RIGHT : RIGHT]);
      else place(fig, [spot[0] + (count >= 2 ? 0.07 : 0), spot[1], spot[2]]);
      fig.add(...legParts(pick(R, SUITS), J.ink, 1));
      g.add(fig);
      if (!pair && count >= 2) {
        fig.add(group(0, 0.048, 0, ...salaryUpper(rng(s * 7 + i))));
        return;
      }
      const upper = fuse(`jpSalary|${key}`, () => salaryUpper(rng(s * 7 + i)));
      upper.position.y = 0.048;
      fig.add(upper);
      ticks.push((env, ph) => {
        // A bow, and the other answers it a little deeper.
        const c = wrap(env.t * 0.5 + ph, 3);
        const k = pair ? (i ? hump(c, 1.3, 2.5) : hump(c, 0.1, 1.3)) : hump(c, 0.4, 1.4) * 0.6;
        upper.rotation.x = k * (i ? 0.75 : 0.6);
        upper.position.z = k * 0.006;
      });
    } else if (what === 'monk') {
      const R = rng(s * 7 + i);
      g.add(place(group(0, 0, 0, ...monkParts(R)), spot));
      if (i === 0 && s % 2 === 0) {
        // A sparrow that has found the hat a fine place to stand.
        const bird = ghost(fuse('jpSparrow', () => [
          egg(0.008, 0.007, 0.011, '#9a6a44', 0, 0.008, 0), ball(0.0058, '#7a4a30', 0, 0.016, 0.007, FLAT),
          box(0.005, 0.002, 0.009, '#5a3a24', 0, 0.009, -0.011, { r: [-0.4, 0, 0], noCast: true }),
          box(0.0022, 0.002, 0.004, '#ffb03a', 0, 0.015, 0.013, FLAT),
        ]));
        g.add(bird);
        const [x, z] = spot;
        ticks.push((env, ph) => {
          const c = wrap(env.t + ph * 3, 5);
          bird.position.set(x, 0.155 + hump(c, 3, 3.3) * 0.015, z);
          bird.rotation.y = Math.floor(env.t * 0.7) * 1.9;
        });
      }
    } else if (what === 'photographer') {
      const R = rng(s * 7 + i);
      const { parts, cam } = photoParts(R, i);
      const fig = place(group(0, 0, 0, ...parts), spot);
      g.add(fig);
      if (i === 0) {
        const flash = ghost(live(ball(0.012, glow('#ffffff', '#fff6d0', 1.4), cam[0], cam[1], cam[2], FLAT, 6, 4)));
        fig.add(flash);
        ticks.push((env, ph) => {
          const c = wrap(env.t + ph * 2, 4);
          flash.visible = c > 2 && c < 2.18;
        });
      }
    } else {
      const R = rng(s * 7 + i);
      const fig = place(fuse(`jpFestival|${key}`, () => festivalParts(R, i)), spot);
      g.add(fig);
      ticks.push((env, ph) => {
        const c = wrap(env.t * 1.4 + (i % 2) * 0.5 + ph, 1);
        fig.position.y = hump(c, 0, 0.45) * 0.03;
        fig.rotation.z = Math.sin(env.t * 2.8 + i) * 0.08;
      });
    }
  });
  if (ticks.length) {
    g.userData.tick = (env, ph = 0) => {
      for (const t of ticks) t(env, ph);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

// ================================================================ bridges

/**
 * A bridge along X, its deck at ground level at both ends, `length` from bank to bank and its
 * feet in the water below. `kind`: arched (a vermilion drum bridge that climbs high in the middle,
 * railed, with bronze onion caps on its end posts), plank (boards laid zigzag on short posts low
 * over the water, irises in bloom about them), stone (one granite slab, gently bowed, laid on
 * boulders at each bank).
 */
export function jpBridge({ length = 0.5, kind = 'arched' } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = Math.max(0.2, Number(length) || 0.5);
  const WATER = -0.074;
  if (kind === 'plank') {
    const k = Math.max(2, Math.round(L / 0.13));
    const step = L / k;
    const ang = 0.42;
    const pl = mm(step / Math.cos(ang) + 0.004);
    // The zigzag runs about the centre line, each plank two boards wide on a crossbeam and posts.
    const A = Math.tan(ang) * step;
    let z = -A / 2;
    const joints = [];
    for (let i = 0; i < k; i++) {
      const s = i % 2 ? -1 : 1;
      const x0 = -L / 2 + i * step;
      const dz = A * s;
      const yaw = -Math.atan2(dz, step);
      for (const e of [-0.0085, 0.0085]) {
        const ox = -Math.sin(yaw) * e;
        const oz = Math.cos(yaw) * e;
        add(box(pl, 0.008, 0.016, i % 2 ? J.woodLight : '#c98e5a', mm(x0 + step / 2 + ox), 0.002, mm(z + dz / 2 + oz), { r: [0, yaw, 0] }));
      }
      z += dz;
      if (i < k - 1) {
        joints.push([x0 + step, z, s]);
        add(box(0.008, 0.008, 0.05, J.woodDark, mm(x0 + step), -0.006, mm(z), { r: [0, yaw * 0.5, 0] }));
        for (const e of [-0.02, 0.02]) add(cyl(0.0045, 0.0045, -WATER, 5, J.woodDark, mm(x0 + step), mm(WATER / 2 - 0.004), mm(z + e)));
      }
    }
    // Irises in the elbows of the zigzag: sword leaves fanned up from the water, and flowers
    // of three drooping falls, purple and now and then white.
    const iris = (x, cz, white) => {
      for (let j = 0; j < 5; j++) {
        add(P(G.cone(0.0035, 0.075 - (j % 2) * 0.015, 3), j % 2 ? J.leaf : J.leafDark, mm(x + (j - 2) * 0.006), mm(WATER + 0.07), mm(cz + ((j * 7) % 3 - 1) * 0.005), { r: [((j * 5) % 3 - 1) * 0.12, 0, (j - 2) * 0.15], noCast: true }));
      }
      for (let f = 0; f < 3; f++) {
        const fx = x + (f - 1) * 0.011;
        const fy = 0.026 + (f % 2) * 0.014;
        const c = white && f === 1 ? J.white : J.iris;
        add(cyl(0.001, 0.001, fy - WATER, 3, J.leafDark, mm(fx), mm((fy + WATER) / 2), mm(cz), FLAT));
        add(egg(0.003, 0.0055, 0.003, c, mm(fx), mm(fy + 0.004), mm(cz), FLAT));
        for (let q = 0; q < 3; q++) {
          const a = (q / 3) * TAU + f;
          add(egg(0.0058, 0.0016, 0.003, c, mm(fx + Math.cos(a) * 0.004), mm(fy), mm(cz - Math.sin(a) * 0.004), { r: [0, a, -0.5], noCast: true, w: 5, h: 3 }));
        }
        add(ball(0.0012, J.gold, mm(fx), mm(fy + 0.0015), mm(cz + 0.002), FLAT, 4, 2));
      }
    };
    joints.forEach(([x, zj, s], i) => iris(x, zj + s * 0.045, i % 2 === 1));
    iris(-L / 2 + 0.01, -A / 2 - 0.05, false);
    iris(L / 2 - 0.01, k % 2 ? A / 2 + 0.05 : -A / 2 - 0.05, true);
    return g;
  }
  if (kind === 'stone') {
    const shape = new THREE.Shape();
    const N = 10;
    const top = [];
    for (let i = 0; i <= N; i++) {
      const x = -L / 2 + (L * i) / N;
      top.push([x, 0.012 + 0.018 * (1 - ((2 * x) / L) ** 2)]);
    }
    shape.moveTo(top[0][0], top[0][1] - 0.016);
    for (const [x, y] of top) shape.lineTo(x, y);
    for (const [x, y] of [...top].reverse()) shape.lineTo(x, y - 0.018);
    shape.closePath();
    // Two granite beams laid side by side with a seam between, the far one a shade darker.
    const slabGeo = geo(`jpStoneSlab2|${L}`, () => new THREE.ExtrudeGeometry(shape, { depth: 0.034, bevelEnabled: false }).translate(0, 0, -0.017));
    add(P(slabGeo, J.stone, 0, 0, 0.018));
    add(P(slabGeo, tone(J.stone, -0.05), 0, 0, -0.018));
    // A turtle sunning itself on the boulder at the near end, head stretched out away from the slab.
    const tx = mm(-L / 2 - 0.012);
    const ty = 0.005;
    const tz = 0.012;
    add(P(G.dome(0.011, 7, 2), '#4a5a2a', tx, ty, tz, { s: [1.2, 0.8, 1] }));
    add(cyl(0.0125, 0.0125, 0.002, 8, '#6a7a3a', tx, ty, tz, { ...FLAT, s: [1.15, 1, 0.95] }));
    add(egg(0.0045, 0.0035, 0.0035, '#7a8a4a', mm(tx - 0.016), mm(ty + 0.005), tz, { r: [0, 0, -0.5], ...FLAT }));
    for (const [dx, dz] of [[0.008, 0.009], [0.008, -0.009], [-0.008, 0.009], [-0.008, -0.009]]) add(egg(0.004, 0.0015, 0.0025, '#7a8a4a', mm(tx + dx), mm(ty - 0.001), mm(tz + dz), FLAT));
    for (const s of [-1, 1]) {
      add(P(G.dod(0.04), J.stoneDark, mm((s * L) / 2 - s * 0.02), -0.03, 0.012, { s: [1.2, 1.1, 1] }));
      add(P(G.dod(0.03), J.stone, mm((s * L) / 2 - s * 0.03), -0.05, -0.03, { s: [1, 1, 1.1] }));
      add(P(G.dome(0.025, 6, 2), J.moss, mm((s * L) / 2 - s * 0.02), 0.004, 0.035, { s: [1, 0.4, 0.8], noCast: true }));
    }
    return g;
  }
  // The arched drum bridge.
  const rise = mm(Math.min(0.15, L * 0.3));
  const W = 0.11;
  const y = (x) => rise * Math.max(0, 1 - ((2 * x) / L) ** 2) ** 0.85;
  const N = 16;
  const deck = new THREE.Shape();
  const topLine = [];
  for (let i = 0; i <= N; i++) {
    const x = -L / 2 + (L * i) / N;
    topLine.push([x, y(x)]);
  }
  deck.moveTo(-L / 2, -0.014);
  for (const [x, yy] of topLine) deck.lineTo(x, yy + 0.002);
  deck.lineTo(L / 2, -0.014);
  for (const [x, yy] of [...topLine].reverse()) deck.lineTo(x, Math.max(-0.014, yy - 0.022));
  deck.closePath();
  add(P(geo(`jpDrumDeck|${L}|${rise}`, () => new THREE.ExtrudeGeometry(deck, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2)), J.verm));
  // Boards across the deck.
  for (let i = 1; i < N; i++) {
    const [x, yy] = topLine[i];
    const a = Math.atan2(topLine[i + 1][1] - topLine[i - 1][1], topLine[i + 1][0] - topLine[i - 1][0]);
    add(box(mm(L / N - 0.003), 0.003, mm(W - 0.01), J.woodLight, mm(x), mm(yy + 0.003), 0, { r: [0, 0, a], noCast: true }));
  }
  // Railings: posts, a top rail and a mid rail on each side, following the curve.
  for (const s of [-1, 1]) {
    const z = mm(s * (W / 2 - 0.006));
    const rail = [];
    const mid = [];
    for (let i = 0; i <= N; i += 2) {
      const [x, yy] = topLine[i];
      const end = i === 0 || i === N;
      add(box(end ? 0.014 : 0.009, end ? 0.05 : 0.04, end ? 0.014 : 0.009, J.verm, mm(x - (i === 0 ? -0.007 : i === N ? 0.007 : 0)), mm(yy + (end ? 0.025 : 0.02)), z));
      if (end) {
        // The bronze onion cap on the end post.
        add(P(turned([[0, 0], [0.009, 0], [0.011, 0.008], [0.007, 0.016], [0.002, 0.024], [0, 0.026]], 8), J.bronze, mm(x - (i === 0 ? -0.007 : 0.007)), mm(yy + 0.05), z));
        add(cyl(0.009, 0.009, 0.004, 8, J.gold, mm(x - (i === 0 ? -0.007 : 0.007)), mm(yy + 0.051), z, FLAT));
      }
      rail.push([x, yy + 0.038, z]);
      mid.push([x, yy + 0.018, z]);
    }
    add(P(bar(rail.map((q) => q.map(mm)), 0.0042, { sides: 4, seg: 24 }), J.verm));
    add(P(bar(mid.map((q) => q.map(mm)), 0.0026, { sides: 4, seg: 24 }), J.vermDark, 0, 0, 0, FLAT));
  }
  // Legs under it into the water: pairs of posts with a beam across, braced.
  for (const u of [-0.32, 0, 0.32]) {
    const x = mm(u * L);
    const top = mm(y(x) - 0.02);
    const h = mm(top - WATER);
    for (const s of [-1, 1]) add(cyl(0.007, 0.008, h, 6, J.vermDark, x, mm(WATER + h / 2), mm(s * 0.04)));
    add(box(0.012, 0.01, 0.1, J.black, x, mm(top - 0.004), 0));
    add(box(0.008, 0.008, 0.09, J.black, x, mm(WATER + h * 0.45), 0));
  }
  // Stone abutments at the banks.
  for (const s of [-1, 1]) add(box(0.05, 0.08, 0.13, J.stoneDark, mm((s * L) / 2 + s * 0.012), -0.04, 0));
  return g;
}

// ================================================================ bamboo, machines, lanterns

/**
 * A clump of `n` tall bamboo, 0.45 to 0.8 tall, ringed at every node, leaves in sprays at the top,
 * swaying together in a wave of wind. At its foot a new shoot breaking the ground, dwarf bamboo,
 * fallen leaves.
 */
export function jpBamboo({ n = 7, seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 19 + 2);
  const count = Math.max(1, Math.min(12, Math.round(n) || 7));
  const stems = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + Q() * 0.6;
    const r = i === 0 ? 0 : 0.03 + Math.sqrt(i / count) * 0.06;
    stems.push({ x: mm(Math.sin(a) * r), z: mm(Math.cos(a) * r), h: mm(0.48 + Q() * 0.32), lean: [mm(Math.sin(a) * 0.03 * (r / 0.09)), mm(Math.cos(a) * 0.03 * (r / 0.09))], tint: Q() < 0.25 ? J.bambooLight : Q() < 0.5 ? J.bambooDark : J.bamboo, set: i % 3 });
  }
  const sets = [0, 1, 2].map((k) => {
    const set = ghost(fuse(`jpBamboo|${s % 6}|${count}|${k}`, () => {
      const p = [];
      for (const st of stems) {
        if (st.set !== k) continue;
        const { x, z, h, lean, tint } = st;
        const top = [x + lean[0], h, z + lean[1]];
        p.push(P(bar([[x, 0, z], [mm(x + lean[0] * 0.3), mm(h * 0.5), mm(z + lean[1] * 0.3)], top].map((q) => q.map(mm)), 0.0058, { sides: 6, seg: 4 }), tint));
        const nodes = Math.round(h / 0.085);
        for (let j = 1; j <= nodes; j++) {
          const u = j / (nodes + 0.6);
          const nx = x + lean[0] * u * u;
          const nz = z + lean[1] * u * u;
          p.push(cyl(0.0068, 0.0068, 0.004, 6, tone(tint, 0.1), mm(nx), mm(h * u), mm(nz), FLAT));
        }
        // Leaf sprays near the top: twigs out to the side, slim leaves hanging from them.
        for (let j = 0; j < 4; j++) {
          const b = j * 1.7 + x * 50;
          const y = h * (0.62 + j * 0.1);
          const u = y / h;
          const bx = x + lean[0] * u * u;
          const bz = z + lean[1] * u * u;
          const tx = mm(bx + Math.sin(b) * 0.05);
          const tz = mm(bz + Math.cos(b) * 0.05);
          p.push(P(bar([[mm(bx), mm(y), mm(bz)], [tx, mm(y + 0.02), tz]], 0.0016, { sides: 3 }), tint, 0, 0, 0, FLAT));
          for (let k2 = 0; k2 < 3; k2++) {
            const c = b + (k2 - 1) * 0.7;
            p.push(P(G.cone(0.0055, 0.042, 3), k2 === 1 ? J.leaf : J.leafLight, mm(tx + Math.sin(c) * 0.012), mm(y + 0.004), mm(tz + Math.cos(c) * 0.012), { r: [Math.cos(c) * 2.1, 0, -Math.sin(c) * 2.1], s: [1, 1, 0.35], noCast: true }));
          }
        }
      }
      return p;
    }));
    g.add(set);
    return set;
  });
  // The foot: a shoot, dwarf bamboo, fallen leaves.
  g.add(P(turned([[0, 0], [0.013, 0], [0.009, 0.02], [0.004, 0.034], [0, 0.04]], 6), '#9a6a3a', 0.07, 0, 0.04));
  g.add(P(turned([[0.011, 0.008], [0.007, 0.024], [0.002, 0.036], [0, 0.038]], 6), '#c9a05a', 0.07, 0, 0.04, FLAT));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1;
    g.add(P(G.cone(0.006, 0.05, 3), i % 2 ? J.leafDark : J.leaf, mm(-0.06 + Math.sin(a) * 0.012), 0.022, mm(0.05 + Math.cos(a) * 0.012), { r: [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6], s: [1, 1, 0.4] }));
  }
  g.add(cyl(0.1, 0.1, 0.003, 10, '#c9b06a', 0, 0.0015, 0, { s: [1, 1, 0.8], noCast: true }));
  g.userData.tick = (env, ph = 0) => sets.forEach((set, k) => {
    const w = Math.sin(env.t * 1.1 + k * 0.5 + ph) * 0.025 + Math.sin(env.t * 2.3 + k) * 0.006;
    set.rotation.set(w * 0.4, 0, w);
  });
  g.userData.tick(STILL, 0);
  return g;
}

const VENDS = ['#fffaf0', '#d9262c', '#2f6fd0', '#2fa88a', '#26252e', '#ffcb47'];
const CANS = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ffffff', '#f08a3c', '#7a3fa0', '#8a5a3c', '#2fb8a8'];

/** One drink machine about x = 0, its front at z = 0.024. */
function vendingParts(body, Q) {
  const p = [];
  const W = 0.05;
  const H = 0.112;
  const D = 0.044;
  const F = D / 2;
  p.push(box(W, H, D, body, 0, H / 2, 0));
  p.push(box(W + 0.002, 0.012, D + 0.002, tone(body, -0.12), 0, H - 0.006, 0));
  p.push(box(W - 0.008, 0.008, 0.002, glow('#ffffff', '#ffe9b0', 0.4), 0, H - 0.006, F + 0.0016, FLAT));
  // The lit window of drinks: three shelves of cans, a row of buttons under each.
  p.push(box(0.036, 0.054, 0.002, glow('#f6fbff', '#dff4ff', 0.45), -0.004, 0.072, F + 0.001, FLAT));
  for (let r = 0; r < 3; r++) {
    const y = 0.054 + r * 0.017;
    const row = dealt(Q, CANS);
    for (let c = 0; c < 5; c++) {
      const x = mm(-0.018 + c * 0.0072);
      p.push(box(0.005, 0.009, 0.003, row[c], x, mm(y + 0.002), F + 0.0025, FLAT));
      p.push(box(0.0035, 0.002, 0.002, c % 2 ? '#ff5a4a' : '#4a9aff', x, mm(y - 0.0045), F + 0.0025, FLAT));
    }
  }
  // Coin and note slots, the pick-up flap at the foot.
  p.push(box(0.008, 0.03, 0.002, '#c8ccd6', 0.018, 0.07, F + 0.001, FLAT));
  p.push(box(0.004, 0.006, 0.002, J.ink, 0.018, 0.078, F + 0.0022, FLAT), box(0.005, 0.0025, 0.002, J.ink, 0.018, 0.066, F + 0.0022, FLAT));
  p.push(box(0.034, 0.014, 0.003, J.ink, -0.004, 0.016, F + 0.001, FLAT));
  p.push(box(0.034, 0.003, 0.004, '#c8ccd6', -0.004, 0.024, F + 0.002, FLAT));
  p.push(box(W, 0.004, D, '#55596a', 0, 0.002, 0, FLAT));
  return p;
}

/**
 * Two or three drink machines in a row along X, fronts to +z, lit, each its own colour, cans of
 * every colour behind the glass; a bin for the empties beside them. By seed a cat sleeps on top,
 * its tail hanging and twitching, or a can drops into the flap now and then.
 */
export function jpVending({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 23 + 1);
  const count = 2 + (s % 2);
  const bodies = dealt(Q, VENDS).slice(0, count);
  const W = 0.054;
  const x0 = -((count - 1) * W) / 2 - 0.018;
  bodies.forEach((body, i) => g.add(group(mm(x0 + i * W), 0, 0, ...vendingParts(body, rng(s * 7 + i)))));
  // The bin for cans and bottles: a box with two round mouths.
  const bx = mm(x0 + count * W + 0.004);
  g.add(box(0.03, 0.05, 0.03, '#eef0f2', bx, 0.025, 0.004));
  g.add(box(0.032, 0.006, 0.032, '#2fa88a', bx, 0.051, 0.004));
  for (const dx of [-0.007, 0.007]) g.add(P(G.cyl(0.0045, 0.0045, 0.002, 8), J.ink, mm(bx + dx), 0.04, 0.0195, { r: [RIGHT, 0, 0], noCast: true }));
  const ticks = [];
  if (s % 3 !== 2) {
    const coat = pick(Q, ['#f08a3c', '#fffaf0', '#3a3038', '#c9b08a']);
    const cx = mm(x0 + (count - 1) * W * 0.5);
    g.add(egg(0.022, 0.011, 0.014, coat, cx, 0.123, 0));
    g.add(ball(0.0095, coat, mm(cx + 0.02), 0.122, 0.004, FLAT));
    for (const e of [-1, 1]) g.add(P(G.cone(0.0035, 0.008, 3), coat, mm(cx + 0.022), 0.132, mm(0.004 + e * 0.005), FLAT));
    const tail = live(group(mm(cx - 0.02), 0.118, 0.012, box(0.0035, 0.03, 0.0035, coat, 0, -0.014, 0, FLAT)));
    g.add(tail);
    ticks.push((env, ph) => {
      tail.rotation.x = 0.2 + Math.sin(env.t * 1.7 + ph) * 0.15 * hump(wrap(env.t + ph, 5), 0, 2);
    });
  } else {
    const can = ghost(live(cyl(0.0035, 0.0035, 0.01, 6, pick(Q, CANS), 0, 0, 0, FLAT)));
    g.add(can);
    ticks.push((env, ph) => {
      const c = wrap(env.t + ph * 2, 5);
      can.visible = c < 3;
      can.position.set(mm(x0 - 0.008), 0.034 - smooth(c / 0.3) * 0.022, 0.018);
      can.rotation.z = RIGHT;
    });
  }
  g.userData.tick = (env, ph = 0) => {
    for (const t of ticks) t(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A string of `n` paper lanterns hung between two wooden poles along X, `length` apart, the rope
 * sagging; they swing together in the wind. By seed: red and white by turns, all red with black
 * bands and a crest, or white with a red crest. The lanterns glow.
 */
export function jpLanterns({ length = 0.6, n = 6, seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const L = Math.max(0.15, Number(length) || 0.6);
  const count = Math.max(1, Math.min(12, Math.round(n) || 6));
  const TOP = 0.25;
  for (const sx of [-1, 1]) {
    const x = mm((sx * L) / 2);
    g.add(box(0.012, TOP + 0.02, 0.012, J.woodDark, x, (TOP + 0.02) / 2, 0));
    g.add(box(0.02, 0.006, 0.02, J.woodDark, x, mm(TOP + 0.023), 0, FLAT));
    g.add(cyl(0.012, 0.014, 0.012, 6, J.stoneDark, x, 0.006, 0));
  }
  const style = s % 3;
  const swing = live(group(0, TOP, 0));
  swing.add(fuse(`jpLanternString|${L}|${count}|${style}`, () => {
    const p = [];
    const sag = 0.04;
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      pts.push([mm(-L / 2 + L * u), mm(-sag * 4 * u * (1 - u)), 0]);
    }
    p.push(P(bar(pts, 0.0013, { sides: 3, seg: 20 }), J.ink, 0, 0, 0, FLAT));
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const x = -L / 2 + L * u;
      const y = -0.04 * 4 * u * (1 - u);
      const red = style === 1 || (style === 0 && i % 2 === 0);
      const body = red ? redLantern() : paperLantern();
      p.push(box(0.0012, 0.008, 0.0012, J.ink, mm(x), mm(y - 0.004), 0, FLAT));
      p.push(...chochinParts(mm(x), mm(y - 0.008), 0, 0.016, body, { mark: red ? (style === 1 ? J.ink : J.white) : J.verm }));
      if (style === 1) p.push(cyl(0.0165, 0.0165, 0.004, 8, J.ink, mm(x), mm(y - 0.008 - 0.021), 0, FLAT));
      p.push(cyl(0.0022, 0.0022, 0.01, 4, J.gold, mm(x), mm(y - 0.008 - 0.047), 0, FLAT));
    }
    return p;
  }));
  g.add(ghost(swing));
  g.userData.tick = (env, ph = 0) => {
    swing.rotation.x = Math.sin(env.t * 1.3 + ph) * 0.18 + Math.sin(env.t * 2.9 + ph) * 0.04;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ on the road

/** A spoked wheel standing in the XY plane at (x, r, z). */
function spokedWheel(r, x, z, rim = J.verm) {
  const p = [P(G.tor(mm(r), 0.003, 4, 14), J.ink, x, r, z), P(G.tor(mm(r - 0.004), 0.0015, 3, 14), rim, x, r, z, FLAT)];
  for (let i = 0; i < 6; i++) p.push(box(0.0018, mm(r * 2 - 0.006), 0.0018, J.woodDark, x, r, z, { r: [0, 0, (i / 6) * Math.PI], noCast: true }));
  p.push(cyl(0.005, 0.005, 0.008, 6, J.gold, x, r, z, { r: [RIGHT, 0, 0], noCast: true }));
  return p;
}

function rickshawParts(Q) {
  const lacquer = pick(Q, [J.black, '#6a1f2a', '#1f2f5a']);
  const cushion = pick(Q, [J.verm, '#c8232c', '#e8577a']);
  const p = [];
  for (const s of [-1, 1]) p.push(...spokedWheel(0.042, -0.01, s * 0.04));
  p.push(cyl(0.003, 0.003, 0.08, 4, J.ink, -0.01, 0.042, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // The seat box, the cushion, the footboard, the folded-back hood.
  p.push(box(0.05, 0.028, 0.06, lacquer, -0.012, 0.058, 0));
  p.push(box(0.044, 0.008, 0.056, cushion, -0.008, 0.076, 0));
  p.push(box(0.014, 0.05, 0.056, cushion, -0.034, 0.096, 0, { r: [0, 0, 0.2] }));
  p.push(box(0.03, 0.004, 0.05, lacquer, 0.03, 0.036, 0));
  p.push(P(G.cyl(0.032, 0.032, 0.064, 8, Math.PI), lacquer, -0.042, 0.11, 0, { r: [RIGHT, 0, 0.6] }));
  p.push(box(0.006, 0.004, 0.066, J.gold, -0.03, 0.128, 0, FLAT));
  // The shafts and the bar the runner holds.
  for (const s of [-1, 1]) p.push(P(bar([[-0.03, 0.06, s * 0.03], [0.05, 0.06, s * 0.031], [0.19, 0.07, s * 0.031]], 0.0025, { sides: 4 }), lacquer));
  p.push(cyl(0.0025, 0.0025, 0.066, 4, lacquer, 0.19, 0.07, 0, { r: [RIGHT, 0, 0] }));
  // Two passengers: a couple in summer kimono, one holding a fan.
  const [a] = KIMONO[Math.floor(Q() * 6)];
  const [b] = KIMONO[Math.floor(Q() * 6)];
  for (const [z, c, hair] of [[-0.014, a, 1], [0.014, b, 0]]) {
    p.push(box(0.024, 0.036, 0.022, c, -0.012, 0.098, z));
    p.push(box(0.02, 0.008, 0.02, c, 0.006, 0.084, z));
    p.push(...headParts(0.128, SKIN[0], J.ink, hair, 0.85).map((m) => {
      m.position.x -= 0.012;
      m.position.z += z;
      return m;
    }));
  }
  p.push(P(G.cyl(0.01, 0.01, 0.002, 8, Math.PI), pick(Q, ['#ffcb47', '#8fd3f4', '#ff8fb0']), 0.004, 0.11, 0.024, { r: [0, 0, RIGHT], noCast: true }));
  return p;
}

function runnerParts(Q) {
  const [coat, edge] = HAPPI[Math.floor(Q() * 4)];
  return [
    ...legParts('#26252e', '#26252e', 1, 0.009),
    P(frustum(0.036, 0.024, 0.042, 0.026, 0.05), coat, 0, 0.046, 0),
    inked([[-0.008, 0.002, -0.006, 0.05, 0.004], [0.008, 0.002, 0.006, 0.05, 0.004]], edge, 0, 0.046, 0.0136),
    ...armParts(-0.024, 0.092, coat, SKIN[1], 1, 0.45, 0.12),
    ...armParts(0.024, 0.092, coat, SKIN[1], 1, 0.45, 0.12),
    ...headParts(0.124, SKIN[1], J.ink, 0),
    cyl(0.0232, 0.0232, 0.005, 8, J.white, 0, 0.136, 0.001, FLAT),
    P(turned([[0, 0], [0.036, 0], [0.012, 0.012], [0, 0.016]], 10), J.straw, 0, 0.141, 0),
  ];
}

/**
 * A rickshaw, nose toward +X: the runner in his short coat and straw hat between the shafts, two
 * red-rimmed spoked wheels, a lacquered seat with a couple aboard and the hood folded back. With a
 * `path` it is pulled along it, the runner bobbing in his stride; without, it waits, the runner
 * looking about for a fare.
 */
export function jpRickshaw({ path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const craft = live(group());
  g.add(craft);
  craft.add(fuse(`jpRickshaw|${s % 6}`, () => rickshawParts(rng(s % 6))));
  const runner = fuse(`jpRunner|${s % 4}`, () => runnerParts(rng(s % 4 + 9)));
  runner.rotation.order = 'YXZ';
  craft.add(runner);
  const way = route(path, 0.11, 2);
  if (way) span(g, way.corners);
  g.userData.tick = (env, ph = 0) => {
    if (way) {
      way.at(env.t + s * 3.7, SPOT);
      craft.position.set(SPOT.x, 0, SPOT.z);
      craft.rotation.y = SPOT.turn;
      const step = env.t * 9 + ph;
      runner.position.set(0.15, Math.abs(Math.sin(step)) * 0.008, 0);
      runner.rotation.set(0.18, RIGHT, 0);
    } else {
      // Waiting: he stands between the shafts and turns now and then to look for a fare.
      const c = wrap(env.t + ph * 3, 7);
      runner.position.set(0.15, 0, 0.004);
      runner.rotation.set(0, RIGHT + smooth(c - 3) * 0.45 - smooth(c - 5.5) * 0.45, 0);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

function keiParts(Q, load) {
  const body = pick(Q, ['#f4f6f8', '#f4f6f8', '#e8ecf0', '#8fd3f4']);
  const p = [];
  // The cab at the front: tall, flat-nosed, a big windscreen.
  p.push(box(0.05, 0.05, 0.068, body, 0.058, 0.044, 0));
  p.push(box(0.044, 0.006, 0.064, body, 0.056, 0.072, 0));
  p.push(box(0.004, 0.026, 0.058, J.glass, 0.0835, 0.056, 0, { r: [0, 0, -0.12] }));
  for (const s of [-1, 1]) p.push(box(0.028, 0.022, 0.002, J.glass, 0.056, 0.056, s * 0.0345, FLAT));
  p.push(box(0.003, 0.012, 0.06, '#c8ccd6', 0.084, 0.03, 0, FLAT));
  for (const s of [-1, 1]) p.push(box(0.003, 0.008, 0.012, lit(), 0.0845, 0.034, s * 0.024, FLAT));
  p.push(box(0.004, 0.008, 0.07, '#55596a', 0.085, 0.018, 0, FLAT));
  // The driver, a towel round his head.
  p.push(ball(0.011, SKIN[1], 0.056, 0.06, -0.012, FLAT), cyl(0.0115, 0.0115, 0.005, 7, J.white, 0.056, 0.067, -0.012, FLAT));
  // The flat bed and its drop sides.
  p.push(box(0.11, 0.006, 0.07, '#b8bec8', -0.024, 0.026, 0));
  for (const s of [-1, 1]) p.push(box(0.11, 0.016, 0.003, '#c8ccd6', -0.024, 0.037, s * 0.0345));
  p.push(box(0.003, 0.016, 0.07, '#c8ccd6', -0.0785, 0.037, 0));
  p.push(box(0.004, 0.03, 0.068, '#8a8e9a', 0.032, 0.046, 0, FLAT));
  for (const x of [0.058, -0.05]) for (const s of [-1, 1]) p.push(...wheelParts(0.014, 0.01, '#c8ccd6', x, s * 0.03));
  // The load.
  if (load === 0) {
    for (const [x, z, c] of [[-0.05, -0.016, '#7ed65a'], [-0.05, 0.016, '#f08a3c'], [-0.018, -0.016, '#f2f0e0'], [-0.018, 0.016, '#7ed65a'], [-0.034, 0, '#c8232c']]) {
      const y = c === '#c8232c' ? 0.06 : 0.038;
      p.push(box(0.03, 0.018, 0.03, '#c99b63', x, y, z));
      if (c === '#f2f0e0') for (const dz of [-0.007, 0, 0.007]) p.push(P(G.cone(0.004, 0.032, 5), c, x, y + 0.012, z + dz, { r: [0, 0, RIGHT], noCast: true }));
      else for (const [dx, dz] of [[-0.007, -0.007], [0.007, 0.007], [-0.007, 0.007], [0.007, -0.007]]) p.push(ball(0.0065, c, x + dx, y + 0.012, z + dz, FLAT));
    }
  } else if (load === 1) {
    // A garden pine in a great glazed pot, roped down.
    p.push(cyl(0.026, 0.02, 0.026, 8, '#3d5a7a', -0.03, 0.042, 0));
    p.push(P(bar([[-0.03, 0.055, 0], [-0.02, 0.075, 0.004], [-0.038, 0.095, -0.002]], 0.004, { sides: 4 }), J.bark));
    for (const [x, y, z, r] of [[-0.012, 0.08, 0.01, 0.022], [-0.045, 0.092, -0.006, 0.024], [-0.034, 0.108, 0, 0.018]]) p.push(egg(r, r * 0.38, r * 0.8, J.pine, x, y, z, { w: 7, h: 3 }));
    p.push(P(bar([[-0.07, 0.03, -0.034], [-0.03, 0.06, 0], [0.01, 0.03, 0.034]], 0.0012, { sides: 3 }), J.straw, 0, 0, 0, FLAT));
  } else if (load === 2) {
    for (const [x, y, z] of [[-0.05, 0.04, -0.015], [-0.05, 0.04, 0.015], [-0.016, 0.04, -0.015], [-0.016, 0.04, 0.015], [-0.033, 0.063, 0]]) {
      p.push(box(0.032, 0.022, 0.028, J.straw, x, y, z));
      for (const dx of [-0.008, 0.008]) p.push(box(0.002, 0.023, 0.029, J.strawDark, x + dx, y, z, FLAT));
    }
  } else {
    for (const [x, y, z, c] of [[-0.05, 0.04, -0.014, '#ffcb47'], [-0.05, 0.04, 0.014, '#e8452c'], [-0.024, 0.04, -0.014, '#e8452c'], [-0.024, 0.04, 0.014, '#ffcb47'], [-0.05, 0.062, 0, '#ffcb47'], [-0.024, 0.062, 0, '#2f6fd0']]) {
      p.push(box(0.024, 0.02, 0.024, c, x, y, z));
      for (const [dx, dz] of [[-0.005, -0.005], [0.005, 0.005]]) p.push(cyl(0.003, 0.003, 0.008, 5, '#5a3a20', x + dx, y + 0.012, z + dz, FLAT));
    }
  }
  return p;
}

/**
 * A tiny flat-bed truck, 0.17 long, nose toward +X: a tall white cab with a big windscreen and the
 * driver in a head towel, low drop sides, and by seed a load of vegetable crates, a potted pine
 * roped down, straw bales or crates of bottles. With a `path` it potters along it.
 */
export function jpKeiTruck({ path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const craft = fuse(`jpKei|${s % 8}`, () => keiParts(rng(s % 8), s % 4));
  g.add(craft);
  const moving = drive(g, craft, path, 0.16, { offset: s * 2.3, bounce: 0.0015, rate: 13 });
  if (moving) {
    g.userData.tick = moving;
    g.userData.tick(STILL, 0);
  }
  return g;
}

// ================================================================ animals

const FAWN = '#b57a48';
/** A sika deer, nose toward +X, about 0.16 to the ears; the head and neck are their own list. */
function deerBody(k, coat, { stag = false, lying = false } = {}) {
  const p = [];
  const y = lying ? 0.03 : 0.075;
  p.push(egg(0.045 * k, 0.025 * k, 0.022 * k, coat, 0, y * k, 0));
  // White spots in two rows down the back, lying on its curve, and the white rump with its dark tail.
  for (let i = 0; i < 6; i++) {
    const dx = -0.028 + i * 0.0105;
    for (const dz of [-0.009, 0.009]) {
      const dzz = dz + (i % 2 ? 0.002 : -0.002);
      const up = 0.025 * Math.sqrt(Math.max(0, 1 - (dx / 0.045) ** 2 - (dzz / 0.022) ** 2));
      p.push(egg(0.0042 * k, 0.0012 * k, 0.003 * k, J.white, dx * k, (y + up - 0.0004) * k, dzz * k, { r: [-Math.sign(dz) * 0.45, 0, 0], noCast: true, w: 5, h: 3 }));
    }
  }
  p.push(egg(0.006 * k, 0.012 * k, 0.012 * k, J.white, -0.039 * k, (y + 0.003) * k, 0, FLAT));
  p.push(box(0.004 * k, 0.012 * k, 0.005 * k, J.ink, -0.045 * k, (y + 0.006) * k, 0, FLAT));
  if (lying) {
    for (const [x, s] of [[0.03, 1], [-0.022, -1]]) p.push(egg(0.018 * k, 0.007 * k, 0.007 * k, coat, x * k, 0.007 * k, s * 0.016 * k));
  } else {
    for (const [x, z] of [[0.028, 0.012], [0.028, -0.012], [-0.03, 0.012], [-0.03, -0.012]]) {
      p.push(P(G.cyl(0.0042 * k, 0.003 * k, 0.062 * k, 4), coat, x * k, 0.031 * k, z * k));
      p.push(box(0.006 * k, 0.006 * k, 0.006 * k, J.ink, x * k, 0.003 * k, z * k, FLAT));
    }
  }
  // The chest, filling out where the neck leaves the body; a stag's is shaggier and darker.
  p.push(egg(0.017 * k, 0.019 * k, 0.017 * k, stag ? tone(coat, -0.06) : coat, 0.032 * k, (y + 0.002) * k, 0, { r: [0, 0, -0.5] }));
  return p;
}
/** The neck and head, laid out from the shoulder (the origin) up and forward. */
function deerHead(k, coat, stag) {
  const p = [
    P(bar([[-0.004 * k, -0.004 * k, 0], [0.008 * k, 0.022 * k, 0], [0.014 * k, 0.04 * k, 0]].map((q) => q.map(mm)), mm(0.011 * k), { sides: 7 }), coat),
    egg(0.021 * k, 0.014 * k, 0.013 * k, coat, 0.026 * k, 0.048 * k, 0, { r: [0, 0, -0.25] }),
    egg(0.01 * k, 0.008 * k, 0.009 * k, '#5a3a2a', 0.044 * k, 0.042 * k, 0, FLAT),
    ball(0.0028 * k, J.ink, 0.028 * k, 0.055 * k, 0.012 * k, FLAT, 4, 3), ball(0.0028 * k, J.ink, 0.028 * k, 0.055 * k, -0.012 * k, FLAT, 4, 3),
  ];
  for (const s of [-1, 1]) {
    p.push(egg(0.006 * k, 0.013 * k, 0.003 * k, coat, 0.016 * k, 0.062 * k, s * 0.017 * k, { r: [s * 0.8, 0, 0] }));
    p.push(egg(0.0035 * k, 0.009 * k, 0.0015 * k, '#f4d8c0', 0.0165 * k, 0.062 * k, s * 0.0178 * k, { r: [s * 0.8, 0, 0], noCast: true }));
    if (stag) {
      const base = [0.02 * k, 0.06 * k, s * 0.006 * k];
      p.push(P(bar([base, [0.016 * k, 0.09 * k, s * 0.016 * k], [0.024 * k, 0.115 * k, s * 0.02 * k]].map((q) => q.map(mm)), mm(0.0024 * k), { sides: 3 }), '#e8dcc0', 0, 0, 0, FLAT));
      p.push(P(bar([[0.018 * k, 0.09 * k, s * 0.016 * k], [0.032 * k, 0.098 * k, s * 0.016 * k]].map((q) => q.map(mm)), mm(0.002 * k), { sides: 3 }), '#e8dcc0', 0, 0, 0, FLAT));
    }
  }
  return p;
}

/**
 * Sika deer, `n` of them (up to 5) about the origin, noses toward +X: spotted fawn-brown with
 * white rumps, a stag among them with his antlers, a fawn by its mother, one lying down, one
 * grazing. The first of them bows, slowly and deeply, every few seconds, as the deer of Nara do;
 * by seed another has a cracker in its mouth.
 */
export function jpDeer({ n = 1, seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 31 + 4);
  const count = Math.max(1, Math.min(5, Math.round(n) || 1));
  // Nobody stands where the first deer bows its head (forward along +x).
  const spots = [[0, 0, 0], [-0.07, -0.09, 0.6], [0.06, -0.12, -0.9], [-0.1, 0.07, 2.4], [0.07, 0.12, 3.6]];
  const ticks = [];
  for (let i = 0; i < count; i++) {
    const [x, z, yaw] = spots[i];
    const role = i === 0 ? 'bow' : ['graze', 'fawn', 'lie', 'stand'][(i - 1 + s) % 4];
    const k = role === 'fawn' ? 0.68 : 1;
    const stag = (role === 'bow' && s % 2 === 1) || (role === 'stand' && s % 2 === 0);
    const coat = role === 'fawn' ? '#c48a52' : tone(FAWN, (Q() - 0.5) * 0.06);
    const deer = group(mm(x), 0, mm(z));
    deer.rotation.y = yaw + (Q() - 0.5) * 0.4;
    g.add(deer);
    const lying = role === 'lie';
    deer.add(...deerBody(k, coat, { stag, lying }));
    const shoulder = [0.034 * k, (lying ? 0.036 : 0.084) * k, 0];
    if (role === 'bow') {
      const head = fuse(`jpDeerHead|${coat}|${stag}`, () => deerHead(1, coat, stag));
      head.position.set(...shoulder);
      deer.add(head);
      ticks.push((env, ph) => {
        const c = wrap(env.t + ph * 2, 5);
        const b = hump(c, 1, 2.2) + 0.5 * hump(c, 2.4, 3.2);
        head.rotation.z = -b * 0.85;
      });
    } else {
      const head = group(...shoulder, ...deerHead(k, coat, stag));
      if (role === 'graze') head.rotation.z = -1.55;
      if (role === 'fawn') head.rotation.z = 0.15;
      if (role === 'stand' && s % 3 === 1) head.add(cyl(0.012, 0.012, 0.003, 10, '#d9a85a', 0.05, 0.04, 0, { r: [RIGHT, 0, 0], noCast: true }));
      deer.add(head);
    }
  }
  // A few deer crackers dropped on the ground.
  for (let i = 0; i < 3; i++) g.add(cyl(0.008, 0.008, 0.002, 8, '#d9a85a', mm(0.05 + i * 0.014), 0.001 + i * 0.002, mm(0.05 - i * 0.004), FLAT));
  if (ticks.length) {
    g.userData.tick = (env, ph = 0) => {
      for (const t of ticks) t(env, ph);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

function shibaParts(sitting) {
  const coat = '#d9843a';
  const cream = '#fbe6c4';
  const p = [];
  if (sitting) {
    p.push(egg(0.026, 0.03, 0.02, coat, -0.006, 0.034, 0, { r: [0, 0, 0.5] }));
    p.push(egg(0.012, 0.022, 0.014, cream, 0.012, 0.038, 0, { r: [0, 0, 0.4], noCast: true }));
    for (const s of [-1, 1]) {
      p.push(box(0.006, 0.03, 0.006, coat, 0.012, 0.015, s * 0.008));
      p.push(box(0.008, 0.004, 0.008, cream, 0.014, 0.002, s * 0.008, FLAT));
      p.push(egg(0.016, 0.012, 0.008, coat, -0.018, 0.012, s * 0.012));
    }
    p.push(P(G.tor(0.011, 0.0055, 4, 8, Math.PI * 1.5), coat, -0.03, 0.03, 0, { r: [0, 0, 0.6] }));
    p.push(P(G.tor(0.011, 0.003, 3, 6, Math.PI * 0.5), cream, -0.03, 0.03, 0.002, { r: [0, 0, 0.6], noCast: true }));
    p.push(cyl(0.012, 0.012, 0.004, 7, J.verm, 0.008, 0.055, 0, { r: [0, 0, 0.4], noCast: true }));
  } else {
    p.push(egg(0.034, 0.018, 0.016, coat, 0, 0.042, 0));
    p.push(egg(0.024, 0.008, 0.011, cream, 0.004, 0.032, 0, FLAT));
    for (const [x, z] of [[0.022, 0.008], [0.022, -0.008], [-0.022, 0.008], [-0.022, -0.008]]) {
      p.push(box(0.006, 0.03, 0.006, coat, x, 0.016, z));
      p.push(box(0.007, 0.004, 0.008, cream, x + 0.001, 0.002, z, FLAT));
    }
    p.push(P(G.tor(0.011, 0.0055, 4, 8, Math.PI * 1.5), coat, -0.03, 0.062, 0, { r: [0, 0, 0.3] }));
    p.push(cyl(0.011, 0.011, 0.004, 7, J.verm, 0.026, 0.052, 0, { r: [0, 0, 1], noCast: true }));
  }
  return p;
}
function shibaHead() {
  const coat = '#d9843a';
  const cream = '#fbe6c4';
  return [
    egg(0.017, 0.015, 0.016, coat, 0, 0, 0),
    egg(0.011, 0.008, 0.011, cream, 0.012, -0.005, 0),
    ball(0.0035, J.ink, 0.023, -0.002, 0, FLAT, 4, 3),
    ball(0.0022, J.ink, 0.012, 0.004, 0.009, FLAT, 4, 3), ball(0.0022, J.ink, 0.012, 0.004, -0.009, FLAT, 4, 3),
    egg(0.003, 0.002, 0.004, cream, 0.008, 0.009, 0.007, FLAT), egg(0.003, 0.002, 0.004, cream, 0.008, 0.009, -0.007, FLAT),
    P(G.cone(0.0065, 0.016, 3), coat, -0.002, 0.018, 0.008, { r: [0.25, 0, 0] }),
    P(G.cone(0.0065, 0.016, 3), coat, -0.002, 0.018, -0.008, { r: [-0.25, 0, 0] }),
  ];
}

/**
 * A shiba dog, nose toward +X, in a red collar: foxy red coat with a cream belly and cheeks,
 * prick ears, its tail curled over its back. Even seeds it sits and tilts its head this way and
 * that; odd seeds it trots to and fro over 0.14, turning at each end.
 */
export function jpShiba({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const sitting = s % 2 === 0;
  if (sitting) {
    g.add(...shibaParts(true));
    const head = fuse('jpShibaHead', shibaHead);
    head.position.set(0.012, 0.07, 0);
    g.add(head);
    g.userData.tick = (env, ph = 0) => {
      const c = wrap(env.t * 0.6 + ph, 4);
      head.rotation.x = smooth((c - 0.5) / 0.3) * 0.35 - smooth((c - 2) / 0.3) * 0.7 + smooth((c - 3.2) / 0.3) * 0.35;
    };
  } else {
    const dog = fuse('jpShibaTrot', () => [...shibaParts(false), ...shibaHead().map((m) => {
      m.position.x += 0.04;
      m.position.y += 0.066;
      return m;
    })]);
    dog.rotation.order = 'YXZ';
    g.add(dog);
    span(g, [[-0.1, 0.02, 0], [0.1, 0.02, 0]]);
    g.userData.tick = (env, ph = 0) => {
      const c = wrap(env.t * 0.35 + ph, 2);
      const k = c < 1 ? smooth(Math.min(1, c * 1.25)) : 1 - smooth(Math.min(1, (c - 1) * 1.25));
      const going = (c < 1 ? c : c - 1) < 0.8;
      dog.position.set(-0.07 + k * 0.14, going ? Math.abs(Math.sin(env.t * 16)) * 0.004 : 0, 0);
      dog.rotation.y = c < 1 ? (c < 0.8 ? 0 : Math.PI * smooth((c - 0.8) / 0.2)) : c - 1 < 0.8 ? Math.PI : Math.PI * (1 + smooth((c - 1.8) / 0.2));
    };
  }
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A red-crowned crane, about 0.2 tall, head toward +X: white with a black neck and black bustle,
 * a red cap, long grey legs. Even seeds it stands on one leg; odd seeds it steps slowly to and fro.
 * Now and then it raises its wings wide.
 */
export function jpCrane({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const oneLeg = s % 2 === 0;
  const body = [
    egg(0.036, 0.024, 0.022, J.white, 0, 0.12, 0, { r: [0, 0, 0.15] }),
    egg(0.022, 0.016, 0.02, J.ink, -0.03, 0.112, 0, { r: [0, 0, -0.3] }),
    P(bar([[0.026, 0.13, 0], [0.04, 0.16, 0], [0.044, 0.19, 0], [0.05, 0.205, 0]].map((q) => q.map(mm)), 0.0065, { sides: 5, seg: 8 }), J.ink),
    egg(0.012, 0.009, 0.008, J.white, 0.054, 0.21, 0),
    egg(0.005, 0.003, 0.0055, '#e8262c', 0.054, 0.218, 0, FLAT),
    P(G.cone(0.0035, 0.03, 4), '#8a9a7a', 0.078, 0.208, 0, { r: [0, 0, -RIGHT - 0.1] }),
    ball(0.0018, J.ink, 0.058, 0.212, 0.0065, FLAT, 4, 3), ball(0.0018, J.ink, 0.058, 0.212, -0.0065, FLAT, 4, 3),
  ];
  for (const z of oneLeg ? [0] : [-0.008, 0.008]) {
    body.push(cyl(0.0022, 0.0022, 0.1, 4, '#4a4a52', 0, 0.05, z));
    body.push(box(0.022, 0.002, 0.008, '#4a4a52', 0.006, 0.001, z, FLAT));
  }
  if (oneLeg) body.push(P(bar([[0, 0.1, 0.006], [0.015, 0.075, 0.006], [-0.005, 0.07, 0.006]], 0.002, { sides: 3 }), '#4a4a52', 0, 0, 0, FLAT));
  const bird = fuse(`jpCrane|${oneLeg}`, () => body);
  bird.rotation.order = 'YXZ';
  g.add(bird);
  const wings = [-1, 1].map((sd) => {
    const w = live(group(0.004, 0.134, sd * 0.021));
    // A thin leaf of a wing, rounded at the tip, with the black flight feathers fanned at its back edge.
    w.add(egg(0.034, 0.0028, 0.021, J.white, -0.008, 0, sd * 0.02, { noCast: true, w: 8, h: 3 }));
    for (const [x, z, r] of [[-0.036, 0.016, 0.2], [-0.04, 0.026, 0], [-0.036, 0.034, -0.25]]) {
      w.add(egg(0.017, 0.0022, 0.0065, J.ink, x, -0.0006, sd * z, { r: [0, sd * r, 0], noCast: true, w: 6, h: 3 }));
    }
    bird.add(w);
    return { w, sd };
  });
  g.userData.tick = (env, ph = 0) => {
    const c = wrap(env.t + ph * 3, 9);
    const open = hump(c, 5, 7.5);
    // Folded, each wing lies close down the flank, tucked short; opened it unfolds to full width and lifts.
    for (const { w, sd } of wings) {
      w.rotation.x = sd * (1.45 - open * 2.0);
      w.scale.z = 0.6 + 0.4 * open;
    }
    if (!oneLeg) {
      const k = wrap(env.t * 0.12 + ph, 2);
      const u = k < 1 ? smooth(k) : 1 - smooth(k - 1);
      bird.position.set(-0.04 + u * 0.08, hump(c, 6, 6.6) * 0.015, 0);
      bird.rotation.y = k < 1 ? 0 : Math.PI;
      bird.rotation.z = Math.sin(env.t * 3) * 0.03;
    } else bird.position.y = hump(c, 6, 6.6) * 0.004;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ on the water

const KOI = [['#fffaf0', '#e8402c', null], ['#fffaf0', '#e8402c', '#1d1b22'], ['#ffb52e', null, null], ['#1d1b22', '#fffaf0', '#e8402c'], ['#f77b2a', '#fffaf0', null], ['#fff4c0', '#ffc93c', null]];
function koiParts(x, z, heading, [base, patch, spot], k = 1) {
  const p = [];
  const rot = { r: [0, heading, 0] };
  const c = Math.cos(heading);
  const sn = Math.sin(heading);
  // A point `f` along the fish and `w` across it, in the fish's own frame.
  const at = (f, w = 0) => [mm(x + c * f + sn * w), mm(z - sn * f + c * w)];
  // A plump body tapering to the tail, the patches lying on its back like spilt paint.
  p.push(egg(0.024 * k, 0.006, 0.0095 * k, base, x, -0.0015, z, { ...rot, w: 10, h: 5 }));
  {
    const [hx, hz] = at(-0.019 * k);
    p.push(egg(0.013 * k, 0.0042, 0.0062 * k, base, hx, -0.0012, hz, { ...rot, w: 8, h: 4 }));
  }
  if (patch) {
    const [px, pz] = at(0.008 * k, 0.001 * k);
    p.push(egg(0.011 * k, 0.003, 0.0072 * k, patch, px, 0.0026, pz, { r: [0, heading + 0.2, 0], noCast: true, w: 8, h: 3 }));
  }
  if (spot) {
    const [px, pz] = at(-0.008 * k, -0.002 * k);
    p.push(egg(0.0055 * k, 0.003, 0.0045 * k, spot, px, 0.0024, pz, { r: [0, heading - 0.4, 0], noCast: true, w: 7, h: 3 }));
  }
  // Pectoral fins flared at the shoulders, and a tail that splits into two soft lobes.
  for (const sd of [-1, 1]) {
    const [fx, fz] = at(0.006 * k, sd * 0.0085 * k);
    p.push(egg(0.0068 * k, 0.0008, 0.0042 * k, tone(base, 0.12), fx, -0.0006, fz, { r: [0, heading + sd * 0.8, 0], noCast: true, w: 6, h: 2 }));
    const [tx, tz] = at(-0.03 * k, sd * 0.0034 * k);
    p.push(egg(0.0095 * k, 0.0009, 0.0036 * k, tone(base, 0.06), tx, -0.0004, tz, { r: [0, heading + sd * 0.45, 0], noCast: true, w: 6, h: 2 }));
  }
  return p;
}

/**
 * Koi circling under the water, `n` of them (up to 9) on two rings about the origin, 0.06 and 0.11
 * out, the rings turning opposite ways; red-and-white, gold, black-and-white-and-red. Lily pads
 * and a pink lotus lie 0.15 out, clear of them. Floats.
 */
export function jpKoi({ n = 5, seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const count = Math.max(1, Math.min(9, Math.round(n) || 5));
  const rings = [0.06, 0.11];
  const sets = rings.map((r, ri) => {
    const set = ghost(fuse(`jpKoi|${s % 5}|${count}|${ri}`, () => {
      const p = [];
      const mine = [];
      for (let i = 0; i < count; i++) if (i % 2 === ri) mine.push(i);
      mine.forEach((i, j) => {
        const a = (j / mine.length) * TAU + ri;
        const dir = ri ? -1 : 1;
        const heading = a + (dir * Math.PI) / 2;
        p.push(...koiParts(mm(Math.cos(a) * r), mm(-Math.sin(a) * r), heading, KOI[(i + s) % KOI.length], ri ? 1.5 : 1.25));
      });
      return p;
    }));
    g.add(set);
    return set;
  });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + s;
    const r = 0.155 + (i % 2) * 0.015;
    g.add(P(G.cyl(0.024 - i * 0.003, 0.024 - i * 0.003, 0.003, 10, TAU * 0.88), i % 2 ? J.leafDark : J.leaf, mm(Math.cos(a) * r), 0.0015, mm(Math.sin(a) * r), { r: [0, a, 0], noCast: true }));
  }
  const lx = mm(Math.cos(s) * 0.155);
  const lz = mm(Math.sin(s) * 0.155);
  // A lotus: an outer ring of petals laid open, an inner ring cupped upright, a gold heart.
  const lotus = group(lx, 0.003, lz);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    lotus.add(egg(0.0085, 0.0022, 0.0045, '#ffb3cc', Math.cos(a) * 0.008, 0.002, -Math.sin(a) * 0.008, { r: [0, a, 0.35], noCast: true, w: 6, h: 3 }));
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    lotus.add(egg(0.0065, 0.0018, 0.004, '#ff86ad', Math.cos(a) * 0.004, 0.006, -Math.sin(a) * 0.004, { r: [0, a, 1.05], noCast: true, w: 6, h: 3 }));
  }
  lotus.add(cyl(0.0035, 0.003, 0.003, 7, J.gold, 0, 0.006, 0, FLAT));
  g.add(lotus);
  g.userData.tick = (env, ph = 0) => {
    sets[0].rotation.y = env.t * 0.35 + ph;
    sets[1].rotation.y = -env.t * 0.22 + ph;
  };
  g.userData.tick(STILL, 0);
  return g;
}
jpKoi.level = 'water';

/** The outline of a hull `len` long and `wide` across, bow to +X. */
function hullLine(len, wide, blunt = 0) {
  const half = [[-0.5, 0.3], [-0.47, 0.44], [-0.36, 0.5], [0.1, 0.5], [0.3, 0.4 + blunt * 0.08], [0.43, 0.22 + blunt * 0.2]];
  const nose = blunt ? [[0.5, -blunt * 0.3], [0.5, blunt * 0.3]] : [[0.5, 0]];
  const pts = [...half.map(([x, z]) => [x, -z]), ...nose, ...half.slice().reverse()];
  return pts.map(([x, z]) => [mm(x * len), mm(z * wide)]);
}
const hullSlab = (pts, y0, h) => geo(`jpHull|${JSON.stringify(pts)}|${y0}|${h}`, () => polySlab(pts, y0, h));

function yakataParts(Q) {
  const p = [];
  const hull = hullLine(0.32, 0.085, 0.3);
  p.push(P(hullSlab(hull, -0.008, 0.02), J.woodDark));
  p.push(P(hullSlab(hullLine(0.33, 0.09, 0.3), 0.01, 0.005), J.woodLight, 0, 0, 0, FLAT));
  // The cabin: paper windows lit from within in a wooden grid, along both sides.
  p.push(box(0.22, 0.048, 0.07, J.woodDark, -0.02, 0.039, 0));
  for (const s of [-1, 1]) {
    p.push(box(0.2, 0.03, 0.002, glow('#fff1d0', '#ffc46a', 0.55), -0.02, 0.042, s * 0.0355, FLAT));
    const grid = [];
    for (let i = 0; i <= 8; i++) grid.push([-0.1 + i * 0.025, 0, -0.1 + i * 0.025, 0.03, 0.0025]);
    grid.push([-0.1, 0.015, 0.1, 0.015, 0.0015]);
    p.push(inked(grid, J.woodDark, -0.02, 0.027, s * 0.0368, { r: [0, s > 0 ? 0 : Math.PI, 0], noCast: true }));
  }
  // The roof with its eaves, and red lanterns all along them.
  p.push(box(0.25, 0.006, 0.09, J.ink, -0.02, 0.066, 0));
  p.push(P(ridgeRoof(0.08, 0.23, 0.016), J.tileDark, -0.02, 0.069, 0, { r: [0, RIGHT, 0] }));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) p.push(...chochinParts(mm(-0.13 + i * 0.044), 0.063, mm(s * 0.044), 0.0075, redLantern()));
  }
  // The boatman at the stern with his pole.
  p.push(...personParts2('#24427e', SKIN[1], -0.15, 0.01, 0, 0.75));
  p.push(cyl(0.0015, 0.0015, 0.2, 3, J.woodLight, -0.16, 0.08, 0.02, { r: [0.25, 0, -0.35], noCast: true }));
  return p;
}
/** A small seated or standing figure, `k` of a person's size, for a deck. */
function personParts2(coat, skin, x, y, z, k = 0.6, hat = null) {
  // A seated or standing figure for the boats, facing +X: robe, rounded shoulders with a pale collar,
  // arms down the sides with hands showing, a head with its hair (or a wide straw hat).
  const p = [
    P(G.cyl(0.021 * k, 0.03 * k, 0.088 * k, 7), coat, x, y + 0.044 * k, z),
    egg(0.022 * k, 0.012 * k, 0.027 * k, coat, x, y + 0.086 * k, z),
    box(0.006 * k, 0.03 * k, 0.012 * k, '#f2ead8', x + 0.019 * k, y + 0.078 * k, z, { r: [0, 0, 0.12], noCast: true }),
    ball(0.024 * k, skin, x + 0.002 * k, y + 0.115 * k, z, null, 7, 5),
  ];
  for (const sd of [-1, 1]) {
    p.push(P(G.cyl(0.0075 * k, 0.0085 * k, 0.05 * k, 5), coat, x + 0.004 * k, y + 0.064 * k, z + sd * 0.028 * k, { r: [sd * 0.12, 0, -0.25] }));
    p.push(ball(0.0065 * k, skin, x + 0.011 * k, y + 0.038 * k, z + sd * 0.031 * k, FLAT, 5, 3));
  }
  if (hat) {
    p.push(P(G.cone(0.055 * k, 0.026 * k, 10), hat, x, y + 0.146 * k, z));
    p.push(cyl(0.008 * k, 0.008 * k, 0.003 * k, 6, tone(hat, -0.25), x, y + 0.158 * k, z, FLAT));
  } else {
    p.push(egg(0.025 * k, 0.016 * k, 0.026 * k, '#2a2220', x - 0.006 * k, y + 0.127 * k, z, { r: [0, 0, 0.35] }));
  }
  return p;
}
function puntParts(Q) {
  const p = [];
  const hull = hullLine(0.3, 0.06, 0);
  p.push(P(hullSlab(hull, -0.006, 0.018), '#c98e5a'));
  p.push(P(hullSlab(hullLine(0.27, 0.046, 0), 0.008, 0.003), '#8a5a36', 0, 0, 0, FLAT));
  for (const x of [-0.08, -0.03, 0.02, 0.07]) p.push(box(0.008, 0.012, 0.05, J.woodDark, x, 0.014, 0));
  const coats = dealt(Q, COATS);
  let n = 0;
  for (const x of [-0.055, -0.005, 0.045]) for (const s of [-1, 1]) {
    if (n === 5) break;
    p.push(...personParts2(coats[n], SKIN[n % 3], x, 0.0, s * 0.013, 0.5));
    n += 1;
  }
  // The boatman at the stern in his straw hat.
  p.push(...personParts2('#24427e', SKIN[1], -0.12, 0.008, 0, 0.75, J.straw));
  // His long pole, held at his side and slanting back down into the water.
  p.push(P(bar([[-0.13, -0.03, 0.03], [-0.076, 0.17, 0.024]], 0.0022, { sides: 4 }), J.wood));
  return p;
}
function waterbusParts() {
  // A sleek river bus: a silver body under a long canopy of dark glass ribbed in silver, with a gold
  // line along its flank, and an open deck at the stern where two passengers stand at the rail.
  const p = [];
  const rings = [[-0.11, 0.018, 0.03, 0.012], [-0.08, 0.024, 0.04, 0.02], [0, 0.026, 0.042, 0.022], [0.08, 0.024, 0.036, 0.02], [0.13, 0.018, 0.02, 0.012], [0.155, 0.014, 0.004, 0.004]];
  const ringAt = (x) => {
    for (let i = 0; i < rings.length - 1; i++) {
      const [a, b] = [rings[i], rings[i + 1]];
      if (x >= a[0] && x <= b[0]) {
        const u = (x - a[0]) / (b[0] - a[0]);
        return a.map((v, j) => mm(v + (b[j] - v) * u));
      }
    }
    return rings[0];
  };
  p.push(P(hullSlab(hullLine(0.31, 0.088, 0), -0.008, 0.016), '#e8ecf4'));
  p.push(P(loft(rings, { seg: 14 }), '#c9d0dc', 0, 0.006, 0));
  p.push(P(loft(rings, { seg: 10, from: 0.1, to: Math.PI - 0.1, grow: 1.012 }), mat('#1f3550', { emissive: '#14304e', emissiveIntensity: 0.35 }), 0, 0.006, 0));
  p.push(P(loft(rings, { seg: 2, from: RIGHT - 0.28, to: RIGHT + 0.28, grow: 1.03 }), '#dfe4ec', 0, 0.006, 0, FLAT));
  for (const [f, t] of [[-0.22, -0.12], [Math.PI + 0.12, Math.PI + 0.22]]) p.push(P(loft(rings, { seg: 1, from: f, to: t, grow: 1.02 }), '#ffcb47', 0, 0.006, 0, FLAT));
  for (const x of [-0.06, -0.02, 0.02, 0.06, 0.1]) {
    p.push(P(loft([ringAt(x - 0.003), ringAt(x + 0.003)], { seg: 8, from: 0.05, to: Math.PI - 0.05, grow: 1.03 }), '#dfe4ec', 0, 0.006, 0, FLAT));
  }
  // The stern deck and its rail, and two passengers out on it in the breeze.
  p.push(P(hullSlab(hullLine(0.05, 0.07, 0).map(([x, z]) => [mm(x - 0.13), z]), 0.008, 0.004), '#9aa3b0', 0, 0, 0, FLAT));
  for (const sd of [-1, 1]) p.push(box(0.04, 0.003, 0.003, '#dfe4ec', -0.13, 0.03, sd * 0.03, FLAT));
  p.push(box(0.003, 0.003, 0.06, '#dfe4ec', -0.152, 0.03, 0, FLAT));
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) p.push(box(0.002, 0.018, 0.002, '#dfe4ec', -0.15 + i * 0.012, 0.021, sd * 0.03, FLAT));
  p.push(...personParts2('#e8402c', SKIN[0], -0.14, 0.012, -0.013, 0.32));
  p.push(...personParts2('#2fa88a', SKIN[2], -0.132, 0.012, 0.012, 0.36));
  return p;
}
function swanParts() {
  const p = [];
  p.push(egg(0.07, 0.03, 0.045, J.white, 0, 0.012, 0));
  // The cockpit: a dark well sunk in the back with a red cushioned bench.
  p.push(egg(0.042, 0.006, 0.029, '#26252e', -0.008, 0.036, 0, { ...FLAT, w: 10, h: 4 }));
  p.push(box(0.014, 0.006, 0.036, '#c0392b', -0.032, 0.039, 0, FLAT));
  // The wings raised either side of the seat, the long neck, the orange beak.
  for (const s of [-1, 1]) p.push(egg(0.05, 0.022, 0.008, J.white, -0.01, 0.05, s * 0.038, { r: [s * 0.3, 0, 0.2] }));
  p.push(egg(0.02, 0.026, 0.02, J.white, -0.06, 0.04, 0, { r: [0, 0, 0.6] }));
  p.push(P(bar([[0.05, 0.03, 0], [0.068, 0.07, 0], [0.06, 0.11, 0], [0.072, 0.13, 0]].map((q) => q.map(mm)), 0.011, { sides: 6, seg: 10 }), J.white));
  p.push(egg(0.016, 0.012, 0.012, J.white, 0.078, 0.136, 0));
  p.push(P(G.cone(0.006, 0.022, 5), '#ff8a2a', 0.098, 0.132, 0, { r: [0, 0, -RIGHT - 0.2], noCast: true }));
  p.push(ball(0.0028, J.ink, 0.082, 0.142, 0.01, FLAT, 4, 3), ball(0.0028, J.ink, 0.082, 0.142, -0.01, FLAT, 4, 3));
  for (const [z, c] of [[-0.014, '#ff8fb0'], [0.014, '#2f6fd0']]) p.push(...personParts2(c, SKIN[0], -0.01, 0.012, z, 0.45));
  return p;
}
const BOAT_SPEED = { yakata: 0.05, punt: 0.06, waterbus: 0.1, swan: 0.035 };

/**
 * A boat of Japan, bow toward +X, afloat. `kind`: yakata (a roofed party boat, its paper windows
 * lit and red lanterns all along its eaves, the boatman at the stern), punt (a long plain boat of
 * passengers poled by a boatman in a straw hat), waterbus (low and glassy, a long blue canopy
 * striped in white, heads at the windows), swan (a pedal swan, two aboard, its head nodding as
 * they pedal). With a `path` it travels it; without, it rocks at rest.
 */
export function jpBoat({ kind = 'yakata', path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const what = BOAT_SPEED[kind] ? kind : 'yakata';
  const craft = live(group());
  craft.rotation.order = 'YXZ';
  g.add(craft);
  const make = { yakata: yakataParts, punt: puntParts, waterbus: waterbusParts, swan: swanParts }[what];
  craft.add(fuse(`jpBoat|${what}|${s % 4}`, () => make(rng(s % 4))));
  const way = route(path, BOAT_SPEED[what], 3);
  if (way) span(g, way.corners);
  const roll = what === 'waterbus' ? 0.01 : what === 'swan' ? 0.05 : 0.03;
  g.userData.tick = (env, ph = 0) => {
    let turn = 0;
    if (way) {
      way.at(env.t + s * 4.3, SPOT);
      craft.position.set(SPOT.x, 0, SPOT.z);
      turn = SPOT.turn;
    }
    craft.position.y = Math.sin(env.t * 1.5 + ph) * 0.003;
    const nod = what === 'swan' ? Math.sin(env.t * 4 + ph) * 0.04 : 0;
    craft.rotation.set(Math.sin(env.t * 1.1 + ph) * roll, turn, Math.sin(env.t * 0.9 + ph * 2) * roll * 0.5 + nod);
  };
  g.userData.tick(STILL, 0);
  return g;
}
jpBoat.level = 'water';

// ================================================================ the carp streamers

/** A carp streamer `len` long, mouth at the origin, body toward +X, sagging a little. */
function carpParts(len, body, belly) {
  const r = len * 0.17;
  const rings = [[0, 0, r * 0.82, r * 0.82], [len * 0.12, -len * 0.01, r, r], [len * 0.4, -len * 0.03, r * 0.95, r * 0.92], [len * 0.72, -len * 0.06, r * 0.6, r * 0.62], [len * 0.9, -len * 0.08, r * 0.3, r * 0.34]].map((q) => q.map(mm));
  const p = [P(loft(rings, { seg: 10, e: 1 }), body)];
  p.push(P(loft(rings.slice(0, 4), { seg: 3, from: -2.4, to: -0.74, grow: 1.02, e: 1 }), belly, 0, 0, 0, FLAT));
  p.push(P(G.tor(mm(r * 0.82), mm(r * 0.12), 3, 10), J.white, 0, 0, 0, { r: [0, RIGHT, 0], noCast: true }));
  // The forked tail, the eyes, and scale marks along the back.
  p.push(P(plate([[0, 0], [len * 0.2, len * 0.09], [len * 0.14, 0], [len * 0.2, -len * 0.09]].map((q) => q.map(mm)), 0.002), body, mm(len * 0.88), mm(-len * 0.08), 0, FLAT));
  for (const s of [-1, 1]) {
    p.push(P(G.cyl(mm(r * 0.36), mm(r * 0.36), 0.002, 8), J.white, mm(len * 0.12), mm(r * 0.25), mm(s * r * 0.98), { r: [RIGHT, 0, 0], noCast: true }));
    p.push(P(G.cyl(mm(r * 0.18), mm(r * 0.18), 0.002, 6), J.ink, mm(len * 0.12), mm(r * 0.25), mm(s * (r * 0.98 + 0.0012)), { r: [RIGHT, 0, 0], noCast: true }));
  }
  for (let i = 0; i < 4; i++) p.push(P(G.tor(mm(r * 0.35), mm(r * 0.07), 3, 6, Math.PI), tone(body, 0.18), mm(len * (0.3 + i * 0.13)), mm(r * 0.85 - len * 0.03 - i * len * 0.008), 0, { r: [RIGHT, 0, -RIGHT], noCast: true }));
  return p;
}

/**
 * A pole flying carp streamers, about 0.6 tall: the arrow wheel spinning at its top, a streamer of
 * five colours, then a great black carp, a red one and a little blue one, flying downwind (+X)
 * and swinging and rippling in the wind. It stands on a small stone foot.
 */
export function jpKoinobori({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const H = 0.6;
  g.add(cyl(0.026, 0.03, 0.02, 7, J.stoneDark, 0, 0.01, 0));
  g.add(cyl(0.005, 0.007, H, 6, '#f2f0e8', 0, H / 2, 0));
  g.add(P(G.sph(0.009, 7, 5), J.gold, 0, H + 0.04, 0));
  const wheel = live(group(0, H + 0.022, 0));
  for (let i = 0; i < 8; i++) wheel.add(box(0.03, 0.002, 0.004, i % 2 ? J.gold : J.white, 0, 0, 0, { r: [0, (i / 8) * Math.PI * 2, 0], noCast: true }).translateX(0.015));
  wheel.add(P(G.tor(0.03, 0.0015, 3, 12), J.gold, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(ghost(wheel));
  const carps = [[0.16, J.ink, '#ffcb47'], [0.13, '#e8402c', '#fff4c0'], [0.1, '#2f6fd0', '#fff4c0']];
  if (s % 2 === 1) carps.push([0.08, '#2fa88a', '#fffaf0']);
  const flyers = [0, 1].map((k) => {
    const f = ghost(fuse(`jpKoinobori|${k}|${carps.length}`, () => {
      const p = [];
      if (k === 0) {
        // The streamer of five colours below the wheel.
        const stripes = ['#2f6fd0', '#fffaf0', '#e8402c', '#ffcb47', '#2fa88a'];
        stripes.forEach((c, i) => p.push(box(0.15, 0.007, 0.002, c, 0.08, mm(H - 0.002 - i * 0.007), 0, { r: [0, 0, -0.18] })));
      }
      carps.forEach(([len, body, belly], i) => {
        if (i % 2 !== k) return;
        p.push(...carpParts(len, body, belly).map((m) => {
          m.position.y += mm(H - 0.075 - i * 0.09);
          m.position.x += 0.008;
          return m;
        }));
      });
      return p;
    }));
    g.add(f);
    return f;
  });
  g.userData.tick = (env, ph = 0) => {
    wheel.rotation.y = env.t * 5;
    flyers.forEach((f, k) => {
      f.rotation.y = Math.sin(env.t * 0.6 + k * 0.4 + ph) * 0.35 + Math.sin(env.t * 2.6 + k * 1.3) * 0.06;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
