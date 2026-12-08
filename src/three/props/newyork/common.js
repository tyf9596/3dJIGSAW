// New York: what the whole city shares (docs/newyork.md, "What the whole city shares"). Kinds
// start with nyc. Props are built the way docs/modelling.md says.
//
// Conventions as in london/common.js: a prop stands on y = 0 with its origin at the middle of its
// footprint, its front to +z; a row (houses, towers) runs along X. Vehicles, boats and travelling
// folk have their nose toward +X and, given a `path` of [x, z] points relative to their origin,
// go along it at an even pace, turned the way they go. Whatever moves is a plain function of env.t
// (and env.since), and is marked live or is a fused figure.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, bar, polySlab } from '../../kit.js';
import { fuse, live, ghost, SKIN, smooth, hump, clamp01, span, sinceOf, flight } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(r, w, h), c, x, y, z, o);
const STILL = { t: 0, since: -1, party: 0 };
const wrap = (v, n) => ((v % n) + n) % n;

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

/** New York's own colours. */
const N = {
  cab: '#ffc21a', cabDark: '#e8a50f', black: '#26252e', iron: '#2f2d38', white: '#fffaf0', cream: '#f7efde',
  stone: '#eadfc6', stoneDark: '#cfc2a4', glass: '#42537a', steel: '#aab4c4', steelDark: '#7a8496', chrome: '#dfe3ec',
  subway: '#2f7a4a', subwayDark: '#1f5a36', red: '#d9262c', redDark: '#a91c24', blue: '#2f6fd0', navy: '#1f3f7a',
  mail: '#2a5fb0', orange: '#f07a2a', yellow: '#ffcb47', pink: '#ff8fb0', teal: '#2fb8a8', violet: '#8f6fd0',
  green: '#2fb85a', leaf: '#3fb85a', leafDark: '#2a9a4c', leafLight: '#7ed65a', wood: '#c9925e', woodDark: '#8e5a36',
  tar: '#5d5866', pavement: '#d8d2c6', brown: '#8a5a3c', gold: '#ffc93c',
};
const COATS = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#1f3f7a', '#8a6a4a', '#26252e', '#fffaf0'];
const BRIGHT = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c'];
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false });

// ---------------------------------------------------------------- shapes of our own

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/** Flat strokes in the XY plane facing +z, each [x0, y0, x1, y1, thickness]: two triangles apiece. */
function strokes(list) {
  return geo(`nycStrokes|${JSON.stringify(list)}`, () => {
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
/** The same strokes on both long sides of something, `z` either side of its middle line. */
const bothSides = (list, color, y, z) => [
  inked(list, color, 0, y, z),
  inked(list.map(([x0, y0, x1, y1, t]) => [-x0, y0, -x1, y1, t]), color, 0, y, -z, { r: [0, Math.PI, 0], noCast: true }),
];

/** Railings along X standing on y = 0: two rails and thin uprights, as one shape. */
function fence(length, h, { pitch = 0.02, t = 0.0035 } = {}) {
  return geo(`nycFence|${length}|${h}|${pitch}|${t}`, () => {
    const parts = [];
    for (const [y, tt] of [[h - t * 1.7, t], [h * 0.16, t * 0.8]]) parts.push(new THREE.BoxGeometry(length, tt, tt).translate(0, y, 0));
    const n = Math.max(1, Math.round(length / pitch));
    for (let i = 0; i <= n; i++) parts.push(new THREE.CylinderGeometry(t * 0.45, t * 0.45, h, 3, 1, true).translate((i / n - 0.5) * (length - t), h / 2, 0));
    return mergeGeometries(parts);
  });
}

/** A flat plate standing in the XY plane, `t` thick about z = 0: sails, signs, boards. */
function plate(points, t = 0.003) {
  return geo(`nycPlate|${JSON.stringify(points)}|${t}`, () => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
  });
}

/** An upright prism over a ground outline of [x, z] points. */
const prism = (points, y0, h) => geo(`nycPrism|${JSON.stringify(points)}|${y0}|${h}`, () => polySlab(points, y0, h));

/** A wheel standing in the XY plane at x, z: tyre and hub. */
const wheelParts = (r, wide, hub, x, z) => [
  cyl(r, r, wide, 10, N.black, x, r, z, { r: [RIGHT, 0, 0] }),
  cyl(r * 0.5, r * 0.5, wide + 0.002, 6, hub, x, r, z, { r: [RIGHT, 0, 0], noCast: true }),
];

// ---------------------------------------------------------------- following a path

/**
 * A route through [x, z] points at `speed` tiles a second. A closed loop (last point on the first)
 * is gone round and round; an open line is gone along, turned round at its end, and come back
 * (`shuttle`: come back stern first without turning, as a double-ended ferry does). Returns
 * { at(t, out) -> out { x, z, turn }, corners, total }; `turn` is the rotation about Y for a
 * model whose nose points to +X.
 */
function route(path, speed, turnTime = 1.6, shuttle = false) {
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
    const flip = shuttle ? 0 : Math.PI;
    if (u < run) return place(u * speed, out);
    if (u < run + turnTime) {
      place(total, out);
      out.turn += flip * smooth((u - run) / turnTime);
      return out;
    }
    if (u < run * 2 + turnTime) {
      place(total - (u - run - turnTime) * speed, out);
      out.turn += flip;
      return out;
    }
    place(0, out);
    out.turn += flip * (1 + smooth((u - run * 2 - turnTime) / turnTime));
    return out;
  };
  return { at, corners: pts.map(([x, z]) => [x, 0.02, z]), total };
}
const SPOT = { x: 0, z: 0, turn: 0 };

/** Sets a vehicle on its route and returns its tick, or null when there is no route. */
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

// ---------------------------------------------------------------- people, small

/**
 * A New Yorker standing on its origin, facing +z, about 0.16 tall: legs, a body in its coat, a
 * head, hair or a hat. `arms` false leaves the arms off for whoever moves them; `legs` false
 * leaves the legs off likewise. Returns parts.
 */
function folkParts({ coat = N.blue, trousers = '#2f3550', skin = SKIN[0], hair = '#3a2a22', hat = null, cap = null, shoes = '#26252e', k = 1, arms = true, legs = true, x = 0, y = 0, z = 0, skirt = false } = {}) {
  const q = (v) => mm(v * k);
  const p = [];
  if (skirt) p.push(P(G.cyl(q(0.018), q(0.026), q(0.034), 7), trousers, x, y + q(0.047), z));
  if (legs) {
    for (const s of [-1, 1]) {
      p.push(box(q(0.011), q(0.05), q(0.012), skirt ? skin : trousers, x + s * q(0.008), y + q(0.027), z));
      p.push(box(q(0.012), q(0.006), q(0.018), shoes, x + s * q(0.008), y + q(0.003), z + q(0.003), FLAT));
    }
  }
  p.push(P(G.cyl(q(0.017), q(0.021), q(0.058), 7), coat, x, y + q(0.08), z));
  p.push(P(G.sph(q(0.019), 7, 5), coat, x, y + q(0.106), z, { s: [1.1, 0.5, 0.85] }));
  p.push(ball(q(0.021), skin, x, y + q(0.132), z, null, 7, 5));
  if (hair) p.push(P(G.sph(q(0.0222), 7, 4), hair, x, y + q(0.14), z - q(0.005), { s: [1.02, 0.72, 0.96] }));
  if (hat) p.push(cyl(q(0.026), q(0.026), q(0.004), 8, hat, x, y + q(0.148), z, FLAT), cyl(q(0.017), q(0.019), q(0.016), 7, hat, x, y + q(0.157), z));
  if (cap) p.push(P(G.dome(q(0.022), 7, 3), cap, x, y + q(0.143), z), box(q(0.022), q(0.003), q(0.018), cap, x, y + q(0.143), z + q(0.02), FLAT));
  if (arms) for (const s of [-1, 1]) p.push(box(q(0.009), q(0.05), q(0.01), coat, x + s * q(0.024), y + q(0.084), z, { r: [0, 0, s * 0.12] }), ball(q(0.006), skin, x + s * q(0.027), y + q(0.058), z, FLAT, 5, 3));
  return p;
}

/** One arm as parts, hung from its shoulder at the origin, hanging down -y; `hold` more parts. */
function armParts(coat, skin, k = 1, hold = []) {
  return [box(mm(0.009 * k), mm(0.048 * k), mm(0.01 * k), coat, 0, mm(-0.022 * k), 0), ball(mm(0.006 * k), skin, 0, mm(-0.048 * k), 0, FLAT, 5, 3), ...hold];
}

/** City pigeons at [x, y, z] spots, heads toward +z (or -z for every third), as one still figure. */
function pigeonParts(spots) {
  return spots.flatMap(([x, y, z], i) => {
    const d = i % 3 === 2 ? -1 : 1;
    const grey = ['#8d93a8', '#9aa0b4', '#7a8296', '#b8b2b8'][i % 4];
    return [
      P(G.sph(1, 6, 4), grey, x, y + 0.009, z, { s: [0.0075, 0.0075, 0.012] }),
      P(G.sph(1, 5, 3), '#6a7088', x, y + 0.012, z - d * 0.002, { s: [0.0078, 0.004, 0.01], noCast: true }),
      ball(0.0052, '#5f8a86', x, y + 0.016, z + d * 0.0075, FLAT, 5, 3),
      ball(0.0048, '#7a8296', x, y + 0.021, z + d * 0.009, FLAT, 5, 3),
      box(0.002, 0.002, 0.004, '#e8a24a', x, y + 0.02, z + d * 0.0135, FLAT),
      box(0.006, 0.002, 0.008, '#4a5068', x, y + 0.01, z - d * 0.013, { r: [d * 0.3, 0, 0], noCast: true }),
      box(0.0015, 0.004, 0.0015, '#e07a6a', x - 0.002, y + 0.002, z, FLAT), box(0.0015, 0.004, 0.0015, '#e07a6a', x + 0.002, y + 0.002, z, FLAT),
    ];
  });
}
const pigeons = (key, spots) => ghost(fuse(`nycPigeons|${key}`, () => pigeonParts(spots)));

// ---------------------------------------------------------------- the yellow cab

function cabParts(elbow) {
  const Y = N.cab;
  const p = [
    box(0.186, 0.008, 0.066, N.black, 0, 0.017, 0),
    box(0.2, 0.032, 0.078, Y, 0, 0.036, 0),
    P(frustum(0.058, 0.078, 0.052, 0.07, 0.006), Y, 0.071, 0.052, 0),
    P(frustum(0.04, 0.078, 0.034, 0.07, 0.006), Y, -0.08, 0.052, 0),
    P(frustum(0.104, 0.072, 0.066, 0.06, 0.03, -0.008, 0), pane(), -0.008, 0.052, 0),
    box(0.072, 0.005, 0.064, Y, -0.016, 0.0845, 0),
    box(0.106, 0.003, 0.074, Y, -0.008, 0.0535, 0, FLAT),
    // The light on the roof: a lit box across the car, no words on it.
    box(0.016, 0.003, 0.052, N.black, -0.016, 0.0885, 0, FLAT),
    P(frustum(0.013, 0.05, 0.009, 0.044, 0.015), glow('#fff4c8', '#ffd24a', 0.75), -0.016, 0.09, 0),
    // Grille, lamps, bumpers.
    box(0.003, 0.014, 0.04, '#3a3640', 0.1005, 0.041, 0, FLAT),
    box(0.008, 0.008, 0.082, N.chrome, 0.101, 0.024, 0, FLAT),
    box(0.008, 0.008, 0.082, N.chrome, -0.101, 0.024, 0, FLAT),
  ];
  for (const s of [-1, 1]) {
    // Pillars: the windscreen's, the middle one, the rear one.
    p.push(P(bar([[0.044, 0.053, s * 0.035], [0.017, 0.083, s * 0.03]], 0.0024, { sides: 4 }), Y, 0, 0, 0, FLAT));
    p.push(P(bar([[-0.012, 0.053, s * 0.036], [-0.014, 0.083, s * 0.031]], 0.0026, { sides: 4 }), Y, 0, 0, 0, FLAT));
    p.push(P(bar([[-0.057, 0.053, s * 0.035], [-0.048, 0.083, s * 0.03]], 0.0042, { sides: 4 }), Y, 0, 0, 0, FLAT));
    p.push(box(0.003, 0.008, 0.012, lit(), 0.1008, 0.043, s * 0.027, FLAT));
    p.push(box(0.003, 0.012, 0.01, '#ff4a3a', -0.1006, 0.042, s * 0.031, FLAT));
    p.push(box(0.008, 0.006, 0.008, Y, 0.03, 0.059, s * 0.042, FLAT));
    for (const x of [0.062, -0.064]) {
      p.push(cyl(0.023, 0.023, 0.002, 10, '#1e1c24', x, 0.018, s * 0.0392, { r: [RIGHT, 0, 0], noCast: true }));
      p.push(...wheelParts(0.018, 0.011, N.chrome, x, s * 0.036));
    }
    // Door handles.
    p.push(box(0.008, 0.003, 0.003, N.chrome, 0.012, 0.047, s * 0.0398, FLAT), box(0.008, 0.003, 0.003, N.chrome, -0.036, 0.047, s * 0.0398, FLAT));
  }
  // The checker band down both sides, and the door seams.
  const band = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 18; i++) if ((i + r) % 2 === 0) band.push([-0.081 + i * 0.0072, 0.0383 + r * 0.0054, -0.081 + (i + 1) * 0.0072, 0.0383 + r * 0.0054, 0.0054]);
  p.push(box(0.13, 0.011, 0.0794, N.white, -0.008, 0.041, 0, FLAT));
  p.push(...bothSides(band, N.black, 0, 0.0399));
  p.push(...bothSides([[0.026, 0.022, 0.026, 0.052, 0.0012], [-0.012, 0.022, -0.012, 0.052, 0.0012], [-0.058, 0.022, -0.058, 0.052, 0.0012]], '#b8860c', 0, 0.04));
  // The driver, on the left (-z), and the elbow out of his window on a warm day.
  p.push(ball(0.0095, SKIN[1], 0.006, 0.069, -0.015, FLAT), P(G.dome(0.0105, 6, 3), '#26252e', 0.006, 0.072, -0.015, FLAT));
  if (elbow) p.push(box(0.016, 0.007, 0.01, '#f2f2f2', 0.008, 0.058, -0.04, FLAT));
  return p;
}

/**
 * A yellow cab, 0.2 long, nose toward +X: a lit sign on its roof (no words), a checker band down
 * each side. With a `path` it drives it. Without, it waits at the kerb (+z side): by seed with its
 * back door open and a passenger with her shopping (an orange rolling off along the kerb), or
 * with its driver leaning out of his window, waving an arm at the traffic, a pigeon on the sign.
 */
export function nycCab({ path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  if (path) {
    const craft = fuse(`nycCab|${s % 2}`, () => cabParts(s % 2 === 1));
    g.add(craft);
    const moving = drive(g, craft, path, 0.24, { offset: s * 2.9 + 1.3, bounce: 0.001, rate: 11 });
    if (moving) {
      g.userData.tick = moving;
      return g;
    }
    g.remove(craft);
  }
  const doorOpen = s % 2 === 0;
  g.add(...cabParts(false).filter((m) => !(doorOpen && m.position.x < -0.01 && m.position.x > -0.04 && Math.abs(m.position.z - 0.0398) < 0.001)));
  const coat = BRIGHT[(s * 5) % BRIGHT.length];
  if (doorOpen) {
    // The back door on the kerb side swung open, the dark of the car inside it.
    g.add(box(0.044, 0.03, 0.002, '#2a2630', -0.035, 0.037, 0.0398, FLAT));
    const door = group(-0.013, 0, 0.0398);
    door.add(box(0.044, 0.031, 0.004, N.cab, -0.022, 0.0365, 0.002), box(0.04, 0.026, 0.002, pane(), -0.024, 0.066, 0.002, FLAT));
    door.add(box(0.044, 0.003, 0.004, N.cab, -0.022, 0.0795, 0.002, FLAT), box(0.003, 0.028, 0.004, N.cab, -0.0435, 0.066, 0.002, FLAT));
    door.add(box(0.044, 0.011, 0.0012, N.white, -0.022, 0.041, 0.0045, FLAT));
    const checks = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) if ((i + r) % 2 === 0) checks.push([-0.044 + i * 0.0073, 0.0383 + r * 0.0054, -0.044 + (i + 1) * 0.0073, 0.0383 + r * 0.0054, 0.0054]);
    door.add(inked(checks, N.black, 0, 0, 0.0052));
    door.rotation.y = 1.15;
    g.add(door);
    // The passenger, bags on the pavement, and an orange that got away.
    const px = -0.065;
    const pz = 0.09;
    const who = fuse(`nycCabFare|${coat}|${s % 3}`, () => [
      ...folkParts({ coat, skin: SKIN[s % 3], hair: ['#3a2a22', '#d9a05a', '#26252e'][s % 3], arms: false }),
      box(0.009, 0.048, 0.01, coat, 0.024, 0.084, 0, { r: [0, 0, 0.12] }), ball(0.006, SKIN[s % 3], 0.027, 0.058, 0, FLAT),
      box(0.009, 0.048, 0.01, coat, -0.024, 0.084, 0, { r: [0, 0, -0.12] }),
      box(0.024, 0.026, 0.014, '#c9925e', -0.03, 0.044, 0.002), box(0.012, 0.003, 0.003, '#8e5a36', -0.03, 0.06, 0.002, FLAT),
      P(G.ico(0.006, 0), N.leafLight, -0.034, 0.06, 0.002, FLAT), box(0.003, 0.016, 0.003, '#e8c070', -0.024, 0.064, 0.002, { r: [0, 0, 0.3], noCast: true }),
    ]);
    who.position.set(px, 0, pz);
    g.add(who);
    g.add(box(0.022, 0.03, 0.012, N.white, px + 0.045, 0.015, pz + 0.01), P(G.tor(0.006, 0.0012, 3, 6, Math.PI), N.white, px + 0.045, 0.03, pz + 0.01, FLAT));
    g.add(box(0.018, 0.024, 0.012, N.red, px + 0.064, 0.012, pz + 0.004, { r: [0, 0.3, 0] }));
    const orange = live(P(G.ico(0.0055, 0), N.orange, 0, 0.0055, 0, FLAT));
    g.add(orange);
    g.userData.tick = (env, ph = 0) => {
      const c = wrap(env.t * 0.7 + ph, 5);
      // It rolls away along the kerb, and a moment later it is back by the bag again.
      const u = smooth(c / 3.5);
      orange.visible = c < 4.6;
      orange.position.set(px + 0.08 + u * 0.13, 0.0055, pz + 0.03 + u * 0.01);
      orange.rotation.z = -u * 18;
      who.rotation.y = -0.4 + hump(c, 1, 4) * 1.2;
    };
  } else {
    // The driver out of his window, waving at the traffic.
    const arm = live(group(0.012, 0.064, -0.043, ...armParts('#f2f2f2', SKIN[1])));
    arm.rotation.order = 'YXZ';
    g.add(arm, ball(0.0095, SKIN[1], 0.006, 0.07, -0.038, FLAT), P(G.dome(0.0105, 6, 3), '#26252e', 0.006, 0.073, -0.038, FLAT));
    g.add(box(0.014, 0.008, 0.012, '#f2f2f2', 0.008, 0.058, -0.037, FLAT));
    g.userData.tick = (env, ph = 0) => {
      const f = env.t * 6 + ph;
      arm.rotation.set(-2.3 + Math.sin(f) * 0.35, 0.4, 0);
    };
    // A pigeon has found the warm sign on the roof.
    g.add(pigeons('cab', [[-0.016, 0.105, 0.012]]));
  }
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the water tower

const TANK_WOOD = ['#a8743e', '#9a948a', '#b5653c', '#c99a62', '#8a6a52'];
const TANK_CAP = ['#4a4046', '#5a8a7a', '#6a4a36', '#3a3a48', '#8a5a3c'];
const TANK_IRON = '#3a3440';
const bar1 = (pts, r, c, o) => P(bar(pts.map((q) => q.map(mm)), r, { sides: 3, seg: 1 }), c, 0, 0, 0, o);

/**
 * A wooden roof tank on its iron legs, standing on y = 0, about `k` times 0.14 tall: a tapered
 * tank of staves (the flat facets), iron hoops, a conical cap with a hatch and a vent, braced
 * legs, a ladder up the side. Returns { parts, top, cap }.
 */
function waterTowerParts(seed, k = 1) {
  const Q = rng(seed * 7 + 3);
  const q = (v) => mm(v * k);
  const wood = TANK_WOOD[Math.abs(seed) % TANK_WOOD.length];
  const capC = TANK_CAP[Math.abs(seed * 3 + 1) % TANK_CAP.length];
  const legH = q(0.034 + Q() * 0.014);
  const r0 = q(0.028);
  const r1 = q(0.0245);
  const th = q(0.05 + Q() * 0.008);
  const legs = Q() < 0.5 ? 4 : 6;
  const lr = q(0.024);
  const p = [];
  for (let i = 0; i < legs; i++) {
    const a = (i / legs) * TAU + Math.PI / legs;
    const b = ((i + 1) / legs) * TAU + Math.PI / legs;
    const [lx, lz, nx, nz] = [Math.sin(a) * lr, Math.cos(a) * lr, Math.sin(b) * lr, Math.cos(b) * lr];
    p.push(bar1([[lx * 1.2, 0, lz * 1.2], [lx, legH, lz]], q(0.0022), TANK_IRON));
    p.push(box(q(0.008), q(0.003), q(0.008), TANK_IRON, mm(lx * 1.2), q(0.0015), mm(lz * 1.2), FLAT));
    p.push(bar1([[lx * 1.17, q(0.004), lz * 1.17], [nx * 1.02, legH - q(0.004), nz * 1.02]], q(0.001), TANK_IRON, FLAT));
    p.push(bar1([[nx * 1.17, q(0.004), nz * 1.17], [lx * 1.02, legH - q(0.004), lz * 1.02]], q(0.001), TANK_IRON, FLAT));
  }
  p.push(cyl(q(0.003), q(0.003), legH, 5, TANK_IRON, 0, legH / 2, 0, FLAT));
  p.push(cyl(q(0.032), q(0.032), q(0.004), 12, N.woodDark, 0, mm(legH + q(0.002)), 0));
  p.push(box(q(0.068), q(0.004), q(0.006), TANK_IRON, 0, mm(legH - q(0.002)), 0, FLAT), box(q(0.006), q(0.004), q(0.068), TANK_IRON, 0, mm(legH - q(0.002)), 0, FLAT));
  const ty = mm(legH + q(0.004));
  p.push(cyl(r1, r0, th, 14, wood, 0, mm(ty + th / 2), 0));
  for (const f of [0.14, 0.5, 0.86]) {
    const r = mm(r0 + (r1 - r0) * f + q(0.0012));
    p.push(cyl(r, r, q(0.0026), 14, TANK_IRON, 0, mm(ty + th * f), 0, FLAT));
  }
  const ch = q(0.024 + Q() * 0.014);
  const R = mm(r1 + q(0.004));
  p.push(P(G.cone(R, ch, 14), capC, 0, mm(ty + th + ch / 2), 0));
  p.push(cyl(R, R, q(0.003), 14, tone(capC, -0.06), 0, mm(ty + th + q(0.0015)), 0, FLAT));
  p.push(cyl(q(0.003), q(0.0045), q(0.008), 6, TANK_IRON, 0, mm(ty + th + ch + q(0.002)), 0), ball(q(0.0045), TANK_IRON, 0, mm(ty + th + ch + q(0.007)), 0, FLAT));
  p.push(box(q(0.012), q(0.003), q(0.011), tone(capC, -0.1), 0, mm(ty + th + ch * 0.45 + q(0.002)), mm(R * 0.55), { r: [Math.atan2(ch, R), 0, 0], noCast: true }));
  // The ladder from the roof to the cap, outside the deck.
  const lx = mm(r0 + q(0.0045));
  const top = mm(ty + th + q(0.004));
  for (const s of [-1, 1]) p.push(box(q(0.0016), top, q(0.0016), TANK_IRON, lx, mm(top / 2), q(s * 0.0055), FLAT));
  const rungs = [];
  for (let y = q(0.01); y < top - 0.002; y += q(0.011)) rungs.push([-q(0.0055), mm(y), q(0.0055), mm(y), q(0.0014)]);
  p.push(inked(rungs, TANK_IRON, lx, 0, 0, { r: [0, RIGHT, 0], noCast: true }), inked(rungs, TANK_IRON, lx, 0, 0, { r: [0, -RIGHT, 0], noCast: true }));
  return { parts: p, top: mm(ty + th + ch + q(0.012)), cap: mm(ty + th), r: R, tank: [ty, th, r0] };
}

/**
 * A wooden water tank on iron legs for a roof, 0.12 tall, no two alike by seed. Its quirk by
 * seed: pigeons on its deck and one on the vent, a leaky stave dripping onto the roof, or a
 * weathervane on its vent that the wind keeps turning.
 */
export function nycWaterTower({ seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const k = mm(0.82 + (s % 4) * 0.04);
  const T0 = waterTowerParts(s, k);
  g.add(...T0.parts);
  const ticks = [];
  if (s % 3 === 0) {
    g.add(pigeons(`tank|${k}`, [[0.026 * k, T0.tank[0] - 0.003, 0.016 * k], [-0.02 * k, T0.tank[0] - 0.003, 0.022 * k]]));
    const top = live(pigeons('one', [[0, 0, 0]]));
    top.position.set(0, T0.top - 0.01 * k, 0);
    g.add(top);
    ticks.push((env, ph) => {
      top.rotation.y = Math.round(Math.sin(env.t * 0.6 + ph) * 2) * 0.7;
      top.position.y = T0.top - 0.01 * k + Math.max(0, Math.sin(env.t * 5 + ph)) * 0.0015;
    });
  } else if (s % 3 === 1) {
    const [ty, , r0] = T0.tank;
    const dx = mm(r0 * 0.7);
    const dz = mm(r0 * 0.72);
    g.add(P(G.cyl(0.014, 0.014, 0.0012, 10), '#9fd0ea', dx * 1.15, 0.0006, dz * 1.15, { s: [1.3, 1, 0.9], noCast: true }));
    const drop = ghost(live(P(G.sph(0.0028, 5, 4), '#bfe9fb', 0, 0, 0, { s: [1, 1.5, 1], noCast: true })));
    g.add(drop);
    ticks.push((env, ph) => {
      const c = wrap(env.t * 0.8 + ph, 1);
      const y0 = ty + 0.004;
      drop.position.set(dx * (1 + c * 0.15), y0 - y0 * c * c, dz * (1 + c * 0.15));
      drop.visible = c < 0.97;
    });
  } else {
    const vane = live(group(0, T0.top - 0.004 * k, 0));
    vane.add(cyl(0.0012, 0.0012, 0.024 * k, 3, TANK_IRON, 0, 0.012 * k, 0, FLAT));
    vane.add(box(0.03 * k, 0.0018, 0.0018, TANK_IRON, 0, 0.022 * k, 0, FLAT), P(G.cone(0.004 * k, 0.008 * k, 3), N.gold, 0.017 * k, 0.022 * k, 0, { r: [0, 0, -RIGHT], noCast: true }));
    vane.add(P(plate([[0, 0], [0.008, 0.005], [0.008, -0.005]].map((q) => q.map((v) => mm(v * k))), 0.0015), N.gold, -0.015 * k, 0.022 * k, 0, FLAT));
    g.add(vane);
    ticks.push((env, ph) => {
      vane.rotation.y = Math.sin(env.t * 0.35 + ph) * 1.4 + Math.sin(env.t * 1.3) * 0.15;
    });
  }
  g.userData.tick = (env, ph = 0) => {
    for (const t of ticks) t(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- rows of houses
// Manhattan's and Brooklyn's fabric. A row is dealt from its seed: no two houses in it share a
// width, height, colour or door, and each style is a different house altogether.

const FRONT = 0.05;
const BACK = -0.11;
const T = 0.01;
const BROWN = ['#8a5843', '#b0705a', '#6e4636', '#c49a78', '#9a5048', '#d2c7b2', '#7d5a48', '#a8624a'];
const BRICKS = ['#b5533c', '#9a4434', '#c4684a', '#8f5a44', '#c98d5c', '#ad4535', '#d4a070'];
const CAST = ['#ece4d0', '#cfdad6', '#efd9b4', '#c8d6bd', '#e2cbb6', '#f4ecd8', '#d6d0e4'];
const DELI_WALLS = ['#c4684a', '#e8cfa0', '#9ab8c8', '#d98f6a', '#b5533c', '#f0e0c0', '#c8b4d8'];
const DOORS = ['#5a3424', '#2f5a46', '#7a1f2c', '#26252e', '#1f3f7a', '#8a5a2e', '#c8402c', '#2f7a8a'];
const IRON_PAINT = ['#26252e', '#2f4a3a', '#6a2f2a', '#2a3a52'];
const CORNICE_PAINT = ['#4a3a34', '#efe3c8', '#2f5a46', '#2a2630', '#8a8f96', '#6a2f2a', '#c9b48a'];
const SHOP_PAINT = ['#1f3f7a', '#1f6b4a', '#7a1f2c', '#26252e', '#2f8fa0', '#b8232c', '#3f7a5a', '#5a3f7a'];
const AWNINGS = [[N.red, N.white], ['#1f6b4a', N.white], [N.navy, N.cream], ['#f2b620', N.white], ['#7a3fa0', N.cream], ['#2f9fb0', N.white], [N.orange, N.cream], ['#26252e', '#ffcb47']];
const TRADES = ['grocer', 'pizza', 'florist', 'coffee', 'bagel'];

/** The block of a house behind its front wall, from the back of the plot up to the wall. */
function body(H, w, h, wall, y = 0) {
  const d = mm(FRONT - T - BACK);
  H.add(box(w, h, d, wall, 0, y + h / 2, mm(BACK + d / 2)));
}
const glassPlate = (H, w, h, y, x = 0, c = N.glass) => H.add(box(mm(w), mm(h), 0.002, c, x, mm(y + h / 2), FRONT - T + 0.0012, FLAT));

/** The bars of sash windows for a list of `pierced` holes: a meeting rail and `v` uprights each. */
function sashList(holes, v = 1) {
  const list = [];
  for (const [x, y, wide, tall, kind] of holes) {
    const top = y + tall + (kind === 1 ? wide / 2 : 0);
    list.push([x - wide / 2, y + tall * 0.52, x + wide / 2, y + tall * 0.52, 0.004]);
    for (let i = 1; i <= v; i++) list.push([x - wide / 2 + (wide * i) / (v + 1), y, x - wide / 2 + (wide * i) / (v + 1), top, 0.0026]);
  }
  return list;
}
const sashes = (H, holes, y, v = 0, c = '#ffffff') => holes.length && H.add(inked(sashList(holes, v), c, 0, y, FRONT - T + 0.005));

/** Stone heads and sills over a list of holes, standing a little proud of the wall. */
function lintels(H, holes, y, color, { over = 0.008, h = 0.007, keystone = false } = {}) {
  for (const [x, y0, wide, tall, kind] of holes) {
    const top = y + y0 + tall + (kind === 1 ? wide / 2 : 0);
    H.add(box(mm(wide + over), h, 0.006, color, x, mm(top + h / 2), FRONT + 0.003, FLAT));
    if (keystone) H.add(box(0.008, mm(h + 0.006), 0.008, color, x, mm(top + h / 2 + 0.001), FRONT + 0.004, FLAT));
    H.add(box(mm(wide + over * 0.6), 0.004, 0.008, color, x, mm(y + y0 - 0.002), FRONT + 0.004, FLAT));
  }
}

/** A pair of door leaves in an opening, knobs, and a lit transom over them. */
function doubleDoor(H, x, y, wide, tall, color) {
  const lw = mm(wide / 2 - 0.001);
  const lh = mm(tall - 0.01);
  for (const s of [-1, 1]) {
    H.add(box(lw, lh, 0.003, color, mm(x + s * (wide / 4)), mm(y + lh / 2), FRONT - T + 0.004, FLAT));
    H.add(box(mm(lw - 0.006), mm(lh * 0.36), 0.002, tone(color, -0.08), mm(x + s * (wide / 4)), mm(y + lh * 0.7), FRONT - T + 0.0058, FLAT));
    H.add(box(0.003, 0.003, 0.003, N.gold, mm(x + s * 0.003), mm(y + lh * 0.48), FRONT - T + 0.0065, FLAT));
  }
  H.add(box(mm(wide - 0.002), 0.008, 0.002, lit(), x, mm(y + tall - 0.005), FRONT - T + 0.003, FLAT));
}

/**
 * A bracketed cornice whose frieze covers the top `deep` of a wall ending at `y`: a slab standing
 * out `proj`, a lip, consoles at `xs`, a row of little modillions. Notes where birds can sit.
 */
function corniceOn(H, w, y, color, { proj = 0.026, deep = 0.018, xs = [], modillions = true } = {}) {
  const { add } = H;
  add(box(w, deep, 0.006, color, 0, mm(y - deep / 2), FRONT + 0.002));
  add(box(mm(w + 0.004), 0.009, mm(proj + 0.012), color, 0, mm(y + 0.0045), mm(FRONT - 0.006 + (proj + 0.012) / 2)));
  add(box(mm(w + 0.006), 0.004, mm(proj + 0.016), tone(color, 0.05), 0, mm(y + 0.011), mm(FRONT - 0.006 + (proj + 0.016) / 2), FLAT));
  for (const x of xs) add(box(0.007, mm(deep + 0.004), mm(proj - 0.004), tone(color, 0.08), mm(x), mm(y - deep / 2 - 0.002), mm(FRONT + (proj - 0.004) / 2)), box(0.009, 0.004, mm(proj - 0.002), tone(color, 0.12), mm(x), mm(y - deep - 0.002), mm(FRONT + 0.004), FLAT));
  if (modillions) {
    const n = Math.max(2, Math.round(w / 0.024));
    for (let i = 0; i < n; i++) add(box(0.0045, 0.005, mm(proj - 0.008), color, mm(-w / 2 + (w * (i + 0.5)) / n), mm(y - 0.0025), mm(FRONT + (proj - 0.008) / 2), FLAT));
  }
  H.cornice = [-w / 2 + 0.012, w / 2 - 0.012, mm(y + 0.013), mm(FRONT + proj * 0.45)];
  return mm(y + 0.013);
}

/** Windows on the back wall, flat: nobody lives at the back, but somebody may look. */
function backWindows(H, w, y0, h, rows, cols) {
  const list = [];
  for (let r = 0; r < rows; r++) {
    const y = y0 + ((h - y0) * (r + 0.3)) / rows;
    for (let c = 0; c < cols; c++) list.push([mm((c - (cols - 1) / 2) * (w / cols)), mm(y), mm((c - (cols - 1) / 2) * (w / cols)), mm(y + Math.min(0.04, ((h - y0) / rows) * 0.55)), 0.024]);
  }
  H.add(inked(list, N.glass, 0, 0, BACK - 0.001, { r: [0, Math.PI, 0], noCast: true }));
}

/** A flat tar roof and the coping of the back wall. */
function roofOn(H, w, h, wall) {
  H.add(box(mm(w - 0.004), 0.003, mm(FRONT - T - BACK - 0.012), N.tar, 0, mm(h + 0.0015), mm((FRONT - T + BACK) / 2 + 0.002), FLAT));
  H.add(box(w, 0.012, 0.008, wall, 0, mm(h + 0.006), BACK + 0.004));
}

/** A short brick stack at the back of a roof, with a cap and two pots. */
function chimney(H, x, h, brick) {
  H.add(box(0.026, 0.034, 0.03, brick, x, mm(h + 0.017), BACK + 0.022));
  H.add(box(0.03, 0.005, 0.034, tone(brick, -0.08), x, mm(h + 0.036), BACK + 0.022, FLAT));
  H.add(cyl(0.004, 0.005, 0.012, 5, '#c96a48', x - 0.006, mm(h + 0.044), BACK + 0.022, FLAT), cyl(0.004, 0.005, 0.016, 5, '#e0865a', x + 0.006, mm(h + 0.046), BACK + 0.022, FLAT));
}

/**
 * A zigzag fire escape over the front between x0 and x1: a slatted platform with railings at
 * each height in `ys`, a flight of steps from each to the next (turning the other way each
 * floor), brackets under them, and the drop ladder hanging from the lowest.
 */
function fireEscape(H, x0, x1, ys, color, depth = 0.032) {
  const { add } = H;
  const ew = mm(x1 - x0);
  const cx = mm((x0 + x1) / 2);
  const zf = mm(FRONT + depth);
  ys.forEach((y, f) => {
    add(box(ew, 0.003, depth, color, cx, mm(y + 0.0015), mm(FRONT + depth / 2)));
    add(P(fence(ew, 0.03, { pitch: 0.007, t: 0.0024 }), color, cx, mm(y + 0.003), mm(zf - 0.0012), FLAT));
    for (const s of [-1, 1]) {
      add(P(fence(mm(depth - 0.002), 0.03, { pitch: 0.007, t: 0.0024 }), color, mm(cx + s * (ew / 2 - 0.0012)), mm(y + 0.003), mm(FRONT + depth / 2), { r: [0, RIGHT, 0], noCast: true }));
      add(bar1([[cx + s * (ew / 2 - 0.008), y - 0.022, FRONT + 0.001], [cx + s * (ew / 2 - 0.008), y, zf - 0.004]], 0.0014, color));
    }
    H.escape.push([cx, mm(y + 0.003), mm(FRONT + depth / 2), ew]);
    if (f < ys.length - 1) {
      const dir = f % 2 ? -1 : 1;
      const run = Math.min(0.05, ew * 0.42);
      const xa = cx + dir * (ew / 2 - 0.008);
      const xb = xa - dir * run;
      const ya = y + 0.003;
      const yb = ys[f + 1] + 0.003;
      for (const zz of [FRONT + 0.008, FRONT + 0.024]) add(bar1([[xa, ya, zz], [xb, yb, zz]], 0.0013, color));
      add(bar1([[xa, ya + 0.026, FRONT + 0.025], [xb, yb + 0.026, FRONT + 0.025]], 0.0011, color, FLAT));
      for (let j = 1; j < 7; j++) add(box(0.006, 0.0015, 0.016, color, mm(xa + (xb - xa) * (j / 7)), mm(ya + (yb - ya) * (j / 7)), FRONT + 0.016, FLAT));
    }
  });
  // The drop ladder, hanging from the lowest platform, its foot well off the pavement.
  const lx = mm(cx - (ew / 2 - 0.012));
  const top = ys[0];
  const bot = Math.max(0.035, top - 0.055);
  for (const s of [-1, 1]) add(box(0.0018, mm(top - bot), 0.0018, color, mm(lx + s * 0.007), mm((top + bot) / 2), mm(zf - 0.005), FLAT));
  const rungs = [];
  for (let y = bot + 0.004; y < top - 0.003; y += 0.01) rungs.push([lx - 0.007, mm(y), lx + 0.007, mm(y), 0.0016]);
  add(inked(rungs, color, 0, 0, mm(zf - 0.004)), inked(rungs.map(([a, b, c, d, e]) => [-a, b, -c, d, e]), color, 0, 0, mm(zf - 0.006), { r: [0, Math.PI, 0], noCast: true }));
}

// Brownstone: brown sandstone, a stoop of steps up to the parlour floor with its iron rail ending
// in a curl, a door under the stoop, barred windows below, carved hoods over the windows, by deal
// an angled bay with a railed balcony on top, a heavy bracketed cornice, rubbish bins by the stoop.
function brownstone(H) {
  const { w, Q, add, k } = H;
  const wall = BROWN[(H.deal + H.i * 3) % BROWN.length];
  const shade = tone(wall, -0.05);
  const carve = tone(wall, 0.09);
  const iron = IRON_PAINT[(H.deal + H.i) % 2 ? 0 : 1];
  const gb = mm(0.05 * k);
  const fp = mm(0.1 * k);
  const ups = (H.tall ? [0.084, 0.076, 0.07] : [0.084, 0.074]).map((v) => mm(v * k));
  const upper = mm(ups.reduce((a, b) => a + b, 0));
  const h = mm(gb + fp + upper + 0.018);
  const cols = w >= 0.2 ? 3 : 2;
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  const dc = (H.deal + H.i) % 2 ? 0 : cols - 1;
  const dx = at(dc);
  const bay = cols === 3 && (H.deal + H.i * 2) % 3 !== 0;
  body(H, w, h, wall);

  // The garden floor, half sunk: a door under the stoop, barred windows, a stone band over it.
  const gh = [[dx, 0.003, 0.026, mm(gb - 0.014), 0]];
  for (let c = 0; c < cols; c++) if (c !== dc) gh.push([at(c), 0.012, 0.03, mm(gb - 0.022), 0]);
  add(P(pierced(w, gb, T, gh), shade, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, gb - 0.006, 0.003);
  const grille = [];
  for (const [x, y0, wd, tall] of gh.slice(1)) for (let b = 0; b < 4; b++) grille.push([x - wd / 2 + (wd * (b + 0.5)) / 4, y0, x - wd / 2 + (wd * (b + 0.5)) / 4, y0 + tall, 0.0018]);
  add(inked(grille, iron, 0, 0, FRONT - T + 0.006));
  add(box(0.024, mm(gb - 0.016), 0.003, '#2a2630', dx, mm(0.003 + (gb - 0.016) / 2), FRONT - T + 0.004, FLAT));
  add(box(mm(w + 0.004), 0.006, 0.01, carve, 0, mm(gb + 0.001), FRONT + 0.004));

  // The parlour floor and the floors over it.
  const bayTop = mm(gb + fp + ups.slice(0, -1).reduce((a, b) => a + b, 0));
  const arched = (H.deal + H.i) % 3 === 1;
  const dt = mm(fp - 0.03);
  const holes = [[dx, 0.002, 0.034, arched ? mm(dt - 0.017) : dt, arched ? 1 : 0]];
  const parlour = [];
  for (let c = 0; c < cols; c++) {
    if (c === dc || bay) continue;
    const hole = [at(c), 0.012, 0.03, mm(fp - 0.036), 0];
    holes.push(hole);
    parlour.push(hole);
    H.sills.push([at(c), mm(gb + 0.012), FRONT, 0.03, hole[3]]);
  }
  let y = fp;
  const fys = [gb];
  ups.forEach((fh, f) => {
    const covered = bay && f < ups.length - 1;
    fys.push(mm(gb + y));
    for (let c = 0; c < cols; c++) {
      if (covered && c !== dc) continue;
      holes.push([at(c), mm(y + 0.014), 0.028, mm(fh - 0.036), 0]);
      H.sills.push([at(c), mm(gb + y + 0.014), FRONT, 0.028, mm(fh - 0.036)]);
    }
    y += fh;
  });
  add(P(pierced(w, mm(h - gb), T, holes), wall, 0, gb, FRONT - T));
  glassPlate(H, w - 0.01, h - gb - 0.03, gb + 0.004);
  sashes(H, holes.slice(1), gb);
  lintels(H, holes.slice(1 + parlour.length), gb, carve);
  for (const [x, y0, wd, tall] of parlour) {
    // Pedimented hoods on the parlour windows.
    add(P(pierced(mm(wd + 0.014), 0.003, 0.009, [], [[0, 0.015]]), carve, x, mm(gb + y0 + tall + 0.004), FRONT));
    add(box(mm(wd + 0.008), 0.004, 0.008, carve, x, mm(gb + y0 - 0.002), FRONT + 0.004, FLAT));
  }
  doubleDoor(H, dx, gb + 0.002, 0.034, arched ? mm(dt - 0.017) : dt, DOORS[(H.deal * 5 + H.i * 3) % DOORS.length]);
  if (arched) {
    add(P(G.tor(0.0195, 0.003, 3, 8, Math.PI), carve, dx, mm(gb + 0.002 + dt - 0.017), FRONT + 0.001));
    add(box(0.008, 0.012, 0.008, carve, dx, mm(gb + dt + 0.004), FRONT + 0.003, FLAT));
  } else {
    add(box(0.052, 0.008, 0.016, carve, dx, mm(gb + dt + 0.008), FRONT + 0.008), box(0.056, 0.004, 0.02, carve, dx, mm(gb + dt + 0.014), FRONT + 0.009, FLAT));
    for (const s of [-1, 1]) add(box(0.005, 0.014, 0.012, carve, mm(dx + s * 0.022), mm(gb + dt - 0.003), FRONT + 0.006, FLAT));
  }

  if (bay) {
    // An angled bay over the window bays, up to the top floor, railed on top as a balcony.
    const bw = mm(w - w / cols - 0.016);
    const bx = mm(dc === 0 ? w / (2 * cols) : -w / (2 * cols));
    const bd = 0.03;
    const ins = mm(Math.min(0.02, bw * 0.18));
    const x0 = mm(bx - bw / 2);
    const x1 = mm(bx + bw / 2);
    add(P(prism([[x0, FRONT - 0.002], [x1, FRONT - 0.002], [mm(x1 - ins), FRONT + bd], [mm(x0 + ins), FRONT + bd]], gb, mm(bayTop - gb)), wall));
    add(P(prism([[mm(x0 - 0.004), FRONT - 0.002], [mm(x1 + 0.004), FRONT - 0.002], [mm(x1 - ins + 0.002), FRONT + bd + 0.005], [mm(x0 + ins - 0.002), FRONT + bd + 0.005]], bayTop, 0.007), carve));
    const len = mm(Math.hypot(ins, bd));
    const faces = [
      [bx, FRONT + bd, mm(bw - 2 * ins), 0],
      [x1 - ins / 2, FRONT + bd / 2, len, Math.atan2(bd, ins)],
      [x0 + ins / 2, FRONT + bd / 2, len, Math.atan2(-bd, ins)],
    ];
    const heights = [fp, ...ups.slice(0, -1)];
    heights.forEach((fh, f) => {
      for (const [fx, fz, fl, rot] of faces) {
        const nx = Math.sin(rot);
        const nz = Math.cos(rot);
        const ww = mm(fl * (rot ? 0.62 : 0.72));
        const wt = mm(fh - 0.036);
        const o = (d) => [mm(fx + nx * d), mm(fz + nz * d)];
        const [gx, gz] = o(0.0008);
        add(box(ww, wt, 0.002, N.glass, gx, mm(fys[f] + 0.014 + wt / 2), gz, { r: [0, rot, 0], noCast: true }));
        const [fx2, fz2] = o(0.0018);
        add(P(pierced(fl, fh, 0.003, [[0, 0.014, ww, wt, 0]]), wall, fx2 - nx * 0.0018 + nx * 0.0002, fys[f], fz2 - nz * 0.0018 + nz * 0.0002, { r: [0, rot, 0] }));
        const [sx, sz] = o(0.004);
        add(box(ww, 0.003, 0.003, '#ffffff', sx, mm(fys[f] + 0.014 + wt * 0.52), sz, { r: [0, rot, 0], noCast: true }));
        add(box(fl, 0.006, 0.006, carve, sx, mm(fys[f] + 0.014 + wt + 0.004), sz, { r: [0, rot, 0], noCast: true }));
        add(box(fl, 0.004, 0.007, carve, sx, mm(fys[f] + 0.011), sz, { r: [0, rot, 0], noCast: true }));
      }
    });
    add(P(fence(mm(bw - 2 * ins), 0.026, { pitch: 0.009, t: 0.0024 }), iron, bx, mm(bayTop + 0.007), FRONT + bd + 0.002, FLAT));
    for (const [fx, fz, fl, rot] of faces.slice(1)) add(P(fence(fl, 0.026, { pitch: 0.009, t: 0.0024 }), iron, fx, mm(bayTop + 0.007), fz, { r: [0, rot, 0], noCast: true }));
    H.balcony = [bx, mm(bayTop + 0.007), FRONT + bd / 2];
  }

  // The stoop: a landing at the parlour door and six steps down to the pavement.
  const ns = 6;
  const sw = 0.044;
  const land = 0.016;
  const tread = 0.0095;
  const rise = gb / ns;
  add(box(sw, gb, land + 0.002, carve, dx, mm(gb / 2), mm(FRONT + land / 2 - 0.001)));
  for (let i = 0; i < ns - 1; i++) {
    const top = mm(gb - rise * (i + 1));
    add(box(sw, top, tread, i % 2 ? carve : tone(carve, -0.03), dx, mm(top / 2), mm(FRONT + land + tread * (i + 0.5))));
  }
  const zEnd = mm(FRONT + land + tread * (ns - 1));
  for (const s of [-1, 1]) {
    const rx = mm(dx + s * (sw / 2 - 0.002));
    const railAt = (z) => gb + 0.03 - ((z - FRONT - land) / (zEnd - 0.004 - FRONT - land)) * (gb - rise);
    add(P(bar([[rx, gb + 0.03, FRONT + 0.001], [rx, gb + 0.03, FRONT + land], [rx, mm(rise + 0.03), mm(zEnd - 0.004)], [rx, 0.033, mm(zEnd + 0.006)], [rx, 0.025, mm(zEnd + 0.009)]].map((q) => q.map(mm)), 0.0017, { sides: 4 }), iron));
    add(cyl(0.003, 0.004, 0.028, 5, iron, rx, 0.014, mm(zEnd + 0.008)), ball(0.0045, iron, rx, 0.03, mm(zEnd + 0.008), FLAT));
    for (let i = 0; i < ns - 1; i++) {
      const z = mm(FRONT + land + tread * (i + 0.5));
      const y0 = gb - rise * (i + 1);
      const y1 = Math.min(railAt(z), gb + 0.03);
      add(box(0.0016, mm(y1 - y0), 0.0016, iron, rx, mm((y0 + y1) / 2), z, FLAT));
    }
    add(box(0.0016, 0.03, 0.0016, iron, rx, mm(gb + 0.015), mm(FRONT + land / 2), FLAT));
  }
  H.stoop = [dx, mm(rise * 3), mm(FRONT + land + tread * 2.5), rise];
  // The areaway: railings along the pavement either side of the stoop, the bins by it.
  for (const s of [-1, 1]) {
    const edge = (s * w) / 2;
    const inner = dx + s * (sw / 2 + 0.002);
    const len = mm(Math.abs(edge - inner) - 0.002);
    if (len < 0.03 || s * (edge - inner) < 0) continue;
    const cx = mm((edge + inner) / 2);
    add(P(fence(len, 0.034, { pitch: 0.011 }), iron, cx, 0, mm(zEnd - 0.01), FLAT));
    add(box(0.004, 0.04, 0.004, iron, mm(inner + s * 0.002), 0.02, mm(zEnd - 0.01), FLAT), ball(0.0035, iron, mm(inner + s * 0.002), 0.042, mm(zEnd - 0.01), FLAT));
    if (s === (dc === 0 ? 1 : -1) || cols === 2) {
      for (const [i, bx2] of [[0, inner + s * 0.014], [1, inner + s * 0.034]]) {
        if (Math.abs(bx2) > w / 2 - 0.012) continue;
        add(cyl(0.009, 0.008, 0.024, 8, i ? '#9aa3ad' : '#7a8a6a', mm(bx2), 0.012, FRONT + 0.022), cyl(0.0098, 0.0098, 0.003, 8, i ? '#b6bec8' : '#8a9a7a', mm(bx2), 0.0255, FRONT + 0.022, FLAT));
        add(box(0.006, 0.003, 0.002, N.iron, mm(bx2), 0.029, FRONT + 0.022, FLAT));
      }
    }
  }
  if (Q() < 0.6) {
    // A pot by the door on the landing, and one on a step.
    add(cyl(0.006, 0.0045, 0.009, 6, '#c96a48', mm(dx + (dc === 0 ? 0.015 : -0.015)), mm(gb + 0.0045), FRONT + 0.008), P(G.ico(0.008, 0), N.leafDark, mm(dx + (dc === 0 ? 0.015 : -0.015)), mm(gb + 0.014), FRONT + 0.008, FLAT));
  }

  // The cornice, the roof, a chimney and a skylight.
  const cc = CORNICE_PAINT[(H.deal * 3 + H.i * 2) % CORNICE_PAINT.length];
  const xs = [-w / 2 + 0.005, w / 2 - 0.005];
  if (cols === 3) xs.push(mm(-w / 6), mm(w / 6));
  corniceOn(H, w, h, cc, { xs });
  roofOn(H, w, h, wall);
  backWindows(H, w, 0.02, h - 0.02, 2 + ups.length, cols);
  const cx0 = mm((dc === 0 ? 1 : -1) * (w / 2 - 0.02));
  chimney(H, cx0, h, tone(wall, -0.1));
  if (Q() < 0.5) add(P(frustum(0.034, 0.03, 0.024, 0.02, 0.012), '#bfe6f2', mm(-cx0 * 0.4), mm(h + 0.003), -0.03));
  H.roof = [mm(-cx0 * 0.3), mm(h + 0.003), -0.02, mm(w * 0.55), 0.1];
  H.top = h + 0.03;
}

// Tenement: five storeys of red brick, a shop either side of the street door, white stone heads,
// a zigzag fire escape over the middle windows, an air conditioner in a window, a pressed-metal
// cornice, and on most a wooden water tank up on the roof.
function tenement(H) {
  const { w, Q, add, k } = H;
  const brick = BRICKS[(H.deal + H.i * 3) % BRICKS.length];
  const trim = pick(Q, ['#efe6d2', '#e8dcc0', '#f4ede0']);
  const g0 = mm(0.084 * k);
  const fh = mm(0.07 * k);
  const floors = H.tall ? 5 : 4;
  const h = mm(g0 + floors * fh + 0.022);
  const cols = w >= 0.27 ? 4 : w >= 0.18 ? 3 : 2;
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  body(H, w, h, brick);
  // The street floor: a door in the middle, a shop either side.
  const paint = SHOP_PAINT[(H.deal + H.i * 5) % SHOP_PAINT.length];
  const sw = mm(w / 2 - 0.046);
  const sx = mm(0.028 + sw / 2);
  const shops = sw > 0.03;
  const gh = [[0, 0.006, 0.028, mm(g0 - 0.034), 0]];
  if (shops) gh.push([-sx, 0.018, sw, mm(g0 - 0.046), 0], [sx, 0.018, sw, mm(g0 - 0.046), 0]);
  add(P(pierced(w, g0, T, gh), paint, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, g0 - 0.006, 0.003, 0, '#bfe6f2');
  doubleDoor(H, 0, 0.006, 0.028, mm(g0 - 0.034), tone(paint, 0.06));
  add(box(mm(w + 0.004), 0.014, 0.01, tone(paint, -0.06), 0, mm(g0 - 0.008), FRONT + 0.004));
  add(box(mm(w - 0.03), 0.003, 0.002, N.gold, 0, mm(g0 - 0.008), FRONT + 0.0095, FLAT));
  add(box(0.04, 0.006, 0.012, N.stone, 0, 0.003, FRONT + 0.006), box(0.048, 0.003, 0.012, N.stone, 0, 0.0015, FRONT + 0.016, FLAT));
  for (const s of [-1, 1]) add(ball(0.0045, lit(), s * 0.021, mm(g0 - 0.028), FRONT + 0.006, FLAT), box(0.003, 0.006, 0.004, N.iron, s * 0.021, mm(g0 - 0.022), FRONT + 0.003, FLAT));
  if (shops) {
    const gate = Q() < 0.5 ? -1 : 1;
    const gt = mm((g0 - 0.046) * 0.55);
    add(box(sw, gt, 0.003, '#a7b0bc', gate * sx, mm(g0 - 0.028 - gt / 2), FRONT - T + 0.005, FLAT));
    const ribs = [];
    for (let y2 = 0.003; y2 < gt; y2 += 0.004) ribs.push([-sw / 2, mm(g0 - 0.028 - y2), sw / 2, mm(g0 - 0.028 - y2), 0.0012]);
    add(inked(ribs, '#8a93a0', gate * sx, 0, FRONT - T + 0.0066));
    // In the other window: goods on a shelf, and a little awning over it.
    const ox = -gate * sx;
    const tints = dealt(Q, [N.red, N.yellow, N.blue, N.green, N.orange, N.pink]);
    for (let i = 0; i < 4; i++) add(box(0.009, 0.012 + (i % 2) * 0.004, 0.004, tints[i], mm(ox - sw / 2 + 0.008 + i * ((sw - 0.016) / 3)), mm(0.026 + (i % 2) * 0.002), FRONT - T + 0.0036, FLAT));
    const ac = AWNINGS[(H.deal + H.i * 3) % AWNINGS.length][0];
    add(box(mm(sw + 0.008), 0.0024, 0.032, ac, ox, mm(g0 - 0.03), FRONT + 0.014, { r: [0.5, 0, 0] }), box(mm(sw + 0.008), 0.008, 0.0024, ac, ox, mm(g0 - 0.041), FRONT + 0.029, FLAT));
  }
  // The floors over it.
  const holes = [];
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      holes.push([at(c), mm(f * fh + 0.016), 0.026, mm(fh - 0.034), 0]);
      H.sills.push([at(c), mm(g0 + f * fh + 0.016), FRONT, 0.026, mm(fh - 0.034)]);
    }
  }
  add(P(pierced(w, mm(h - g0), T, holes), brick, 0, g0, FRONT - T));
  glassPlate(H, w - 0.01, h - g0 - 0.026, g0 + 0.003);
  sashes(H, holes, g0);
  lintels(H, holes, g0, trim, { keystone: (H.deal + H.i) % 2 === 0 });
  add(box(mm(w + 0.004), 0.006, 0.008, trim, 0, mm(g0 + 0.003), FRONT + 0.003));
  // The fire escape over two bays.
  const [c0, c1] = cols === 4 ? [1, 2] : cols === 3 ? ((H.deal + H.i) % 2 ? [0, 1] : [1, 2]) : [0, 1];
  const ys = [];
  for (let f = 0; f < floors; f++) ys.push(mm(g0 + f * fh + 0.008));
  fireEscape(H, mm(at(c0) - 0.024), mm(at(c1) + 0.024), ys, IRON_PAINT[(H.deal + H.i * 3) % IRON_PAINT.length]);
  // An air conditioner in a window away from the escape.
  const free = [0, 1, 2, 3].filter((c) => c < cols && (c < c0 || c > c1));
  if (free.length) {
    const c = free[Math.floor(Q() * free.length)];
    const f = 1 + Math.floor(Q() * (floors - 1));
    const y = mm(g0 + f * fh + 0.016);
    add(box(0.024, 0.016, 0.018, '#dfe3ea', at(c), mm(y + 0.008), FRONT + 0.004), inked([[-0.009, 0.004, 0.009, 0.004, 0.0015], [-0.009, 0.008, 0.009, 0.008, 0.0015], [-0.009, 0.012, 0.009, 0.012, 0.0015]], '#9aa3ad', at(c), y, FRONT + 0.0132));
  }
  // The cornice, the roof, and its tank.
  const cc = CORNICE_PAINT[(H.deal + H.i * 3 + 1) % CORNICE_PAINT.length];
  corniceOn(H, w, h, cc, { xs: [-w / 2 + 0.005, w / 2 - 0.005], proj: 0.03, deep: 0.022 });
  roofOn(H, w, h, brick);
  backWindows(H, w, g0, h - 0.02, floors, cols);
  chimney(H, mm(w / 2 - 0.02), h, tone(brick, -0.08));
  if ((H.deal + H.i) % 3 !== 2 && w >= 0.15) {
    const tank = waterTowerParts(H.deal * 11 + H.i * 5 + 1, 0.82);
    const tx = mm(((H.i % 2) ? 1 : -1) * Math.min(0.03, w / 2 - 0.04));
    add(group(tx, mm(h + 0.003), -0.05, ...tank.parts));
    H.roof = null;
    H.tank = [tx, mm(h + 0.003 + tank.top), -0.05];
  } else {
    add(box(0.04, 0.03, 0.036, tone(brick, -0.05), mm(-w / 2 + 0.03), mm(h + 0.015), -0.07), box(0.044, 0.004, 0.04, N.tar, mm(-w / 2 + 0.03), mm(h + 0.032), -0.07, FLAT));
    H.roof = [mm(0.01), mm(h + 0.003), -0.01, mm(w * 0.5), 0.09];
  }
  H.top = h + 0.03;
}

// Cast iron: a SoHo loft painted a pale colour, every storey an arcade of tall windows between
// slim columns, an entablature at each floor, a great glass shop floor showing paintings, the
// vault-light pavement in front, a heavy cornice with a curved pediment; on some a fire escape.
function castiron(H) {
  const { w, Q, add, k } = H;
  const paint = CAST[(H.deal + H.i * 2) % CAST.length];
  const shade = tone(paint, -0.1);
  const light = tone(paint, 0.04);
  const g0 = mm(0.11 * k);
  const fh = mm(0.086 * k);
  const floors = H.tall ? 5 : 4;
  const h = mm(g0 + floors * fh + 0.02);
  const bays = w >= 0.27 ? 4 : w >= 0.17 ? 3 : 2;
  const bw = w / bays;
  const at = (b) => mm(-w / 2 + bw * (b + 0.5));
  const archAll = (H.deal + H.i) % 2 === 0;
  body(H, w, h, shade);
  // The shop floor: tall glass in every bay, a door in one, pictures hung in the others.
  const door = (H.deal + H.i) % bays;
  const gh = [];
  for (let b = 0; b < bays; b++) gh.push([at(b), 0.006, mm(bw - 0.016), mm(g0 - 0.026), 0]);
  add(P(pierced(w, g0, T, gh), paint, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, g0 - 0.006, 0.003, 0, '#bfe6f2');
  const bars = [];
  for (const [x, y0, wd, tall] of gh) bars.push([x - wd / 2, y0 + tall * 0.74, x + wd / 2, y0 + tall * 0.74, 0.003], [x, y0, x, y0 + tall * 0.74, 0.0024]);
  add(inked(bars, shade, 0, 0, FRONT - T + 0.005));
  const art = dealt(Q, [N.red, N.yellow, N.blue, '#2fb8a8', N.pink, N.orange, N.violet]);
  gh.forEach(([x, , wd], b) => {
    if (b === door) {
      doubleDoor(H, x, 0.006, mm(Math.min(0.032, wd - 0.006)), mm(g0 * 0.6), tone(paint, -0.25));
      return;
    }
    add(box(mm(wd * 0.36), 0.03, 0.002, art[b % art.length], mm(x - wd * 0.2), 0.04, FRONT - T + 0.0034, FLAT));
    add(box(mm(wd * 0.22), 0.04, 0.002, art[(b + 3) % art.length], mm(x + wd * 0.22), 0.05, FRONT - T + 0.0034, FLAT));
    add(box(0.006, 0.006, 0.0022, N.white, mm(x - wd * 0.22), 0.046, FRONT - T + 0.0042, FLAT));
  });
  for (let b = 0; b <= bays; b++) {
    const x = mm(-w / 2 + bw * b + (b === 0 ? 0.006 : b === bays ? -0.006 : 0));
    add(cyl(0.006, 0.006, mm(g0 - 0.014), 8, light, x, mm((g0 - 0.014) / 2), FRONT + 0.003), box(0.016, 0.008, 0.012, light, x, mm(g0 - 0.01), FRONT + 0.004, FLAT));
  }
  // The vault lights: a raised loading platform with glass studs, and its step.
  add(box(w, 0.012, 0.05, '#9aa3ad', 0, 0.006, FRONT + 0.025));
  const studs = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < Math.round(w / 0.014); i++) studs.push([-w / 2 + 0.008 + i * 0.014, 0.012 + r * 0.013, -w / 2 + 0.012 + i * 0.014, 0.012 + r * 0.013, 0.004]);
  add(inked(studs, '#d6f0f8', 0, 0.0122, FRONT, { r: [-RIGHT, 0, 0], noCast: true }));
  add(box(0.04, 0.006, 0.014, '#8a929e', at(door), 0.003, FRONT + 0.057));
  // The floors over it: an arcade at every storey.
  const holes = [];
  for (let f = 0; f < floors; f++) {
    const kind = archAll || f === floors - 1 ? 1 : 0;
    const wd = mm(bw - 0.024);
    for (let b = 0; b < bays; b++) {
      const tall = mm(fh - 0.032 - (kind ? wd / 2 : 0));
      holes.push([at(b), mm(f * fh + 0.012), wd, tall, kind]);
      H.sills.push([at(b), mm(g0 + f * fh + 0.012), FRONT, wd, tall]);
    }
  }
  add(P(pierced(w, mm(h - g0), T, holes), paint, 0, g0, FRONT - T));
  glassPlate(H, w - 0.01, h - g0 - 0.024, g0 + 0.003);
  sashes(H, holes, g0, 1);
  for (let f = 0; f < floors; f++) {
    const y0 = mm(g0 + f * fh);
    add(box(mm(w + 0.006), 0.007, 0.012, light, 0, mm(y0 + 0.0035), FRONT + 0.004));
    for (let b = 0; b <= bays; b++) {
      const x = mm(-w / 2 + bw * b + (b === 0 ? 0.005 : b === bays ? -0.005 : 0));
      add(cyl(0.0042, 0.0042, mm(fh - 0.016), 6, light, x, mm(y0 + 0.007 + (fh - 0.016) / 2), FRONT + 0.002));
      add(box(0.011, 0.005, 0.009, light, x, mm(y0 + fh - 0.0065), FRONT + 0.003, FLAT));
    }
  }
  // The cornice, with a curved pediment standing on it in the middle.
  const cc = tone(paint, -0.16);
  const top = corniceOn(H, w, h, cc, { xs: [-w / 2 + 0.005, w / 2 - 0.005, ...(bays >= 3 ? [mm(-bw / 2), mm(bw / 2)] : [])], proj: 0.024 });
  const pw = mm(Math.min(0.12, w * 0.5));
  const crown = [];
  for (let i = 0; i <= 6; i++) crown.push([mm(pw / 2 - (pw * i) / 6), mm(0.006 + Math.sin((Math.PI * i) / 6) * 0.026)]);
  add(P(pierced(pw, 0.006, 0.008, [], crown), cc, 0, mm(top - 0.004), FRONT - 0.004));
  roofOn(H, w, h, shade);
  backWindows(H, w, g0, h - 0.02, floors, bays);
  add(box(0.03, 0.03, 0.03, tone(shade, -0.05), mm(w / 2 - 0.03), mm(h + 0.015), -0.07));
  if ((H.deal + H.i) % 3 === 0 && bays >= 2) {
    const ys = [];
    for (let f = 0; f < floors; f++) ys.push(mm(g0 + f * fh + 0.004));
    fireEscape(H, mm(at(0) - bw / 2 + 0.008), mm(at(1) + bw / 2 - 0.008), ys, '#26252e', 0.03);
  }
  H.roof = [mm(-w * 0.12), mm(h + 0.003), -0.02, mm(w * 0.55), 0.1];
  H.top = h + 0.04;
}

/** A picture in colour blocks for a shop's board, standing in the XY plane about x, y (no words). */
function pictureParts(trade, x, y, z, k = 1) {
  const q = (v) => mm(v * k);
  if (trade === 'grocer') {
    return [ball(q(0.009), N.red, x, y, z, FLAT, 7, 5), box(q(0.002), q(0.006), q(0.002), N.woodDark, x, y + q(0.009), z, FLAT), P(G.sph(1, 5, 3), N.leaf, x + q(0.005), y + q(0.01), z, { s: [q(0.005), q(0.0025), q(0.002)], r: [0, 0, 0.5], noCast: true })];
  }
  if (trade === 'pizza') {
    return [P(plate([[-q(0.011), q(0.008)], [q(0.011), q(0.008)], [0, -q(0.012)]], q(0.003)), '#ffcb47', x, y, z, FLAT), box(q(0.024), q(0.004), q(0.004), '#c9822e', x, y + q(0.009), z, FLAT), ball(q(0.0026), N.red, x - q(0.003), y + q(0.002), z + q(0.002), FLAT), ball(q(0.0026), N.red, x + q(0.003), y - q(0.003), z + q(0.002), FLAT)];
  }
  if (trade === 'florist') {
    const p = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      p.push(ball(q(0.0045), N.pink, x + Math.sin(a) * q(0.0055), y + Math.cos(a) * q(0.0055), z, FLAT, 5, 3));
    }
    p.push(ball(q(0.004), N.yellow, x, y, z + q(0.002), FLAT, 5, 3));
    return p;
  }
  if (trade === 'coffee') {
    return [cyl(q(0.008), q(0.006), q(0.014), 8, N.white, x - q(0.002), y - q(0.001), z), P(G.tor(q(0.004), q(0.0014), 3, 6), N.white, x + q(0.007), y, z, FLAT), box(q(0.022), q(0.002), q(0.008), N.white, x - q(0.002), y - q(0.009), z, FLAT), bar1([[x - q(0.004), y + q(0.008), z], [x - q(0.001), y + q(0.013), z], [x - q(0.004), y + q(0.018), z]], q(0.0012), '#ffffff', FLAT)];
  }
  return [P(G.tor(q(0.008), q(0.0045), 4, 8), '#d99a4a', x, y, z, FLAT), P(G.tor(q(0.008), q(0.0045), 4, 8), '#e8b060', x + q(0.012), y - q(0.006), z + q(0.002), FLAT)];
}

/** What a shop puts out on the pavement, standing on y = 0 about x, z. */
function goodsParts(trade, x, z, Q) {
  const p = [];
  const fruit = [N.red, N.orange, N.leafLight, '#ffd84a', '#8f3fa0', N.green];
  if (trade === 'grocer') {
    p.push(P(frustum(0.07, 0.04, 0.07, 0.014, 0.03, 0, -0.013), N.woodDark, x, 0, z));
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 3; i++) {
        const cx = x + (i - 1) * 0.023;
        const cy = 0.018 + row * 0.016;
        const cz = z + 0.01 - row * 0.016;
        p.push(box(0.021, 0.008, 0.016, N.wood, cx, cy, cz));
        const c = fruit[(row * 3 + i + Math.floor(Q() * 6)) % 6];
        for (const [dx, dz] of [[-0.005, -0.003], [0.005, 0.003], [0, 0]]) p.push(P(G.ico(0.0048, 0), c, cx + dx, cy + 0.006 + (dx ? 0 : 0.003), cz + dz, FLAT));
      }
    }
    // A stand of bananas hanging at the end.
    p.push(box(0.003, 0.06, 0.003, N.woodDark, x + 0.045, 0.03, z - 0.01, FLAT), box(0.016, 0.003, 0.003, N.woodDark, x + 0.039, 0.059, z - 0.01, FLAT));
    for (const dx of [-0.004, 0.002]) p.push(P(G.sph(1, 5, 3), '#ffd84a', x + 0.034 + dx, 0.046, z - 0.01, { s: [0.004, 0.012, 0.006], r: [0, 0, dx * 60], noCast: true }));
  } else if (trade === 'florist') {
    const tints = dealt(Q, [N.red, N.pink, N.yellow, N.white, N.violet, N.orange]);
    for (let i = 0; i < 5; i++) {
      const bx = x + (i - 2) * 0.019;
      const bz = z + (i % 2) * 0.012;
      p.push(cyl(0.008, 0.006, 0.016, 6, i % 2 ? '#8f99ad' : '#2f5a46', bx, 0.008, bz));
      p.push(P(G.ico(0.01, 0), N.leaf, bx, 0.022, bz, FLAT));
      for (const [dx, dy] of [[-0.004, 0.032], [0.004, 0.029], [0, 0.036]]) p.push(box(0.007, 0.007, 0.007, tints[i % tints.length], bx + dx, dy, bz + 0.002, { r: [0.6, 0.4 + dx * 90, 0.2], noCast: true }));
    }
  } else if (trade === 'pizza') {
    // A table and two stools, a whole pie on its stand, and a board with a slice on it.
    p.push(cyl(0.016, 0.016, 0.003, 10, N.white, x - 0.02, 0.036, z), cyl(0.002, 0.002, 0.034, 4, N.iron, x - 0.02, 0.017, z, FLAT), cyl(0.009, 0.009, 0.002, 6, N.iron, x - 0.02, 0.001, z, FLAT));
    p.push(cyl(0.003, 0.003, 0.008, 4, N.iron, x - 0.02, 0.041, z, FLAT), cyl(0.014, 0.014, 0.003, 10, '#f2b24a', x - 0.02, 0.046, z), cyl(0.012, 0.012, 0.0032, 10, '#e0502a', x - 0.02, 0.0465, z, FLAT));
    for (const s of [-1, 1]) p.push(cyl(0.007, 0.007, 0.004, 7, N.red, x - 0.02 + s * 0.026, 0.024, z), cyl(0.0015, 0.0015, 0.022, 3, N.iron, x - 0.02 + s * 0.026, 0.011, z, FLAT));
    p.push(box(0.03, 0.04, 0.003, N.black, x + 0.035, 0.022, z + 0.004, { r: [-0.2, 0, 0] }), box(0.03, 0.04, 0.003, N.black, x + 0.035, 0.022, z - 0.004, { r: [0.2, 0, 0] }));
    p.push(...pictureParts('pizza', x + 0.035, 0.026, z + 0.0085, 1).map((m) => {
      m.rotation.x = -0.2;
      return m;
    }));
  } else if (trade === 'coffee') {
    p.push(box(0.05, 0.004, 0.016, N.woodDark, x - 0.01, 0.022, z), box(0.004, 0.022, 0.014, N.iron, x - 0.03, 0.011, z, FLAT), box(0.004, 0.022, 0.014, N.iron, x + 0.01, 0.011, z, FLAT));
    p.push(box(0.03, 0.04, 0.003, '#26252e', x + 0.036, 0.022, z + 0.004, { r: [-0.2, 0, 0] }), box(0.03, 0.04, 0.003, '#26252e', x + 0.036, 0.022, z - 0.004, { r: [0.2, 0, 0] }));
    p.push(...pictureParts('coffee', x + 0.036, 0.024, z + 0.0085, 1).map((m) => {
      m.rotation.x = -0.2;
      return m;
    }));
    p.push(cyl(0.004, 0.003, 0.008, 6, N.white, x - 0.016, 0.028, z, FLAT));
  } else {
    // A barrel of bagels under a basket heaped with more.
    p.push(cyl(0.016, 0.016, 0.034, 8, N.wood, x, 0.017, z), cyl(0.0165, 0.0165, 0.003, 8, N.iron, x, 0.008, z, FLAT), cyl(0.0165, 0.0165, 0.003, 8, N.iron, x, 0.027, z, FLAT));
    for (const [dx, dz, r] of [[-0.006, -0.004, 0.3], [0.006, 0.003, -0.4], [0, 0.006, 0.1], [-0.002, -0.001, 1.2]]) p.push(P(G.tor(0.0055, 0.003, 4, 7), dx === -0.002 ? '#f0c878' : '#d99a4a', x + dx, 0.037 + (dx === -0.002 ? 0.004 : 0), z + dz, { r: [RIGHT + r * 0.3, r, 0], noCast: true }));
    p.push(box(0.04, 0.004, 0.016, N.woodDark, x + 0.04, 0.022, z), box(0.004, 0.022, 0.014, N.iron, x + 0.024, 0.011, z, FLAT), box(0.004, 0.022, 0.014, N.iron, x + 0.056, 0.011, z, FLAT));
  }
  return p;
}

/** A neon picture for a shop window, as a lit tube in the XY plane. */
function neon(kind, x, y, z, color) {
  let pts;
  if (kind === 0) {
    pts = [];
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * TAU;
      pts.push([x + 16 * Math.sin(t) ** 3 * 0.0008, y + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.0008, z]);
    }
  } else if (kind === 1) {
    pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const r = i % 2 ? 0.006 : 0.014;
      pts.push([x + Math.sin(a) * r, y + Math.cos(a) * r, z]);
    }
  } else {
    pts = [[x - 0.012, y + 0.01, z], [x, y + 0.016, z], [x + 0.012, y + 0.01, z], [x + 0.012, y - 0.01, z], [x, y - 0.016, z], [x - 0.012, y - 0.01, z]];
  }
  return P(bar(pts.map((q) => q.map(mm)), 0.0013, { closed: true, sides: 3, seg: pts.length * 2 }), glow(color, color, 1.1), 0, 0, 0, FLAT);
}

// Deli: a corner shop with a striped awning, a board with a picture on it (no words), a neon in
// the window, its goods out on the pavement (fruit, flowers, a pizza table, a coffee bench, a
// barrel of bagels), the cat of the shop asleep in the window, and two or three floors of flats.
function deli(H) {
  const { w, Q, add, k } = H;
  const trade = TRADES[(H.deal + H.i * 3) % TRADES.length];
  const [aw, aw2] = AWNINGS[(H.deal * 3 + H.i * 5) % AWNINGS.length];
  const paint = SHOP_PAINT[(H.deal + H.i * 3 + 2) % SHOP_PAINT.length];
  const wall = DELI_WALLS[(H.deal + H.i) % DELI_WALLS.length];
  const trim = N.cream;
  const g0 = mm(0.106 * k);
  const ups = (H.tall ? [0.074, 0.07, 0.066] : [0.074, 0.068]).map((v) => mm(v * k));
  const upper = mm(ups.reduce((a, b) => a + b, 0));
  const h = mm(g0 + upper + 0.02);
  const ds = (H.i + H.deal) % 2 ? 1 : -1;
  const dx = mm(ds * (w / 2 - 0.024));
  const ww = mm(w - 0.07);
  const wx = mm(-ds * 0.011);
  body(H, w, h, wall);
  // The shopfront.
  add(P(pierced(w, g0, T, [[wx, 0.018, ww, mm(g0 - 0.054), 0], [dx, 0.004, 0.026, mm(g0 - 0.04), 0]]), paint, 0, 0, FRONT - T));
  add(box(mm(w - 0.01), mm(g0 - 0.01), 0.002, pane(), 0, mm(g0 / 2), FRONT - T + 0.0012, FLAT));
  const nb = Math.max(1, Math.round(ww / 0.04));
  const mull = [];
  for (let i = 1; i < nb; i++) mull.push([wx - ww / 2 + (ww * i) / nb, 0.018, wx - ww / 2 + (ww * i) / nb, g0 - 0.036, 0.003]);
  if (mull.length) add(inked(mull, paint, 0, 0, FRONT - T + 0.005));
  add(box(0.024, mm(g0 - 0.044), 0.003, tone(paint, 0.08), dx, mm(0.004 + (g0 - 0.044) / 2), FRONT - T + 0.004, FLAT), box(0.016, 0.03, 0.002, pane(), dx, mm(g0 - 0.06), FRONT - T + 0.0058, FLAT));
  add(neon((H.deal + H.i) % 3, mm(wx + ds * ww * 0.25), mm(g0 * 0.48), FRONT - T + 0.004, ['#ff5ab0', '#5ad8ff', '#ff8a3a'][(H.deal + H.i * 2) % 3]));
  if (trade === 'grocer' || (H.deal + H.i) % 4 === 1) {
    // The shop cat, asleep in the window among the tins.
    const cx = mm(wx - ds * ww * 0.25);
    const coat = ['#f08a3c', '#3a3038', '#fffaf0', '#8a8a9a'][(H.deal + H.i) % 4];
    add(box(mm(ww * 0.45), 0.004, 0.012, N.woodDark, cx, 0.02, FRONT - T + 0.006, FLAT));
    add(P(G.sph(1, 7, 4), coat, cx, 0.028, FRONT - T + 0.008, { s: [0.016, 0.008, 0.008] }), ball(0.0065, coat, mm(cx + 0.013), 0.03, FRONT - T + 0.01, FLAT));
    for (const e of [-1, 1]) add(P(G.cone(0.0025, 0.005, 3), coat, mm(cx + 0.013 + e * 0.0035), 0.036, FRONT - T + 0.01, FLAT));
    add(P(G.tor(0.009, 0.0022, 3, 7, Math.PI), coat, mm(cx - 0.004), 0.023, FRONT - T + 0.014, { r: [RIGHT, 0, Math.PI], noCast: true }));
  }
  // The board over the awning with its picture, pilasters, the awning and its valance.
  add(box(mm(w + 0.004), 0.022, 0.01, tone(paint, -0.04), 0, mm(g0 - 0.011), FRONT + 0.004));
  add(box(mm(w - 0.012), 0.016, 0.002, aw2 === N.white || aw2 === N.cream ? N.cream : aw2, 0, mm(g0 - 0.011), FRONT + 0.0095, FLAT));
  add(...pictureParts(trade, 0, mm(g0 - 0.011), FRONT + 0.012, 0.95));
  for (const s of [-1, 1]) add(box(0.008, mm(g0 - 0.022), 0.008, paint, mm(s * (w / 2 - 0.004)), mm((g0 - 0.022) / 2), FRONT + 0.003));
  const spanW = mm(w - 0.02);
  const nst = Math.max(3, Math.round(spanW / 0.016));
  const out = 0.042;
  const drop = 0.019;
  const a = Math.atan2(drop, out);
  const len = Math.hypot(drop, out);
  const y0 = mm(g0 - 0.024);
  add(box(spanW, 0.0024, mm(len), aw2, 0, mm(y0 - drop / 2), mm(FRONT + 0.012 + out / 2), { r: [a, 0, 0] }));
  add(box(spanW, 0.007, 0.0018, aw2, 0, mm(y0 - drop - 0.0035), mm(FRONT + 0.012 + out), FLAT));
  for (let i = 0; i < nst; i += 2) {
    const sx0 = mm(-spanW / 2 + (spanW * (i + 0.5)) / nst);
    add(box(mm(spanW / nst), 0.0032, mm(len - 0.001), aw, sx0, mm(y0 - drop / 2), mm(FRONT + 0.012 + out / 2), { r: [a, 0, 0] }));
    add(box(mm(spanW / nst), 0.0095, 0.0026, aw, sx0, mm(y0 - drop - 0.0045), mm(FRONT + 0.012 + out), FLAT));
  }
  for (const s of [-1, 1]) add(bar1([[(s * spanW) / 2, y0, FRONT + 0.012], [(s * spanW) / 2, y0 - drop, FRONT + 0.012 + out]], 0.0013, N.iron, FLAT));
  add(...goodsParts(trade, wx, FRONT + 0.034, Q));
  // The flats above.
  const cols = w >= 0.26 ? 3 : 2;
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  const holes = [];
  let y = 0;
  ups.forEach((fh) => {
    for (let c = 0; c < cols; c++) {
      holes.push([at(c), mm(y + 0.016), 0.028, mm(fh - 0.036), 0]);
      H.sills.push([at(c), mm(g0 + y + 0.016), FRONT, 0.028, mm(fh - 0.036)]);
    }
    y += fh;
  });
  add(P(pierced(w, mm(h - g0), T, holes), wall, 0, g0, FRONT - T));
  glassPlate(H, w - 0.01, h - g0 - 0.024, g0 + 0.004);
  sashes(H, holes, g0);
  lintels(H, holes, g0, trim);
  if ((H.deal + H.i) % 2 === 0) {
    // Window boxes on the first floor.
    for (let c = 0; c < cols; c++) {
      const bxx = at(c);
      const by = mm(g0 + 0.014);
      add(box(0.032, 0.008, 0.01, N.woodDark, bxx, by, FRONT + 0.008), P(G.ico(0.007, 0), N.leaf, bxx - 0.007, by + 0.008, FRONT + 0.008, FLAT), P(G.ico(0.0065, 0), N.leafDark, bxx + 0.007, by + 0.007, FRONT + 0.008, FLAT));
      add(box(0.006, 0.006, 0.006, [N.red, N.pink, N.yellow][(c + H.i) % 3], bxx, by + 0.011, FRONT + 0.011, { r: [0.5, 0.4, 0], noCast: true }));
    }
  } else if (ups.length >= 2 && cols >= 2) {
    const ys = ups.map((_, f) => mm(g0 + ups.slice(0, f).reduce((p, q) => p + q, 0) + 0.008));
    fireEscape(H, mm(at(0) - 0.024), mm(at(1) + 0.024), ys, IRON_PAINT[(H.deal + H.i) % IRON_PAINT.length], 0.03);
  }
  const cc = CORNICE_PAINT[(H.deal + H.i * 5) % CORNICE_PAINT.length];
  corniceOn(H, w, h, cc, { xs: [-w / 2 + 0.005, w / 2 - 0.005], proj: 0.022, deep: 0.016 });
  roofOn(H, w, h, wall);
  backWindows(H, w, g0, h - 0.02, ups.length, cols);
  chimney(H, mm(-ds * (w / 2 - 0.02)), h, tone(wall === '#f0e0c0' || wall === '#e8cfa0' ? '#c4684a' : wall, -0.08));
  H.roof = [mm(ds * 0.01), mm(h + 0.003), -0.02, mm(w * 0.55), 0.1];
  H.top = h + 0.03;
}

const ROWS = { brownstone, tenement, castiron, deli };

/** A saxophone in the XY plane, mouthpiece at the origin, bell low and turned up toward +z. */
function saxParts(k = 1) {
  const q = (v) => mm(v * k);
  const brass = glow('#f2c44a', '#c8901a', 0.25);
  return [
    P(bar([[0, 0, 0], [q(0.002), -q(0.008), q(0.004)], [q(0.003), -q(0.03), q(0.008)], [q(0.004), -q(0.042), q(0.012)], [q(0.004), -q(0.044), q(0.02)], [q(0.004), -q(0.034), q(0.027)]].map((p) => p.map(mm)), q(0.0035), { sides: 5, seg: 12 }), brass),
    P(G.cyl(q(0.007), q(0.004), q(0.01), 7), brass, q(0.004), -q(0.028), q(0.029)),
  ];
}

/**
 * A row of New York houses along X, `length` long, fronts to +z, about 0.2 deep (stoops reach a
 * little further), 0.3 to 0.6 tall. `n` houses, dealt from `seed`, no two alike; `style` is
 * brownstone, tenement, castiron or deli. By seed a row has a cat out on a fire escape (or a
 * sill), pigeons along a cornice, a rooftop garden with someone watering it, a saxophone player
 * on a stoop, somebody at a window, washing on a fire escape.
 */
export function nycBrownstones({ length = 1.2, n = 4, seed = 1, style = 'brownstone' } = {}) {
  const g = group();
  const names = Object.keys(ROWS);
  const build = ROWS[style] || ROWS.brownstone;
  const R = rng((seed | 0) * 31 + names.indexOf(style) * 7);
  const len = Math.max(0.14, Number(length) || 1.2);
  const least = style === 'castiron' ? 0.16 : 0.14;
  const count = Math.max(1, Math.min(Math.round(n) || 1, Math.floor(len / least)), Math.ceil(len / 0.42));
  const weights = Array.from({ length: count }, () => 0.8 + R() * 0.6);
  const sum = weights.reduce((a, b) => a + b, 0);
  const deal = Math.floor(R() * 8);
  const houses = [];
  let x = -len / 2;
  let last = null;
  for (let i = 0; i < count; i++) {
    const w = i === count - 1 ? mm(len / 2 - x) : mm(Math.round(((len * weights[i]) / sum) * 200) / 200);
    let tall = R() < 0.5;
    const k = mm(0.94 + R() * 0.16);
    if (last && last.tall === tall && Math.abs(last.k - k) < 0.07) tall = !tall;
    const house = group(x + w / 2, 0, 0);
    g.add(house);
    const H = { i, w, k, tall, deal, Q: rng((seed | 0) * 977 + i * 131 + names.indexOf(style) * 17), add: (...m) => house.add(...m), x: x + w / 2, sills: [], escape: [], stoop: null, cornice: null, roof: null, top: 0.3 };
    build(H);
    houses.push(H);
    last = H;
    x += w;
  }

  // The life of the row.
  const ticks = [];
  const want = dealt(R, ['cat', 'pigeons', 'garden', 'sax', 'window', 'washing']).slice(0, 4);
  const used = new Set();
  const order = dealt(R, houses.map((_, i) => i));
  let turn = 0;
  const house = (ok) => {
    for (let j = 0; j < count; j++) {
      const H = houses[order[(turn + j) % count]];
      if (ok(H)) {
        turn += j + 1;
        return H;
      }
    }
    return null;
  };
  const freeSill = (H) => H.sills.filter((s) => !used.has(s) && s[1] > 0.09);
  for (const what of want) {
    if (what === 'cat') {
      const H = house((q) => q.escape.length) || house((q) => freeSill(q).length);
      if (!H) continue;
      let cx;
      let cy;
      let cz;
      if (H.escape.length) {
        const e = H.escape[Math.min(H.escape.length - 1, 1 + Math.floor(R() * (H.escape.length - 1)))];
        [cx, cy, cz] = [H.x + e[0] + e[3] * 0.25, e[1], e[2]];
      } else {
        const s = pick(R, freeSill(H));
        used.add(s);
        [cx, cy, cz] = [H.x + s[0], s[1], FRONT + 0.006];
        g.add(box(mm(s[3] + 0.012), 0.004, 0.016, N.stone, cx, cy - 0.002, cz, FLAT));
      }
      const coat = pick(R, ['#3a3038', '#f08a3c', '#fffaf0', '#8a8a9a']);
      g.add(P(G.sph(1, 6, 4), coat, cx, cy + 0.011, cz, { s: [0.009, 0.011, 0.007] }));
      g.add(ball(0.0075, coat, cx, cy + 0.025, cz + 0.003, FLAT));
      for (const e of [-1, 1]) g.add(P(G.cone(0.003, 0.006, 3), coat, cx + e * 0.0045, cy + 0.033, cz + 0.003, FLAT));
      const tail = live(group(cx + 0.007, cy + 0.002, cz + 0.006, box(0.003, 0.02, 0.003, coat, 0, -0.009, 0, FLAT)));
      g.add(tail);
      const head = null;
      ticks.push((env, ph) => {
        tail.rotation.z = Math.sin(env.t * 2.4 + ph) * 0.5 * (0.3 + 0.7 * hump(wrap(env.t + ph, 6), 0, 3.5));
        if (head) head.rotation.y = 0;
      });
    } else if (what === 'pigeons') {
      const H = house((q) => q.cornice);
      if (!H) continue;
      const [a, b, y, z] = H.cornice;
      const spots = [];
      const nP = 3 + Math.floor(R() * 2);
      for (let i = 0; i < nP; i++) spots.push([mm(H.x + a + (b - a) * (0.15 + 0.7 * (i / Math.max(1, nP - 1))) + (R() - 0.5) * 0.01), y, z]);
      const walker = spots.pop();
      g.add(pigeons(`row|${seed}|${style}`, spots));
      const pg = live(pigeons('one', [[0, 0, 0]]));
      g.add(pg);
      ticks.push((env, ph) => {
        const c = wrap(env.t * 0.25 + ph, 2);
        const u = c < 1 ? smooth(c) : 1 - smooth(c - 1);
        pg.position.set(walker[0] - 0.02 + u * 0.04, walker[1] + Math.abs(Math.sin(env.t * 9)) * 0.001, walker[2]);
        pg.rotation.y = (c < 1 ? RIGHT : -RIGHT) + Math.sin(env.t * 9) * 0.1;
      });
    } else if (what === 'garden') {
      const H = house((q) => q.roof);
      if (!H) continue;
      const [rx, ry, rz, rw, rd] = H.roof;
      const gx = H.x + rx;
      g.add(box(mm(rw), 0.004, mm(rd), '#c9925e', gx, ry + 0.002, rz));
      const planks = [];
      for (let i = 1; i < 6; i++) planks.push([-rw / 2 + (rw * i) / 6, -rd / 2, -rw / 2 + (rw * i) / 6, rd / 2, 0.0012]);
      g.add(inked(planks, '#a8743e', gx, ry + 0.0042, rz, { r: [-RIGHT, 0, 0], noCast: true }));
      for (const [dx, dz, c] of [[-0.3, -0.3, N.red], [0.3, -0.3, N.yellow]]) {
        const px = mm(gx + dx * rw);
        const pz = mm(rz + dz * rd);
        g.add(box(0.044, 0.016, 0.022, N.woodDark, px, ry + 0.012, pz), box(0.04, 0.002, 0.018, '#5a3a2a', px, ry + 0.0205, pz, FLAT));
        for (const ex of [-0.013, 0, 0.013]) g.add(P(G.ico(0.008, 0), ex ? N.leaf : N.leafDark, px + ex, ry + 0.027, pz, FLAT));
        g.add(ball(0.004, c, px - 0.006, ry + 0.031, pz + 0.006, FLAT), ball(0.004, c, px + 0.01, ry + 0.029, pz + 0.007, FLAT));
      }
      g.add(cyl(0.01, 0.008, 0.016, 6, '#e0865a', mm(gx + rw * 0.38), ry + 0.008, mm(rz + rd * 0.25)), cyl(0.0015, 0.0015, 0.03, 3, N.woodDark, mm(gx + rw * 0.38), ry + 0.03, mm(rz + rd * 0.25), FLAT), P(G.ico(0.018, 1), N.leafLight, mm(gx + rw * 0.38), ry + 0.05, mm(rz + rd * 0.25)));
      // A string of lights between two poles, sagging.
      const lx0 = mm(gx - rw * 0.45);
      const lx1 = mm(gx + rw * 0.45);
      const lz = mm(rz + rd * 0.42);
      for (const lx of [lx0, lx1]) g.add(cyl(0.0016, 0.0016, 0.07, 4, N.iron, lx, ry + 0.035, lz, FLAT));
      const sag = [];
      for (let i = 0; i <= 6; i++) sag.push([mm(lx0 + ((lx1 - lx0) * i) / 6), mm(ry + 0.068 - Math.sin((Math.PI * i) / 6) * 0.014), lz]);
      g.add(P(bar(sag, 0.0007, { sides: 3, seg: 12 }), N.iron, 0, 0, 0, FLAT));
      for (let i = 1; i < 6; i++) g.add(ball(0.0026, glow('#fff0b0', '#ffc24a', 0.9), sag[i][0], sag[i][1] - 0.003, lz, FLAT, 5, 3));
      const who = fuse('nycGardener', () => [
        ...folkParts({ coat: '#2fb85a', trousers: '#3a5a8a', skin: SKIN[2], hair: '#26252e', k: 0.62 }),
        cyl(0.008, 0.008, 0.012, 6, '#2f9fb0', 0.016, 0.04, 0.012, FLAT), bar1([[0.016, 0.04, 0.018], [0.016, 0.046, 0.03]], 0.0016, '#2f9fb0', FLAT),
      ]);
      const wx = mm(gx - rw * 0.3 + 0.02);
      const wz = mm(rz - rd * 0.3 + 0.028);
      who.position.set(wx, ry + 0.004, wz);
      who.rotation.y = Math.PI;
      g.add(who);
      const stream = ghost(live(box(0.0018, 0.018, 0.0018, '#9fd0ea', 0, 0, 0, FLAT)));
      g.add(stream);
      ticks.push((env, ph) => {
        const c = wrap(env.t * 0.5 + ph, 3);
        const bow = hump(c, 0.3, 2.4);
        who.rotation.x = -bow * 0.45;
        stream.visible = bow > 0.7;
        stream.position.set(wx - 0.016, ry + 0.03, wz - 0.03 - bow * 0.004);
      });
    } else if (what === 'sax') {
      const H = house((q) => q.stoop) || house(() => true);
      if (!H) continue;
      const coat = pick(R, ['#7a1f2c', '#2a3a52', '#26252e', '#5a3f7a']);
      const skin = SKIN[(seed + 2) % 3];
      let sx;
      let sy;
      let sz;
      let seat;
      if (H.stoop) {
        const [dx, y, z, rise] = H.stoop;
        [sx, sy, sz, seat] = [H.x + dx, y, z, rise];
      } else {
        [sx, sy, sz, seat] = [H.x, 0, FRONT + 0.06, 0];
      }
      if (seat) {
        // Legs down the steps, the case open on the pavement.
        g.add(box(0.026, 0.01, 0.026, '#2f3550', sx, sy + 0.005, sz + 0.012), ...[-1, 1].map((e) => box(0.01, mm(sy - seat + 0.004), 0.011, '#2f3550', sx + e * 0.007, mm(seat + (sy - seat) / 2 + 0.004), sz + 0.024)));
        g.add(...[-1, 1].map((e) => box(0.011, 0.006, 0.017, N.black, sx + e * 0.007, mm(seat + 0.003), sz + 0.028, FLAT)));
      } else {
        g.add(...folkParts({ coat, skin, legs: true, arms: false }).slice(0, 4).map((m) => {
          m.position.x += sx;
          m.position.z += sz;
          return m;
        }));
      }
      const caseZ = H.stoop ? FRONT + 0.11 : sz + 0.05;
      g.add(box(0.05, 0.004, 0.022, N.black, sx + 0.04, 0.002, caseZ), box(0.046, 0.002, 0.018, '#b8232c', sx + 0.04, 0.0045, caseZ, FLAT), box(0.05, 0.022, 0.003, N.black, sx + 0.04, 0.011, caseZ - 0.012, { r: [-0.4, 0, 0] }));
      for (const [dx, dz] of [[0.03, 0.003], [0.044, -0.004], [0.05, 0.005]]) g.add(cyl(0.003, 0.003, 0.0012, 6, N.gold, sx + dx, 0.0062, caseZ + dz, FLAT));
      const lift = seat ? 0.01 : 0.056;
      const upper = fuse(`nycSax|${coat}|${skin}`, () => [
        ...folkParts({ coat, skin, hair: '#26252e', hat: '#26252e', legs: false, arms: false }).map((m) => {
          m.position.y -= 0.056;
          return m;
        }),
        ...saxParts(1).map((m) => {
          m.position.add(new THREE.Vector3(0.004, 0.072, 0.02));
          m.rotation.y = -0.4;
          return m;
        }),
        box(0.009, 0.034, 0.01, coat, -0.016, 0.034, 0.012, { r: [0.9, 0, 0.3] }), box(0.009, 0.034, 0.01, coat, 0.018, 0.03, 0.014, { r: [0.8, 0, -0.2] }),
      ]);
      upper.position.set(sx, sy + lift, sz);
      g.add(upper);
      ticks.push((env, ph) => {
        const f = env.t * 2.2 + ph;
        upper.rotation.set(-0.12 + Math.sin(f) * 0.1 - hump(wrap(env.t + ph, 5), 3, 4.6) * 0.2, Math.sin(f * 0.5) * 0.25, Math.sin(f * 0.7) * 0.06);
      });
    } else if (what === 'window') {
      const H = house((q) => freeSill(q).length);
      if (!H) continue;
      const s = pick(R, freeSill(H));
      used.add(s);
      const [wx, wy, wz] = [H.x + s[0], s[1], s[2]];
      const coat = pick(R, BRIGHT);
      const who = fuse(`nycAtWindow|${coat}|${seed % 3}`, () => [
        box(0.022, 0.014, 0.008, coat, 0, 0.007, 0),
        ball(0.0105, SKIN[Math.abs(seed | 0) % 3], 0, 0.022, 0.002),
        box(0.005, 0.016, 0.005, coat, 0.012, 0.016, 0.004, { r: [0, 0, -0.5] }),
      ]);
      g.add(who);
      ticks.push((env, ph) => {
        const c = wrap(env.t + ph * 2, 9);
        const out = smooth(c / 0.8) - smooth((c - 5.5) / 0.8);
        const cheer = sinceOf(env) >= 0 && sinceOf(env) < 6 ? 1 : 0;
        who.position.set(wx + Math.sin(env.t * (cheer ? 7 : 1.1) + ph) * 0.002, wy + 0.001 + cheer * Math.abs(Math.sin(env.t * 8)) * 0.004, wz - T - 0.004 + out * 0.008);
      });
    } else if (what === 'washing') {
      const H = house((q) => q.escape.length > 1);
      if (!H) continue;
      const e = H.escape[H.escape.length - 1];
      const ex = H.x + e[0];
      const ey = e[1] + 0.05;
      const ez = FRONT + 0.026;
      const half = e[3] / 2 - 0.006;
      for (const s of [-1, 1]) g.add(box(0.002, 0.05, 0.002, N.iron, ex + s * half, e[1] + 0.025, ez, FLAT));
      g.add(box(mm(half * 2), 0.0015, 0.0015, N.white, ex, ey, ez, FLAT));
      const tints = dealt(R, [N.white, N.red, N.blue, N.yellow, N.pink, N.green]);
      const hung = Math.max(2, Math.min(4, Math.floor((half * 2 - 0.02) / 0.022)));
      const cloths = [];
      for (let i = 0; i < hung; i++) {
        const tall = i % 2 ? 0.016 : 0.024;
        const c = live(group(ex - half + 0.012 + ((half * 2 - 0.024) * (i + 0.5)) / hung, ey, ez, box(0.016, tall, 0.002, tints[i], 0, -tall / 2, 0, FLAT)));
        g.add(c);
        cloths.push(c);
      }
      ticks.push((env, ph) => cloths.forEach((c, i) => {
        c.rotation.x = Math.sin(env.t * 2.2 + ph + i * 0.9) * 0.3;
      }));
    }
  }
  if (ticks.length) {
    g.userData.tick = (env, ph = 0) => {
      for (const tick of ticks) tick(env, ph);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

// ---------------------------------------------------------------- the skyline

/** Skins of a tower: its wall, the colour of its windows or bands, and how they are laid out. */
const SKINS = [
  { wall: '#efe4cc', glass: '#4a5a7a', mode: 'piers', trim: '#d8c9a8' },
  { wall: '#d9a877', glass: '#3f4a66', mode: 'piers', trim: '#efe0c0' },
  { wall: '#8fc4dc', glass: '#eef6fa', mode: 'bands', trim: '#dfeef4' },
  { wall: '#3f5a7a', glass: '#a9bed2', mode: 'grid', trim: '#c8d4e0' },
  { wall: '#7fcbb8', glass: '#eef8f4', mode: 'bands', trim: '#dff2ea' },
  { wall: '#f4efe4', glass: '#5a6a8a', mode: 'piers', trim: '#ded4c0' },
  { wall: '#c98a6a', glass: '#3f4a66', mode: 'piers', trim: '#f0dcc4' },
  { wall: '#5f6f8f', glass: '#d6e0ea', mode: 'grid', trim: '#b8c4d4' },
];
const CROWNS = ['stepped', 'spire', 'slab', 'wedge', 'deco', 'pyramid'];

/** The strokes of one face `fw` wide from y0 to y1: [windows, what crosses them]. */
function faceLists(fw, y0, y1, skin) {
  const under = [];
  const over = [];
  const fp = 0.026;
  if (skin.mode === 'piers') {
    const cols = Math.max(2, Math.round((fw - 0.02) / 0.022));
    const pitch = (fw - 0.02) / cols;
    for (let c = 0; c < cols; c++) {
      const x = -fw / 2 + 0.01 + pitch * (c + 0.5);
      under.push([x, y0 + 0.008, x, y1 - 0.008, mm(pitch * 0.52)]);
    }
    for (let y = y0 + 0.008 + fp; y < y1 - 0.012; y += fp) over.push([-fw / 2 + 0.008, y, fw / 2 - 0.008, y, 0.007]);
  } else if (skin.mode === 'bands') {
    for (let y = y0 + 0.012; y < y1 - 0.006; y += fp) under.push([-fw / 2 + 0.003, y, fw / 2 - 0.003, y, 0.009]);
    const cols = Math.max(2, Math.round(fw / 0.03));
    for (let c = 1; c < cols; c++) over.push([-fw / 2 + (fw * c) / cols, y0 + 0.004, -fw / 2 + (fw * c) / cols, y1 - 0.004, 0.0016]);
  } else {
    const cols = Math.max(2, Math.round(fw / 0.018));
    for (let c = 1; c < cols; c++) under.push([-fw / 2 + (fw * c) / cols, y0 + 0.004, -fw / 2 + (fw * c) / cols, y1 - 0.004, 0.0018]);
    for (let y = y0 + fp; y < y1 - 0.006; y += fp) over.push([-fw / 2 + 0.002, y, fw / 2 - 0.002, y, 0.0024]);
  }
  return [under, over];
}

/** A block w x d from y0 to y1 at (x, z) in its skin, its windows on all four sides. */
function towerBlock(p, w, d, y0, y1, skin, x = 0, z = 0) {
  p.push(box(mm(w), mm(y1 - y0), mm(d), skin.wall, x, mm((y0 + y1) / 2), z));
  for (const [fw, px, pz, ry] of [[w, x, z + d / 2, 0], [w, x, z - d / 2, Math.PI], [d, x + w / 2, z, RIGHT], [d, x - w / 2, z, -RIGHT]]) {
    const [under, over] = faceLists(fw, y0, y1, skin);
    const nx = Math.sin(ry);
    const nz = Math.cos(ry);
    if (under.length) p.push(inked(under, skin.glass, mm(px + nx * 0.0006), 0, mm(pz + nz * 0.0006), { r: [0, ry, 0], noCast: true }));
    if (over.length) p.push(inked(over, skin.mode === 'piers' ? skin.wall : skin.glass, mm(px + nx * 0.0012), 0, mm(pz + nz * 0.0012), { r: [0, ry, 0], noCast: true }));
  }
  // A coping round the top of the block.
  p.push(box(mm(w + 0.006), 0.006, mm(d + 0.006), skin.trim, x, mm(y1 + 0.003), z, FLAT));
}

/** One tower standing on y = 0, w x d, `h` tall at the top of its crown. Returns { parts, beacon }. */
function towerParts(crown, w, d, h, skin, Q) {
  const p = [];
  let beacon = null;
  // The podium: a stone base with a lit lobby and a canopy over the door.
  const pod = 0.05;
  p.push(box(mm(w + 0.016), pod, mm(d + 0.016), '#8a8496', 0, pod / 2, 0));
  p.push(box(mm(w * 0.7), 0.03, 0.002, lit(), 0, 0.017, mm(d / 2 + 0.0085), FLAT));
  const lobby = [];
  for (let i = 1; i < 6; i++) lobby.push([-w * 0.35 + (w * 0.7 * i) / 6, 0.002, -w * 0.35 + (w * 0.7 * i) / 6, 0.032, 0.002]);
  p.push(inked(lobby, '#4a4458', 0, 0, mm(d / 2 + 0.0098)));
  p.push(box(0.05, 0.004, 0.022, N.iron, 0, 0.036, mm(d / 2 + 0.019)), box(0.052, 0.006, 0.002, N.gold, 0, 0.04, mm(d / 2 + 0.03), FLAT));
  p.push(box(mm(w + 0.02), 0.006, mm(d + 0.02), '#a8a2b4', 0, pod + 0.003, 0, FLAT));
  const mast = (x, y, z, tall) => {
    p.push(cyl(0.0022, 0.004, tall, 5, '#c8ccd6', x, mm(y + tall / 2), z));
    p.push(box(0.012, 0.002, 0.002, '#c8ccd6', x, mm(y + tall * 0.6), z, FLAT), box(0.002, 0.002, 0.012, '#c8ccd6', x, mm(y + tall * 0.75), z, FLAT));
    beacon = [x, mm(y + tall + 0.003), z];
  };
  if (crown === 'stepped') {
    const h1 = mm(h * 0.66);
    const h2 = mm(h * 0.78);
    const h3 = mm(h * 0.87);
    towerBlock(p, w, d, pod, h1, skin);
    towerBlock(p, w * 0.78, d * 0.78, h1, h2, skin);
    towerBlock(p, w * 0.56, d * 0.56, h2, h3, skin);
    p.push(box(mm(w * 0.3), mm(h * 0.05), mm(d * 0.3), skin.trim, 0, mm(h3 + h * 0.025), 0));
    mast(0, mm(h3 + h * 0.05), 0, mm(h * 0.08));
    const tank = waterTowerParts(Math.floor(Q() * 50), 0.55);
    p.push(group(mm(w * 0.34), mm(h1 + 0.006), mm(d * 0.32), ...tank.parts));
  } else if (crown === 'spire') {
    const h1 = mm(h * 0.72);
    towerBlock(p, w, d, pod, h1, skin);
    const copper = '#5aa08a';
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.push(box(0.016, 0.05, 0.016, skin.trim, mm(sx * (w / 2 - 0.006)), mm(h1 + 0.025), mm(sz * (d / 2 - 0.006))));
      p.push(P(G.cone(0.011, 0.04, 4), copper, mm(sx * (w / 2 - 0.006)), mm(h1 + 0.07), mm(sz * (d / 2 - 0.006)), { r: [0, Math.PI / 4, 0] }));
    }
    const rh = mm(h - h1 - 0.04);
    const roof = P(G.cone(mm(Math.max(w, d) * 0.47 * Math.SQRT2), rh, 4), copper, 0, mm(h1 + 0.006 + rh / 2), 0, { r: [0, Math.PI / 4, 0] });
    roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    p.push(roof);
    for (const [ry, sx, sz] of [[0, 0, 1], [Math.PI, 0, -1], [RIGHT, 1, 0], [-RIGHT, -1, 0]]) {
      const reach = sx ? w : d;
      for (const lvl of [0.22, 0.5]) {
        const o = (Math.max(w, d) * 0.47 * (1 - lvl)) * (sx ? w : d) / Math.max(w, d);
        p.push(box(0.014, 0.014, 0.012, copper, mm(sx * o), mm(h1 + 0.006 + rh * lvl + 0.007), mm(sz * o), { r: [0, ry, 0] }));
        p.push(box(0.008, 0.008, 0.002, lit(), mm(sx * (o + 0.006)), mm(h1 + 0.006 + rh * lvl + 0.006), mm(sz * (o + 0.006)), { r: [0, ry, 0], noCast: true }));
        if (reach < 0.12) break;
      }
    }
    p.push(cyl(0.002, 0.0035, 0.05, 5, N.gold, 0, mm(h1 + rh + 0.03), 0), ball(0.005, N.gold, 0, mm(h1 + rh + 0.01), 0, FLAT));
    beacon = [0, mm(h1 + rh + 0.058), 0];
  } else if (crown === 'slab') {
    const h1 = mm(h * 0.9);
    towerBlock(p, w, d, pod, h1, skin);
    p.push(box(mm(w * 0.6), 0.034, mm(d * 0.55), '#9aa3ad', mm(-w * 0.12), mm(h1 + 0.023), 0));
    const lou = [];
    for (let i = 0; i < 6; i++) lou.push([-w * 0.28, 0.008 + i * 0.004, w * 0.28, 0.008 + i * 0.004, 0.0016]);
    p.push(inked(lou, '#6f7a8e', mm(-w * 0.12), mm(h1 + 0.006), mm(d * 0.275 + 0.0006)));
    const tank = waterTowerParts(Math.floor(Q() * 50) + 3, 0.62);
    p.push(group(mm(w * 0.3), mm(h1 + 0.006), mm(-d * 0.12), ...tank.parts));
    mast(mm(-w * 0.2), mm(h1 + 0.04), 0, mm(h - h1));
  } else if (crown === 'wedge') {
    const h1 = mm(h * 0.76);
    const sh = mm(h - h1);
    towerBlock(p, w, d, pod, h1, skin);
    p.push(P(pierced(d, 0.002, w, [], [[d / 2, sh]]), skin.wall, mm(-w / 2), h1, 0, { r: [0, RIGHT, 0] }));
    const slope = [];
    for (let i = 1; i < 6; i++) slope.push([-w / 2 + (w * i) / 6, 0, -w / 2 + (w * i) / 6, mm(Math.hypot(d, sh)), 0.002]);
    const tilt = Math.atan2(sh, d);
    p.push(inked(slope, skin.glass, 0, mm(h1 + 0.0016), mm(d / 2 + 0.0004), { r: [-(RIGHT - tilt), 0, 0], noCast: true }));
    for (const s of [-1, 1]) p.push(bar1([[s * (w / 2 + 0.002), h1, d / 2 + 0.002], [s * (w / 2 + 0.002), h1 + sh, -d / 2 - 0.002]], 0.003, skin.trim));
    p.push(box(mm(w + 0.004), 0.008, 0.008, skin.trim, 0, mm(h1 + sh), mm(-d / 2), FLAT));
    beacon = [mm(w * 0.3), mm(h + 0.004), mm(-d / 2)];
  } else if (crown === 'deco') {
    const h1 = mm(h * 0.7);
    const silver = '#d8dde6';
    towerBlock(p, w, d, pod, h1, skin);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(P(G.cone(0.006, 0.026, 4), silver, mm(sx * (w / 2 - 0.004)), mm(h1 + 0.019), mm(sz * (d / 2 - 0.004)), { r: [0.35 * sz, 0, -0.35 * sx], noCast: true }));
    let y = mm(h1 + 0.006);
    for (let i = 0; i < 3; i++) {
      const tw = mm(w * (0.8 - i * 0.2));
      const td = mm(d * (0.8 - i * 0.2));
      const th = mm(0.05 - i * 0.008);
      p.push(box(mm(tw - 0.008), th, mm(td - 0.008), glow('#fff2c0', '#ffcf5a', 0.8), 0, mm(y + th / 2), 0));
      const n = Math.max(1, Math.round(tw / 0.03));
      const holes = [];
      for (let j = 0; j < n; j++) holes.push([mm(-tw / 2 + (tw * (j + 0.5)) / n), 0.004, mm((tw / n) * 0.5), mm(th * 0.3), 1]);
      const n2 = Math.max(1, Math.round(td / 0.03));
      const holes2 = [];
      for (let j = 0; j < n2; j++) holes2.push([mm(-td / 2 + (td * (j + 0.5)) / n2), 0.004, mm((td / n2) * 0.5), mm(th * 0.3), 1]);
      const crownTop = (fw) => [[fw / 2, th], [0, mm(th + 0.016)]];
      p.push(P(pierced(tw, th, 0.004, holes, crownTop(tw)), silver, 0, y, mm(td / 2 - 0.004)));
      p.push(P(pierced(tw, th, 0.004, holes, crownTop(tw)), silver, 0, y, mm(-td / 2 + 0.004), { r: [0, Math.PI, 0] }));
      p.push(P(pierced(td, th, 0.004, holes2, crownTop(td)), silver, mm(tw / 2 - 0.004), y, 0, { r: [0, RIGHT, 0] }));
      p.push(P(pierced(td, th, 0.004, holes2, crownTop(td)), silver, mm(-tw / 2 + 0.004), y, 0, { r: [0, -RIGHT, 0] }));
      y = mm(y + th);
    }
    const nh = mm(Math.max(0.06, h - y));
    p.push(P(G.cone(0.01, nh, 6), silver, 0, mm(y + nh / 2), 0));
    beacon = [0, mm(y + nh + 0.002), 0];
  } else {
    const h1 = mm(h * 0.66);
    towerBlock(p, w, d, pod, h1, skin);
    towerBlock(p, w * 0.8, d * 0.8, h1 + 0.006, h1 + 0.05, skin);
    const gold = glow('#ffcf4a', '#ffa800', 0.5);
    const ph = mm(h - h1 - 0.1);
    const pr = mm(Math.max(w, d) * 0.4 * Math.SQRT2);
    const pyr = P(G.cone(pr, ph, 4), gold, 0, mm(h1 + 0.056 + ph / 2), 0, { r: [0, Math.PI / 4, 0] });
    pyr.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    p.push(pyr);
    p.push(box(0.014, 0.024, 0.014, gold, 0, mm(h1 + 0.056 + ph * 0.9), 0), P(G.cone(0.01, 0.03, 4), gold, 0, mm(h1 + 0.056 + ph + 0.012), 0, { r: [0, Math.PI / 4, 0] }));
    beacon = [0, mm(h1 + 0.056 + ph + 0.03), 0];
  }
  // A few windows still lit up the front.
  const lit2 = glow('#ffe9a8', '#ffc24a', 0.8);
  for (let i = 0; i < 4; i++) {
    const lx = mm((Q() - 0.5) * (w - 0.04));
    const ly = mm(pod + 0.04 + Q() * (h * 0.5));
    p.push(box(0.01, 0.012, 0.002, lit2, lx, ly, mm(d / 2 + 0.0016), FLAT));
  }
  return { parts: p, beacon };
}

/**
 * A backdrop row of slim skyscrapers along X, `length` long, 0.5 to 0.9 tall, each with a crown of
 * its own (setbacks with a mast, a copper spire with dormers, a slab with its water tank, a glass
 * wedge, a silver crown of arches with a needle, a gilt pyramid) over a podium with a lit lobby.
 * Red lamps blink on the tops. For a face's far edge.
 */
export function nycTowers({ length = 1.0, n = 3, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const R = rng(s * 41 + 7);
  const len = Math.max(0.2, Number(length) || 1);
  const count = Math.max(1, Math.min(Math.round(n) || 3, Math.floor(len / 0.16)));
  const crowns = dealt(R, CROWNS);
  const skins = dealt(R, SKINS);
  const weights = Array.from({ length: count }, () => 0.8 + R() * 0.5);
  const sum = weights.reduce((a, b) => a + b, 0);
  const gap = 0.03;
  let x = -len / 2;
  const beacons = [];
  let lastH = 0;
  for (let i = 0; i < count; i++) {
    const slot = (len * weights[i]) / sum;
    const w = mm(Math.min(0.22, Math.max(0.11, (slot - gap) * (0.66 + R() * 0.2))));
    const d = mm(Math.min(0.2, Math.max(0.12, w * (0.8 + R() * 0.3))));
    let h = mm(0.5 + R() * 0.42);
    if (Math.abs(h - lastH) < 0.12) h = mm(h > 0.72 ? h - 0.2 : h + 0.2);
    lastH = h;
    const cx = mm(x + slot / 2 + (R() - 0.5) * Math.max(0, slot - w - gap));
    const cz = mm((R() - 0.5) * 0.04);
    const t = towerParts(crowns[i % crowns.length], w, d, h, skins[i % skins.length], rng(s * 13 + i));
    g.add(group(cx, 0, cz, ...t.parts));
    if (t.beacon) {
      const b = live(ball(0.005, glow('#ff4a3a', '#ff2a1a', 1.2), cx + t.beacon[0], t.beacon[1], cz + t.beacon[2], FLAT, 5, 4));
      g.add(b);
      beacons.push(b);
    }
    x += slot;
  }
  g.userData.tick = (env, ph = 0) => {
    beacons.forEach((b, i) => {
      b.scale.setScalar(wrap(env.t * 0.8 + i * 0.37 + ph, 1) < 0.3 ? 1.3 : 0.45);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- New Yorkers

/**
 * A figure that can move: g (placed by its owner) holds `body` (bobs), the `upper` fused torso and
 * head with whatever it carries, two legs hung from the hips and two arms from the shoulders, all
 * facing +z with the feet on the origin. Returns { g, body, upper, legs, arms }.
 */
function rig({ coat = N.blue, trousers = '#2f3550', skin = SKIN[0], hair = '#3a2a22', hat = null, cap = null, shoes = '#26252e', sleeve = null, k = 1, extras = [], holdL = [], holdR = [], key = '', bare = false }) {
  const q = (v) => mm(v * k);
  const g = group();
  const body = live(group());
  g.add(body);
  const upper = fuse(`nycRigU|${key}|${coat}|${skin}|${hair}|${hat}|${cap}|${k}`, () => [...folkParts({ coat, skin, hair, hat, cap, k, arms: false, legs: false }), ...extras]);
  body.add(upper);
  const legs = [-1, 1].map((s) => {
    const leg = live(group(s * q(0.008), q(0.052), 0));
    leg.add(fuse(`nycRigLeg|${trousers}|${shoes}|${k}|${bare}`, () => [
      box(q(0.011), q(0.05), q(0.012), trousers, 0, -q(0.025), 0),
      ...(bare ? [box(q(0.0095), q(0.026), q(0.0105), skin, 0, -q(0.036), 0)] : []),
      box(q(0.012), q(0.006), q(0.018), shoes, 0, -q(0.049), q(0.003), FLAT),
    ]));
    body.add(leg);
    return leg;
  });
  const arms = [-1, 1].map((s) => {
    const arm = live(group(s * q(0.024), q(0.106), 0));
    arm.rotation.order = 'XYZ';
    arm.add(fuse(`nycRigArm|${key}|${sleeve || coat}|${skin}|${k}|${s}`, () => armParts(sleeve || coat, skin, k, s < 0 ? holdL : holdR)));
    body.add(arm);
    return arm;
  });
  return { g, body, upper, legs, arms, k };
}

/** A walking step for a rig at phase f; `amp` how far the limbs swing. */
function stride(R0, f, amp = 0.55, bob = 0.003) {
  const sw = Math.sin(f);
  R0.legs[0].rotation.x = sw * amp;
  R0.legs[1].rotation.x = -sw * amp;
  R0.arms[0].rotation.x = -sw * amp * 0.8;
  R0.arms[1].rotation.x = sw * amp * 0.8;
  R0.body.position.y = Math.abs(Math.cos(f)) * bob * R0.k;
}

const DOGS = [
  ['poodle', '#fffaf0', '#f0e2d8', 0.05, 0.026, 0.012],
  ['dachshund', '#9a4a2a', '#6a2e1a', 0.066, 0.012, 0.011],
  ['lab', '#e8b860', '#c99a48', 0.064, 0.026, 0.014],
  ['dalmatian', '#ffffff', '#26252e', 0.064, 0.028, 0.013],
  ['husky', '#9aa3ad', '#fffaf0', 0.062, 0.026, 0.014],
  ['pug', '#e8c898', '#3a3038', 0.044, 0.016, 0.013],
];

/** A dog facing +z standing on its origin: `len` long, legs `legH`, body radius `r`; breed quirks. */
function dogParts([breed, coat, accent, len, legH, r]) {
  const y = legH + r;
  const p = [
    P(G.sph(1, 7, 5), coat, 0, y, 0, { s: [r, r, len / 2] }),
    ball(mm(r * 0.95), breed === 'pug' ? accent : coat, 0, mm(y + r * 0.9), mm(len / 2 + r * 0.2), null, 6, 5),
    box(mm(r * 0.7), mm(r * 0.55), mm(r * (breed === 'pug' ? 0.4 : 0.9)), breed === 'husky' ? accent : breed === 'pug' ? accent : coat, 0, mm(y + r * 0.65), mm(len / 2 + r * 0.95), FLAT),
    box(0.003, 0.003, 0.003, '#1d1a26', 0, mm(y + r * 0.82), mm(len / 2 + r * (breed === 'pug' ? 0.65 : 1.4)), FLAT),
    box(mm(r * 1.5), mm(r * 0.35), mm(r * 0.35), N.red, 0, mm(y + r * 0.55), mm(len / 2 - r * 0.25), FLAT),
  ];
  for (const s of [-1, 1]) {
    const ear = breed === 'husky' ? P(G.cone(r * 0.32, r * 0.7, 3), coat, mm(s * r * 0.5), mm(y + r * 1.75), mm(len / 2 + r * 0.1), FLAT) : box(mm(r * 0.35), mm(r * 0.8), mm(r * 0.5), accent === '#26252e' || breed === 'pug' ? accent : tone(coat, -0.12), mm(s * r * 0.85), mm(y + r * 0.95), mm(len / 2 + r * 0.1), { r: [0, 0, s * 0.3], noCast: true });
    p.push(ear);
    for (const z of [len * 0.3, -len * 0.3]) p.push(box(mm(r * 0.45), mm(legH + r * 0.4), mm(r * 0.45), coat, mm(s * r * 0.5), mm((legH + r * 0.4) / 2), mm(z), FLAT));
  }
  if (breed === 'husky') p.push(P(G.tor(r * 0.5, r * 0.22, 3, 7, Math.PI * 1.4), coat, 0, mm(y + r * 0.9), mm(-len / 2), { r: [0, RIGHT, 0], noCast: true }));
  else p.push(box(mm(r * 0.3), mm(r * 0.3), mm(r * 1.4), breed === 'poodle' ? coat : tone(coat, -0.08), 0, mm(y + r * 0.7), mm(-len / 2 - r * 0.4), { r: [0.8, 0, 0], noCast: true }));
  if (breed === 'poodle') {
    p.push(ball(mm(r * 0.7), accent, 0, mm(y + r * 1.9), mm(len / 2 + r * 0.1), FLAT, 6, 4), ball(mm(r * 0.45), accent, 0, mm(y + r * 1.25), mm(-len / 2 - r * 0.95), FLAT, 5, 3));
    for (const s of [-1, 1]) for (const z of [len * 0.3, -len * 0.3]) p.push(ball(mm(r * 0.36), accent, mm(s * r * 0.5), mm(r * 0.35), mm(z), FLAT, 5, 3));
  }
  if (breed === 'dalmatian') for (const [sx, sy, sz] of [[0.6, 0.5, 0.2], [-0.7, 0.3, -0.3], [0.2, 0.9, -0.5], [-0.4, 0.8, 0.5], [0.8, -0.1, -0.6]]) p.push(ball(mm(r * 0.22), accent, mm(sx * r), mm(y + sy * r), mm(sz * len * 0.5), FLAT, 4, 3));
  return p;
}

const FOLK_KINDS = ['dogwalker', 'jogger', 'courier', 'suit', 'skater', 'busker', 'tourist'];
const HAIRS = ['#3a2a22', '#26252e', '#d9a05a', '#8a4a2a', '#e8e0d0', '#c9602a'];

/** A bicycle facing +z on y = 0, front wheel at +z, as parts; wheels separate when `wheels` false. */
function bikeParts(frame, wheels = true) {
  const r = 0.022;
  const p = [
    P(bar([[0, r, -0.036], [0, 0.024, 0], [0, 0.066, -0.01], [0, r, -0.036]], 0.0016, { sides: 3 }), frame),
    P(bar([[0, 0.024, 0], [0, 0.064, 0.03], [0, 0.066, -0.01]], 0.0016, { sides: 3 }), frame),
    bar1([[0, 0.07, 0.032], [0, r, 0.04]], 0.0016, frame),
    box(0.03, 0.0025, 0.0025, N.iron, 0, 0.074, 0.032, FLAT),
    box(0.009, 0.004, 0.016, N.black, 0, 0.07, -0.012, FLAT),
    box(0.003, 0.003, 0.016, N.iron, 0.004, 0.024, 0, FLAT),
  ];
  if (wheels) for (const z of [-0.036, 0.04]) p.push(...wheelOf(z));
  return p;
}
const wheelOf = (z) => [P(G.tor(0.02, 0.0026, 4, 12), N.black, 0, 0.022, z, { r: [0, RIGHT, 0] }), box(0.0015, 0.036, 0.0015, '#c8ccd6', 0, 0.022, z, FLAT), box(0.0015, 0.0015, 0.036, '#c8ccd6', 0, 0.022, z, FLAT)];

/** An open case or a hat on the pavement with coins in it. */
const tipsParts = (x, z, lining = '#b8232c') => [
  box(0.05, 0.004, 0.022, N.black, x, 0.002, z), box(0.046, 0.002, 0.018, lining, x, 0.0045, z, FLAT),
  box(0.05, 0.022, 0.003, N.black, x, 0.011, z - 0.012, { r: [-0.4, 0, 0] }),
  ...[[-0.01, 0.003], [0.004, -0.004], [0.012, 0.005]].map(([dx, dz]) => cyl(0.003, 0.003, 0.0012, 6, N.gold, x + dx, 0.0062, z + dz, FLAT)),
  box(0.012, 0.0012, 0.007, '#7fc08a', x - 0.004, 0.0062, z + 0.002, { r: [0, 0.4, 0], noCast: true }),
];

/** One New Yorker of a kind; returns { g, tick(env, ph, moving) }. */
function oneFolk(kind, i, s, moving) {
  const Q = rng(s * 23 + i * 7 + FOLK_KINDS.indexOf(kind));
  const skin = SKIN[(s + i) % 3];
  const hair = HAIRS[(s * 3 + i) % HAIRS.length];
  const coat = BRIGHT[(s * 5 + i * 3) % BRIGHT.length];
  const g = group();
  const ticks = [];
  const tick = (env, ph, d) => ticks.forEach((t) => t(env, ph, d));
  if (kind === 'dogwalker') {
    const R0 = rig({ coat, skin, hair, cap: Q() < 0.5 ? N.navy : null, key: 'walker' });
    g.add(R0.g);
    const pack = live(group(0.024, 0, 0.03));
    g.add(pack);
    const spots = [[-0.07, 0.11], [-0.03, 0.15], [0.015, 0.17], [0.06, 0.14], [0.09, 0.09], [-0.09, 0.06]];
    const dogs = [0, 1].map((half) => {
      const set = fuse(`nycDogs|${half}`, () => DOGS.flatMap((breed, j) => {
        if (j % 2 !== half) return [];
        return dogParts(breed).map((m) => {
          const a = Math.atan2(spots[j][0], spots[j][1]) * 0.6;
          m.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          m.rotation.y += a;
          m.position.x += spots[j][0];
          m.position.z += spots[j][1];
          return m;
        });
      }));
      pack.add(set);
      return set;
    });
    pack.add(fuse('nycLeads', () => DOGS.map((breed, j) => {
      const [x, z] = spots[j];
      const a = Math.atan2(x, z) * 0.6;
      const len = breed[3];
      const cy = breed[4] + breed[5] * 1.55;
      return bar1([[0, 0.07, 0], [x + Math.sin(a) * len * 0.42, cy, z + Math.cos(a) * len * 0.42]], 0.0009, ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9'][j], FLAT);
    })));
    R0.arms[1].rotation.x = -0.9;
    ticks.push((env, ph, d) => {
      if (d >= 0) {
        stride(R0, d * 60, 0.45);
        R0.arms[1].rotation.x = -0.9;
        pack.rotation.y = Math.sin(env.t * 1.3 + ph) * 0.1;
      } else {
        // Waiting on the corner: the pack mills about, the arm is tugged this way and that.
        pack.rotation.y = Math.sin(env.t * 0.7 + ph) * 0.28;
        R0.arms[1].rotation.set(-0.9 + Math.sin(env.t * 2.1 + ph) * 0.15, 0, Math.sin(env.t * 0.7 + ph) * 0.2);
        R0.g.rotation.y = Math.sin(env.t * 0.7 + ph) * 0.15;
      }
      dogs.forEach((set, j) => {
        set.position.y = Math.abs(Math.sin(env.t * (d >= 0 ? 12 : 4) + j * 1.6 + ph)) * 0.003;
      });
    });
  } else if (kind === 'jogger') {
    const top = pick(Q, [N.pink, N.yellow, '#2fb8a8', N.orange]);
    const R0 = rig({ coat: top, trousers: '#26252e', skin, hair, bare: true, shoes: N.white, key: 'jogger', extras: [box(0.044, 0.006, 0.044, pick(Q, [N.blue, N.red, N.white]), 0, 0.142, 0, { s: [1, 1, 1], noCast: true })] });
    g.add(R0.g);
    ticks.push((env, ph, d) => {
      // Running, or running on the spot while the light is red.
      const f = d >= 0 ? d * 45 : env.t * 9 + ph;
      const sw = Math.sin(f);
      R0.legs[0].rotation.x = d >= 0 ? sw * 0.8 : Math.max(0, sw) * -1.1;
      R0.legs[1].rotation.x = d >= 0 ? -sw * 0.8 : Math.max(0, -sw) * -1.1;
      for (const [j, a] of R0.arms.entries()) a.rotation.set(-1.2 + (j ? -sw : sw) * 0.5, 0, 0);
      R0.body.position.y = Math.abs(Math.sin(f)) * 0.008;
      R0.body.rotation.x = d >= 0 ? 0.15 : 0;
    });
  } else if (kind === 'courier') {
    const bag = pick(Q, [N.green, N.orange, '#2fb8a8', N.red]);
    const frame = pick(Q, [N.black, '#d9262c', '#2f6fd0']);
    const bike = group();
    bike.scale.setScalar(1.2);
    g.add(bike);
    bike.add(fuse(`nycBike|${frame}`, () => bikeParts(frame, false)));
    const wheels = [-0.036, 0.04].map((z) => {
      const wl = live(group(0, 0.022, z));
      wl.add(fuse('nycWheel', () => wheelOf(0).map((m) => {
        m.position.y -= 0.022;
        return m;
      })));
      bike.add(wl);
      return wl;
    });
    const R0 = rig({ coat: '#3a3a48', trousers: '#2f3550', skin, hair: null, cap: bag, key: 'courier', extras: [box(0.04, 0.04, 0.03, bag, 0, 0.1, -0.036), box(0.042, 0.004, 0.032, tone(bag, -0.12), 0, 0.121, -0.036, FLAT)] });
    g.add(R0.g);
    if (moving) {
      // In the saddle, leaning over the bars, pedalling; the frame pivots at the hip.
      const hip = [0.086, -0.0144];
      const lean = 0.35;
      R0.g.position.set(0, hip[0], hip[1]);
      R0.body.position.y = -0.052;
      R0.g.rotation.x = lean;
      R0.arms.forEach((a, j) => a.rotation.set(-0.27, 0, (j ? 1 : -1) * 0.12));
      ticks.push((env, ph, d) => {
        const crank = d * 30;
        wheels.forEach((w) => {
          w.rotation.x = d / 0.026;
        });
        R0.legs.forEach((leg, j) => {
          const a = crank + j * Math.PI;
          const dy = 0.0288 + Math.cos(a) * 0.011 - hip[0];
          const dz = Math.sin(a) * 0.011 - hip[1];
          leg.rotation.x = -Math.atan2(dz, -dy) - lean;
          leg.scale.y = Math.hypot(dy, dz) / 0.052;
        });
        g.rotation.z = Math.sin(crank) * 0.03;
      });
    } else {
      // Off the bike on its stand, reading the next address off the phone.
      bike.rotation.z = 0.1;
      bike.add(bar1([[0.002, 0.022, -0.004], [0.012, 0.0, -0.01]], 0.0012, N.iron, FLAT));
      R0.g.position.set(-0.05, 0, 0.004);
      R0.g.rotation.y = 0.3;
      const phone = live(box(0.008, 0.012, 0.002, glow('#bfe6ff', '#7fc8ff', 0.9), 0, 0, 0, FLAT));
      R0.arms[0].add(phone);
      phone.position.set(0, -0.05, 0.004);
      phone.rotation.x = 1.4;
      R0.arms[1].rotation.set(-0.2, 0, 0.45);
      ticks.push((env, ph) => {
        R0.arms[0].rotation.set(-1.25 + Math.sin(env.t * 0.9 + ph) * 0.05, 0.3, 0);
        R0.upper.rotation.y = Math.sin(env.t * 0.6 + ph) * 0.2;
        R0.body.position.y = hump(wrap(env.t * 0.5 + ph, 4), 0, 0.6) * 0.006;
        phone.scale.setScalar(0.9 + Math.abs(Math.sin(env.t * 2 + ph)) * 0.2);
      });
    }
  } else if (kind === 'suit') {
    const suit = pick(Q, ['#3a4660', '#2a2a36', '#5a5a6a', '#3a3040']);
    const tie = pick(Q, [N.red, N.blue, N.yellow, N.pink]);
    const R0 = rig({
      coat: suit, trousers: suit, skin, hair, key: 'suit',
      extras: [box(0.012, 0.03, 0.004, N.white, 0, 0.1, 0.017, FLAT), box(0.005, 0.026, 0.003, tie, 0, 0.097, 0.0195, FLAT)],
      holdL: [box(0.034, 0.024, 0.008, '#5a3424', 0, -0.058, 0), box(0.012, 0.004, 0.004, '#3a2416', 0, -0.044, 0, FLAT)],
    });
    g.add(R0.g);
    const cup = live(group(0, -0.052, 0.004));
    cup.add(fuse('nycCup', () => [cyl(0.0055, 0.0045, 0.014, 6, N.white, 0, 0.004, 0), cyl(0.0058, 0.0058, 0.003, 6, '#8a5a3c', 0, 0.0115, 0, FLAT), cyl(0.0057, 0.0057, 0.004, 6, '#c9925e', 0, 0.002, 0, FLAT)]));
    R0.arms[1].add(cup);
    ticks.push((env, ph, d) => {
      if (d >= 0) {
        stride(R0, d * 55, 0.5);
        R0.arms[1].rotation.x = -0.5;
        cup.rotation.x = 0.5;
        return;
      }
      // A sip of coffee, a look at the time, and then the arm goes up: taxi!
      const c = wrap(env.t + ph * 3, 8);
      R0.arms[1].rotation.set(-0.5 - hump(c, 0.5, 2.5) * 1.6, 0, hump(c, 0.5, 2.5) * 0.3);
      cup.rotation.set(0.5 + hump(c, 0.5, 2.5) * 1.6 - hump(c, 1.2, 2) * 0.6, 0, 0);
      const hail = hump(c, 3.5, 7.5);
      R0.arms[0].rotation.set(-hail * 0.4, 0, -Math.min(1, hail * 2) * 2.6);
      R0.body.position.y = hail > 0.5 ? Math.abs(Math.sin(env.t * 8)) * 0.004 : 0;
      R0.g.rotation.y = -hail * 0.5;
    });
  } else if (kind === 'skater') {
    const hood = pick(Q, [N.red, '#2fb8a8', N.yellow, '#7a5cc9']);
    const board = live(group());
    board.add(fuse(`nycBoard|${hood}`, () => [
      box(0.016, 0.003, 0.05, '#c9925e', 0, 0.009, 0), box(0.0162, 0.0008, 0.05, hood, 0, 0.0105, 0, FLAT),
      box(0.016, 0.003, 0.012, '#c9925e', 0, 0.011, 0.03, { r: [-0.4, 0, 0] }), box(0.016, 0.003, 0.012, '#c9925e', 0, 0.011, -0.03, { r: [0.4, 0, 0] }),
      ...[0.017, -0.017].flatMap((z) => [box(0.016, 0.003, 0.004, '#c8ccd6', 0, 0.006, z, FLAT), ...[-1, 1].map((sx) => cyl(0.0035, 0.0035, 0.004, 6, N.white, sx * 0.009, 0.0035, z, { r: [0, 0, RIGHT], noCast: true }))]),
    ]));
    g.add(board);
    const R0 = rig({ coat: hood, trousers: '#5a6a8a', skin, hair, cap: N.black, key: 'skater', shoes: N.white });
    R0.g.rotation.y = RIGHT;
    R0.g.position.y = 0.011;
    R0.arms[0].rotation.z = -0.9;
    R0.arms[1].rotation.z = 0.9;
    g.add(R0.g);
    ticks.push((env, ph, d) => {
      const t0 = d >= 0 ? d * 8 : env.t + ph;
      if (d < 0) {
        const c = wrap(env.t * 0.5 + ph, 2);
        const z = (c < 1 ? smooth(c) : 1 - smooth(c - 1)) * 0.12 - 0.06;
        board.position.z = z;
        R0.g.position.z = z;
      }
      // An ollie with a kickflip every few seconds; the rider tucks clear of the turning board.
      const c = wrap(t0 * 0.45, 3);
      const air = hump(c, 0, 0.7);
      board.position.y = air * 0.04;
      board.rotation.z = smooth(c / 0.7) * TAU * (c < 0.7 ? 1 : 0);
      R0.g.position.y = 0.011 + air * 0.056;
      R0.legs.forEach((leg) => {
        leg.rotation.x = -air * 0.5;
      });
      R0.body.rotation.z = Math.sin(t0 * 1.3) * 0.05;
    });
  } else if (kind === 'busker') {
    const what = ['sax', 'drums', 'violin'][(s + i) % 3];
    g.add(...tipsParts(0.0, 0.07, ['#b8232c', '#2f6fd0', '#2fb85a'][(s + i) % 3]));
    if (what === 'drums') {
      // On a milk crate, three buckets upturned in front, sticks going.
      g.add(box(0.034, 0.03, 0.03, '#2f6fd0', 0, 0.015, -0.01), box(0.036, 0.004, 0.032, '#1f4fa0', 0, 0.031, -0.01, FLAT));
      for (const [bx, bz, c] of [[-0.024, 0.03, N.orange], [0.006, 0.036, N.white], [0.032, 0.026, '#ffcb47']]) g.add(cyl(0.011, 0.013, 0.03, 9, c, bx, 0.015, bz), cyl(0.0115, 0.0115, 0.002, 9, tone(c, -0.12), bx, 0.031, bz, FLAT));
      const R0 = rig({ coat, skin, hair, cap: Q() < 0.5 ? N.red : null, key: 'drummer', holdL: [box(0.0018, 0.0018, 0.04, '#e8c98a', 0, -0.05, 0.016, FLAT)], holdR: [box(0.0018, 0.0018, 0.04, '#e8c98a', 0, -0.05, 0.016, FLAT)] });
      R0.body.position.set(0, 0.033 - 0.052, -0.012);
      R0.legs.forEach((leg) => {
        leg.rotation.x = -1.4;
      });
      g.add(R0.g);
      ticks.push((env, ph) => {
        const f = env.t * 11 + ph;
        R0.arms[0].rotation.set(-0.7 + Math.max(0, Math.sin(f)) * 0.5, 0.25, 0);
        R0.arms[1].rotation.set(-0.7 + Math.max(0, Math.sin(f + 2.2)) * 0.5, -0.25, 0);
        R0.upper.rotation.z = Math.sin(env.t * 2.7 + ph) * 0.06;
      });
    } else {
      const extras = what === 'sax'
        ? saxParts(1).map((m) => {
          m.position.add(new THREE.Vector3(0.004, 0.128, 0.02));
          m.rotation.y = -0.4;
          return m;
        })
        : [P(G.sph(1, 7, 4), '#a8541e', -0.016, 0.112, 0.02, { s: [0.009, 0.004, 0.016], r: [0.2, 0.5, 0.3] }), box(0.003, 0.003, 0.03, '#26252e', -0.008, 0.118, 0.04, { r: [0.2, 0.5, 0], noCast: true })];
      const R0 = rig({ coat: what === 'sax' ? '#5a3f7a' : '#26252e', skin, hair, hat: what === 'sax' ? '#26252e' : null, key: `busk${what}`, extras, holdR: what === 'violin' ? [box(0.0015, 0.0015, 0.06, '#e8d8b8', 0, -0.05, 0.022, FLAT)] : [] });
      g.add(R0.g);
      R0.arms[0].rotation.set(-1.3, 0.6, 0);
      R0.arms[1].rotation.set(-1.1, -0.3, 0);
      ticks.push((env, ph) => {
        const f = env.t * 2.2 + ph;
        R0.body.rotation.set(Math.sin(f) * 0.06 - 0.04, Math.sin(f * 0.5) * 0.2, Math.sin(f * 0.7) * 0.05);
        if (what === 'violin') R0.arms[1].rotation.set(-1.1, -0.3 + Math.sin(env.t * 3 + ph) * 0.4, 0);
        R0.legs[0].rotation.x = Math.max(0, Math.sin(f * 2)) * -0.2;
      });
    }
  } else {
    // A tourist: flowered shirt, a sun hat, a backpack, the camera up at everything.
    const shirt = pick(Q, ['#ff8fb0', '#2fb8a8', '#ffcb47', '#7ed65a']);
    const flowers = [];
    for (let j = 0; j < 7; j++) {
      const a = j * 1.9;
      flowers.push(box(0.006, 0.006, 0.002, j % 2 ? N.white : N.red, mm(Math.sin(a) * 0.016), mm(0.07 + (j % 4) * 0.012), mm(Math.cos(a) * 0.016 + 0.004), { r: [0, a, 0.6], noCast: true }));
    }
    const R0 = rig({
      coat: shirt, trousers: '#e8d8b0', skin, hair, hat: '#f0e0b0', key: `tourist|${shirt}`, bare: true,
      extras: [...flowers, box(0.03, 0.036, 0.016, '#2f6fd0', 0, 0.09, -0.026), box(0.022, 0.016, 0.014, '#26252e', 0, 0.128, 0.03), cyl(0.006, 0.006, 0.01, 7, '#3a3a48', 0, 0.128, 0.04, { r: [RIGHT, 0, 0], noCast: true })],
    });
    g.add(R0.g);
    R0.arms.forEach((a, j) => a.rotation.set(-1.5, j ? -0.5 : 0.5, 0));
    const flash = ghost(live(box(0.012, 0.008, 0.004, glow('#ffffff', '#ffffff', 1.6), 0.007, 0.137, 0.032, FLAT)));
    g.add(flash);
    ticks.push((env, ph, d) => {
      const c = wrap(env.t * 0.8 + ph, 3);
      flash.visible = c > 1.6 && c < 1.75;
      if (d >= 0) {
        stride(R0, d * 50, 0.35);
        R0.arms.forEach((a, j) => a.rotation.set(-1.5, j ? -0.5 : 0.5, 0));
      } else {
        R0.g.rotation.y = Math.sin(env.t * 0.4 + ph) * 0.6;
        R0.body.rotation.x = -0.15 - hump(c, 0.5, 2.5) * 0.15;
      }
      flash.rotation.y = R0.g.rotation.y;
      flash.position.set(Math.sin(R0.g.rotation.y) * 0.04, 0.137, Math.cos(R0.g.rotation.y) * 0.04);
    });
  }
  return { g, tick };
}

const FOLK_SPEED = { dogwalker: 0.05, jogger: 0.13, courier: 0.17, suit: 0.08, skater: 0.12, busker: 0, tourist: 0.04 };

/**
 * New Yorkers, `n` of a `kind`, side by side along X, facing +z: dogwalker (six dogs of six
 * breeds on six leads), jogger (running on the spot at the lights), courier (on a bike with a
 * great square bag, one foot down, reading the phone), suit (coffee, briefcase, and an arm up for
 * a cab), skater (rolling to and fro, a kickflip now and then), busker (saxophone, drums on
 * buckets or a violin, by seed; tips in the case), tourist (camera up, flash). With a `path` they
 * go along it (all but the busker), nose toward +X.
 */
export function nycFolk({ kind = 'suit', n = 1, seed = 1, path = null } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const what = FOLK_KINDS.includes(kind) ? kind : 'suit';
  const count = Math.max(1, Math.min(5, Math.round(n) || 1));
  const way = FOLK_SPEED[what] ? route(path, FOLK_SPEED[what], 1.2) : null;
  if (way) span(g, way.corners);
  const gapX = what === 'dogwalker' ? 0.26 : what === 'busker' ? 0.14 : 0.1;
  const folk = [];
  for (let i = 0; i < count; i++) {
    const f = oneFolk(what, i, s, !!way);
    const holder = live(group());
    holder.add(f.g);
    if (way) f.g.rotation.y = RIGHT;
    else holder.position.set(mm((i - (count - 1) / 2) * gapX), 0, mm((i % 2) * 0.02));
    g.add(holder);
    folk.push({ f, holder, lag: i * (what === 'jogger' ? 0.9 : 1.6) });
  }
  const spot = { x: 0, z: 0, turn: 0 };
  g.userData.tick = (env, ph = 0) => {
    folk.forEach(({ f, holder, lag }, i) => {
      if (way) {
        const t = env.t + s * 3.1 - lag;
        way.at(t, spot);
        holder.position.set(spot.x, 0, spot.z);
        holder.rotation.y = spot.turn;
        f.tick(env, ph + i, t * FOLK_SPEED[what]);
      } else {
        f.tick(env, ph + i * 1.7, -1);
      }
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- street carts

/** A striped parasol of `n` wedges, its rim radius r, on y = 0 at its rim. */
function parasolParts(r, h, c1, c2, n = 8) {
  const p = [];
  for (let i = 0; i < n; i++) p.push(P(G.cyl(0.002, r, h, 2, TAU / n), i % 2 ? c2 : c1, 0, h / 2, 0, { r: [0, (i * TAU) / n, 0] }));
  p.push(ball(0.004, c1, 0, h + 0.002, 0, FLAT));
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + TAU / n / 2;
    p.push(box(0.008, 0.006, 0.002, i % 2 ? c1 : c2, mm(Math.sin(a) * r * 0.93), -0.002, mm(Math.cos(a) * r * 0.93), { r: [0, a, 0], noCast: true }));
  }
  return p;
}

const CART = {
  hotdog: [N.blue, N.yellow, '#d8dde6', N.blue],
  pretzel: [N.red, N.white, '#d8dde6', N.red],
  halal: [N.red, N.yellow, '#d8dde6', '#2fb85a'],
  icecream: [N.pink, N.white, N.white, N.pink],
  coffee: ['#2fb8a8', N.cream, '#d8dde6', '#8a5a3c'],
};

/**
 * A street cart with its seller under a striped parasol, about 0.14 long and 0.2 tall: `kind`
 * hotdog (steaming bins, mustard and ketchup), pretzel (a glass case of them, more on pegs), halal
 * (a smoking griddle, rice and chicken, foil trays), icecream (a freezer with a giant cone on a
 * pole), coffee (urns, cups, a tray of doughnuts). The seller works; by seed a customer waits.
 */
export function nycCart({ kind = 'hotdog', seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const what = CART[kind] ? kind : 'hotdog';
  const [c1, c2, steel, band] = CART[what];
  const cart = group();
  cart.scale.setScalar(1.35);
  cart.position.z = 0.012;
  g.add(cart);
  const add = (...m) => cart.add(...m);
  const ticks = [];
  // The cart: a steel box on two wheels and a leg, a coloured band, a counter, a push bar.
  add(box(0.1, 0.044, 0.052, steel, 0, 0.044, 0));
  add(box(0.102, 0.012, 0.054, band, 0, 0.034, 0, FLAT), box(0.104, 0.004, 0.056, tone(steel, -0.1), 0, 0.068, 0, FLAT));
  add(box(0.1, 0.003, 0.002, tone(steel, -0.18), 0, 0.052, 0.0262, FLAT), box(0.1, 0.003, 0.002, tone(steel, -0.18), 0, 0.022, 0.0262, FLAT));
  for (const sz of [-1, 1]) add(...wheelParts(0.014, 0.008, steel, -0.034, sz * 0.03));
  add(box(0.006, 0.022, 0.006, N.iron, 0.04, 0.011, 0, FLAT), box(0.012, 0.003, 0.012, N.iron, 0.04, 0.0015, 0, FLAT));
  add(bar1([[0.05, 0.06, -0.02], [0.068, 0.07, -0.02], [0.068, 0.07, 0.02], [0.05, 0.06, 0.02]], 0.002, N.iron, FLAT));
  // The parasol on its pole at the back corner.
  add(cyl(0.002, 0.002, 0.13, 4, N.iron, -0.03, 0.135, -0.02, FLAT));
  add(group(-0.03, 0.19, -0.02, ...parasolParts(0.075, 0.026, c1, c2)));
  // What is sold.
  const steam = [];
  const puffAt = (x, y, z, sc = 1) => {
    for (let i = 0; i < 2; i++) {
      const m = ghost(live(P(G.ico(0.009 * sc, 0), puff(), x, y, z, FLAT)));
      m.receiveShadow = false;
      add(m);
      steam.push([m, x, y, z, i, sc]);
    }
  };
  if (what === 'hotdog') {
    for (const [x, lid] of [[-0.028, steel], [0.004, steel]]) add(cyl(0.012, 0.012, 0.006, 8, lid, x, 0.069, 0.002), ball(0.003, N.iron, x, 0.074, 0.002, FLAT));
    add(box(0.028, 0.004, 0.022, N.iron, 0.034, 0.068, 0.004, FLAT));
    for (const dz of [-0.006, 0.006]) add(P(G.cyl(0.004, 0.004, 0.022, 6), '#e0a85a', 0.034, 0.072, 0.004 + dz, { r: [0, 0, RIGHT] }), P(G.cyl(0.0024, 0.0024, 0.026, 5), '#c8402c', 0.034, 0.075, 0.004 + dz, { r: [0, 0, RIGHT], noCast: true }));
    add(cyl(0.0035, 0.004, 0.018, 6, N.red, 0.046, 0.079, 0.02), cyl(0.0035, 0.004, 0.018, 6, N.yellow, 0.038, 0.079, 0.02), P(G.cone(0.002, 0.006, 4), N.red, 0.046, 0.091, 0.02, FLAT), P(G.cone(0.002, 0.006, 4), N.yellow, 0.038, 0.091, 0.02, FLAT));
    for (let i = 0; i < 4; i++) add(cyl(0.004, 0.004, 0.012, 6, [N.red, N.green, N.orange, N.blue][i], -0.044 + i * 0.009, 0.006, 0.034, FLAT));
    puffAt(-0.028, 0.08, 0.002);
  } else if (what === 'pretzel') {
    add(box(0.06, 0.04, 0.036, mat('#e8f6fb', { transparent: true, opacity: 0.35, depthWrite: false }), 0.004, 0.09, 0), box(0.064, 0.004, 0.04, N.red, 0.004, 0.112, 0, FLAT));
    for (const [x, y, r] of [[-0.012, 0.078, 0.2], [0.012, 0.078, -0.3], [0, 0.094, 0.1], [0.022, 0.094, 0.5]]) add(P(G.tor(0.0075, 0.0028, 4, 9), '#a8541e', x, y, 0, { r: [0, 0, r] }), box(0.014, 0.003, 0.003, '#a8541e', x, y - 0.002, 0, { r: [0, 0, r + 0.6], noCast: true }), ball(0.001, N.white, x + 0.003, y + 0.006, 0.003, FLAT, 3, 2));
    add(box(0.003, 0.03, 0.003, N.iron, 0.046, 0.085, 0.02, FLAT));
    add(P(G.tor(0.007, 0.0026, 4, 9), '#a8541e', 0.052, 0.09, 0.02, { r: [0, RIGHT, 0] }), P(G.tor(0.007, 0.0026, 4, 9), '#a8541e', 0.052, 0.076, 0.02, { r: [0, RIGHT, 0.4] }));
  } else if (what === 'halal') {
    add(box(0.07, 0.004, 0.04, '#3a3440', 0.008, 0.068, 0, FLAT));
    add(P(G.dome(0.014, 7, 3), '#ffcb47', -0.008, 0.07, 0.004, { s: [1, 0.6, 1] }), P(G.ico(0.012, 0), '#b8742a', 0.02, 0.074, -0.002, FLAT), P(G.ico(0.008, 0), '#c98a3a', 0.03, 0.073, 0.01, FLAT));
    for (let i = 0; i < 3; i++) add(box(0.018, 0.004, 0.014, '#dfe3ea', 0.03, 0.072 + i * 0.004, 0.024, FLAT));
    add(cyl(0.0035, 0.004, 0.018, 6, N.white, -0.034, 0.079, 0.016), cyl(0.0035, 0.004, 0.018, 6, N.red, -0.026, 0.079, 0.018));
    puffAt(0.02, 0.08, -0.002, 1.3);
  } else if (what === 'icecream') {
    for (let i = 0; i < 4; i++) {
      const px = -0.036 + i * 0.024;
      add(box(0.018, 0.022, 0.002, [N.yellow, '#8fd3f4', N.pink, '#7ed65a'][i], px, 0.044, 0.0265, FLAT), P(G.cone(0.003, 0.01, 4), '#d99a4a', px, 0.04, 0.0278, { r: [Math.PI, 0, 0], noCast: true }), ball(0.004, [N.pink, N.white, '#7a4a2a', '#ffcb47'][i], px, 0.048, 0.0278, FLAT, 5, 3));
    }
    add(cyl(0.0025, 0.0025, 0.04, 4, N.iron, 0.04, 0.088, 0, FLAT), P(G.cone(0.012, 0.03, 8), '#d99a4a', 0.04, 0.122, 0, { r: [Math.PI, 0, 0] }), ball(0.013, N.pink, 0.04, 0.14, 0, null, 8, 6), ball(0.011, '#9ef0c8', 0.04, 0.158, 0, null, 8, 6), ball(0.004, N.red, 0.04, 0.17, 0, FLAT));
  } else {
    for (const [x, z] of [[-0.03, -0.006], [-0.008, -0.006]]) add(cyl(0.01, 0.01, 0.03, 9, '#c8ccd6', x, 0.081, z), cyl(0.011, 0.011, 0.003, 9, N.iron, x, 0.097, z, FLAT), box(0.003, 0.003, 0.008, N.iron, x, 0.072, z + 0.012, FLAT));
    for (let i = 0; i < 5; i++) add(cyl(0.005, 0.004, 0.006, 6, i % 2 ? N.white : '#e8dcc0', 0.02, 0.069 + i * 0.006, 0.014, FLAT));
    add(box(0.03, 0.003, 0.02, '#dfe3ea', 0.03, 0.068, -0.006, FLAT));
    for (const [dx, c] of [[-0.008, N.pink], [0.002, '#7a4a2a'], [0.012, N.yellow]]) add(P(G.tor(0.004, 0.0022, 4, 8), c, 0.03 + dx, 0.071, -0.006, { r: [RIGHT, 0, 0], noCast: true }));
    puffAt(-0.03, 0.1, -0.006, 0.8);
  }
  // The seller behind the cart, at work.
  const R0 = rig({ coat: what === 'icecream' ? N.white : pick(rng(s), BRIGHT), skin: SKIN[(s + 1) % 3], hair: HAIRS[s % HAIRS.length], cap: what === 'halal' || what === 'hotdog' ? c1 : null, key: `cart${what}`, holdR: what === 'halal' ? [box(0.012, 0.002, 0.016, '#c8ccd6', 0, -0.054, 0.008, FLAT)] : what === 'icecream' ? [P(G.cone(0.005, 0.014, 5), '#d99a4a', 0, -0.06, 0, { r: [Math.PI, 0, 0], noCast: true }), ball(0.0055, N.pink, 0, -0.05, 0, FLAT)] : [] });
  R0.g.position.set(0.0, 0, -0.07);
  g.add(R0.g);
  ticks.push((env, ph) => {
    const f = env.t * (what === 'halal' ? 4 : 1.6) + ph;
    R0.arms[1].rotation.set(-0.9 - Math.max(0, Math.sin(f)) * 0.5, -0.2, 0);
    R0.arms[0].rotation.set(-0.5 + Math.sin(f * 0.5) * 0.1, 0.2, 0);
    R0.body.rotation.y = Math.sin(env.t * 0.6 + ph) * 0.2;
  });
  if (s % 2 === 0) {
    // A customer at the counter, waiting, then served.
    const who = fuse(`nycCartFolk|${s % 3}`, () => folkParts({ coat: BRIGHT[(s * 3 + 2) % BRIGHT.length], skin: SKIN[s % 3], hair: HAIRS[(s + 2) % HAIRS.length] }));
    who.position.set(0.02, 0, 0.1);
    who.rotation.y = Math.PI;
    g.add(who);
    ticks.push((env, ph) => {
      who.position.y = hump(wrap(env.t * 0.6 + ph, 3), 0, 0.5) * 0.008;
    });
  }
  ticks.push((env, ph) => steam.forEach(([m, x, y, z, i, sc]) => {
    const u = wrap(env.t * 0.45 + i / 2 + ph, 1);
    m.position.set(x + u * 0.02, y + u * 0.07, z + Math.sin(u * 5 + i) * 0.006);
    m.scale.setScalar((0.5 + u * 1.2) * (1 - smooth((u - 0.7) / 0.3)) + 0.001);
  }));
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- lights, hydrants

const POLE = '#3a4048';

/**
 * Street lights. kind 0: a yellow traffic signal hung from a curved mast arm reaching 0.2 toward
 * +x, lamps on both faces going red, green, amber; a pigeon on the arm. kind 1: a bishop's-crook
 * lamp, its lantern hung from the curl, a basket of flowers on the post. kind 2: a walk signal on
 * a post (a lit hand, then a walking figure), its push button, and the green wire litter basket.
 */
export function nycLight({ kind = 0 } = {}) {
  const g = group();
  const k = Math.max(0, Math.min(2, Math.round(Number(kind)) || 0));
  const add = (...m) => g.add(...m);
  const base = (h, c = POLE) => {
    add(P(turned([[0, 0], [0.011, 0], [0.011, 0.006], [0.008, 0.01], [0.007, 0.024], [0.0085, 0.028], [0.0045, 0.034], [0, 0.034]], 8), c));
    add(cyl(0.0035, 0.0045, mm(h - 0.03), 8, c, 0, mm(0.03 + (h - 0.03) / 2), 0));
  };
  let tick = null;
  if (k === 0) {
    base(0.26);
    add(ball(0.005, POLE, 0, 0.262, 0, FLAT));
    add(P(bar([[0, 0.24, 0], [0.04, 0.252, 0], [0.12, 0.256, 0], [0.21, 0.252, 0]], 0.0028, { sides: 5, seg: 12 }), POLE));
    add(bar1([[0, 0.205, 0], [0.07, 0.25, 0]], 0.0016, POLE, FLAT));
    add(box(0.003, 0.01, 0.003, POLE, 0.16, 0.248, 0, FLAT));
    const hy = 0.215;
    add(box(0.018, 0.058, 0.016, N.cab, 0.16, hy, 0), box(0.022, 0.062, 0.003, N.cabDark, 0.16, hy, -0.0095, FLAT), box(0.022, 0.062, 0.003, N.cabDark, 0.16, hy, 0.0095, FLAT));
    const tints = [['#ff3a2a', '#5a1a16'], ['#ffb02a', '#5a4416'], ['#3aff7a', '#164a2a']];
    const lamps = [];
    tints.forEach(([on, off], j) => {
      const y = hy + 0.018 - j * 0.018;
      for (const sz of [-1, 1]) {
        add(cyl(0.0058, 0.0058, 0.002, 8, off, 0.16, y, sz * 0.0115, { r: [RIGHT, 0, 0], noCast: true }));
        add(box(0.014, 0.002, 0.008, N.black, 0.16, y + 0.007, sz * 0.015, { r: [sz * 0.3, 0, 0], noCast: true }));
      }
      const lamp = live(group());
      for (const sz of [-1, 1]) lamp.add(P(G.cyl(0.006, 0.006, 0.002, 8), glow(on, on, 1.3), 0.16, y, sz * 0.0122, { r: [RIGHT, 0, 0], noCast: true }));
      add(lamp);
      lamps.push(lamp);
    });
    add(pigeons('light0', [[0.1, 0.257, 0]]));
    tick = (env, ph = 0) => {
      const c = wrap(env.t + ph * 4, 10);
      const which = c < 4.5 ? 0 : c < 8.5 ? 2 : 1;
      lamps.forEach((l, j) => {
        l.visible = j === which;
      });
    };
  } else if (k === 1) {
    const green = '#2f4a3a';
    base(0.22, green);
    for (let i = 0; i < 6; i++) add(box(0.0012, 0.15, 0.0012, tone(green, 0.08), mm(Math.sin(i) * 0.0042), 0.11, mm(Math.cos(i) * 0.0042), FLAT));
    add(P(bar([[0, 0.21, 0], [0, 0.24, 0], [0.006, 0.256, 0], [0.022, 0.264, 0], [0.038, 0.26, 0], [0.046, 0.25, 0], [0.046, 0.242, 0]], 0.0032, { sides: 5, seg: 18 }), green));
    add(P(G.tor(0.008, 0.0016, 3, 8, Math.PI * 1.5), green, 0.012, 0.226, 0, { noCast: true }));
    add(P(turned([[0.002, 0], [0.012, 0.004], [0.014, 0.008], [0.004, 0.014], [0.002, 0.02]], 8), green, 0.046, 0.222, 0));
    add(P(G.sph(0.011, 8, 6), lit(), 0.046, 0.214, 0, FLAT), cyl(0.004, 0.004, 0.006, 6, green, 0.046, 0.202, 0, FLAT));
    add(ball(0.0045, green, 0, 0.27, 0, FLAT));
    // A basket of flowers hung on the post.
    add(box(0.016, 0.002, 0.002, green, 0.008, 0.14, 0, FLAT), P(G.dome(0.014, 8, 3), '#8e5a36', 0.018, 0.118, 0, { r: [Math.PI, 0, 0] }), P(G.ico(0.014, 0), N.leaf, 0.018, 0.124, 0, FLAT));
    for (const [dx, dz, c] of [[-0.008, 0.006, N.pink], [0.008, 0.008, N.yellow], [0.002, -0.009, N.red], [0.012, -0.002, N.violet]]) add(box(0.007, 0.007, 0.007, c, 0.018 + dx, 0.132, dz, { r: [0.5, dx * 60, 0.3], noCast: true }));
    for (const s2 of [-1, 1]) add(bar1([[0.018 + s2 * 0.012, 0.118, 0], [0.018, 0.14, 0]], 0.0008, green, FLAT));
  } else {
    base(0.16);
    add(box(0.022, 0.03, 0.016, N.black, 0, 0.15, 0.01));
    add(box(0.024, 0.004, 0.022, N.black, 0, 0.167, 0.012, FLAT));
    const hand = live(group(0, 0.15, 0.0185));
    hand.add(P(plate([[-0.004, -0.008], [0.004, -0.008], [0.005, 0.0], [0.004, 0.006], [-0.004, 0.006], [-0.006, 0.0]], 0.0012), glow('#ff8a2a', '#ff6a00', 1.2), 0, 0, 0, FLAT));
    for (let j = 0; j < 4; j++) hand.add(box(0.0016, 0.006, 0.0012, glow('#ff8a2a', '#ff6a00', 1.2), -0.003 + j * 0.002, 0.009, 0, FLAT));
    hand.add(box(0.0016, 0.005, 0.0012, glow('#ff8a2a', '#ff6a00', 1.2), -0.006, 0.002, 0, { r: [0, 0, 0.6], noCast: true }));
    const walker = live(group(0, 0.15, 0.0185));
    const wm = glow('#ffffff', '#e8f4ff', 1.2);
    walker.add(ball(0.0025, wm, 0.001, 0.008, 0, FLAT, 5, 3), box(0.003, 0.008, 0.0012, wm, 0, 0.002, 0, { r: [0, 0, -0.2], noCast: true }));
    for (const a of [-0.5, 0.5]) walker.add(box(0.0018, 0.008, 0.0012, wm, -0.001 + a * 0.004, -0.006, 0, { r: [0, 0, a], noCast: true }), box(0.0015, 0.006, 0.0012, wm, 0.001 + a * 0.002, 0.002, 0, { r: [0, 0, -a * 1.4], noCast: true }));
    add(hand, walker);
    add(box(0.008, 0.012, 0.006, N.cab, 0, 0.09, 0.006), cyl(0.0025, 0.0025, 0.002, 6, '#c8ccd6', 0, 0.09, 0.0095, { r: [RIGHT, 0, 0], noCast: true }));
    // The green wire basket beside the post, a crumpled paper in it.
    const bx = 0.035;
    const bz = 0.02;
    const wire = '#2f7a4a';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      add(box(0.0014, 0.036, 0.0014, wire, mm(bx + Math.sin(a) * 0.0135), 0.018, mm(bz + Math.cos(a) * 0.0135), { r: [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], noCast: true }));
    }
    for (const [y, r] of [[0.002, 0.012], [0.019, 0.0138], [0.036, 0.0155]]) add(P(G.tor(r, 0.0016, 3, 12), wire, bx, y, bz, { r: [RIGHT, 0, 0], noCast: true }));
    add(P(G.ico(0.006, 0), N.white, bx + 0.002, 0.034, bz, FLAT), P(G.ico(0.0045, 0), N.red, bx - 0.004, 0.032, bz + 0.003, FLAT));
    tick = (env, ph = 0) => {
      const walk = wrap(env.t + ph * 3, 9) < 4;
      const c = wrap(env.t + ph * 3, 9);
      walker.visible = walk;
      hand.visible = !walk && (c > 6.5 || wrap(env.t * 2.5, 1) < 0.55);
    };
  }
  if (tick) {
    g.userData.tick = tick;
    tick(STILL, 0);
  }
  return g;
}

/**
 * A fire hydrant, red with silver caps, 0.065 tall, a sparrow hopping about on it. `open`: its
 * front cap swung off on its chain, a jet of water arcing out over a spreading puddle, two
 * children hopping in the spray either side and a third leaping over the low end of the jet.
 */
export function nycHydrant({ open = false } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const red = '#d9262c';
  const cap = '#d8dde6';
  add(cyl(0.017, 0.018, 0.006, 8, red, 0, 0.003, 0), cyl(0.012, 0.013, 0.04, 9, red, 0, 0.026, 0), cyl(0.0145, 0.0145, 0.005, 9, red, 0, 0.046, 0));
  add(P(G.dome(0.0125, 9, 4), cap, 0, 0.048, 0), cyl(0.004, 0.0045, 0.006, 5, cap, 0, 0.062, 0), cyl(0.006, 0.006, 0.0015, 5, cap, 0, 0.0595, 0, FLAT));
  for (const s of [-1, 1]) {
    add(cyl(0.0055, 0.006, 0.01, 7, red, s * 0.015, 0.033, 0, { r: [0, 0, RIGHT] }), cyl(0.006, 0.006, 0.004, 5, cap, s * 0.0215, 0.033, 0, { r: [0, 0, RIGHT] }));
    add(P(bar([[s * 0.022, 0.03, 0.003], [s * 0.017, 0.022, 0.009], [s * 0.01, 0.028, 0.012]], 0.0007, { sides: 3, seg: 4 }), '#9aa3ad', 0, 0, 0, FLAT));
  }
  add(cyl(0.0075, 0.008, 0.009, 8, red, 0, 0.032, 0.0145, { r: [RIGHT, 0, 0] }));
  const ticks = [];
  if (!open) {
    add(cyl(0.008, 0.008, 0.005, 5, cap, 0, 0.032, 0.0205, { r: [RIGHT, 0, 0] }));
    const bird = live(group());
    bird.add(fuse('nycSparrow', () => [
      P(G.sph(1, 6, 4), '#8a6a4a', 0, 0.008, 0, { s: [0.006, 0.006, 0.009] }),
      P(G.sph(1, 6, 4), '#e8d8b8', 0, 0.007, 0.002, { s: [0.005, 0.005, 0.006], noCast: true }),
      ball(0.0045, '#6a4a32', 0, 0.015, 0.005, FLAT, 5, 3), box(0.0022, 0.002, 0.004, '#ffb03a', 0, 0.014, 0.01, FLAT),
      box(0.004, 0.002, 0.008, '#6a4a32', 0, 0.009, -0.009, { r: [-0.4, 0, 0], noCast: true }),
    ]));
    add(bird);
    ticks.push((env, ph) => {
      const c = wrap(env.t * 0.6 + ph, 4);
      const atTop = c < 2;
      const hop = hump(wrap(c, 2), 1.6, 2);
      bird.position.set(atTop ? 0 : 0.03, atTop ? 0.0625 : 0, atTop ? 0 : 0.03);
      bird.position.y += hop * 0.03;
      bird.rotation.y = atTop ? Math.round(Math.sin(env.t * 1.3 + ph) * 2) * 0.8 : -0.8 + Math.sin(env.t * 6) * 0.1;
    });
  } else {
    // The cap hanging on its chain; the jet; the puddle; the children.
    add(P(bar([[0.006, 0.03, 0.019], [0.009, 0.018, 0.022], [0.01, 0.01, 0.022]], 0.0007, { sides: 3, seg: 4 }), '#9aa3ad', 0, 0, 0, FLAT));
    add(cyl(0.008, 0.008, 0.005, 5, cap, 0.011, 0.006, 0.024, { r: [RIGHT, 0, 0.3] }));
    add(P(G.cyl(0.09, 0.09, 0.0012, 14), '#9fd0ea', 0, 0.0006, 0.17, { s: [1, 1, 1.25], noCast: true }));
    const arc = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      arc.push([0, mm(0.032 + 0.12 * u - 0.152 * u * u), mm(0.02 + u * 0.2)]);
    }
    const water = mat('#dff4ff', { transparent: true, opacity: 0.75, depthWrite: false, emissive: '#bfe9fb', emissiveIntensity: 0.3 });
    const jet = live(P(bar(arc, 0.0045, { sides: 5, seg: 20 }), water, 0, 0, 0, FLAT));
    add(jet);
    const drops = [0, 1, 2, 3, 4, 5].map((i) => {
      const m = ghost(live(P(G.ico(0.0045, 0), water, 0, 0, 0, FLAT)));
      add(m);
      return [m, i];
    });
    const ring = ghost(live(P(G.tor(0.012, 0.0014, 3, 12), '#e8f6ff', 0, 0.0016, 0.222, { r: [RIGHT, 0, 0], noCast: true })));
    add(ring);
    ticks.push((env, ph) => {
      jet.scale.set(1 + Math.sin(env.t * 13) * 0.08, 1 + Math.sin(env.t * 7 + ph) * 0.03, 1 + Math.sin(env.t * 5 + ph) * 0.03);
      drops.forEach(([m, i]) => {
        const u = wrap(env.t * 0.9 + i / 6 + ph, 1);
        m.position.set(Math.sin(i * 2.3) * 0.006 * u, 0.032 + 0.12 * u - 0.152 * u * u + 0.006, 0.02 + u * 0.2);
      });
      const r2 = wrap(env.t * 1.4 + ph, 1);
      ring.scale.set(0.4 + r2 * 2.4, 0.4 + r2 * 2.4, 1);
    });
    const kids = [[-0.042, 0.11, 0], [0.044, 0.13, 1]].map(([x, z, j]) => {
      const kid = rig({ coat: [N.yellow, N.pink][j], trousers: [N.blue, '#2fb8a8'][j], skin: SKIN[j + 1], hair: HAIRS[j * 2], k: 0.66, bare: true, key: `kid${j}` });
      kid.g.position.set(x, 0, z);
      kid.g.rotation.y = x < 0 ? RIGHT : -RIGHT;
      add(kid.g);
      return [kid, j];
    });
    const runner = rig({ coat: N.green, trousers: N.red, skin: SKIN[0], hair: HAIRS[2], k: 0.66, bare: true, key: 'kid2' });
    add(runner.g);
    ticks.push((env, ph) => {
      kids.forEach(([kid, j]) => {
        const f = env.t * 6 + j * 1.7 + ph;
        kid.g.position.y = Math.abs(Math.sin(f)) * 0.018;
        kid.arms.forEach((a, m) => a.rotation.set(0, 0, (m ? 1 : -1) * (2.4 + Math.sin(f) * 0.4)));
        kid.legs.forEach((l, m) => {
          l.rotation.x = (m ? 1 : -1) * Math.sin(f) * 0.3;
        });
      });
      // Back and forth across the jet's low end, leaping it each time.
      const c = wrap(env.t * 0.35 + ph, 2);
      const u = c < 1 ? smooth(c) : 1 - smooth(c - 1);
      const x = -0.09 + u * 0.18;
      runner.g.position.set(x, Math.max(0, 1 - (x / 0.035) ** 2) * 0.05, 0.2);
      runner.g.rotation.y = c < 1 ? RIGHT : -RIGHT;
      stride(runner, env.t * 12, 0.7);
      runner.arms.forEach((a, m) => {
        a.rotation.z = Math.abs(x) < 0.035 ? (m ? 1 : -1) * 2.2 : 0;
      });
    });
    span(g, [[0, 0, 0.27], [-0.1, 0, 0.2], [0.1, 0, 0.2]]);
  }
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- under the pavement

/**
 * Steps down into the subway, about 0.13 by 0.22: stone cheeks either side with green railings
 * along them and across the back, two green globe lamps on posts at the front corners (lit: the
 * station is open), steps going down toward -z to a tiled mouth. No signs. Every few seconds a
 * rat drags a slice of pizza up the steps, stops at the top, and thinks better of it.
 */
export function nycSubway() {
  const g = group();
  const add = (...m) => g.add(...m);
  const WI = 0.072;
  const LEN = 0.17;
  const Z0 = LEN / 2;
  const WALL = 0.034;
  const NS = 8;
  const top = 0.026;
  const rail = N.subway;
  for (let i = 0; i < NS; i++) {
    const h = mm(top * (1 - i / NS) + 0.002);
    const dz = LEN / NS;
    const z = mm(Z0 - dz * (i + 0.5));
    add(box(WI, h, mm(dz + 0.001), tone('#d2cbbd', -i * 0.045), 0, mm(h / 2), z));
    add(box(WI, 0.0016, 0.003, '#f4ecd8', 0, mm(h + 0.0004), mm(Z0 - dz * i - 0.002), FLAT));
  }
  // The cheeks: stone, tiled white inside with a green band, a coping, the railings.
  for (const sx of [-1, 1]) {
    add(box(0.014, WALL, LEN + 0.012, '#cfc6b4', sx * (WI / 2 + 0.007), WALL / 2, 0.006));
    add(box(0.0016, 0.022, LEN - 0.01, '#f4f0e6', sx * (WI / 2 - 0.0008), 0.016, -0.004, FLAT));
    add(box(0.0018, 0.004, LEN - 0.01, rail, sx * (WI / 2 - 0.0009), 0.022, -0.004, FLAT));
    add(box(0.018, 0.005, LEN + 0.016, '#b6ad9a', sx * (WI / 2 + 0.007), WALL + 0.0025, 0.006));
    add(P(fence(mm(LEN + 0.012), 0.05, { pitch: 0.011, t: 0.0032 }), rail, sx * (WI / 2 + 0.007), WALL + 0.005, 0.006, { r: [0, RIGHT, 0], noCast: true }));
  }
  // The back: a tiled wall with the dark mouth in it, the railing across the top.
  add(P(pierced(WI + 0.028, WALL + 0.02, 0.012, [[0, 0.002, 0.044, 0.02, 1]]), '#f4f0e6', 0, 0, -Z0 - 0.012));
  add(box(0.056, 0.05, 0.004, '#120f18', 0, 0.025, -Z0 - 0.009, FLAT), box(WI + 0.028, WALL + 0.02, 0.004, '#cfc6b4', 0, mm((WALL + 0.02) / 2), -Z0 - 0.014));
  add(box(WI + 0.028, 0.004, 0.0014, rail, 0, 0.038, -Z0 + 0.0002, FLAT));
  add(box(WI + 0.034, 0.005, 0.018, '#b6ad9a', 0, WALL + 0.0225, -Z0 - 0.006));
  add(P(fence(WI + 0.028, 0.05, { pitch: 0.011, t: 0.0032 }), rail, 0, WALL + 0.025, -Z0 - 0.006, FLAT));
  // The two lamp posts at the front corners, globes lit green.
  for (const sx of [-1, 1]) {
    const lx = sx * (WI / 2 + 0.007);
    const lz = Z0 + 0.008;
    add(P(turned([[0, 0], [0.008, 0], [0.008, 0.004], [0.005, 0.008], [0.0035, 0.06], [0.005, 0.064], [0.0035, 0.12], [0.006, 0.124], [0, 0.126]], 8), rail, lx, WALL + 0.005, lz));
    add(P(G.sph(0.012, 10, 8), glow('#8ff0b0', '#3ad06a', 0.9), lx, WALL + 0.142, lz, FLAT));
    add(cyl(0.006, 0.009, 0.006, 8, rail, lx, WALL + 0.129, lz, FLAT), P(G.cone(0.004, 0.01, 6), rail, lx, WALL + 0.158, lz, FLAT));
  }
  // The rat and the slice.
  const rat = fuse('nycPizzaRat', () => [
    P(G.sph(1, 6, 4), '#7a7484', 0, 0.007, 0, { s: [0.006, 0.006, 0.011] }),
    ball(0.0045, '#7a7484', 0, 0.008, 0.011, FLAT, 5, 3), ball(0.0015, '#ff9fc4', 0, 0.008, 0.016, FLAT, 3, 2),
    ...[-1, 1].map((e) => ball(0.0022, '#c8b8c8', e * 0.003, 0.013, 0.009, FLAT, 4, 3)),
    box(0.0016, 0.0016, 0.018, '#e8a0b0', 0, 0.004, -0.019, { r: [0.2, 0, 0], noCast: true }),
    P(plate([[-0.012, 0.0], [0.012, 0.0], [0, 0.026]], 0.0025), '#ffcb47', 0, 0.004, 0.03, { r: [-RIGHT + 0.25, 0, 0] }),
    box(0.026, 0.0045, 0.0045, '#d99a4a', 0, 0.006, 0.019, FLAT),
    ...[[-0.004, 0.024], [0.004, 0.03], [0, 0.038]].map(([x, z]) => cyl(0.0028, 0.0028, 0.002, 6, '#d9402a', x, 0.0072 + (z - 0.019) * 0.25, z, { r: [0.25, 0, 0], noCast: true })),
  ]);
  add(rat);
  const stepY = (z) => mm(top * clamp01((z - (Z0 - LEN)) / LEN) + 0.002);
  g.userData.tick = (env, ph = 0) => {
    const c = wrap(env.t * 0.8 + ph * 5, 9);
    // 0-3.5 up the steps with the slice, 3.5-5.5 at the top looking about, 5.5-8 back down.
    const up = smooth(c / 3.5) - smooth((c - 5.5) / 2.5);
    const z = -Z0 + 0.03 + up * (LEN - 0.035);
    rat.visible = c < 8.4;
    rat.position.set(0, stepY(z - 0.02) + Math.abs(Math.sin(env.t * 16)) * (c < 3.5 || c > 5.5 ? 0.002 : 0), z - 0.02);
    rat.rotation.y = c < 5.5 ? Math.sin(env.t * 2) * 0.06 + (c > 3.8 ? Math.sin(env.t * 3) * 0.5 : 0) : Math.PI;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Steam from the street: an orange-and-white striped chimney stood over a manhole, puffing; wisps
 * leak round the edge of the cover, and every so often it gives a great whoosh. A pigeon sits by
 * the warm cover. About 0.14 tall.
 */
export function nycSteam() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(cyl(0.034, 0.034, 0.004, 12, '#4a4652', 0, 0.002, 0), cyl(0.03, 0.03, 0.0044, 12, '#5d5866', 0, 0.0022, 0, FLAT));
  const grid = [];
  for (let i = -2; i <= 2; i++) grid.push([i * 0.01, -0.026, i * 0.01, 0.026, 0.0016], [-0.026, i * 0.01, 0.026, i * 0.01, 0.0016]);
  add(inked(grid, '#3a3640', 0, 0.0046, 0, { r: [-RIGHT, 0, 0], noCast: true }));
  add(P(turned([[0, 0], [0.024, 0], [0.024, 0.004], [0.016, 0.014], [0, 0.014]], 10), N.orange, 0.006, 0.004, 0));
  for (let i = 0; i < 6; i++) {
    const r = mm(0.0145 - i * 0.0005);
    add(cyl(r, mm(r + 0.0005), 0.02, 12, i % 2 ? N.white : N.orange, 0.006, mm(0.028 + i * 0.02), 0));
  }
  add(cyl(0.013, 0.012, 0.006, 12, '#3a3640', 0.006, 0.141, 0), cyl(0.0105, 0.0105, 0.0062, 12, '#1a1820', 0.006, 0.142, 0, FLAT));
  add(box(0.003, 0.04, 0.003, '#9aa3ad', 0.022, 0.05, 0, { r: [0, 0, 0.3], noCast: true }));
  add(pigeons('steam', [[-0.03, 0, 0.032]]));
  const puffs = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
    const m = ghost(live(P(G.ico(0.018, 1), puff(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    add(m);
    return m;
  });
  const wisps = [0, 1].map(() => {
    const m = ghost(live(P(G.ico(0.008, 0), puff(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    add(m);
    return m;
  });
  span(g, [[0.1, 0.32, 0], [-0.02, 0.32, 0]]);
  g.userData.tick = (env, ph = 0) => {
    const whoosh = hump(wrap(env.t * 0.13 + ph, 1), 0.8, 0.95);
    puffs.forEach((m, i) => {
      const u = wrap(env.t * 0.3 + i / 9 + ph, 1);
      m.position.set(0.006 + u * u * 0.1 + Math.sin(u * 6 + i) * 0.008, 0.148 + u * 0.15, Math.sin(u * 4 + i * 2) * 0.01);
      m.scale.setScalar(((0.6 + u * 1.7) * (1 - smooth((u - 0.75) / 0.25)) + 0.001) * (1 + whoosh * 0.5));
      m.rotation.set(i, u * 2 + i, 0);
    });
    wisps.forEach((m, i) => {
      const u = wrap(env.t * 0.5 + i / 2 + ph, 1);
      const a = i * 2.6 + 0.8;
      m.position.set(Math.sin(a) * 0.03, 0.006 + u * 0.05, Math.cos(a) * 0.03);
      m.scale.setScalar((0.5 + u) * (1 - smooth((u - 0.6) / 0.4)) + 0.001);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A blue mailbox with a round top on four short legs, its pull-down chute and a pick-up plate
 * (no words, no badge). A letter is pushed in now and then, and a pigeon walks the curve of the
 * roof. About 0.08 tall.
 */
export function nycMailbox() {
  const g = group();
  const add = (...m) => g.add(...m);
  const blue = N.mail;
  const dark = tone(blue, -0.12);
  const prof = [[-0.02, 0]];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    prof.push([mm(-Math.cos(a) * 0.02), mm(0.048 + Math.sin(a) * 0.02)]);
  }
  prof.push([0.02, 0]);
  const shell = P(plate(prof.map(([z, y]) => [z, y]), 0.044), blue, 0, 0.014, 0, { r: [0, RIGHT, 0] });
  add(shell);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(box(0.006, 0.016, 0.006, dark, sx * 0.018, 0.008, sz * 0.015));
  add(box(0.046, 0.004, 0.042, dark, 0, 0.015, 0, FLAT));
  // The chute: a slanted flap with its handle, and the slot under it.
  add(box(0.032, 0.016, 0.004, dark, 0, 0.056, 0.022, { r: [-0.35, 0, 0] }), box(0.02, 0.003, 0.004, '#c8ccd6', 0, 0.05, 0.026, FLAT));
  add(box(0.028, 0.003, 0.002, '#1a1820', 0, 0.064, 0.0205, FLAT));
  add(box(0.024, 0.014, 0.0016, '#dfe3ea', 0, 0.034, 0.0208, FLAT), box(0.018, 0.002, 0.0018, '#9aa3ad', 0, 0.037, 0.0212, FLAT));
  add(box(0.03, 0.004, 0.0016, dark, 0, 0.024, 0.0208, FLAT));
  const letter = live(box(0.02, 0.003, 0.014, N.white, 0, 0, 0));
  add(letter);
  const stamp = live(box(0.004, 0.0032, 0.004, N.red, 0, 0, 0, FLAT));
  add(stamp);
  const bird = live(pigeons('one', [[0, 0, 0]]));
  add(bird);
  g.userData.tick = (env, ph = 0) => {
    const c = wrap(env.t * 0.5 + ph, 4);
    const k = smooth(c / 1.5);
    letter.visible = c < 1.6;
    stamp.visible = letter.visible;
    letter.position.set(0, 0.066 - k * 0.006, 0.034 - k * 0.016);
    letter.rotation.x = 0.5;
    stamp.position.set(0.006, 0.0675 - k * 0.006, 0.037 - k * 0.016);
    stamp.rotation.x = 0.5;
    const w = wrap(env.t * 0.3 + ph, 2);
    const a = (w < 1 ? smooth(w) : 1 - smooth(w - 1)) * 1.8 - 0.9;
    bird.position.set(0.006, 0.062 + Math.cos(a) * 0.02, Math.sin(a) * 0.02);
    bird.rotation.set(a, w < 1 ? 0 : Math.PI, 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A green newsstand, 0.2 wide: the front open over a counter of newspapers, its pillars and sides
 * hung with magazines (colour blocks), a lit inside, sweets on a rack, a roof that overhangs; the
 * seller inside reads a paper and lowers it to look at you. By seed a cat sleeps on the roof.
 */
export function nycNewsstand({ seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 19 + 4);
  const add = (...m) => g.add(...m);
  const body = pick(Q, ['#2f7a4a', '#1f6a4e', '#3a8a50', '#2a6a5a']);
  const trim = tone(body, 0.12);
  const W = 0.2;
  const D = 0.12;
  const H = 0.13;
  add(box(W, 0.012, D, tone(body, -0.08), 0, 0.006, 0));
  add(P(pierced(W, H - 0.012, 0.006, [[0, 0.04, W - 0.05, 0.06, 0]]), body, 0, 0.012, D / 2 - 0.006));
  add(box(W, H - 0.012, 0.006, body, 0, mm(0.012 + (H - 0.012) / 2), -D / 2 + 0.003));
  for (const sx of [-1, 1]) add(box(0.006, H - 0.012, D - 0.012, body, sx * (W / 2 - 0.003), mm(0.012 + (H - 0.012) / 2), 0));
  add(box(W - 0.012, 0.002, D - 0.012, glow('#fff4d0', '#ffcf7a', 0.35), 0, H - 0.002, 0, FLAT));
  add(box(W - 0.014, H - 0.02, 0.002, '#fff1d6', 0, mm(H / 2 + 0.004), -D / 2 + 0.0065, FLAT));
  // The roof, overhanging, with a lip.
  add(box(W + 0.024, 0.006, D + 0.03, trim, 0, H + 0.003, 0.006), box(W + 0.028, 0.01, 0.004, body, 0, H - 0.001, D / 2 + 0.021, FLAT));
  add(P(frustum(W + 0.02, D + 0.026, W - 0.05, D - 0.05, 0.016), body, 0, H + 0.006, 0.006), box(W - 0.046, 0.004, D - 0.046, trim, 0, H + 0.024, 0.006));
  add(box(W + 0.026, 0.003, 0.003, N.cream, 0, H + 0.0062, D / 2 + 0.0225, FLAT));
  for (let i = 0; i < 9; i++) add(P(G.cone(0.006, 0.006, 3), trim, -0.096 + i * 0.024, H - 0.009, D / 2 + 0.022, { r: [Math.PI, 0, 0], noCast: true }));
  // A lamp under the eave, lit.
  add(box(0.002, 0.008, 0.002, N.iron, 0, H - 0.01, D / 2 + 0.012, FLAT), ball(0.005, lit(), 0, H - 0.017, D / 2 + 0.012, FLAT));
  // Bundles of papers tied with string by the side, and posters (pictures, no words) on the back.
  for (const [x, z, h] of [[-W / 2 - 0.016, 0.03, 0.014], [-W / 2 - 0.016, 0.006, 0.014], [-W / 2 - 0.014, 0.018, 0.028]]) {
    add(box(0.024, 0.014, 0.018, '#f4f0e6', x, mm(h - 0.007), z), box(0.0244, 0.0016, 0.0184, '#c9925e', x, mm(h - 0.007), z, FLAT), box(0.0016, 0.0144, 0.0184, '#c9925e', x, mm(h - 0.007), z, FLAT));
  }
  for (const [x, c1, c2] of [[-0.06, N.yellow, N.blue], [0, '#7a5cc9', N.orange], [0.06, N.red, '#2fb8a8']]) {
    add(box(0.044, 0.06, 0.002, N.white, x, 0.07, -D / 2 - 0.001, FLAT), box(0.038, 0.034, 0.0024, c1, x, 0.078, -D / 2 - 0.001, FLAT));
    add(ball(0.009, c2, x + 0.006, 0.082, -D / 2 - 0.0025, { s: [1, 1, 0.3], noCast: true }), box(0.03, 0.004, 0.0024, c2, x, 0.052, -D / 2 - 0.001, FLAT));
  }
  // The counter and the papers on it.
  add(box(W - 0.05, 0.004, 0.03, N.woodDark, 0, 0.052, D / 2 + 0.006));
  for (let i = 0; i < 5; i++) {
    const px = -0.06 + i * 0.03;
    add(box(0.024, 0.006 + (i % 2) * 0.003, 0.018, N.white, px, mm(0.057 + (0.006 + (i % 2) * 0.003) / 2), D / 2 + 0.008, { r: [0, (i - 2) * 0.05, 0] }));
    add(inked([[-0.009, -0.005, 0.009, -0.005, 0.0022], [-0.009, 0, 0.003, 0, 0.0012], [-0.009, 0.004, 0.006, 0.004, 0.0012]], '#7a7a8a', px, mm(0.0574 + 0.006 + (i % 2) * 0.003), D / 2 + 0.008, { r: [-RIGHT, 0, (i - 2) * 0.05], noCast: true }));
  }
  // Magazines: on the front pillars, along the sides, in rows.
  const tints = [N.red, N.yellow, N.blue, N.pink, N.green, N.orange, '#7a5cc9', '#2fb8a8', N.white];
  const mags = (x, z, ry, cols, rows, w0) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = tints[(c * 3 + r * 5 + s) % tints.length];
        const u = (c - (cols - 1) / 2) * (w0 + 0.003);
        const y = 0.03 + r * 0.026;
        add(box(w0, 0.022, 0.002, t, mm(x + Math.cos(ry) * u), mm(y + 0.011), mm(z - Math.sin(ry) * u), { r: [0, ry, 0], noCast: true }));
        add(box(mm(w0 * 0.6), 0.008, 0.0024, tone(t, (c + r) % 2 ? -0.2 : 0.25), mm(x + Math.cos(ry) * u), mm(y + 0.014), mm(z - Math.sin(ry) * u), { r: [0, ry, 0], noCast: true }));
      }
    }
  };
  for (const sx of [-1, 1]) mags(sx * (W / 2 - 0.0125), D / 2 + 0.0015, 0, 1, 4, 0.017);
  for (const sx of [-1, 1]) mags(sx * (W / 2 + 0.0015), -0.004, sx * RIGHT, 5, 4, 0.016);
  add(box(W - 0.06, 0.004, 0.003, tone(body, -0.1), 0, 0.124, D / 2 + 0.001, FLAT));
  // Sweets on a rack under the counter.
  for (let i = 0; i < 8; i++) add(box(0.012, 0.008, 0.004, tints[(i * 2 + 1) % tints.length], -0.05 + i * 0.014, 0.03, D / 2 + 0.0012, FLAT));
  // The seller, the paper going up and down.
  const R0 = rig({ coat: pick(Q, ['#8a6a4a', '#3a4660', '#c8402c']), skin: SKIN[s % 3], hair: HAIRS[(s + 1) % HAIRS.length], cap: s % 2 ? '#26252e' : null, k: 0.68, key: 'newsman' });
  R0.g.position.set(0.01, 0.012, -0.01);
  add(R0.g);
  const paper = live(group(0.01, 0, 0.012));
  paper.add(fuse('nycPaper', () => [box(0.05, 0.034, 0.002, N.white, 0, 0, 0), inked([[-0.02, 0.01, 0.02, 0.01, 0.003], [-0.02, 0.002, 0.004, 0.002, 0.0015], [-0.02, -0.004, 0.012, -0.004, 0.0015], [0.008, -0.008, 0.02, 0.004, 0.006]], '#8a8a9a', 0, 0, 0.0012)]));
  add(paper);
  R0.arms.forEach((a, j) => a.rotation.set(-1.3, j ? -0.5 : 0.5, 0));
  if (s % 2 === 0) {
    const cat = '#f08a3c';
    const cy = H + 0.026;
    add(P(G.sph(1, 7, 4), cat, 0.03, cy + 0.008, 0.01, { s: [0.016, 0.008, 0.01] }), ball(0.0065, cat, 0.044, cy + 0.01, 0.014, FLAT));
    for (const e of [-1, 1]) add(P(G.cone(0.0025, 0.005, 3), cat, 0.044 + e * 0.0035, cy + 0.016, 0.014, FLAT));
    add(P(G.tor(0.009, 0.0022, 3, 7, Math.PI), cat, 0.026, cy + 0.001, 0.02, { r: [RIGHT, 0, Math.PI], noCast: true }));
  }
  g.userData.tick = (env, ph = 0) => {
    const c = wrap(env.t * 0.5 + ph, 5);
    const down = hump(c, 3, 4.8);
    paper.position.set(0.01, 0.1 - down * 0.024, 0.028);
    paper.rotation.x = -down * 0.6;
    R0.arms.forEach((a, j) => a.rotation.set(-1.3 + down * 0.5, j ? -0.5 : 0.5, 0));
    R0.upper.rotation.y = down * Math.sin(env.t * 0.8) * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- on the water

/** The outline of a hull `len` long and `wide` across, bow to +X; `blunt` squares the bow off; `both` ends alike. */
function hullLine(len, wide, blunt = 0, both = false) {
  const a = 0.22 + blunt * 0.2;
  const b = 0.4 + blunt * 0.08;
  const top = both ? [[-0.43, a], [-0.3, b], [-0.1, 0.5], [0.1, 0.5], [0.3, b], [0.43, a]] : [[-0.5, 0.3], [-0.47, 0.44], [-0.36, 0.5], [0.1, 0.5], [0.3, b], [0.43, a]];
  const nose = (x) => (blunt ? [[x, -blunt * 0.3], [x, blunt * 0.3]] : [[x, 0]]);
  const pts = [...top.map(([x, z]) => [x, -z]), ...nose(0.5), ...top.slice().reverse()];
  if (both) pts.push(...nose(-0.5).reverse());
  return pts.map(([x, z]) => [mm(x * len), mm(z * wide)]);
}
const scaleLine = (pts, kx, kz = kx) => pts.map(([x, z]) => [mm(x * kx), mm(z * kz)]);
/** A hull slab from an outline; `keel` [y0, y1, k] narrows it to k of itself at y0. */
function hullSlab(pts, y0, h, keel = null) {
  return geo(`nycHull|${JSON.stringify(pts)}|${y0}|${h}|${keel}`, () => {
    const g = polySlab(pts, y0, h);
    if (keel) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = keel[2] + (1 - keel[2]) * clamp01((p.getY(i) - keel[0]) / (keel[1] - keel[0]));
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
      }
      g.computeVertexNormals();
    }
    return g;
  });
}
/** A little figure for a deck: body and head, `k` of a peg person's size. */
const crewParts = (coat, skin, x, y, z, k = 0.5, hat = null) => {
  const p = [P(G.cyl(0.02 * k, 0.03 * k, 0.092 * k, 6), coat, x, y + 0.046 * k, z), ball(0.031 * k, skin, x, y + 0.122 * k, z, null, 6, 4)];
  if (hat) p.push(cyl(0.033 * k, 0.033 * k, 0.014 * k, 6, hat, x, y + 0.152 * k, z, FLAT));
  return p;
};

/** Floats a craft on its route (or at a mooring) with a bob and a roll; returns the tick. */
function sail(g, craft, path, speed, s, roll, { shuttle = false, heel = 0 } = {}) {
  const way = route(path, speed, shuttle ? 2.5 : 3.2, shuttle);
  if (way) span(g, way.corners);
  return (env, ph = 0) => {
    let turn = 0;
    if (way) {
      way.at(env.t + s * 5.1, SPOT);
      craft.position.set(SPOT.x, 0, SPOT.z);
      turn = SPOT.turn;
    }
    craft.position.y = Math.sin(env.t * 1.6 + ph) * 0.004;
    craft.rotation.set(Math.sin(env.t * 1.2 + ph) * roll + heel, turn, Math.sin(env.t * 0.9 + ph * 2) * roll * 0.5);
  };
}

function ferryParts(Q) {
  const orange = '#f07a2a';
  const shade = '#d8621a';
  const line = hullLine(0.42, 0.1, 0.35, true);
  const p = [
    P(hullSlab(scaleLine(line, 1.01, 1.04), -0.016, 0.02), '#26252e'),
    P(hullSlab(line, -0.012, 0.046, [-0.012, 0.02, 0.86]), orange),
    P(hullSlab(scaleLine(line, 1.012, 1.06), 0.03, 0.005), N.white),
    P(hullSlab(scaleLine(line, 0.96, 0.9), 0.034, 0.003), '#c8b48a', 0, 0, 0, FLAT),
  ];
  // The main deck house: long, orange, a row of windows each side; the deck above, its house.
  p.push(box(0.3, 0.032, 0.082, orange, 0, 0.052, 0), box(0.31, 0.004, 0.09, N.white, 0, 0.07, 0, FLAT));
  p.push(...bothSides([...Array(11)].map((_, i) => [-0.135 + i * 0.027, 0.012, -0.135 + i * 0.027 + 0.018, 0.012, 0.014]), '#2a3a52', 0.036, 0.0412));
  p.push(box(0.22, 0.026, 0.074, orange, 0, 0.085, 0), box(0.23, 0.004, 0.082, N.white, 0, 0.1, 0, FLAT));
  p.push(...bothSides([...Array(8)].map((_, i) => [-0.098 + i * 0.027, 0.01, -0.098 + i * 0.027 + 0.016, 0.01, 0.012]), '#2a3a52', 0.074, 0.0372));
  // Wheelhouses at both ends, a mast and a stack in the middle.
  for (const sx of [-1, 1]) {
    p.push(box(0.04, 0.022, 0.06, shade, sx * 0.09, 0.113, 0), box(0.042, 0.012, 0.062, pane(), sx * 0.09, 0.12, 0, FLAT), box(0.046, 0.004, 0.066, N.white, sx * 0.09, 0.126, 0, FLAT));
    p.push(P(fence(0.048, 0.016, { pitch: 0.008, t: 0.0022 }), N.white, sx * 0.188, 0.037, 0, { r: [0, RIGHT, 0], noCast: true }));
  }
  p.push(cyl(0.012, 0.014, 0.04, 10, shade, 0, 0.12, 0), cyl(0.0125, 0.0125, 0.008, 10, '#26252e', 0, 0.138, 0, FLAT));
  p.push(cyl(0.002, 0.002, 0.08, 4, N.white, 0.03, 0.14, 0, FLAT), box(0.02, 0.002, 0.002, N.white, 0.03, 0.17, 0, FLAT));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(P(G.tor(0.006, 0.002, 4, 8), N.white, sx * 0.06, 0.054, sz * 0.0425, FLAT), P(G.tor(0.0062, 0.0021, 3, 8, 0.6), N.red, sx * 0.06, 0.054, sz * 0.0428, FLAT));
  // People at the rail on the open ends of the deck.
  const coats = dealt(Q, BRIGHT);
  let n = 0;
  for (const sx of [-1, 1]) {
    for (const z of [-0.024, -0.008, 0.008, 0.024]) {
      if (Q() < 0.3) continue;
      p.push(...crewParts(coats[n % coats.length], SKIN[n % 3], sx * (0.158 + (n % 2) * 0.008), 0.037, z, 0.34, n % 4 === 1 ? '#26252e' : null));
      n += 1;
    }
  }
  // The top deck: a white rail along each side, benches, a few out in the wind.
  for (const sz of [-1, 1]) p.push(P(fence(0.21, 0.012, { pitch: 0.01, t: 0.002 }), N.white, 0, 0.102, sz * 0.039, { noCast: true }));
  p.push(box(0.03, 0.004, 0.008, N.wood, -0.055, 0.106, -0.022), box(0.03, 0.004, 0.008, N.wood, 0.05, 0.106, 0.022));
  for (const [x, z, i] of [[-0.05, 0.022, 0], [-0.026, 0.026, 1], [0.052, -0.024, 2], [-0.02, -0.022, 3]]) {
    p.push(...crewParts(coats[(n + i) % coats.length], SKIN[(n + i) % 3], x, 0.102, z, 0.34, i === 2 ? N.red : null));
  }
  return p;
}

/**
 * The orange harbour ferry, 0.42 long, double-ended: a wheelhouse at each end, a long house of
 * windows, a stack and a mast, people at the rails. Floats. With a `path` it shuttles along it
 * and comes back stern first, as these ferries do; without, it lies in its slip.
 */
export function nycFerry({ path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const craft = live(group());
  craft.rotation.order = 'YXZ';
  craft.add(fuse(`nycFerry|${s % 4}`, () => ferryParts(rng(s % 4))));
  g.add(craft);
  const float = sail(g, craft, path, 0.07, s, 0.012, { shuttle: true });
  g.userData.tick = (env, ph = 0) => {
    float(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}
nycFerry.level = 'water';

function tugParts() {
  const line = hullLine(0.18, 0.074, 0.4);
  const p = [
    P(hullSlab(scaleLine(line, 1.01, 1.04), -0.014, 0.016), '#a91c24'),
    P(hullSlab(line, -0.012, 0.04, [-0.012, 0.02, 0.78]), '#26252e'),
    P(hullSlab(scaleLine(line, 1.01, 1.05), 0.022, 0.006), N.white),
    P(hullSlab(scaleLine(line, 0.94, 0.84), 0.028, 0.003), '#b8a888', 0, 0, 0, FLAT),
    box(0.06, 0.022, 0.046, N.cream, 0.004, 0.041, 0),
    box(0.03, 0.032, 0.038, N.cream, 0.016, 0.068, 0), box(0.032, 0.014, 0.04, pane(), 0.016, 0.076, 0, FLAT), box(0.038, 0.004, 0.046, '#26252e', 0.016, 0.086, 0),
    cyl(0.01, 0.011, 0.05, 8, N.red, -0.02, 0.075, 0), cyl(0.0106, 0.0106, 0.008, 8, N.white, -0.02, 0.085, 0, FLAT), cyl(0.0108, 0.0108, 0.008, 8, '#26252e', -0.02, 0.098, 0, FLAT),
    box(0.006, 0.012, 0.03, N.iron, -0.056, 0.036, 0), P(G.tor(0.009, 0.003, 3, 8), '#e8c98a', -0.068, 0.0315, 0.012, { r: [RIGHT, 0, 0], noCast: true }),
    // The great rope fender over the bow.
    P(G.tor(0.02, 0.008, 5, 10, Math.PI), '#8a6a4a', 0.07, 0.018, 0, { r: [RIGHT, 0, -RIGHT] }),
    cyl(0.002, 0.002, 0.05, 4, N.iron, 0.024, 0.111, 0, FLAT), ball(0.004, lit(), 0.024, 0.136, 0, FLAT),
    ...crewParts('#2f6fd0', SKIN[2], 0.052, 0.03, 0.02, 0.28, N.yellow),
  ];
  for (const s of [-1, 1]) for (const x of [-0.05, -0.012, 0.026]) p.push(P(G.tor(0.008, 0.0035, 4, 8), N.iron, x, 0.016, s * 0.039, FLAT));
  return p;
}

function sloopParts(Q) {
  const hullC = pick(Q, [N.navy, N.white, N.red, '#2fb8a8']);
  const line = hullLine(0.16, 0.05, 0);
  const sailC = pick(Q, [N.white, N.cream, '#ffe9b0']);
  return [
    P(hullSlab(line, -0.012, 0.024, [-0.012, 0.01, 0.6]), hullC),
    P(hullSlab(scaleLine(line, 1.01, 1.06), 0.01, 0.003), hullC === N.white ? N.navy : N.white),
    P(hullSlab(scaleLine(line, 0.9, 0.8), 0.012, 0.002), '#c9925e', 0, 0, 0, FLAT),
    box(0.04, 0.012, 0.028, N.white, -0.004, 0.018, 0), box(0.034, 0.006, 0.002, pane(), -0.004, 0.02, 0.0145, FLAT),
    cyl(0.002, 0.0025, 0.2, 5, '#dfe3ea', 0.016, 0.11, 0),
    bar1([[0.016, 0.03, 0], [-0.07, 0.03, 0]], 0.0018, '#dfe3ea'),
    P(plate([[0.014, 0.034], [-0.068, 0.034], [0.014, 0.2]], 0.002), sailC),
    P(plate([[0.02, 0.03], [0.078, 0.014], [0.02, 0.184]], 0.002), sailC),
    P(plate([[0.014, 0.16], [-0.0054, 0.16], [0.014, 0.2]], 0.0028), hullC === N.white ? N.navy : hullC, 0, 0, 0, FLAT),
    P(plate([[0.014, 0.034], [-0.068, 0.034], [-0.0638, 0.042], [0.014, 0.042]], 0.0028), hullC === N.white ? N.navy : hullC, 0, 0, 0, FLAT),
    P(plate([[0, 0], [-0.016, 0.004], [0, 0.009]], 0.0015), N.red, 0.016, 0.208, 0, FLAT),
    ...crewParts(pick(Q, BRIGHT), SKIN[1], -0.058, 0.012, 0.016, 0.3, null),
    ...crewParts(pick(Q, BRIGHT), SKIN[0], -0.04, 0.012, -0.016, 0.3, '#ffcb47'),
  ];
}

function waterTaxiParts(Q) {
  const line = hullLine(0.2, 0.066, 0.2);
  const p = [
    P(hullSlab(scaleLine(line, 1.008, 1.04), -0.014, 0.016), '#26252e'),
    P(hullSlab(line, -0.012, 0.036, [-0.012, 0.016, 0.82]), N.cab),
    P(hullSlab(scaleLine(line, 0.94, 0.86), 0.024, 0.003), '#d8dce6', 0, 0, 0, FLAT),
    box(0.05, 0.03, 0.05, pane(), 0.03, 0.04, 0), box(0.056, 0.005, 0.058, N.cab, 0.03, 0.057, 0),
    box(0.09, 0.004, 0.06, '#26252e', -0.04, 0.072, 0),
  ];
  for (const [x, z] of [[-0.08, -1], [-0.08, 1], [0.002, -1], [0.002, 1]]) p.push(box(0.003, 0.044, 0.003, '#26252e', x, 0.05, z * 0.027, FLAT));
  const band = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) if ((i + r) % 2 === 0) band.push([-0.064 + i * 0.008, 0.015 + r * 0.006, -0.064 + (i + 1) * 0.008, 0.015 + r * 0.006, 0.006]);
  p.push(...bothSides(band, N.black, 0, 0.0334));
  const coats = dealt(Q, BRIGHT);
  for (let i = 0; i < 6; i++) {
    const x = -0.075 + (i % 3) * 0.026;
    const z = i < 3 ? -0.014 : 0.014;
    p.push(box(0.016, 0.008, 0.02, '#2f6fd0', x, 0.03, z, FLAT));
    if (i !== 4) p.push(cyl(0.006, 0.008, 0.018, 5, coats[i % coats.length], x, 0.042, z, FLAT), ball(0.0075, SKIN[i % 3], x, 0.056, z, FLAT, 5, 3));
  }
  return p;
}

function bargeParts(Q) {
  const p = [
    P(plate([[-0.13, -0.012], [0.1, -0.012], [0.13, 0.01], [0.13, 0.018], [-0.13, 0.018]], 0.09), '#7a3e2a'),
    box(0.264, 0.005, 0.094, '#26252e', 0, 0.0195, 0, FLAT),
    ...[-1, 1].map((e) => box(0.2, 0.004, 0.002, '#26252e', -0.02, 0.006, e * 0.0455, FLAT)),
    ...[-0.09, -0.03, 0.03].map((x) => box(0.012, 0.022, 0.092, '#6a3424', x, 0.004, 0, FLAT)),
    box(0.25, 0.002, 0.08, '#8a5a3c', 0, 0.0225, 0, FLAT),
  ];
  if (Q() < 0.5) {
    // A heap of gravel.
    p.push(P(squareHeap(), '#b8aa98', 0, 0.023, 0), P(G.ico(0.03, 1), '#a89a88', 0.06, 0.03, 0.01, { s: [1, 0.5, 1] }));
  } else {
    const box2 = [N.red, N.blue, N.orange, N.green, N.yellow, '#2fb8a8'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const c = box2[(i * 2 + j + Math.floor(Q() * 6)) % 6];
      p.push(box(0.058, 0.026, 0.036, c, -0.093 + i * 0.062, 0.0365, j ? 0.019 : -0.019), inked([[-0.025, 0.004, -0.025, 0.022, 0.002], [-0.012, 0.004, -0.012, 0.022, 0.002], [0.001, 0.004, 0.001, 0.022, 0.002], [0.014, 0.004, 0.014, 0.022, 0.002]], tone(c, -0.15), -0.093 + i * 0.062, 0.022, (j ? 0.019 : -0.019) + (j ? 0.0182 : -0.0182), j ? FLAT : { r: [0, Math.PI, 0], noCast: true }));
    }
  }
  // The push boat behind it, nosed into the stern.
  const line = hullLine(0.09, 0.06, 0.6);
  p.push(P(hullSlab(line, -0.012, 0.034, [-0.012, 0.016, 0.8]), '#26252e', -0.175, 0, 0), P(hullSlab(scaleLine(line, 1.01, 1.05), 0.016, 0.005), N.red, -0.175, 0, 0));
  p.push(box(0.04, 0.03, 0.044, N.white, -0.18, 0.04, 0), box(0.034, 0.024, 0.04, N.white, -0.18, 0.068, 0), box(0.036, 0.012, 0.042, pane(), -0.18, 0.072, 0, FLAT), box(0.04, 0.004, 0.046, N.red, -0.18, 0.082, 0));
  p.push(...crewParts('#ffcb47', SKIN[1], -0.145, 0.022, 0.016, 0.32, N.red));
  return p;
}
function squareHeap() {
  return geo('nycGravel', () => {
    const gg = new THREE.ConeGeometry(0.07, 0.05, 6);
    gg.scale(1.6, 1, 0.55);
    gg.translate(0, 0.025, 0);
    return gg;
  });
}

const BOAT_SPEED = { tug: 0.07, sail: 0.06, watertaxi: 0.15, barge: 0.04 };

/**
 * A boat of the harbour, bow toward +X, afloat. `kind`: tug (black and red, a rope fender over
 * its bow, smoke from its stack), sail (a sloop heeling under main and jib), watertaxi (yellow
 * with a checker band and its passengers under a canopy), barge (a scow of gravel or containers
 * with its push boat; gulls after it). With a `path` it goes along it; without, it rides at a buoy.
 */
export function nycBoat({ kind = 'tug', path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const what = BOAT_SPEED[kind] ? kind : 'tug';
  const Q = rng(s * 5 + what.length);
  const craft = live(group());
  craft.rotation.order = 'YXZ';
  g.add(craft);
  const make = { tug: tugParts, sail: sloopParts, watertaxi: waterTaxiParts, barge: bargeParts }[what];
  craft.add(fuse(`nycBoat|${what}|${s % 5}`, () => make(rng(s % 5 + 1))));
  const ticks = [];
  if (what === 'tug') {
    const smoke = [0, 1, 2].map(() => {
      const m = ghost(live(P(G.ico(0.012, 0), puff(), 0, 0, 0, FLAT)));
      m.receiveShadow = false;
      craft.add(m);
      return m;
    });
    ticks.push((env) => smoke.forEach((m, i) => {
      const u = wrap(env.t * 0.5 + i / 3, 1);
      m.position.set(-0.02 - u * 0.07, 0.11 + u * 0.09, Math.sin(u * 4 + i) * 0.008);
      m.scale.setScalar(Math.max(0.001, 0.5 + u * 1.5 - smooth((u - 0.7) / 0.3) * 1.95));
    }));
  }
  if (what === 'barge') {
    const gulls = flight({ key: 'nycGulls', n: 3, spread: 0.04, body: N.white, wing: '#d8dce6', size: 0.38 });
    craft.add(gulls);
    ticks.push((env) => {
      const a = env.t * 0.9;
      gulls.position.set(Math.cos(a) * 0.08, 0.16 + Math.sin(env.t * 1.7) * 0.01, Math.sin(a) * 0.06);
      gulls.rotation.y = -a;
      gulls.userData.flap(env.t);
    });
  }
  const roll = { tug: 0.035, sail: 0.03, watertaxi: 0.02, barge: 0.008 }[what];
  const float = sail(g, craft, path, BOAT_SPEED[what], s, roll, { heel: what === 'sail' ? -0.16 : 0 });
  if (!path) {
    const bow = { tug: 0.1, sail: 0.085, watertaxi: 0.11, barge: 0.14 }[what];
    g.add(ball(0.011, N.orange, bow + 0.06, 0.004, 0.03, null, 7, 5), cyl(0.003, 0.003, 0.012, 5, N.white, bow + 0.06, 0.016, 0.03, FLAT));
    g.add(P(bar([[bow - 0.01, 0.026, 0.004], [mm(bow + 0.03), 0.012, 0.02], [mm(bow + 0.056), 0.014, 0.03]], 0.0013, { sides: 3, seg: 6 }), '#e8c98a', 0, 0, 0, FLAT));
  }
  g.userData.tick = (env, ph = 0) => {
    float(env, ph);
    for (const t of ticks) t(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}
nycBoat.level = 'water';

// ---------------------------------------------------------------- the school bus

function schoolBusParts(Q, parked) {
  const Y = '#ffb81a';
  const W = 0.084;
  const p = [
    box(0.29, 0.008, 0.07, N.black, -0.005, 0.016, 0),
    box(0.23, 0.1, W, Y, -0.035, 0.07, 0),
    P(frustum(0.06, W - 0.006, 0.05, W - 0.016, 0.04), Y, 0.11, 0.02, 0),
    box(0.006, 0.026, 0.056, '#3a3640', 0.1385, 0.042, 0, FLAT),
    ...[0, 1, 2, 3].map((i) => box(0.0064, 0.0016, 0.05, '#9aa3ad', 0.1388, 0.033 + i * 0.006, 0, FLAT)),
    box(0.008, 0.008, W + 0.004, N.black, 0.146, 0.024, 0, FLAT),
    box(0.006, 0.01, W + 0.002, N.black, -0.152, 0.026, 0, FLAT),
    box(0.232, 0.006, W - 0.01, N.white, -0.035, 0.123, 0, FLAT),
    box(0.004, 0.036, W - 0.014, pane(), 0.0806, 0.096, 0, FLAT),
    box(0.003, 0.03, W - 0.03, N.glass, -0.1515, 0.096, 0, FLAT),
  ];
  const wins = [];
  for (let i = 0; i < 7; i++) wins.push([-0.135 + i * 0.03, 0.098, -0.135 + i * 0.03 + 0.022, 0.098, 0.024]);
  p.push(...bothSides(wins, N.glass, 0, W / 2 + 0.0008));
  for (const s of [-1, 1]) {
    // The three black rails down the side; the children at the windows.
    for (const y of [0.032, 0.05, 0.068]) p.push(box(0.226, 0.003, 0.002, N.black, -0.035, y, s * (W / 2 + 0.0008), FLAT));
    for (let i = 0; i < 7; i++) {
      if (Q() < 0.28) continue;
      const x = -0.124 + i * 0.03 + (Q() - 0.5) * 0.006;
      const y = 0.094 + Q() * 0.004;
      p.push(P(G.sph(1, 6, 4), HAIRS[(i * 2 + s + 8) % HAIRS.length], x, y + 0.005, s * (W / 2 + 0.0012), { s: [0.0085, 0.0062, 0.0022], noCast: true }));
      p.push(P(G.sph(1, 6, 4), SKIN[(i + (s > 0 ? 0 : 1)) % 3], x, y, s * (W / 2 + 0.0018), { s: [0.0068, 0.0072, 0.0024], noCast: true }));
    }
    p.push(...wheelParts(0.02, 0.012, N.chrome, 0.098, s * 0.036), ...wheelParts(0.02, 0.012, N.chrome, -0.09, s * 0.036));
    p.push(ball(0.0065, lit(), 0.139, 0.05, s * 0.03, FLAT), box(0.004, 0.012, 0.012, '#ff4a3a', -0.151, 0.05, s * 0.034, FLAT));
    p.push(box(0.006, 0.01, 0.004, N.black, 0.1, 0.07, s * 0.05, FLAT), bar1([[0.081, 0.09, s * 0.042], [0.1, 0.075, s * 0.05]], 0.0012, N.black, FLAT));
  }
  if (parked) {
    // The door folded open on the dark steps, on the kerb side.
    p.push(box(0.024, 0.072, 0.002, '#26252e', 0.064, 0.058, W / 2 + 0.0004, FLAT));
    for (const e of [-1, 1]) p.push(box(0.011, 0.068, 0.002, pane(), 0.064 + e * 0.019, 0.058, W / 2 + 0.005, { r: [0, e * 1.1, 0], noCast: true }));
    p.push(box(0.026, 0.004, 0.012, '#5d5866', 0.064, 0.022, W / 2 + 0.006, FLAT));
    // The stop arm out on the driver's side: a red octagon, white rim, no word.
    p.push(box(0.003, 0.003, 0.012, N.black, 0.03, 0.084, -W / 2 - 0.006, FLAT));
    p.push(P(G.cyl(0.016, 0.016, 0.003, 8), N.white, 0.03, 0.084, -W / 2 - 0.026, { r: [RIGHT, Math.PI / 8, 0] }), P(G.cyl(0.0138, 0.0138, 0.0036, 8), N.red, 0.03, 0.084, -W / 2 - 0.026, { r: [RIGHT, Math.PI / 8, 0], noCast: true }));
  } else {
    p.push(box(0.022, 0.07, 0.002, pane(), 0.064, 0.058, W / 2 + 0.0012, FLAT), box(0.002, 0.07, 0.003, N.black, 0.064, 0.058, W / 2 + 0.0014, FLAT));
    p.push(P(G.cyl(0.013, 0.013, 0.003, 8), N.red, 0.03, 0.084, -W / 2 - 0.0016, { r: [RIGHT, Math.PI / 8, 0], noCast: true }));
  }
  return p;
}

/**
 * A yellow school bus, 0.3 long, nose toward +X: the long hood and its grille, black rails down
 * its sides, a child's face at most windows, lamps on the roof. With a `path` it drives it;
 * without, it has stopped with its stop arm out and its lamps flashing, its door folded open,
 * and two children with satchels hop along the pavement and climb aboard.
 */
export function nycSchoolBus({ path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const craft = fuse(`nycSchoolBus|${s % 3}|${path ? 0 : 1}`, () => schoolBusParts(rng(s % 3 + 2), !path));
  g.add(craft);
  const flashers = [0, 1].map((j) => {
    const f = live(group());
    for (const x of [0.074, -0.146]) for (const z of [-0.03, 0.03]) f.add(box(0.008, 0.006, 0.008, glow(j ? '#ff3a2a' : '#ffb02a', j ? '#ff2a1a' : '#ff9a00', 1.3), x, 0.129, j ? z * 0.5 : z, FLAT));
    craft.add(f);
    return f;
  });
  const moving = drive(g, craft, path, 0.15, { offset: s * 3.3, bounce: 0.0012, rate: 8 });
  const ticks = [];
  if (moving) {
    ticks.push(moving);
    flashers.forEach((f) => {
      f.visible = false;
    });
  } else {
    const kids = [0, 1].map((j) => {
      const kid = rig({ coat: [N.pink, N.green][j], trousers: [N.navy, '#5a6a8a'][j], skin: SKIN[(s + j) % 3], hair: HAIRS[(s + j * 3) % HAIRS.length], k: 0.44, key: `bus${j}`, extras: [box(0.018, 0.02, 0.01, [N.blue, N.orange][j], 0, 0.038, -0.013), box(0.012, 0.003, 0.0104, tone([N.blue, N.orange][j], -0.15), 0, 0.044, -0.013, FLAT)] });
      g.add(kid.g);
      return kid;
    });
    ticks.push((env, ph) => {
      flashers.forEach((f, j) => {
        f.visible = wrap(env.t * 1.6 + j * 0.5 + ph, 1) < 0.5;
      });
      kids.forEach((kid, j) => {
        // Along the pavement to the door, a quarter turn, up the step, in.
        const u = wrap(env.t * 0.16 + j * 0.42 + ph, 1);
        const run = smooth(u / 0.7);
        const inz = smooth((u - 0.72) / 0.16);
        kid.g.visible = u < 0.9;
        kid.g.position.set(-0.12 + run * 0.184, Math.abs(Math.sin(env.t * 7 + j * 2)) * 0.005 * (u < 0.7 ? 1 : 0) + inz * 0.01, 0.075 - inz * 0.02);
        kid.g.rotation.y = RIGHT + inz * RIGHT;
        stride(kid, env.t * 7 + j * 2, u < 0.88 ? 0.45 : 0);
      });
    });
  }
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the court

/** Chain-link as strokes on a panel `len` by `h` (XY, centred on x = 0): two families of diagonals. */
function lattice(len, h, pitch) {
  const out = [];
  for (let k = -h; k < len; k += pitch) {
    const x0 = Math.max(0, k);
    const x1 = Math.min(len, k + h);
    if (x1 - x0 < 0.002) continue;
    out.push([x0 - len / 2, x0 - k, x1 - len / 2, x1 - k, 0.0011]);
    out.push([len / 2 - x0, x0 - k, len / 2 - x1, x1 - k, 0.0011]);
  }
  return out;
}

/**
 * A caged basketball court, 0.4 by 0.26: a painted court with its lines and keys, a hoop with a
 * backboard and a net at each end, chain-link all round on posts with a gap for the gate, a bench
 * inside with a boom box on it. Four players, two shirts against two: one drives up the court
 * and shoots, a defender jumps to block, the ball drops through the net, the rebound is taken,
 * and play turns round.
 */
export function nycCourt({ seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 29 + 3);
  const add = (...m) => g.add(...m);
  const W = 0.38;
  const D = 0.24;
  const RIM = 0.15;
  const [ground, paint] = pick(Q, [['#4f8a62', '#c8602a'], ['#c8642a', '#3f6aa8'], ['#3f6aa8', '#d8a83a'], ['#5d5866', '#c8402c']]);
  add(box(W + 0.02, 0.004, D + 0.02, '#8a8496', 0, 0.002, 0), box(W - 0.01, 0.0012, D - 0.016, ground, 0, 0.0046, 0, FLAT));
  for (const sx of [-1, 1]) add(box(0.07, 0.0014, 0.06, paint, sx * (W / 2 - 0.045), 0.0049, 0, FLAT));
  add(cyl(0.03, 0.03, 0.0014, 12, paint, 0, 0.0049, 0, FLAT));
  const lines = [
    [-W / 2 + 0.01, -D / 2 + 0.015, W / 2 - 0.01, -D / 2 + 0.015, 0.002], [-W / 2 + 0.01, D / 2 - 0.015, W / 2 - 0.01, D / 2 - 0.015, 0.002],
    [-W / 2 + 0.01, -D / 2 + 0.015, -W / 2 + 0.01, D / 2 - 0.015, 0.002], [W / 2 - 0.01, -D / 2 + 0.015, W / 2 - 0.01, D / 2 - 0.015, 0.002],
    [0, -D / 2 + 0.015, 0, D / 2 - 0.015, 0.002],
  ];
  for (const sx of [-1, 1]) {
    lines.push([sx * (W / 2 - 0.08), -0.03, sx * (W / 2 - 0.08), 0.03, 0.002], [sx * (W / 2 - 0.01), -0.03, sx * (W / 2 - 0.08), -0.03, 0.002], [sx * (W / 2 - 0.01), 0.03, sx * (W / 2 - 0.08), 0.03, 0.002]);
    const arc = [];
    for (let i = 0; i <= 8; i++) {
      const a = -RIGHT + (i / 8) * Math.PI;
      arc.push([sx * (W / 2 - 0.02 - Math.cos(a) * 0.1), Math.sin(a) * 0.09]);
    }
    for (let i = 0; i < 8; i++) lines.push([arc[i][0], arc[i][1], arc[i + 1][0], arc[i + 1][1], 0.002]);
  }
  const circ = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * TAU;
    circ.push([Math.cos(a) * 0.03, Math.sin(a) * 0.03]);
  }
  for (let i = 0; i < 10; i++) lines.push([circ[i][0], circ[i][1], circ[i + 1][0], circ[i + 1][1], 0.002]);
  add(inked(lines, N.white, 0, 0.0062, 0, { r: [-RIGHT, 0, 0], noCast: true }));
  // The hoops: pole, arm, backboard with its square, rim, net.
  const net = mat('#ffffff', { transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.004);
    add(cyl(0.003, 0.004, RIM + 0.005, 6, '#3a3640', x, mm((RIM + 0.005) / 2), 0), bar1([[x, RIM - 0.004, 0], [x - sx * 0.016, RIM + 0.008, 0]], 0.0025, '#3a3640'));
    add(box(0.003, 0.034, 0.05, N.white, x - sx * 0.018, RIM + 0.012, 0), box(0.0036, 0.011, 0.016, '#c8402c', x - sx * 0.018, RIM + 0.007, 0, FLAT));
    add(P(G.tor(0.009, 0.0012, 3, 10), N.orange, x - sx * 0.029, RIM, 0, { r: [RIGHT, 0, 0], noCast: true }));
    add(P(G.cyl(0.009, 0.0055, 0.013, 8), net, x - sx * 0.029, RIM - 0.0075, 0, FLAT));
  }
  // Chain-link all round on posts, a gap for the gate at the front.
  const panel = mat('#cdd3dc', { transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const FH = 0.15;
  const side = (len, x, z, ry, gap = 0) => {
    const parts = gap ? [[-len / 4 - gap / 4, len / 2 - gap / 2], [len / 4 + gap / 4, len / 2 - gap / 2]] : [[0, len]];
    for (const [cx, l] of parts) {
      const at = [mm(x + Math.cos(ry) * cx), mm(z - Math.sin(ry) * cx)];
      add(box(mm(l), FH, 0.001, panel, at[0], FH / 2, at[1], { r: [0, ry, 0], noCast: true }));
      add(inked(lattice(mm(l), FH, 0.014), '#aab3c0', at[0], 0, at[1], { r: [0, ry, 0], noCast: true }));
      add(inked(lattice(mm(l), FH, 0.014), '#aab3c0', at[0], 0, at[1], { r: [0, ry + Math.PI, 0], noCast: true }));
      add(box(mm(l), 0.003, 0.003, '#8a93a0', at[0], FH, at[1], { r: [0, ry, 0], noCast: true }));
      add(box(mm(l), 0.002, 0.002, '#8a93a0', at[0], 0.006, at[1], { r: [0, ry, 0], noCast: true }));
    }
    const n = Math.max(2, Math.round(len / 0.1));
    const posts = [];
    for (let i = 0; i <= n; i++) posts.push(-len / 2 + (len * i) / n);
    const keep = gap ? [...posts.filter((u) => Math.abs(u) > gap / 2 + 0.02), -gap / 2, gap / 2] : posts;
    for (const u of keep) add(cyl(0.0024, 0.0024, FH + 0.006, 5, '#8a93a0', mm(x + Math.cos(ry) * u), mm((FH + 0.006) / 2), mm(z - Math.sin(ry) * u), FLAT));
  };
  side(W + 0.02, 0, -D / 2 - 0.01, 0);
  side(W + 0.02, 0, D / 2 + 0.01, 0, 0.06);
  side(D + 0.02, -W / 2 - 0.01, 0, RIGHT);
  side(D + 0.02, W / 2 + 0.01, 0, RIGHT);
  // The bench inside by the gate, a boom box and a bottle on it, a towel over the end.
  const bz = D / 2 - 0.004;
  add(box(0.08, 0.004, 0.014, N.woodDark, 0.1, 0.022, bz), box(0.004, 0.02, 0.012, N.iron, 0.066, 0.01, bz, FLAT), box(0.004, 0.02, 0.012, N.iron, 0.134, 0.01, bz, FLAT));
  add(box(0.03, 0.016, 0.01, '#3a3640', 0.11, 0.032, bz), ...[-1, 1].map((e) => cyl(0.005, 0.005, 0.002, 8, '#c8ccd6', 0.11 + e * 0.008, 0.032, bz + 0.0055, { r: [RIGHT, 0, 0], noCast: true })));
  add(box(0.016, 0.002, 0.003, '#c8ccd6', 0.11, 0.042, bz, FLAT));
  add(cyl(0.004, 0.004, 0.016, 6, '#7fd4e8', 0.08, 0.032, bz, FLAT), box(0.014, 0.003, 0.016, N.white, 0.13, 0.0255, bz, FLAT), box(0.014, 0.012, 0.002, N.white, 0.13, 0.019, bz - 0.0085, FLAT));
  // The players.
  const shirts = pick(Q, [[N.red, N.white], [N.blue, N.yellow], ['#2fb8a8', N.orange], [N.green, '#7a5cc9']]);
  const players = [0, 1, 2, 3].map((j) => {
    const R0 = rig({ coat: shirts[j % 2], trousers: tone(shirts[j % 2], -0.2), skin: SKIN[(s + j) % 3], hair: HAIRS[(s + j * 2) % HAIRS.length], bare: true, shoes: N.white, k: 0.66, key: `baller${j}` });
    add(R0.g);
    return R0;
  });
  const ball2 = live(ball(0.0072, N.orange, 0, 0, 0, null, 8, 6));
  add(ball2);
  // Where each role stands with the attack going toward +x: leader, teammate, defender, other.
  const T_ = [0.06, 0.07];
  const D_ = [0.128, -0.01];
  const O_ = [-0.02, 0.08];
  const roleOf = (j, dir) => (dir > 0 ? ['L', 'D', 'T', 'O'] : ['D', 'L', 'O', 'T'])[j];
  const place = (role, dir, c, j, t) => {
    const wob = (v, f) => v + Math.sin(t * f + j * 2) * 0.008;
    if (role === 'L') return [dir * (-0.13 + smooth(c / 0.55) * 0.21), -0.05];
    if (role === 'T') return [dir * wob(T_[0], 1.7), wob(T_[1], 1.3)];
    if (role === 'D') return [dir * wob(D_[0], 1.1), wob(D_[1], 1.5)];
    return [dir * wob(O_[0], 1.4), wob(O_[1], 1.2)];
  };
  const ATK = 1 / 0.4;
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3;
    const T0 = wrap(t / ATK, 2);
    const dir = T0 < 1 ? 1 : -1;
    const c = wrap(T0, 1);
    const pos = players.map((R0, j) => {
      const now = place(roleOf(j, dir), dir, c, j, t);
      if (c >= 0.25) return now;
      // Coming over from where the last attack left them.
      const was = place(roleOf(j, -dir), -dir, 1, j, t - c * ATK);
      const k = smooth(c / 0.25);
      return [was[0] + (now[0] - was[0]) * k, was[1] + (now[1] - was[1]) * k];
    });
    const L = dir > 0 ? 0 : 1;
    const Dj = dir > 0 ? 1 : 0;
    const hoopX = dir * (W / 2 - 0.033);
    const jumpL = hump(c, 0.5, 0.72) * 0.03;
    const jumpD = hump(c, 0.53, 0.75) * 0.024;
    const [lx, lz] = pos[L];
    if (c < 0.6) {
      // Dribbling at the leader's side, gathered up to shoot; at first, picked up from under the net.
      const hold = smooth((c - 0.4) / 0.08);
      ball2.position.set(lx + dir * (0.012 - hold * 0.004), (0.008 + Math.abs(Math.sin(t * 9)) * 0.028) * (1 - hold) + (0.1 + jumpL) * hold, lz + 0.012 * (1 - hold));
      if (c < 0.1) {
        const k = smooth(c / 0.1);
        const ox = -dir * (W / 2 - 0.033);
        ball2.position.set(ox + (ball2.position.x - ox) * k, 0.046 + (ball2.position.y - 0.046) * k + Math.sin(k * Math.PI) * 0.02, ball2.position.z * k);
      }
    } else {
      const u = clamp01((c - 0.6) / 0.28);
      const sy = 0.1 + hump(0.6, 0.5, 0.72) * 0.03;
      const top = RIM + 0.004;
      ball2.position.set(lx + dir * 0.008 + (hoopX - lx - dir * 0.008) * u, sy + (top - sy) * u + Math.sin(u * Math.PI) * 0.07, lz * (1 - u));
      if (c > 0.88) ball2.position.y = top - (c - 0.88) * 0.9;
    }
    players.forEach((R0, j) => {
      const [x, z] = pos[j];
      const jump = j === L ? jumpL : j === Dj ? jumpD : 0;
      R0.g.position.set(x, jump, z);
      R0.g.rotation.y = j === L ? dir * RIGHT : Math.atan2(ball2.position.x - x, ball2.position.z - z);
      stride(R0, t * 9 + j, jump > 0.002 ? 0 : 0.35);
      if (jump > 0.002) R0.arms.forEach((a) => a.rotation.set(-2.8, 0, 0));
      else if (j === L && c > 0.45 && c < 0.6) R0.arms.forEach((a) => a.rotation.set(-2.2, 0, 0));
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// @@END
