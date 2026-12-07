// London: what the whole city shares. Props are built the way docs/modelling.md says; the list of
// kinds, their arguments and sizes is the table "What the whole city shares" in docs/london.md.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z; a row (a terrace, a bridge) runs along X. Vehicles and boats have their nose toward +X and,
// given a `path` of [x, z] points relative to their origin, travel it at an even pace, turned the
// way they go. Whatever moves is a plain function of env.t, and is marked live or is a fused figure.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, P, group, geo, mat, glow, frustum, archWall, pierced, turned, squareDome, bar, ridgeRoof, polySlab, warp } from '../../kit.js';
import { fuse, live, ghost, personParts, SKIN, smooth, hump, clamp01, span, sinceOf, duckParts } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(r, w, h), c, x, y, z, o);
const STILL = { t: 0, since: -1, party: 0 };

function rng(seed) {
  let a = (Math.imul((seed | 0) + 23, 2654435761) >>> 0) || 1;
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

/** London's own colours. */
const L = {
  red: '#d9262c', redDark: '#a91c24', black: '#26252e', iron: '#2f2d38', white: '#fffaf0', cream: '#f7efde',
  stone: '#eadfc6', stoneDark: '#cfc2a4', slate: '#6c7890', glass: '#42537a', gold: '#ffc93c', brass: '#e0a83a',
  bronze: '#3f8a72', bronzeDark: '#2d6b58', leaf: '#3fb85a', leafDark: '#2a9a4c', leafLight: '#7ed65a',
  wood: '#c9925e', woodDark: '#8e5a36', timber: '#2f2730', brick: '#b98a5c', brickRed: '#c5523c', pot: '#e0865a',
  navy: '#1f3f7a', blue: '#2f6fd0', yellow: '#ffcb47', pink: '#ff8fb0', teal: '#2fb8a8', orange: '#f08a3c', violet: '#8f6fd0',
};
const COATS = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#1f3f7a', '#8a6a4a'];
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false });

// ---------------------------------------------------------------- shapes of our own

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Flat strokes in the XY plane, facing +z: each [x0, y0, x1, y1, thickness]. Glazing bars in a
 * window opening, the timbers of a framed wall, the planks of a door: two triangles apiece.
 */
function strokes(list) {
  return geo(`strokes|${JSON.stringify(list)}`, () => {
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

/** Iron railings along X standing on y = 0: two rails and thin uprights, as one shape. */
function fence(length, h, { pitch = 0.02, t = 0.0035 } = {}) {
  return geo(`fence|${length}|${h}|${pitch}|${t}`, () => {
    const parts = [];
    for (const [y, tt] of [[h - t * 1.7, t], [h * 0.16, t * 0.8]]) parts.push(new THREE.BoxGeometry(length, tt, tt).translate(0, y, 0));
    const n = Math.max(1, Math.round(length / pitch));
    for (let i = 0; i <= n; i++) parts.push(new THREE.CylinderGeometry(t * 0.45, t * 0.45, h, 3, 1, true).translate((i / n - 0.5) * (length - t), h / 2, 0));
    return mergeGeometries(parts);
  });
}

/** An upright prism over a ground outline of [x, z] points. */
const prism = (points, y0, h) => geo(`prism|${JSON.stringify(points)}|${y0}|${h}`, () => polySlab(points, y0, h));

/** A tub of flowers: pot, bush, two blooms. */
function tubParts(x, y, z, bloom, k = 1) {
  return [
    cyl(0.012 * k, 0.009 * k, 0.016 * k, 6, L.pot, x, y + 0.008 * k, z),
    P(G.ico(0.014 * k, 0), L.leaf, x, y + 0.024 * k, z, FLAT),
    box(0.008 * k, 0.008 * k, 0.008 * k, bloom, x + 0.007 * k, y + 0.034 * k, z + 0.004 * k, { r: [0.5, 0.6, 0.2], noCast: true }),
    box(0.007 * k, 0.007 * k, 0.007 * k, bloom, x - 0.008 * k, y + 0.03 * k, z + 0.006 * k, { r: [0.2, 0.3, 0.7], noCast: true }),
  ];
}

// ---------------------------------------------------------------- following a path

/**
 * A route through [x, z] points for something that travels at `speed` tiles a second. A closed
 * loop (last point on the first) is gone round and round; an open line is gone along, turned
 * round on the spot at its end, and come back. Returns (t, out) -> out { x, z, turn }, `turn`
 * being the rotation about Y for a model whose nose points to +X; and `corners` to hand to span().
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
  const ROUND = 0.07; // how far from a corner the nose begins to come round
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
  return { at, corners: pts.map(([x, z]) => [x, 0.02, z]), total };
}
const SPOT = { x: 0, z: 0, turn: 0 };

// ---------------------------------------------------------------- terrace
// London's fabric. A row is dealt from its seed: no two houses of it have the same width, height,
// colour or door, and each style is a different house altogether, not one box in eight paints.

const FRONT = 0.064;
const BACK = -0.1;
const T = 0.01;
const DOORS = ['#c8232c', '#1f3f7a', '#1f6b4a', '#f2b620', '#26252e', '#2f9fb0', '#7a3fa0', '#e8793a'];
const POTS = ['#e0865a', '#f0d9a8', '#c96a48'];
const SLATES = ['#6c7890', '#5f6b85', '#7a86a0'];

/** The block of a house behind its front wall, from the back of the plot up to `front`. */
function body(H, w, h, wall, front = FRONT, y = 0) {
  const d = mm(front - T - BACK);
  H.add(box(w, h, d, wall, 0, y + h / 2, BACK + d / 2));
}
const glassPlate = (H, w, h, y, front = FRONT, x = 0, c = L.glass) => H.add(box(mm(w), mm(h), 0.002, c, x, y + h / 2, front - T + 0.0012, FLAT));

/** The bars of sash windows for a list of `pierced` holes: a meeting rail and `v` uprights each. */
function sashList(holes, v = 1) {
  const list = [];
  for (const [x, y, wide, tall, kind] of holes) {
    if (kind === 2) {
      list.push([x - wide / 2, y + wide / 2, x + wide / 2, y + wide / 2, 0.003], [x, y, x, y + wide, 0.003]);
      continue;
    }
    const top = y + tall + (kind === 1 ? wide / 2 : 0);
    list.push([x - wide / 2, y + tall * 0.52, x + wide / 2, y + tall * 0.52, 0.004]);
    for (let i = 1; i <= v; i++) list.push([x - wide / 2 + (wide * i) / (v + 1), y, x - wide / 2 + (wide * i) / (v + 1), top, 0.0026]);
  }
  return list;
}
const sashes = (H, holes, y, front = FRONT, v = 1, c = '#ffffff') => holes.length && H.add(inked(sashList(holes, v), c, 0, y, front - T + 0.005));

/** A door leaf in its opening, with a knob; `fan` draws the spokes of a fanlight over it. */
function doorLeaf(H, x, y, wide, tall, color, { fan = false, front = FRONT, planks = false } = {}) {
  H.add(box(wide, tall, 0.003, color, x, y + tall / 2, front - T + 0.004, FLAT));
  H.add(box(0.004, 0.004, 0.003, gold(), x + wide * 0.28, y + tall * 0.5, front - T + 0.0065, FLAT));
  const list = [];
  if (fan) for (const a of [-0.9, -0.3, 0.3, 0.9]) list.push([0, 0, Math.sin(a) * wide * 0.5, Math.cos(a) * wide * 0.5, 0.0022]);
  if (list.length) H.add(inked(list, '#ffffff', x, y + tall, front - T + 0.005));
  if (planks) {
    const n = Math.max(2, Math.round(wide / 0.016));
    const lines = [];
    for (let i = 1; i < n; i++) lines.push([-wide / 2 + (wide * i) / n, 0.002, -wide / 2 + (wide * i) / n, tall - 0.002, 0.0016]);
    H.add(inked(lines, tone(color, -0.14), x, y, front - T + 0.0058));
  }
}

/** The steps to a front door, and the area railings either side of them. */
function frontArea(H, dx, w, { stepW = 0.05, rise = 0.012, front = FRONT, rails = L.iron, area = true, color = L.stone } = {}) {
  H.add(box(stepW, rise, 0.034, color, dx, rise / 2, front + 0.017));
  H.add(box(mm(stepW + 0.008), mm(rise / 2), 0.012, color, dx, rise / 4, front + 0.04));
  H.step = [dx, rise, front + 0.02];
  if (!rails) return;
  for (const s of [-1, 1]) {
    const edge = (s * w) / 2;
    const inner = dx + s * (stepW / 2 + 0.003);
    const len = mm(Math.abs(edge - inner) - 0.002);
    if (len < 0.026 || s * (edge - inner) < 0) continue;
    const cx = (edge + inner) / 2;
    if (area) H.add(box(len, 0.002, 0.03, '#4a4458', cx, 0.001, front + 0.017, FLAT));
    H.add(P(fence(len, 0.036), rails, cx, 0, front + 0.034, FLAT));
    H.add(P(fence(0.03, 0.036), rails, inner, 0, front + 0.019, { r: [0, RIGHT, 0], noCast: true }));
  }
}

/** A chimney stack with its row of pots (along Z). Returns the top of the pots. */
function stackOn(H, x, y, z, { w = 0.034, d = 0.08, h = 0.07, pots = 3, brick = L.brick } = {}) {
  H.add(box(w, h, d, brick, x, y + h / 2, z));
  H.add(box(mm(w + 0.008), 0.007, mm(d + 0.008), tone(brick, -0.07), x, y + h + 0.0035, z, FLAT));
  const pitch = pots > 1 ? Math.min(0.02, (d - 0.014) / (pots - 1)) : 0;
  for (let i = 0; i < pots; i++) {
    const tall = i % 3 === 1 ? 0.034 : 0.024;
    H.add(cyl(0.006, 0.009, tall, 5, POTS[(i + H.i) % POTS.length], x, y + h + 0.007 + tall / 2, mm(z + (i - (pots - 1) / 2) * pitch)));
  }
  H.stack = [x, y + h + 0.04, z];
  return H.stack;
}

/** Windows on the back wall: flat, but nobody lives at the back. */
function backWindows(H, w, ys, cols) {
  const list = [];
  for (const y of ys) for (let c = 0; c < cols; c++) list.push([mm((c - (cols - 1) / 2) * (w / cols)), y, mm((c - (cols - 1) / 2) * (w / cols)), y + 0.036, 0.028]);
  H.add(inked(list, L.glass, 0, 0, BACK - 0.001, { r: [0, Math.PI, 0], noCast: true }));
}

/** A slate roof whose ridge runs along the row. */
const roofAlong = (H, w, y, rise, color, front = FRONT, over = 0) => {
  const d = mm(front - T - BACK + over);
  H.add(P(ridgeRoof(d, w, rise), color, 0, y, BACK + (front - T - BACK) / 2, { r: [0, RIGHT, 0] }));
};

// Georgian: brown stock brick over a white ground floor, tall sashes on the first floor, a fanlight
// over a coloured door, area railings, a parapet that hides the roof, and a great stack of pots.
function georgian(H) {
  const { w, Q, add, k } = H;
  const brick = pick(Q, ['#b98a5c', '#c99b63', '#a97a52', '#d1a66d']);
  const white = L.cream;
  const g0 = mm(0.09 * k);
  const ups = (H.tall ? [0.11, 0.088, 0.066] : [0.11, 0.08]).map((v) => mm(v * k));
  const upper = mm(ups.reduce((a, b) => a + b, 0));
  const h = mm(g0 + upper);
  const cols = w >= 0.26 ? 3 : w >= 0.15 ? 2 : 1;
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  const dc = Q() < 0.5 ? 0 : cols - 1;
  const dx = at(dc);
  body(H, w, h, brick);
  const dh = mm(g0 - 0.041);
  const gh = [[dx, 0.012, 0.034, dh, 1]];
  for (let c = 0; c < cols; c++) if (c !== dc) gh.push([at(c), 0.03, 0.032, mm(g0 - 0.048), 0]);
  add(P(pierced(w, g0, T, gh), white, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, g0 - 0.006, 0.003);
  sashes(H, gh.slice(1), 0);
  doorLeaf(H, dx, 0.012, 0.034, dh, pick(Q, DOORS), { fan: true });
  frontArea(H, dx, w);
  // The channelled joints of the stucco.
  add(inked([[-w / 2, g0 * 0.36, w / 2, g0 * 0.36, 0.002], [-w / 2, g0 * 0.68, w / 2, g0 * 0.68, 0.002]].filter(() => cols > 1), L.stoneDark, 0, 0, FRONT + 0.0008));

  const holes = [];
  let y = 0;
  ups.forEach((fh, f) => {
    const y0 = mm(y + (f === 0 ? 0.014 : 0.018));
    const tall = mm(fh - (f === 0 ? 0.034 : 0.036));
    for (let c = 0; c < cols; c++) {
      holes.push([at(c), y0, 0.03, tall, 0]);
      H.sills.push([at(c), g0 + y0, FRONT, 0.03, tall]);
    }
    y += fh;
  });
  const par = 0.024;
  add(P(pierced(w, mm(upper + par), T, holes), brick, 0, g0, FRONT - T));
  glassPlate(H, w - 0.01, upper - 0.012, g0 + 0.006);
  sashes(H, holes, g0);
  add(box(w, 0.007, 0.006, white, 0, g0 + 0.0035, FRONT + 0.002, FLAT));
  add(box(w, 0.006, 0.007, white, 0, h + 0.004, FRONT + 0.0025, FLAT));
  add(box(mm(w + 0.004), 0.005, mm(T + 0.006), white, 0, h + par + 0.0025, FRONT - T / 2, FLAT));
  if (Q() < 0.5) {
    // An iron balcony right across the first floor.
    add(box(mm(w * 0.94), 0.005, 0.02, L.stoneDark, 0, g0 + 0.0095, FRONT + 0.01));
    add(P(fence(mm(w * 0.92), 0.024, { pitch: 0.014, t: 0.003 }), L.iron, 0, g0 + 0.012, FRONT + 0.018, FLAT));
  }
  roofAlong(H, w, h, 0.03, pick(Q, SLATES));
  const sx = (dc === 0 ? 1 : -1) * (w / 2 - 0.02);
  stackOn(H, sx, h, -0.02, { d: 0.09, h: mm(0.07 + Q() * 0.02), pots: 3 + Math.floor(Q() * 3), brick: tone(brick, -0.06) });
  backWindows(H, w, [g0 * 0.4, ...ups.map((_, f) => g0 + ups.slice(0, f).reduce((a, b) => a + b, 0) + 0.02)], Math.min(2, cols));
  H.top = h + par;
  H.line = [-sx, h + 0.03, -0.02];
}

// Stucco: all white, four storeys, a porch on two columns with a balcony run over it, hoods over
// the tall first-floor windows, a heavy cornice and a balustrade against the sky.
function stucco(H) {
  const { w, Q, add, k } = H;
  const wall = pick(Q, ['#fdf6e6', '#f7efdc', '#fffaf0', '#f4ead6']);
  const shade = tone(wall, -0.09);
  const g0 = mm(0.092 * k);
  const ups = (H.tall ? [0.112, 0.088, 0.064] : [0.112, 0.082]).map((v) => mm(v * k));
  const upper = mm(ups.reduce((a, b) => a + b, 0));
  const h = mm(g0 + upper);
  const cols = w >= 0.26 ? 3 : w >= 0.15 ? 2 : 1;
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  const dc = Q() < 0.5 ? 0 : cols - 1;
  const dx = at(dc);
  body(H, w, h, wall);
  const holes = [[dx, 0.012, 0.032, mm(g0 - 0.034), 0]];
  for (let c = 0; c < cols; c++) if (c !== dc) holes.push([at(c), 0.03, 0.032, mm(g0 - 0.05), 1]);
  let y = g0;
  const hoods = [];
  ups.forEach((fh, f) => {
    const y0 = mm(y + (f === 0 ? 0.014 : 0.018));
    const tall = mm(fh - (f === 0 ? 0.04 : 0.036));
    for (let c = 0; c < cols; c++) {
      holes.push([at(c), y0, 0.03, tall, 0]);
      H.sills.push([at(c), y0, FRONT, 0.03, tall]);
      if (f === 0) hoods.push([at(c), y0 + tall]);
    }
    y += fh;
  });
  add(P(pierced(w, h, T, holes), wall, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, h - 0.012, 0.004);
  sashes(H, holes.slice(1), 0);
  doorLeaf(H, dx, 0.012, 0.032, mm(g0 - 0.046), pick(Q, ['#26252e', '#1f3f7a', '#26252e', '#1f6b4a', '#c8232c']));
  add(inked([0.3, 0.52, 0.74].map((u) => [-w / 2, g0 * u, w / 2, g0 * u, 0.002]), shade, 0, 0, FRONT + 0.0008));
  frontArea(H, dx, w, { color: wall });
  // The porch: two columns, an entablature, and the balcony that runs on over it.
  const pz = FRONT + 0.03;
  for (const s of [-1, 1]) {
    add(cyl(0.006, 0.0072, mm(g0 - 0.03), 6, wall, dx + s * 0.022, 0.012 + (g0 - 0.03) / 2, pz));
    add(box(0.017, 0.005, 0.017, wall, dx + s * 0.022, g0 - 0.0155, pz, FLAT));
  }
  add(box(0.064, 0.016, 0.046, wall, dx, g0 - 0.005, FRONT + 0.021));
  add(box(0.07, 0.004, 0.05, shade, dx, g0 + 0.005, FRONT + 0.022, FLAT));
  add(box(mm(w * 0.96), 0.005, 0.022, shade, 0, g0 + 0.0045, FRONT + 0.011));
  add(P(fence(mm(w * 0.94), 0.024, { pitch: 0.014, t: 0.003 }), L.iron, 0, g0 + 0.007, FRONT + 0.019, FLAT));
  add(P(fence(0.064, 0.024, { pitch: 0.014, t: 0.003 }), L.iron, dx, g0 + 0.007, FRONT + 0.043, FLAT));
  const pedi = Q() < 0.5;
  for (const [x, top] of hoods) {
    add(box(0.042, 0.005, 0.01, wall, x, top + 0.007, FRONT + 0.004));
    if (pedi) add(P(G.cyl(0.02, 0.02, 0.008, 3), wall, x, top + 0.0145, FRONT + 0.003, { r: [RIGHT, 0, 0], s: [1.05, 1, 0.5] }));
  }
  add(box(mm(w + 0.006), 0.007, 0.016, wall, 0, h - 0.004, FRONT + 0.004));
  add(box(mm(w + 0.012), 0.005, 0.022, shade, 0, h + 0.002, FRONT + 0.005));
  const sx = (dc === 0 ? 1 : -1) * (w / 2 - 0.02);
  if (Q() < 0.5 || w < 0.2) {
    add(P(fence(mm(w - 0.004), 0.024, { pitch: 0.012, t: 0.0052 }), wall, 0, h + 0.0045, FRONT - 0.004));
    add(box(w, 0.012, mm(FRONT - BACK - 0.02), '#c8c2d4', 0, h + 0.002, (FRONT + BACK) / 2 - 0.006, FLAT));
    H.top = h + 0.008;
  } else {
    // A slate mansard with two dormers instead.
    const d = mm(FRONT - BACK - 0.004);
    add(P(frustum(w, d, mm(w - 0.01), mm(d - 0.06), 0.05), SLATES[H.i % 3], 0, h + 0.0045, (FRONT + BACK) / 2 - 0.004));
    for (const s of w > 0.22 ? [-1, 1] : [0]) {
      add(box(0.032, 0.034, 0.03, wall, s * w * 0.22, h + 0.024, FRONT - 0.026));
      add(box(0.02, 0.022, 0.003, L.glass, s * w * 0.22, h + 0.024, FRONT - 0.0105, FLAT));
      add(box(0.038, 0.004, 0.034, shade, s * w * 0.22, h + 0.043, FRONT - 0.025, FLAT));
    }
    H.top = h + 0.054;
  }
  stackOn(H, sx, h, -0.03, { d: 0.07, h: 0.085, pots: 3 + Math.floor(Q() * 2), brick: tone(wall, -0.05) });
  backWindows(H, w, [g0 * 0.4, g0 + 0.02, g0 + ups[0] + 0.02], Math.min(2, cols));
}

// Pastel: Notting Hill. Each house its own sugar colour with white round every window, a white
// cornice, a little hood over a door in a colour that argues with the wall.
const SUGAR = ['#ff9fb8', '#8fd3f4', '#ffe27a', '#a6e3b8', '#c8b2f4', '#ffb98c', '#7fdccb', '#f4a6e0'];
function pastel(H) {
  const { w, Q, add, k } = H;
  const wall = SUGAR[(H.deal + H.i * 3) % SUGAR.length];
  const white = '#fffdf6';
  const g0 = mm(0.086 * k);
  const ups = (H.tall ? [0.09, 0.08, 0.062] : [0.09, 0.07]).map((v) => mm(v * k));
  const upper = mm(ups.reduce((a, b) => a + b, 0));
  const h = mm(g0 + upper);
  const cols = w >= 0.27 ? 3 : w >= 0.15 ? 2 : 1;
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  const dc = Q() < 0.5 ? 0 : cols - 1;
  const dx = at(dc);
  body(H, w, h, wall);
  const holes = [[dx, 0.012, 0.03, mm(g0 - 0.036), 0]];
  for (let c = 0; c < cols; c++) if (c !== dc) holes.push([at(c), 0.028, 0.032, mm(g0 - 0.05), 0]);
  let y = g0;
  ups.forEach((fh, f) => {
    const y0 = mm(y + 0.016);
    const tall = mm(fh - 0.036);
    for (let c = 0; c < cols; c++) {
      holes.push([at(c), y0, 0.028, tall, f === 0 && H.i % 2 ? 1 : 0]);
      H.sills.push([at(c), y0, FRONT, 0.028, tall]);
    }
    y += fh;
  });
  const par = 0.02;
  // The coloured wall with wide openings, and the white frames standing in them.
  const wide = holes.map(([x, yy, ww, tt, kind], i) => [x, mm(yy - (i ? 0.004 : 0)), mm(ww + 0.01), mm(tt + (i ? 0.008 : 0.005)), kind]);
  add(P(pierced(w, mm(h + par), 0.004, wide), wall, 0, 0, FRONT - 0.004));
  add(P(pierced(mm(w - 0.004), mm(h - 0.004), 0.006, holes), white, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, h - 0.012, 0.004);
  sashes(H, holes.slice(1), 0);
  doorLeaf(H, dx, 0.012, 0.03, mm(g0 - 0.048), pick(Q, DOORS.filter((c) => c !== '#26252e')));
  add(box(0.05, 0.005, 0.02, white, dx, g0 - 0.012, FRONT + 0.01));
  for (const s of [-1, 1]) add(box(0.005, 0.012, 0.012, white, dx + s * 0.02, g0 - 0.02, FRONT + 0.006, FLAT));
  frontArea(H, dx, w, { color: white });
  add(box(w, 0.006, 0.006, white, 0, g0 + 0.003, FRONT + 0.002, FLAT));
  add(box(mm(w + 0.004), 0.007, 0.012, white, 0, h + 0.004, FRONT + 0.004));
  add(box(mm(w + 0.004), 0.004, 0.01, white, 0, h + par + 0.002, FRONT - 0.002, FLAT));
  roofAlong(H, w, h, 0.028, pick(Q, SLATES));
  const sx = (dc === 0 ? 1 : -1) * (w / 2 - 0.02);
  stackOn(H, sx, h, -0.02, { d: 0.07, h: 0.066, pots: 2 + Math.floor(Q() * 3), brick: tone(wall, -0.04) });
  backWindows(H, w, [g0 * 0.4, g0 + 0.02], Math.min(2, cols));
  H.top = h + par;
  H.line = [-sx, h + 0.028, -0.02];
}

/** A door colour for house i of a row: neighbours never share one. */
const doorOf = (H, list = DOORS) => list[(H.deal * 5 + H.i * 3) % list.length];
/** Stone heads over a list of holes, standing a little proud of the wall. */
function heads(H, holes, y, color, { front = FRONT, over = 0.008, h = 0.006 } = {}) {
  for (const [x, y0, wide, tall, kind] of holes) {
    const top = y + y0 + tall + (kind === 1 ? wide / 2 : 0);
    H.add(box(mm(wide + over), h, 0.006, color, x, mm(top + h / 2), front + 0.002, FLAT));
    H.add(box(mm(wide + over * 0.6), 0.004, 0.008, color, x, mm(y + y0 - 0.002), front + 0.003, FLAT));
  }
}
/** A gable crown for `pierced`: the wall's top rises to a point `gh` above `h`. */
const gableCrown = (h, gh) => [[0, mm(h + gh)]];
/** The diamond lattice of leaded lights inside a window [x, y, w, h], as strokes. */
function lattice(x, y, w, h, p = 0.009, t = 0.0014) {
  const out = [];
  for (const dir of [1, -1]) {
    for (let c = -w - h; c <= w + h; c += p) {
      // The line y' = dir * x' + c in the window's own frame, clipped to it.
      const pts = [];
      for (const xx of [0, w]) {
        const yy = dir * xx + c;
        if (yy >= 0 && yy <= h) pts.push([xx, yy]);
      }
      for (const yy of [0, h]) {
        const xx = (yy - c) * dir;
        if (xx > 0 && xx < w) pts.push([xx, yy]);
      }
      if (pts.length >= 2) out.push([x - w / 2 + pts[0][0], y + pts[0][1], x - w / 2 + pts[1][0], y + pts[1][1], t]);
    }
  }
  return out;
}

// Victorian: red brick, a canted bay two storeys high beside the door, an arched porch with a
// stained-glass fanlight, stone heads to every window, and (every other house) a gable to the
// street with fretted bargeboards and a finial. In front, a low wall, a hedge and a tiled path.
function victorian(H) {
  const { w, Q, add, k } = H;
  const brick = ['#c5523c', '#b84a36', '#d0664a', '#b5573a', '#c95e3e'][(H.deal + H.i * 2) % 5];
  const trim = '#f6ecd6';
  const slate = SLATES[(H.deal + H.i) % 3];
  const g0 = mm(0.088 * k);
  const f1 = mm(0.084 * k);
  const f2 = H.tall ? mm(0.068 * k) : 0;
  const h = mm(g0 + f1 + f2);
  const gable = (H.i + H.deal) % 2 === 0 && w >= 0.15;
  const gh = mm(Math.min(0.15, w * 0.52));
  const ds = Q() < 0.5 ? -1 : 1;
  const dx = mm(ds * (w / 2 - 0.032));
  const doorEdge = ds * (w / 2 - 0.058);
  const bx = mm((doorEdge - ds * (w / 2)) / 2);
  const bw = mm(Math.min(0.09, w - 0.074));
  body(H, w, h, brick);
  // The front wall: door and the window over it, a row of windows on the top floor, one in the gable.
  const holes = [[dx, 0.016, 0.03, mm(g0 - 0.044), 1], [dx, mm(g0 + 0.018), 0.026, mm(f1 - 0.046), 1]];
  H.sills.push([dx, g0 + 0.018, FRONT, 0.026, f1 - 0.046]);
  if (f2) {
    const n = w >= 0.2 ? 3 : 2;
    for (let c = 0; c < n; c++) {
      const x = mm((c - (n - 1) / 2) * (w / n));
      holes.push([x, mm(g0 + f1 + 0.014), 0.024, mm(f2 - 0.034), 0]);
      H.sills.push([x, g0 + f1 + 0.014, FRONT, 0.024, f2 - 0.034]);
    }
  }
  if (gable) holes.push([0, mm(h + 0.012), 0.028, mm(gh * 0.36), 1]);
  add(P(pierced(w, h, T, holes, gable ? gableCrown(h, gh) : null), brick, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, h - 0.012, 0.004);
  if (gable) glassPlate(H, 0.034, mm(gh * 0.5), mm(h + 0.006), FRONT + 0.002);
  sashes(H, holes.slice(1), 0);
  heads(H, holes.slice(1), 0, trim);
  doorLeaf(H, dx, 0.016, 0.03, mm(g0 - 0.044), doorOf(H));
  // The stained glass in the fanlight, and the porch's stone arch on two short columns.
  for (const [i, c] of [L.red, L.yellow, L.blue].entries()) add(box(0.007, 0.007, 0.002, c, dx + (i - 1) * 0.008, mm(g0 - 0.022), FRONT - T + 0.004, FLAT));
  add(P(pierced(0.05, mm(g0 - 0.004), 0.008, [[0, 0.0, 0.036, mm(g0 - 0.044), 1]]), trim, dx, 0.004, FRONT));
  for (const s of [-1, 1]) add(cyl(0.004, 0.004, mm(g0 - 0.05), 5, '#8a3a50', dx + s * 0.02, mm(0.004 + (g0 - 0.05) / 2), FRONT + 0.009, FLAT));
  // String courses.
  add(box(mm(w + 0.002), 0.006, 0.006, trim, 0, g0 + 0.003, FRONT + 0.002, FLAT));
  add(box(mm(w + 0.002), 0.005, 0.006, trim, 0, mm(g0 + f1 + 0.0025), FRONT + 0.002, FLAT));

  // The bay: a glazed, canted bay two storeys high, with a little slate roof of its own.
  const bd = 0.032;
  const foot = (grow, back = 0) => [[bx - bw / 2 - grow, FRONT - 0.002 - back], [bx + bw / 2 + grow, FRONT - 0.002 - back], [bx + bw / 2 - 0.016 + grow * 0.6, FRONT + bd + grow], [bx - bw / 2 + 0.016 - grow * 0.6, FRONT + bd + grow]].map((p) => p.map(mm));
  const top = mm(g0 + f1 - 0.008);
  add(P(prism(foot(0.002), 0, 0.016), trim));
  add(P(prism(foot(-0.003), 0.016, mm(top - 0.016)), L.glass));
  for (const [y0, y1] of [[0.016, g0 - 0.004], [g0 + 0.004, top]]) {
    add(P(prism(foot(0.001), mm(y0 - 0.002), 0.005), trim, 0, 0, 0, FLAT));
    const fr = foot(0);
    const posts = [fr[2], fr[3], [bx, FRONT + bd], [(fr[0][0] + fr[3][0]) / 2, (fr[0][1] + fr[3][1]) / 2], [(fr[1][0] + fr[2][0]) / 2, (fr[1][1] + fr[2][1]) / 2]];
    for (const [px, pz] of posts) add(box(0.005, mm(y1 - y0), 0.005, trim, mm(px), mm((y0 + y1) / 2), mm(pz), FLAT));
    add(box(mm(bw - 0.03), 0.003, 0.004, trim, bx, mm(y0 + (y1 - y0) * 0.62), FRONT + bd, FLAT));
  }
  add(P(prism(foot(0.002), mm(g0 - 0.006), 0.01), brick));
  add(P(prism(foot(0.003), top, 0.007), trim));
  add(P(frustum(mm(bw - 0.006), bd, mm(bw - 0.03), 0.004, 0.02, 0, -bd / 2 + 0.002), slate, bx, mm(top + 0.007), FRONT + bd / 2 - 0.002));
  H.sills.push([bx, top + 0.007, FRONT + 0.016, 0.03, 0.04]);

  // The roof: a gable end to the street, or a slate roof along the row with a dormer.
  if (gable) {
    const d = mm(FRONT - T - BACK + 0.004);
    add(P(ridgeRoof(mm(w + 0.012), d, gh), slate, 0, h, mm(BACK - 0.002 + d / 2)));
    const rim = [[w / 2 + 0.006, h - 0.004, 0, h + gh + 0.004, 0.007], [0, h + gh + 0.004, -w / 2 - 0.006, h - 0.004, 0.007]];
    add(inked(rim, trim, 0, 0, FRONT + 0.0015));
    // Fretwork hanging under the bargeboards.
    const frets = [];
    for (let i = 1; i < 6; i++) {
      for (const s of [-1, 1]) {
        const x = s * (w / 2) * (i / 6);
        const y = h + gh * (1 - i / 6) - 0.006;
        frets.push([x, y, x, y - 0.007, 0.0028]);
      }
    }
    add(inked(frets, trim, 0, 0, FRONT + 0.001));
    add(P(G.cone(0.005, 0.03, 4), trim, 0, mm(h + gh + 0.016), FRONT - 0.002, FLAT), ball(0.004, trim, 0, mm(h + gh + 0.004), FRONT - 0.002, FLAT));
    H.top = h + gh;
  } else {
    roofAlong(H, w, h, 0.042, slate, FRONT, 0.008);
    add(box(mm(w + 0.004), 0.008, 0.012, trim, 0, h + 0.002, FRONT - 0.002));
    // A dormer with a little gable of its own.
    const ox = mm(-bx * 0.4);
    add(box(0.034, 0.032, 0.034, trim, ox, h + 0.016, FRONT - 0.03));
    add(P(pierced(0.034, 0.03, 0.004, [[0, 0.006, 0.02, 0.016, 1]], gableCrown(0.03, 0.016)), trim, ox, h + 0.001, FRONT - 0.013));
    add(box(0.02, 0.026, 0.002, L.glass, ox, h + 0.02, FRONT - 0.0128, FLAT));
    add(P(ridgeRoof(0.042, 0.04, 0.018), slate, ox, h + 0.03, FRONT - 0.032));
    H.top = h + 0.042;
  }
  // A crested ridge tile line and the stack on the party wall.
  const sx = mm(-ds * (w / 2 - 0.018));
  stackOn(H, sx, h, -0.024, { w: 0.03, d: 0.07, h: mm(0.07 + Q() * 0.03 + (gable ? 0.02 : 0)), pots: 2 + Math.floor(Q() * 3), brick: tone(brick, -0.05) });
  add(box(0.034, 0.004, 0.074, trim, sx, mm(h + 0.03), -0.024, FLAT));

  // The front garden: a low wall with stone caps, piers at the gate, a hedge, a tiled path.
  const wz = FRONT + 0.052;
  const gate = 0.034;
  for (const s of [-1, 1]) {
    const a = s < 0 ? -w / 2 : dx + gate / 2;
    const b = s < 0 ? dx - gate / 2 : w / 2;
    const len = mm(b - a);
    if (len < 0.01) continue;
    add(box(len, 0.018, 0.008, brick, mm((a + b) / 2), 0.009, wz));
    add(box(mm(len + 0.002), 0.004, 0.011, trim, mm((a + b) / 2), 0.02, wz, FLAT));
    if (Q() < 0.6 && len > 0.04) add(box(mm(len - 0.012), 0.018, 0.016, L.leafDark, mm((a + b) / 2), 0.03, wz - 0.012), box(mm(len - 0.02), 0.006, 0.012, L.leaf, mm((a + b) / 2), 0.041, wz - 0.012, FLAT));
  }
  for (const s of [-1, 1]) add(box(0.01, 0.028, 0.01, brick, dx + s * (gate / 2 + 0.005), 0.014, wz), P(G.cone(0.007, 0.01, 4), trim, dx + s * (gate / 2 + 0.005), 0.033, wz, { r: [0, Math.PI / 4, 0], noCast: true }));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(box(0.011, 0.002, 0.011, (i + (s > 0 ? 1 : 0)) % 2 ? L.white : '#3a3440', dx + s * 0.0058, 0.001, mm(FRONT + 0.008 + i * 0.0115), FLAT));
  add(box(0.04, 0.008, 0.016, trim, dx, 0.004, FRONT + 0.004));
  H.step = [dx, 0.008, FRONT + 0.006];
  backWindows(H, w, [g0 * 0.4, g0 + 0.02], 2);
  H.line = gable ? null : [-sx, h + 0.03, -0.024];
}

// Mews: the old stables behind the grand terraces, now little houses. Two storeys and low, each
// painted its own colour, a great carriage door of planks in a bright colour with a small door
// beside it, a hay-loft beam with a lantern, wisteria over some, tubs of flowers at every door.
const MEWS = ['#f7efde', '#f6d6c4', '#e3efd9', '#fbe6ae', '#dbe8f4', '#c99b63', '#f2d0dc', '#e8dcc8'];
function mews(H) {
  const { w, Q, add, k } = H;
  const wall = MEWS[(H.deal + H.i * 3) % MEWS.length];
  const brick = wall === '#c99b63';
  const trim = brick ? L.cream : tone(wall, -0.12);
  const door = doorOf(H, ['#c8232c', '#1f3f7a', '#1f6b4a', '#f2b620', '#2f9fb0', '#7a3fa0', '#e8793a', '#26252e']);
  const g0 = mm(0.084 * k);
  const f1 = mm((H.tall ? 0.078 : 0.066) * k);
  const h = mm(g0 + f1);
  const ds = (H.i + H.deal) % 2 ? 1 : -1;
  const cw = mm(Math.min(0.074, w * 0.5));
  const cx = mm(-ds * (w / 2 - cw / 2 - 0.016));
  const px = mm(ds * (w / 2 - 0.026));
  body(H, w, h, wall);
  const holes = [[cx, 0.004, cw, mm(g0 - 0.026), 0], [px, 0.008, 0.026, mm(g0 - 0.034), 0]];
  const room = w - cw - 0.07;
  if (room > 0.03) holes.push([mm((cx + px) / 2 + ds * 0.004), 0.034, 0.024, 0.026, 0]);
  const ups = [];
  const n = w >= 0.2 ? 3 : 2;
  for (let c = 0; c < n; c++) {
    const x = mm((c - (n - 1) / 2) * ((w - 0.02) / n));
    ups.push([x, mm(g0 + 0.014), 0.026, mm(f1 - 0.032), H.tall && c === 1 ? 1 : 0]);
    H.sills.push([x, g0 + 0.014, FRONT, 0.026, f1 - 0.032]);
  }
  holes.push(...ups);
  add(P(pierced(w, h, T, holes), wall, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, h - 0.006, 0.003);
  sashes(H, holes.slice(2), 0, FRONT, 1, brick ? '#ffffff' : '#fffdf6');
  // The carriage doors: two leaves of planks with a row of little panes along the top.
  for (const s of [-1, 1]) doorLeaf(H, mm(cx + (s * cw) / 4), 0.004, mm(cw / 2 - 0.002), mm(g0 - 0.026), door, { planks: true });
  add(inked([[cx - cw / 2, g0 - 0.034, cx + cw / 2, g0 - 0.034, 0.003]], tone(door, -0.14), 0, 0, FRONT - T + 0.006));
  for (let i = 0; i < 4; i++) add(box(mm(cw / 4 - 0.005), 0.007, 0.002, '#bfe6f2', mm(cx - cw / 2 + (cw * (i + 0.5)) / 4), mm(g0 - 0.03), FRONT - T + 0.0062, FLAT));
  add(box(mm(cw + 0.012), 0.008, 0.008, trim, cx, mm(g0 - 0.018), FRONT + 0.002, FLAT));
  doorLeaf(H, px, 0.008, 0.026, mm(g0 - 0.034), door);
  add(box(0.034, 0.008, 0.012, trim, px, mm(g0 - 0.022), FRONT + 0.004, FLAT));
  add(box(0.036, 0.008, 0.016, '#d8cfc0', px, 0.004, FRONT + 0.006));
  H.step = [px, 0.008, FRONT + 0.008];
  // The hay-loft beam over the carriage door, a lantern hung from it.
  add(box(0.008, 0.008, 0.034, L.woodDark, cx, mm(h - 0.012), FRONT + 0.012));
  add(box(0.003, 0.012, 0.003, L.iron, cx, mm(h - 0.024), FRONT + 0.026, FLAT), box(0.012, 0.016, 0.012, lit(), cx, mm(h - 0.036), FRONT + 0.026, FLAT), P(G.cone(0.01, 0.008, 4), L.iron, cx, mm(h - 0.024), FRONT + 0.026, { r: [0, Math.PI / 4, 0], noCast: true }));
  // Cobbles in front: a strip of setts of two tones.
  add(box(w, 0.003, 0.036, '#cfc6b4', 0, 0.0015, FRONT + 0.03, FLAT), box(w, 0.0034, 0.006, '#b5ab98', 0, 0.0017, FRONT + 0.036, FLAT));
  // Tubs of flowers by the doors; a bay tree in a pot for the smarter houses.
  const bloom = [L.red, L.pink, L.yellow, L.violet, L.white][(H.deal + H.i) % 5];
  add(...tubParts(mm(px - ds * 0.024), 0, FRONT + 0.012, bloom, 1.2));
  if (Q() < 0.5) {
    add(cyl(0.012, 0.01, 0.02, 6, '#3a3440', mm(cx + ds * (cw / 2 + 0.012)), 0.01, FRONT + 0.012));
    add(cyl(0.0018, 0.0018, 0.03, 4, L.woodDark, mm(cx + ds * (cw / 2 + 0.012)), 0.035, FRONT + 0.012, FLAT));
    add(P(G.ico(0.016, 1), L.leafDark, mm(cx + ds * (cw / 2 + 0.012)), 0.062, FRONT + 0.012));
  } else {
    add(...tubParts(mm(cx + ds * (cw / 2 + 0.012)), 0, FRONT + 0.012, L.white, 1));
  }
  // Wisteria: a twisting stem up beside the small door and lilac trusses hanging along the front.
  if ((H.i + H.deal) % 3 === 0) {
    const sx = mm(px + ds * 0.018);
    add(P(bar([[sx, 0, FRONT + 0.004], [sx - ds * 0.004, g0 * 0.5, FRONT + 0.006], [sx, g0, FRONT + 0.005], [sx - ds * 0.03, g0 + 0.006, FRONT + 0.006], [sx - ds * 0.08, g0 + 0.002, FRONT + 0.006]].map((p) => p.map(mm)), 0.0028, { sides: 4, seg: 12 }), L.woodDark, 0, 0, 0, FLAT));
    for (let i = 0; i < 6; i++) {
      const x = mm(sx - ds * (0.006 + i * 0.014));
      add(P(G.ico(0.011, 0), i % 2 ? L.leaf : L.leafDark, x, mm(g0 + 0.004), FRONT + 0.008, FLAT));
      add(P(G.cone(0.0065, 0.024, 4), i % 3 ? '#b294e8' : '#c9b2f4', x + 0.003, mm(g0 - 0.012 - (i % 2) * 0.004), FRONT + 0.012, { r: [Math.PI, 0, 0], noCast: true }));
    }
  }
  // A plain parapet roof with pots, or a slate roof with a dormer.
  if ((H.i + H.deal) % 2) {
    add(box(mm(w + 0.002), 0.016, 0.008, wall, 0, mm(h + 0.008), FRONT - 0.004));
    add(box(mm(w + 0.006), 0.004, 0.012, trim, 0, mm(h + 0.018), FRONT - 0.004, FLAT));
    add(box(w, 0.006, mm(FRONT - BACK - 0.014), '#c8c2d4', 0, h + 0.003, (FRONT + BACK) / 2 - 0.007, FLAT));
    // A roof garden: a parasol and pots.
    add(...tubParts(-w * 0.2, h + 0.006, -0.01, L.red), ...tubParts(w * 0.22, h + 0.006, 0.0, L.yellow));
    if (w > 0.16) {
      add(cyl(0.0015, 0.0015, 0.05, 4, L.white, 0, mm(h + 0.03), -0.03, FLAT));
      add(P(G.cone(0.034, 0.014, 8), [L.teal, L.orange, L.pink][H.i % 3], 0, mm(h + 0.058), -0.03));
    }
    H.top = h + 0.06;
  } else {
    roofAlong(H, w, h, 0.034, SLATES[(H.deal + H.i) % 3], FRONT, 0.006);
    add(box(mm(w + 0.004), 0.006, 0.012, trim, 0, h + 0.002, FRONT - 0.002, FLAT));
    const ox = mm(cx * 0.6);
    add(box(0.03, 0.026, 0.03, wall, ox, mm(h + 0.013), FRONT - 0.03));
    add(box(0.018, 0.016, 0.002, L.glass, ox, mm(h + 0.014), FRONT - 0.0145, FLAT));
    add(P(ridgeRoof(0.036, 0.036, 0.014), SLATES[(H.deal + H.i + 1) % 3], ox, mm(h + 0.026), FRONT - 0.03));
    H.top = h + 0.04;
  }
  const sx = mm(ds * (w / 2 - 0.016));
  stackOn(H, sx, h, -0.04, { w: 0.026, d: 0.05, h: 0.05, pots: 2, brick: brick ? tone(wall, -0.06) : '#b98a5c' });
  backWindows(H, w, [g0 * 0.45, g0 + 0.014], 2);
  H.line = [-sx, h + 0.03, -0.04];
}

// Shops: a parade of shopfronts under flats. Each shop its own trade, its own paint and striped
// awning, its goods out on the pavement; brick or painted floors above with sash windows.
const TRADES = ['greengrocer', 'florist', 'books', 'cafe', 'baker', 'fishmonger', 'hardware', 'barber'];
const AWNINGS = [[L.red, L.white], ['#1f6b4a', L.white], [L.navy, L.cream], ['#f2b620', L.white], ['#7a3fa0', L.cream], ['#2f9fb0', L.white], [L.orange, L.cream], ['#26252e', '#ffcb47']];
const SHOP_PAINT = ['#1f3f7a', '#1f6b4a', '#7a1f2c', '#26252e', '#2f8fa0', '#b8232c', '#3f7a5a', '#5a3f7a'];

/** What a shop puts out on the pavement, standing on y = 0 about x, z. */
function goodsParts(trade, x, z, Q) {
  const p = [];
  const fruit = [L.red, L.orange, '#7ed65a', '#ffd84a', '#8f3fa0', '#2fb85a'];
  if (trade === 'greengrocer') {
    // A stepped stand of crates, each heaped with its own fruit.
    p.push(P(frustum(0.07, 0.04, 0.07, 0.014, 0.03, 0, -0.013), L.woodDark, x, 0, z));
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 3; i++) {
        const cx = x + (i - 1) * 0.023;
        const cy = 0.018 + row * 0.016;
        const cz = z + 0.01 - row * 0.016;
        p.push(box(0.021, 0.008, 0.016, L.wood, cx, cy, cz));
        const c = fruit[(row * 3 + i + Math.floor(Q() * 6)) % 6];
        for (const [dx, dz] of [[-0.005, -0.003], [0.005, 0.003], [0, 0]]) p.push(ball(0.0048, c, cx + dx, cy + 0.006 + (dx ? 0 : 0.003), cz + dz, FLAT, 5, 3));
      }
    }
  } else if (trade === 'florist') {
    const tints = dealt(Q, [L.red, L.pink, L.yellow, L.white, L.violet, L.orange]);
    for (let i = 0; i < 4; i++) {
      const bx = x + (i - 1.5) * 0.02;
      const bz = z + (i % 2) * 0.012;
      p.push(cyl(0.008, 0.006, 0.016, 6, i % 2 ? '#8f99ad' : '#3a3440', bx, 0.008, bz));
      p.push(P(G.ico(0.01, 0), L.leaf, bx, 0.022, bz, FLAT));
      for (const [dx, dy] of [[-0.004, 0.032], [0.004, 0.029], [0, 0.036]]) p.push(box(0.007, 0.007, 0.007, tints[i], bx + dx, dy, bz + 0.002, { r: [0.6, 0.4 + dx * 90, 0.2], noCast: true }));
    }
    p.push(cyl(0.011, 0.009, 0.018, 6, L.pot, x + 0.05, 0.009, z - 0.006), cyl(0.0015, 0.0015, 0.03, 4, L.woodDark, x + 0.05, 0.03, z - 0.006, FLAT), P(G.ico(0.017, 1), L.leafDark, x + 0.05, 0.054, z - 0.006));
  } else if (trade === 'books') {
    // A trestle table of books, spines up, and somebody browsing.
    p.push(box(0.07, 0.004, 0.026, L.woodDark, x, 0.03, z));
    for (const s of [-1, 1]) p.push(box(0.004, 0.028, 0.022, L.woodDark, x + s * 0.03, 0.014, z, FLAT));
    const spines = [L.red, L.navy, '#1f6b4a', L.yellow, L.cream, '#7a3fa0', L.orange, L.blue];
    for (let i = 0; i < 9; i++) p.push(box(0.0055, 0.014 + (i % 3) * 0.002, 0.018, spines[(i * 3 + 1) % spines.length], x - 0.03 + i * 0.0072, 0.039 + (i % 3) * 0.001, z, FLAT));
    p.push(box(0.016, 0.003, 0.012, L.cream, x + 0.02, 0.0335, z + 0.004, { r: [0, 0.4, 0], noCast: true }));
    p.push(...crewParts(pick(Q, COATS), SKIN[1], x - 0.004, 0, z + 0.03, 0.62, pick(Q, [null, L.black, '#8a5a3c'])));
  } else if (trade === 'cafe') {
    for (const s of [-1, 1]) {
      const tx = x + s * 0.03;
      p.push(cyl(0.013, 0.013, 0.003, 8, L.white, tx, 0.034, z), cyl(0.002, 0.002, 0.032, 4, L.iron, tx, 0.017, z, FLAT), cyl(0.008, 0.008, 0.002, 6, L.iron, tx, 0.001, z, FLAT));
      p.push(cyl(0.003, 0.0025, 0.005, 5, L.white, tx + 0.004, 0.038, z, FLAT));
      for (const c of [-1, 1]) {
        p.push(box(0.012, 0.003, 0.012, L.iron, tx + c * 0.019, 0.02, z, FLAT), box(0.003, 0.016, 0.012, L.iron, tx + c * 0.025, 0.03, z, FLAT));
        for (const lx of [-1, 1]) p.push(box(0.002, 0.02, 0.002, L.iron, tx + c * 0.019 + lx * 0.005, 0.01, z, FLAT));
      }
    }
    p.push(...crewParts(pick(Q, COATS), SKIN[0], x - 0.049, 0.008, z, 0.5));
  } else if (trade === 'baker') {
    // A tiered cake on a stand and a basket of loaves on a little bench.
    p.push(box(0.06, 0.004, 0.024, L.wood, x, 0.026, z), box(0.004, 0.024, 0.02, L.wood, x - 0.026, 0.012, z, FLAT), box(0.004, 0.024, 0.02, L.wood, x + 0.026, 0.012, z, FLAT));
    p.push(cyl(0.012, 0.012, 0.01, 8, L.pink, x - 0.012, 0.033, z), cyl(0.008, 0.008, 0.009, 8, L.white, x - 0.012, 0.0425, z), ball(0.0035, L.red, x - 0.012, 0.049, z, FLAT));
    p.push(cyl(0.014, 0.011, 0.008, 7, '#c9925e', x + 0.014, 0.032, z));
    for (const [dx, dz, r] of [[-0.005, 0, 0.4], [0.005, 0.003, -0.3], [0, -0.004, 1.2]]) p.push(P(G.sph(1, 6, 4), '#d99a4a', x + 0.014 + dx, 0.039, z + dz, { s: [0.009, 0.005, 0.005], r: [0, r, 0], noCast: true }));
  } else if (trade === 'fishmonger') {
    // A sloping slab of ice, the fish laid out on it, and a lobster.
    p.push(P(frustum(0.07, 0.03, 0.07, 0.03, 0.012, 0, 0), L.white, x, 0.024, z, { r: [0.35, 0, 0] }), box(0.07, 0.024, 0.02, '#8f99ad', x, 0.012, z - 0.004));
    for (let i = 0; i < 4; i++) {
      const fx = x - 0.024 + i * 0.016;
      p.push(P(G.sph(1, 6, 3), i % 2 ? '#b7c3d6' : '#d6dee8', fx, 0.04, z + 0.002, { s: [0.005, 0.0035, 0.012], r: [0.35, 0, 0], noCast: true }));
      p.push(P(G.cone(0.004, 0.006, 3), '#8f99ad', fx, 0.036, z + 0.016, { r: [RIGHT + 0.35, 0, 0], noCast: true }));
    }
    p.push(P(G.sph(1, 6, 3), '#e0402a', x + 0.026, 0.04, z + 0.006, { s: [0.006, 0.004, 0.011], noCast: true }), box(0.012, 0.003, 0.004, '#e0402a', x + 0.026, 0.041, z + 0.016, FLAT));
  } else if (trade === 'hardware') {
    // Galvanised bins and buckets, a watering can, brooms against the wall.
    p.push(cyl(0.012, 0.01, 0.03, 8, '#aab4c4', x - 0.03, 0.015, z), cyl(0.0125, 0.0125, 0.004, 8, '#8f99ad', x - 0.03, 0.032, z, FLAT));
    for (const [dx, c] of [[-0.006, L.red], [0.01, L.blue], [0.002, '#2fb85a']]) p.push(cyl(0.007, 0.0055, 0.011, 6, c, x + dx, 0.0055 + (dx === 0.002 ? 0.011 : 0), z + (dx === 0.002 ? 0.001 : 0)));
    p.push(cyl(0.007, 0.007, 0.014, 6, '#2fb85a', x + 0.032, 0.007, z), P(bar([[x + 0.038, 0.01, z], [x + 0.05, 0.02, z]], 0.0018, { sides: 3 }), '#2fb85a'));
    for (const s of [0, 1]) p.push(P(bar([[x + 0.012 + s * 0.012, 0.004, z - 0.02], [x + 0.016 + s * 0.012, 0.07, z - 0.03]], 0.0016, { sides: 3 }), L.wood), box(0.012, 0.012, 0.004, '#d9b45a', x + 0.012 + s * 0.012, 0.008, z - 0.02, FLAT));
  } else {
    // The barber's pole, striped, with its ball on top.
    for (let i = 0; i < 6; i++) p.push(cyl(0.0055, 0.0055, 0.009, 6, [L.red, L.white, L.blue][i % 3], x, 0.03 + i * 0.009, z - 0.018, FLAT));
    p.push(cyl(0.007, 0.007, 0.004, 6, L.brass, x, 0.026, z - 0.018, FLAT), ball(0.0065, L.brass, x, 0.087, z - 0.018, FLAT), cyl(0.0015, 0.0015, 0.024, 3, L.brass, x, 0.014, z - 0.018, FLAT));
    p.push(...crewParts(pick(Q, COATS), SKIN[2], x + 0.03, 0, z + 0.008, 0.6, L.black));
  }
  return p;
}

function shops(H) {
  const { w, Q, add, k } = H;
  const trade = TRADES[(H.deal + H.i * 3) % TRADES.length];
  const [aw, aw2] = AWNINGS[(H.deal * 3 + H.i * 5) % AWNINGS.length];
  const paint = SHOP_PAINT[(H.deal + H.i * 3 + 2) % SHOP_PAINT.length];
  const walls = ['#b98a5c', '#f4ead6', '#c99b63', '#e8d6b8', '#a97a52', '#f1dcc8'];
  const wall = walls[(H.deal + H.i) % walls.length];
  const trim = L.cream;
  const g0 = mm(0.1 * k);
  const ups = (H.tall ? [0.084, 0.076, 0.064] : [0.084, 0.07]).map((v) => mm(v * k));
  const upper = mm(ups.reduce((a, b) => a + b, 0));
  const h = mm(g0 + upper);
  const ds = (H.i + H.deal) % 2 ? 1 : -1;
  const dx = mm(ds * (w / 2 - 0.026));
  const ww = mm(w - 0.074);
  const wx = mm(-ds * 0.012);
  body(H, w, h, wall);
  // The shopfront: stallriser, big window, door, pilasters, a fascia with a gilt rule (no words).
  add(P(pierced(w, g0, T, [[wx, 0.02, ww, mm(g0 - 0.05), 0], [dx, 0.004, 0.026, mm(g0 - 0.036), 0]]), paint, 0, 0, FRONT - T));
  add(box(mm(w - 0.01), mm(g0 - 0.01), 0.002, pane(), 0, mm(g0 / 2), FRONT - T + 0.0012, FLAT));
  const bars = [[wx - ww / 2, g0 - 0.042, wx + ww / 2, g0 - 0.042, 0.003]];
  const nb = Math.max(1, Math.round(ww / 0.032));
  for (let i = 1; i < nb; i++) bars.push([wx - ww / 2 + (ww * i) / nb, 0.02, wx - ww / 2 + (ww * i) / nb, g0 - 0.03, 0.003]);
  add(inked(bars, paint, 0, 0, FRONT - T + 0.005));
  doorLeaf(H, dx, 0.004, 0.026, mm(g0 - 0.036), tone(paint, 0.06));
  add(box(0.018, 0.026, 0.002, pane(), dx, mm(g0 - 0.052), FRONT - T + 0.0058, FLAT));
  add(box(mm(w + 0.004), 0.018, 0.012, paint, 0, mm(g0 - 0.011), FRONT + 0.004));
  add(box(mm(w - 0.03), 0.003, 0.002, gold(), 0, mm(g0 - 0.011), FRONT + 0.0105, FLAT));
  for (const s of [-1, 1]) {
    add(box(0.008, mm(g0 - 0.012), 0.008, paint, s * (w / 2 - 0.004), mm((g0 - 0.012) / 2), FRONT + 0.003));
    add(box(0.012, 0.016, 0.012, paint, s * (w / 2 - 0.004), mm(g0 - 0.011), FRONT + 0.006));
  }
  add(box(mm(w + 0.008), 0.005, 0.016, trim, 0, mm(g0 + 0.0005), FRONT + 0.005, FLAT));
  // The awning: stripes sloping out over the pavement, a scalloped valance along its edge.
  const span = mm(w - 0.02);
  const nst = Math.max(3, Math.round(span / 0.014));
  const out = 0.05;
  const drop = 0.026;
  const a = Math.atan2(drop, out);
  const len = Math.hypot(drop, out);
  const y0 = g0 - 0.022;
  // A cloth of the second colour, and stripes of the first standing just proud of it both sides.
  add(box(span, 0.0024, mm(len), aw2, 0, mm(y0 - drop / 2), mm(FRONT + 0.012 + out / 2), { r: [a, 0, 0] }));
  add(box(span, 0.007, 0.0018, aw2, 0, mm(y0 - drop - 0.0035), mm(FRONT + 0.012 + out), FLAT));
  for (let i = 0; i < nst; i += 2) {
    const sx0 = mm(-span / 2 + (span * (i + 0.5)) / nst);
    add(box(mm(span / nst), 0.0032, mm(len - 0.001), aw, sx0, mm(y0 - drop / 2), mm(FRONT + 0.012 + out / 2), { r: [a, 0, 0] }));
    add(box(mm(span / nst), 0.0095, 0.0026, aw, sx0, mm(y0 - drop - 0.0045), mm(FRONT + 0.012 + out), FLAT));
  }
  for (const s of [-1, 1]) add(P(bar([[s * span / 2, y0, FRONT + 0.012], [s * span / 2, y0 - drop, FRONT + 0.012 + out]], 0.0013, { sides: 3 }), L.iron, 0, 0, 0, FLAT));
  // The goods outside, under the awning.
  add(...goodsParts(trade, wx, FRONT + 0.034, Q));
  H.step = null;

  // The floors above: sash windows with stone heads, a cornice, a parapet or a roof.
  const cols = w >= 0.26 ? 3 : w >= 0.15 ? 2 : 1;
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  const holes = [];
  let y = 0;
  ups.forEach((fh, f) => {
    const y0w = mm(y + 0.016);
    const tall = mm(fh - 0.036);
    for (let c = 0; c < cols; c++) {
      holes.push([at(c), y0w, 0.028, tall, f === 0 && cols === 3 && c === 1 ? 1 : 0]);
      H.sills.push([at(c), g0 + y0w, FRONT, 0.028, tall]);
    }
    y += fh;
  });
  const par = 0.02;
  add(P(pierced(w, mm(upper + par), T, holes), wall, 0, g0, FRONT - T));
  glassPlate(H, w - 0.01, upper - 0.01, g0 + 0.004);
  sashes(H, holes, g0);
  heads(H, holes, g0, wall === '#f4ead6' || wall === '#e8d6b8' || wall === '#f1dcc8' ? '#d9c8a6' : trim);
  add(box(mm(w + 0.006), 0.007, 0.012, trim, 0, mm(h + 0.0035), FRONT + 0.002));
  add(box(mm(w + 0.004), 0.004, mm(T + 0.006), trim, 0, mm(h + par + 0.002), FRONT - T / 2, FLAT));
  if ((H.i + H.deal) % 3 === 0) roofAlong(H, w, h, 0.03, SLATES[H.i % 3]);
  else add(box(w, 0.01, mm(FRONT - BACK - 0.02), '#c8c2d4', 0, h + 0.004, (FRONT + BACK) / 2 - 0.008, FLAT));
  const sx = mm(-ds * (w / 2 - 0.018));
  stackOn(H, sx, h, -0.03, { d: 0.07, h: mm(0.06 + Q() * 0.03), pots: 2 + Math.floor(Q() * 3), brick: tone(wall === '#f4ead6' ? '#c99b63' : wall, -0.06) });
  backWindows(H, w, [g0 * 0.5, g0 + 0.016], Math.min(2, cols));
  H.top = h + par;
  H.line = [-sx, h + 0.03, -0.03];
}

// Warehouse: the dock warehouses of Wapping and Shad Thames. Tall and sheer, stock brick between
// pilasters, a loading door on every floor up the middle (some open, leaves swung back), a hood
// at the top with its hoist working a load up and down, barred arched windows, and on some a
// crane jib. Barrels and sacks on the quay.
function warehouse(H) {
  const { w, Q, add, k } = H;
  const brick = ['#8e5a3c', '#d4ae74', '#74463a', '#b9573c', '#a9744a', '#c9a27a'][(H.deal + H.i * 5) % 6];
  const shade = tone(brick, -0.06);
  const trim = '#ecdfc2';
  const iron = '#3a3440';
  const wood = ['#2f6b4a', '#7a3a2a', '#3a4a6a', '#8e6a2e'][(H.deal + H.i) % 4];
  const floors = H.tall ? 5 : 4;
  const g0 = mm(0.084 * k);
  const fh = mm(0.072 * k);
  const h = mm(g0 + (floors - 1) * fh);
  body(H, w, h, brick);
  const side = w >= 0.3 ? [0.05, 0.1] : [w * 0.3];
  const xs = side.flatMap((x) => [mm(-x), mm(x)]).filter((x) => Math.abs(x) < w / 2 - 0.016);
  const holes = [[0, 0.004, 0.05, mm(g0 - 0.04), 1]];
  for (const x of xs) holes.push([x, 0.022, 0.024, mm(g0 - 0.05), 1]);
  const doors = [];
  for (let f = 1; f < floors; f++) {
    const y = mm(g0 + (f - 1) * fh);
    doors.push([0, mm(y + 0.008), 0.036, mm(fh - 0.02), 0]);
    for (const x of xs) {
      holes.push([x, mm(y + 0.018), 0.024, mm(fh - 0.044), 1]);
      H.sills.push([x, y + 0.018, FRONT, 0.024, fh - 0.044]);
    }
  }
  holes.push(...doors);
  add(P(pierced(w, h, T, holes), brick, 0, 0, FRONT - T));
  glassPlate(H, w - 0.01, h - 0.01, 0.004, FRONT, 0, '#2a2632');
  for (const [x, y0, wide, tall] of holes.slice(1).filter((hh) => hh[4] === 1)) {
    add(inked([[x, y0, x, y0 + tall + wide / 2, wide]], L.glass, 0, 0, FRONT - T + 0.002));
    add(inked([[x - wide / 6, y0, x - wide / 6, y0 + tall + wide * 0.4, 0.0022], [x + wide / 6, y0, x + wide / 6, y0 + tall + wide * 0.4, 0.0022], [x - wide / 2, y0 + tall * 0.5, x + wide / 2, y0 + tall * 0.5, 0.0022]], iron, 0, 0, FRONT - T + 0.004));
    add(box(mm(wide + 0.008), 0.004, 0.008, trim, x, mm(y0 - 0.002), FRONT + 0.003, FLAT));
  }
  // Pilasters between the bays, and a stone band at every other floor.
  for (const x of [-w / 2 + 0.006, w / 2 - 0.006, -0.032, 0.032, ...(xs.length > 2 ? [-0.075, 0.075] : [])]) add(box(0.012, h, 0.006, shade, mm(x), h / 2, FRONT + 0.003));
  for (let f = 0; f < floors; f += 2) add(box(mm(w + 0.004), 0.006, 0.01, trim, 0, mm(g0 + f * fh - 0.003), FRONT + 0.004, FLAT));
  // The cart door: planked leaves under the arch.
  doorLeaf(H, 0, 0.004, 0.05, mm(g0 - 0.04), wood, { planks: true });
  // The loading doors: closed and planked, or open with the leaves swung back to the wall.
  const open = new Set([1 + Math.floor(Q() * (floors - 1)), 1 + Math.floor(Q() * (floors - 1))]);
  doors.forEach(([, y0, wide, tall], i) => {
    const f = i + 1;
    add(box(0.05, 0.005, 0.016, trim, 0, mm(y0 - 0.0025), FRONT + 0.006));
    add(box(0.044, 0.006, 0.008, trim, 0, mm(y0 + tall + 0.003), FRONT + 0.003, FLAT));
    if (open.has(f)) {
      for (const s of [-1, 1]) {
        const hx = s * (wide / 2 + 0.001);
        add(box(mm(wide / 2), tall, 0.003, wood, mm(hx + s * Math.cos(1.25) * wide * 0.25), mm(y0 + tall / 2), mm(FRONT + Math.sin(1.25) * wide * 0.25), { r: [0, -s * 1.25, 0] }));
      }
      if (f === [...open][0]) add(...crewParts(pick(Q, ['#3a4a6a', '#8a5a3c', L.navy]), SKIN[H.i % 3], 0.006, y0, FRONT - 0.014, 0.42, pick(Q, [L.black, '#8a5a3c'])));
    } else {
      doorLeaf(H, 0, y0, wide, tall, wood, { planks: true });
      add(inked([[-wide / 2, 0, wide / 2, tall, 0.003], [-wide / 2, tall, wide / 2, 0, 0.003]], tone(wood, -0.12), 0, y0, FRONT - T + 0.0062));
    }
  });
  // The parapet, its coping, and a low slate roof behind it.
  add(box(mm(w + 0.002), 0.024, 0.01, brick, 0, mm(h + 0.012), FRONT - 0.005));
  add(box(mm(w + 0.008), 0.006, 0.016, trim, 0, mm(h + 0.027), FRONT - 0.005, FLAT));
  add(box(mm(w + 0.006), 0.008, 0.012, trim, 0, mm(h - 0.004), FRONT + 0.002, FLAT));
  roofAlong(H, w, h, 0.03, SLATES[(H.i + 1) % 3], FRONT - 0.01);
  // The hood over the hoist: a little gabled box sticking out of the parapet.
  const hy = mm(h + 0.004);
  add(box(0.05, 0.034, 0.05, brick, 0, mm(hy + 0.017), FRONT + 0.016));
  add(P(pierced(0.05, 0.034, 0.004, [], gableCrown(0.034, 0.02)), brick, 0, hy, FRONT + 0.041));
  add(P(ridgeRoof(0.058, 0.056, 0.022), SLATES[H.i % 3], 0, mm(hy + 0.034), FRONT + 0.017));
  add(box(0.008, 0.008, 0.03, L.woodDark, 0, mm(hy + 0.004), FRONT + 0.05), cyl(0.007, 0.007, 0.004, 8, iron, 0, mm(hy - 0.004), FRONT + 0.06, { r: [0, 0, RIGHT] }));
  // The hoist at work: a load goes up the front, waits, and comes down again.
  const load = (H.i + H.deal) % 2
    ? live(group(0, 0, FRONT + 0.06, box(0.026, 0.022, 0.024, L.wood), box(0.028, 0.003, 0.026, L.woodDark, 0, 0.011, 0, FLAT), box(0.002, 0.014, 0.002, iron, 0, 0.018, 0, FLAT)))
    : live(group(0, 0, FRONT + 0.06, P(G.sph(1, 6, 4), '#e8d6a8', 0, 0, 0, { s: [0.016, 0.014, 0.014] }), P(G.sph(1, 6, 4), '#d9c08a', 0.006, 0.012, 0, { s: [0.012, 0.011, 0.011] }), box(0.002, 0.012, 0.002, iron, 0, 0.022, 0, FLAT)));
  const rope = live(box(0.0016, 1, 0.0016, '#e8c98a', 0, 0, FRONT + 0.06, FLAT));
  add(load, rope);
  const low = 0.03;
  const high = mm(hy - 0.04);
  H.ticks.push((env, ph) => {
    const c = ((env.t * 0.9 + H.i * 2.3 + ph) % 10 + 10) % 10;
    const u = smooth(c / 4) - smooth((c - 5) / 4);
    const y = low + (high - low) * u;
    load.position.y = y;
    load.rotation.y = Math.sin(env.t * 1.3 + H.i) * 0.2;
    const r0 = y + 0.025;
    const r1 = hy - 0.004;
    rope.scale.y = Math.max(0.001, r1 - r0);
    rope.position.y = (r0 + r1) / 2;
  });
  // A crane jib on the wall of some.
  if ((H.i + H.deal) % 3 === 1) {
    const jx = mm((xs.length ? Math.sign(xs[xs.length - 1]) : 1) * (w / 2 - 0.014));
    const jy = mm(g0 + fh * 1.6);
    add(box(0.008, 0.08, 0.008, iron, jx, jy - 0.02, FRONT + 0.006));
    add(P(bar([[jx, jy + 0.018, FRONT + 0.006], [jx, jy + 0.02, FRONT + 0.09]], 0.003, { sides: 4 }), iron), P(bar([[jx, jy - 0.05, FRONT + 0.006], [jx, jy + 0.016, FRONT + 0.082]], 0.0024, { sides: 4 }), iron));
    add(box(0.0016, 0.05, 0.0016, iron, jx, jy - 0.006, FRONT + 0.086, FLAT), P(G.tor(0.006, 0.0018, 3, 6, Math.PI * 1.4), iron, jx, jy - 0.034, FRONT + 0.086, { r: [0, RIGHT, 0], noCast: true }));
  }
  // On the quay: barrels with their hoops, sacks in a heap.
  const qx = mm((xs.length ? -Math.sign(xs[xs.length - 1]) : -1) * (w / 2 - 0.04));
  for (const [dx, dz, up] of [[-0.016, 0.03, 1], [0.008, 0.032, 1], [-0.004, 0.032, 0]]) {
    if (up) add(cyl(0.01, 0.01, 0.026, 7, L.wood, qx + dx, 0.013, FRONT + dz), cyl(0.0105, 0.0105, 0.003, 7, iron, qx + dx, 0.02, FRONT + dz, FLAT));
    else add(cyl(0.01, 0.01, 0.026, 7, L.wood, qx + dx, 0.034, FRONT + dz - 0.002, { r: [0, 0, RIGHT] }));
  }
  for (const [dx, dy] of [[0.04, 0.008], [0.054, 0.008], [0.047, 0.02]]) add(P(G.sph(1, 6, 4), '#e8d6a8', qx + dx, dy, FRONT + 0.03, { s: [0.009, 0.008, 0.012] }));
  stackOn(H, mm(w / 2 - 0.02), h, -0.05, { w: 0.03, d: 0.05, h: 0.06, pots: 2, brick: shade });
  backWindows(H, w, [g0 * 0.4, g0 + 0.02, g0 + fh + 0.02, g0 + fh * 2 + 0.02], 3);
  H.top = hy + 0.056;
  H.line = null;
  H.step = null;
}

/**
 * The black timbers over a storey's plaster `w` wide and `fh` high with these window holes:
 * sill and head plates, posts at the edges and either side of every window, short studs under
 * the windows, and in each blank panel a brace or a pair of studs. Strokes in the wall's frame.
 */
function timbers(w, fh, holes, flip = 0) {
  const t = 0.0055;
  const out = [[-w / 2, 0.003, w / 2, 0.003, t], [-w / 2, fh - 0.003, w / 2, fh - 0.003, t]];
  const posts = [-w / 2 + 0.003, w / 2 - 0.003];
  for (const [x, y, wd, tall, kind] of holes) {
    const top = y + tall + (kind === 1 ? wd / 2 : 0);
    posts.push(x - wd / 2 - 0.003, x + wd / 2 + 0.003);
    out.push([x - wd / 2 - 0.006, y - 0.003, x + wd / 2 + 0.006, y - 0.003, t * 0.9]);
    if (top < fh - 0.01) out.push([x - wd / 2 - 0.006, top + 0.003, x + wd / 2 + 0.006, top + 0.003, t * 0.9]);
    for (let sx = x - wd / 2 + 0.012; sx < x + wd / 2 - 0.006 && y > 0.02; sx += 0.014) out.push([sx, 0.003, sx, y - 0.003, t * 0.7]);
  }
  posts.sort((a, b) => a - b);
  for (const x of posts) out.push([x, 0, x, fh, t]);
  for (let i = 0; i < posts.length - 1; i++) {
    const a = posts[i] + 0.003;
    const b = posts[i + 1] - 0.003;
    const inside = holes.some(([x, , wd]) => a > x - wd / 2 - 0.008 && b < x + wd / 2 + 0.008);
    if (inside || b - a < 0.008) continue;
    if (b - a > 0.026) {
      const up = (i + flip) % 2;
      out.push([a, up ? 0.004 : fh - 0.004, b, up ? fh - 0.004 : 0.004, t * 0.85]);
      out.push([(a + b) / 2, 0.004, (a + b) / 2, fh * 0.5, t * 0.7]);
    } else {
      out.push([(a + b) / 2, 0, (a + b) / 2, fh, t * 0.75]);
    }
  }
  return out;
}

// Tudor: black-and-white timber framing, each storey jettied out over the one below on a beam
// with its joist ends showing, a steep tiled gable to the street with a carved bargeboard and a
// finial, leaded diamond panes, an oriel on some, clustered chimney shafts; and out of true.
function tudor(H) {
  const { w, Q, add, k } = H;
  const plaster = ['#fbf4e2', '#f6ead0', '#fffaf0', '#f3e2c0'][(H.deal + H.i) % 4];
  const timber = L.timber;
  const lead = '#d9d2bd';
  const tile = ['#9a4e36', '#86452f', '#a85a3c'][(H.deal + H.i) % 3];
  const J = 0.016;
  const storeys = (H.tall ? [0.08, 0.074, 0.066] : [0.08, 0.076]).map((v) => mm(v * k));
  const n = storeys.length;
  const gh = mm(Math.min(0.17, w * 0.66));
  const ds = (H.i + H.deal) % 2 ? 1 : -1;
  const oriel = Q() < 0.5 && w >= 0.16;
  let y = 0;
  const glassOf = (holes, y0, zf) => {
    const strokes = [];
    for (const [x, yy, wd, tall, kind] of holes) strokes.push(...lattice(x, yy, wd, tall + (kind === 1 ? wd * 0.3 : 0)));
    add(inked(strokes, lead, 0, y0, zf - T + 0.004));
  };
  storeys.forEach((fh, s) => {
    const zf = mm(FRONT - (n - 1 - s) * J);
    const top = s === n - 1;
    body(H, w, fh, plaster, zf, y);
    let holes;
    if (s === 0) {
      const dx = mm(ds * (w / 2 - 0.026));
      const ww = mm(Math.max(0.03, w - 0.09));
      const wx = mm(-ds * 0.014);
      doorLeaf(H, dx, y + 0.006, 0.028, mm(fh - 0.03), '#6a4630', { planks: true, front: zf });
      for (const yy of [0.02, 0.04]) for (const xx of [-0.007, 0.007]) add(box(0.003, 0.003, 0.002, L.iron, dx + xx, yy, zf - T + 0.0062, FLAT));
      add(box(0.04, 0.006, 0.016, '#cfc2a4', dx, 0.003, zf + 0.006));
      H.step = [dx, 0.006, zf + 0.008];
      holes = [[wx, 0.024, ww, mm(fh - 0.046), 0]];
      // A stone plinth along the foot, and the door's head.
      add(box(mm(w + 0.002), 0.012, 0.006, '#cfc2a4', 0, 0.006, zf + 0.002));
      add(P(pierced(w, fh, T, [...holes, [dx, 0.006, 0.028, mm(fh - 0.03), 0]]), plaster, 0, y, zf - T));
      glassPlate(H, w - 0.01, fh - 0.01, y + 0.004, zf);
      glassOf(holes, y, zf);
      add(inked(timbers(w, fh, [...holes, [dx, 0.006, 0.028, mm(fh - 0.03), 0]], s), timber, 0, y, zf + 0.0008));
      // A bench under the window with a pot of geraniums.
      add(box(mm(ww * 0.7), 0.004, 0.014, L.woodDark, wx, 0.02, zf + 0.012), ...[-1, 1].map((sx) => box(0.004, 0.018, 0.012, L.woodDark, wx + sx * ww * 0.3, 0.009, zf + 0.012, FLAT)));
      add(...tubParts(mm(wx + ww * 0.2), 0.022, zf + 0.012, L.red));
    } else {
      const wy = 0.018;
      const tall = mm(fh - 0.04);
      if (s === 1 && oriel) holes = [[0, wy, 0.05, tall, 0]];
      else if (w >= 0.2) holes = [[mm(-w * 0.24), wy, 0.04, tall, 0], [mm(w * 0.24), wy, 0.04, tall, 0]];
      else holes = [[0, wy, mm(Math.min(0.07, w * 0.5)), tall, 0]];
      for (const [x, yy, wd] of holes) H.sills.push([x, y + yy, zf, Math.min(0.04, wd), tall]);
      add(P(pierced(w, fh, T, holes, top ? gableCrown(fh, gh) : null), plaster, 0, y, zf - T));
      glassPlate(H, w - 0.01, fh - 0.01, y + 0.004, zf);
      glassOf(holes, y, zf);
      add(inked(timbers(w, fh, holes, s), timber, 0, y, zf + 0.0008));
      // The jetty: a moulded beam along the front and the joist ends under the overhang.
      add(box(mm(w + 0.004), 0.008, 0.006, timber, 0, mm(y + 0.002), zf - 0.001));
      const ends = [];
      for (let x = -w / 2 + 0.008; x < w / 2 - 0.004; x += 0.017) ends.push([x - 0.0025, -0.0035, x + 0.0025, -0.0035, 0.005]);
      add(inked(ends, timber, 0, y, zf - J + 0.0012));
      add(box(w, 0.002, mm(J - 0.002), tone(plaster, -0.2), 0, mm(y - 0.001), mm(zf - J / 2), FLAT));
      for (const sx of [-1, 1]) add(P(bar([[sx * (w / 2 - 0.004), y - 0.026, zf - J - 0.001], [sx * (w / 2 - 0.004), y - 0.006, zf - J + 0.002], [sx * (w / 2 - 0.004), y - 0.001, zf - 0.002]], 0.0028, { sides: 3 }), timber, 0, 0, 0, FLAT));
      if (s === 1 && oriel) {
        // The oriel: a glazed bay on the first floor, on carved brackets, under a little roof.
        const oz = zf + 0.012;
        add(box(0.06, mm(tall + 0.008), 0.022, timber, 0, mm(y + wy + tall / 2), zf + 0.004));
        add(box(0.052, mm(tall), 0.002, L.glass, 0, mm(y + wy + tall / 2), oz + 0.004, FLAT));
        add(inked(lattice(0, 0, 0.052, tall), lead, 0, y + wy, oz + 0.0055));
        add(inked([[-0.013, 0, -0.013, tall, 0.004], [0.013, 0, 0.013, tall, 0.004]], timber, 0, y + wy, oz + 0.006));
        add(P(frustum(0.066, 0.028, 0.06, 0.006, 0.014, 0, -0.011), tile, 0, mm(y + wy + tall + 0.004), zf + 0.004));
        add(box(0.064, 0.006, 0.026, timber, 0, mm(y + wy - 0.006), zf + 0.004));
        for (const sx of [-0.024, 0.024]) add(P(frustum(0.006, 0.004, 0.006, 0.022, 0.016, 0, 0.009), timber, sx, mm(y + wy - 0.025), zf + 0.002, FLAT));
      }
    }
    y = mm(y + fh);
  });
  const h = y;
  // The gable: a steep tiled roof, the carved bargeboard, a finial; the plaster gable timbered too.
  const zTop = FRONT;
  const d = mm(zTop - T - BACK + 0.004);
  add(P(ridgeRoof(mm(w + 0.016), d, gh), tile, 0, h, mm(BACK - 0.002 + d / 2)));
  add(P(ridgeRoof(mm(w + 0.02), 0.01, mm(gh + 0.006)), tile, 0, mm(h - 0.004), mm(zTop - T - 0.004)));
  const gx = w / 2 + 0.008;
  add(inked([[gx, h - 0.004, 0, h + gh + 0.002, 0.008], [0, h + gh + 0.002, -gx, h - 0.004, 0.008]], timber, 0, 0, zTop + 0.002));
  const studs = [];
  for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) {
    const x = (u * w) / 1.2;
    studs.push([x, h, x, h + gh * (1 - Math.abs(x) / (w / 2)) - 0.004, 0.005]);
  }
  studs.push([-w / 2 + 0.01, h + 0.004, -0.004, h + gh * 0.55, 0.004], [w / 2 - 0.01, h + 0.004, 0.004, h + gh * 0.55, 0.004]);
  add(inked(studs, timber, 0, 0, zTop + 0.0008));
  add(cyl(0.003, 0.004, 0.026, 4, timber, 0, mm(h + gh + 0.016), zTop - 0.002, FLAT), ball(0.005, timber, 0, mm(h + gh + 0.03), zTop - 0.002, FLAT));
  add(box(0.03, 0.004, 0.006, timber, 0, mm(h + gh - 0.026), zTop + 0.001, FLAT));
  // Clustered chimney shafts on brick base, rising past the ridge.
  const sx = mm(-ds * (w / 2 - 0.022));
  const base = mm(h + gh * 0.3);
  const rise = mm(gh * 0.85 + 0.03);
  add(box(0.034, mm(rise * 0.45 + (base - h)), 0.034, '#a8553a', sx, mm(h + (rise * 0.45 + (base - h)) / 2), -0.04));
  for (const dz of [-0.008, 0.008]) {
    add(cyl(0.0075, 0.0075, mm(rise * 0.55), 8, '#b8603e', sx, mm(base + rise * 0.45 + rise * 0.275 - (base - h) * 0 - 0.0), -0.04 + dz));
    add(cyl(0.0095, 0.008, 0.008, 8, '#8a4632', sx, mm(base + rise + 0.004), -0.04 + dz, FLAT));
  }
  H.stack = [sx, base + rise + 0.03, -0.04];
  backWindows(H, w, [0.03, storeys[0] + 0.02], 2);
  H.top = h + gh;
  H.line = null;
  // Old houses are never quite upright.
  H.lean = mm((Q() - 0.5) * 0.06);
  if (H.lean) warp(H.house, (v) => {
    v.x -= H.lean * v.y;
  });
}

const STYLES = { georgian, stucco, pastel, victorian, mews, shops, warehouse, tudor };

/**
 * A row of London houses along X, `length` long, fronts to +z, about 0.2 deep. `n` houses (fewer
 * if they would be too thin), dealt from `seed`; `style` is georgian, stucco, victorian, mews,
 * shops, pastel, warehouse or tudor. By seed a row has smoke from a chimney, a cat on a sill,
 * somebody at a window, washing out, window boxes, the milk on a step.
 */
export function terrace({ length = 1.2, n = 4, seed = 1, style = 'georgian' } = {}) {
  const g = group();
  const names = Object.keys(STYLES);
  const build = STYLES[style] || STYLES.georgian;
  const R = rng((seed | 0) * 31 + names.indexOf(style) * 7);
  const len = Math.max(0.14, Number(length) || 1.2);
  const least = style === 'warehouse' ? 0.2 : 0.13;
  const count = Math.max(1, Math.min(Math.round(n) || 1, Math.floor(len / least)), Math.ceil(len / 0.5));
  const weights = Array.from({ length: count }, () => 0.8 + R() * 0.6);
  const sum = weights.reduce((a, b) => a + b, 0);
  const deal = Math.floor(R() * 8);
  const houses = [];
  let x = -len / 2;
  let last = null;
  for (let i = 0; i < count; i++) {
    const w = i === count - 1 ? mm(len / 2 - x) : mm(Math.round(((len * weights[i]) / sum) * 200) / 200);
    let tall = R() < 0.5;
    let k = mm(0.94 + R() * 0.16);
    if (last && last.tall === tall && Math.abs(last.k - k) < 0.07) tall = !tall;
    const house = group(x + w / 2, 0, 0);
    g.add(house);
    const H = { i, w, k, tall, deal, Q: rng((seed | 0) * 977 + i * 131 + names.indexOf(style) * 17), add: (...m) => house.add(...m), house, sills: [], x: x + w / 2, top: 0.3, stack: null, step: null, line: null, lean: 0, ticks: [] };
    build(H);
    houses.push(H);
    last = H;
    x += w;
  }

  // The life of the row.
  const ticks = houses.flatMap((H) => H.ticks);
  const order = dealt(R, houses.map((_, i) => i));
  const want = dealt(R, ['smoke', 'cat', 'window', 'washing', 'boxes', 'milk', 'smoke', 'cat']).slice(0, 4);
  const world = (H, p) => [H.x + p[0] - H.lean * p[1], p[1], p[2]];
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
  const used = new Set();
  const sill = (H) => {
    const free = H.sills.filter((s) => !used.has(s));
    const s = free[Math.floor(R() * free.length)];
    used.add(s);
    return s;
  };
  for (const what of new Set(want)) {
    if (what === 'smoke') {
      const H = house((q) => q.stack);
      if (!H) continue;
      const [sx, sy, sz] = world(H, H.stack);
      const puffs = [0, 1].map(() => {
        const p = ghost(live(P(G.ico(0.016, 0), puff(), 0, 0, 0, FLAT)));
        p.receiveShadow = false;
        g.add(p);
        return p;
      });
      ticks.push((env, ph) => puffs.forEach((p, i) => {
        const u = ((env.t * 0.4 + i / 2 + ph) % 1 + 1) % 1;
        p.position.set(sx + u * 0.05 + Math.sin(u * 5 + i) * 0.008, sy + u * 0.2, sz);
        p.scale.setScalar((0.5 + u * 1.3) * (1 - smooth((u - 0.7) / 0.3)) + 0.001);
      }));
    } else if (what === 'cat') {
      const H = house((q) => q.sills.some((s) => !used.has(s)));
      if (!H) continue;
      const s = sill(H);
      const [cx, cy, cz] = world(H, s);
      const coat = pick(R, ['#3a3038', '#f08a3c', '#fffaf0', '#8a8a9a']);
      g.add(box(mm(s[3] + 0.012), 0.004, 0.016, L.stone, cx, cy - 0.002, cz + 0.008, FLAT));
      g.add(P(G.sph(1, 6, 4), coat, cx, cy + 0.011, cz + 0.008, { s: [0.009, 0.011, 0.007] }));
      g.add(ball(0.0075, coat, cx, cy + 0.025, cz + 0.011, FLAT));
      for (const e of [-1, 1]) g.add(P(G.cone(0.003, 0.006, 3), coat, cx + e * 0.0045, cy + 0.033, cz + 0.011, FLAT));
      const tail = live(group(cx + 0.007, cy + 0.002, cz + 0.014, box(0.003, 0.02, 0.003, coat, 0, -0.009, 0, FLAT)));
      g.add(tail);
      ticks.push((env, ph) => {
        tail.rotation.z = Math.sin(env.t * 2.4 + ph) * 0.5 * (0.3 + 0.7 * hump((env.t + ph) % 6, 0, 3.5));
      });
    } else if (what === 'window') {
      const H = house((q) => q.sills.some((s) => !used.has(s)));
      if (!H) continue;
      const s = sill(H);
      const [wx, wy, wz] = world(H, s);
      const coat = pick(R, COATS);
      const who = fuse(`atWindow|${coat}|${seed % 3}`, () => [
        box(0.022, 0.014, 0.008, coat, 0, 0.007, 0),
        ball(0.0105, SKIN[Math.abs(seed | 0) % 3], 0, 0.022, 0.002),
        box(0.005, 0.016, 0.005, coat, 0.012, 0.016, 0.004, { r: [0, 0, -0.5] }),
      ]);
      g.add(who);
      ticks.push((env, ph) => {
        const c = ((env.t + ph * 2) % 9 + 9) % 9;
        const out = smooth(c / 0.8) - smooth((c - 5.5) / 0.8);
        const cheer = sinceOf(env) >= 0 && sinceOf(env) < 6 ? 1 : 0;
        who.position.set(wx + Math.sin(env.t * (cheer ? 7 : 1.1) + ph) * 0.002, wy + 0.001 + cheer * Math.abs(Math.sin(env.t * 8)) * 0.004, wz - 0.012 + out * 0.012);
      });
    } else if (what === 'washing') {
      const H = house((q) => q.line && q.stack);
      if (!H) continue;
      const a = world(H, H.stack);
      const b = world(H, H.line);
      const y = b[1] + 0.05;
      g.add(box(0.005, 0.07, 0.005, L.iron, b[0], b[1] + 0.02, b[2], FLAT));
      const x0 = Math.min(a[0], b[0]);
      const x1 = Math.max(a[0], b[0]);
      g.add(box(mm(x1 - x0), 0.002, 0.002, L.white, (x0 + x1) / 2, y, b[2], FLAT));
      const tints = dealt(R, [L.white, L.red, L.blue, L.yellow, L.pink]);
      const hung = Math.max(2, Math.min(4, Math.floor((x1 - x0 - 0.04) / 0.036)));
      const cloths = [];
      for (let i = 0; i < hung; i++) {
        const tall = i % 2 ? 0.022 : 0.03;
        const c = live(group(x0 + 0.03 + ((x1 - x0 - 0.06) * (i + 0.5)) / hung, y, b[2], box(0.024, tall, 0.003, tints[i % tints.length], 0, -tall / 2, 0, FLAT)));
        g.add(c);
        cloths.push(c);
      }
      ticks.push((env, ph) => cloths.forEach((c, i) => {
        c.rotation.x = Math.sin(env.t * 2.2 + ph + i * 0.9) * 0.3;
      }));
    } else if (what === 'boxes') {
      const H = house((q) => q.sills.some((s) => !used.has(s)));
      if (!H) continue;
      const row = H.sills.filter((s) => !used.has(s)).slice(0, 3);
      const bloom = pick(R, [L.red, L.pink, L.yellow, L.violet]);
      for (const s of row) {
        used.add(s);
        const [bx, by, bz] = world(H, s);
        g.add(box(mm(s[3] + 0.008), 0.008, 0.01, L.leafDark, bx, by + 0.002, bz + 0.005, FLAT));
        g.add(box(0.008, 0.007, 0.008, bloom, bx - 0.008, by + 0.009, bz + 0.006, FLAT), box(0.008, 0.008, 0.008, L.white, bx + 0.007, by + 0.009, bz + 0.005, FLAT));
      }
    } else if (what === 'milk') {
      const H = house((q) => q.step);
      if (!H) continue;
      const [mx, my, mz] = world(H, H.step);
      for (const [dx, cap] of [[-0.016, L.red], [-0.008, L.blue]]) {
        g.add(cyl(0.0032, 0.0038, 0.013, 5, L.white, mx + dx, my + 0.0065, mz, FLAT));
        g.add(cyl(0.0022, 0.0022, 0.003, 5, cap, mx + dx, my + 0.0145, mz, FLAT));
      }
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

// ---------------------------------------------------------------- on the road

/** A small bird standing on its origin, head toward +z: a robin by default. */
const birdParts = (body = '#8a6a4a', breast = '#f0683c', k = 1) => [
  P(G.sph(1, 6, 4), body, 0, 0.012 * k, 0, { s: [0.009 * k, 0.009 * k, 0.013 * k] }),
  P(G.sph(1, 6, 4), breast, 0, 0.0115 * k, 0.004 * k, { s: [0.0075 * k, 0.0075 * k, 0.0095 * k], noCast: true }),
  ball(0.0065 * k, body, 0, 0.023 * k, 0.007 * k, FLAT),
  box(0.006 * k, 0.003 * k, 0.012 * k, body, 0, 0.013 * k, -0.015 * k, { r: [-0.4, 0, 0], noCast: true }),
  box(0.0025 * k, 0.0025 * k, 0.006 * k, '#ffb03a', 0, 0.022 * k, 0.015 * k, FLAT),
];

/** A wheel standing in the XY plane at x, z: tyre and hub. */
const wheelParts = (r, wide, hub, x, z) => [
  cyl(r, r, wide, 10, L.black, x, r, z, { r: [RIGHT, 0, 0] }),
  cyl(r * 0.5, r * 0.5, wide + 0.002, 6, hub, x, r, z, { r: [RIGHT, 0, 0], noCast: true }),
];

const BUS_L = 0.33;
const BUS_W = 0.086;
const ADVERTS = [['#ffcb47', '#2f6fd0'], ['#fffaf0', '#2fb85a'], ['#8fd3f4', '#f08a3c'], ['#ff8fb0', '#7a3fa0'], ['#f7efde', '#d9262c']];

function busParts(color, seed) {
  const Q = rng(seed * 13 + 5);
  const dark = tone(color, -0.1);
  const p = [];
  const H0 = 0.02;
  const WALL = 0.132;
  const lower = [-0.085, -0.039, 0.007, 0.053].map((x) => [x, 0.026, 0.036, 0.028, 0]);
  const upper = [-0.125, -0.075, -0.025, 0.025, 0.075, 0.125].map((x) => [x, 0.088, 0.04, 0.028, 0]);
  const near = [...lower, [0.108, 0.026, 0.03, 0.028, 0], [-0.139, 0.026, 0.026, 0.028, 0], ...upper];
  const far = [...lower, [0.108, 0.026, 0.03, 0.028, 0], [-0.14, 0.006, 0.034, 0.05, 0], ...upper];
  // The right side (toward +z), and the left with the open platform at its rear end.
  p.push(P(pierced(BUS_L, WALL, 0.004, near), color, 0, H0, BUS_W / 2 - 0.004));
  p.push(P(pierced(BUS_L, WALL, 0.004, far.map(([x, ...r]) => [-x, ...r])), color, 0, H0, -BUS_W / 2 + 0.004, { r: [0, Math.PI, 0] }));
  p.push(P(pierced(BUS_W - 0.008, WALL, 0.004, [[0, 0.026, 0.062, 0.03, 0], [0, 0.088, 0.062, 0.028, 0]]), color, BUS_L / 2 - 0.004, H0, 0, { r: [0, RIGHT, 0] }));
  p.push(P(pierced(BUS_W - 0.008, WALL, 0.004, [[-0.019, 0.006, 0.032, 0.05, 0], [0.02, 0.03, 0.026, 0.022, 0], [0, 0.09, 0.05, 0.024, 0]]), color, -BUS_L / 2 + 0.004, H0, 0, { r: [0, -RIGHT, 0] }));
  // Inside: the lit saloon below, the floor of the top deck, the platform and its pole.
  p.push(box(BUS_L - 0.058, 0.058, BUS_W - 0.01, pane(), 0.024, H0 + 0.031, 0));
  p.push(box(BUS_L - 0.006, 0.006, BUS_W - 0.006, dark, 0, H0 + 0.063, 0));
  p.push(box(BUS_L - 0.006, 0.008, BUS_W - 0.006, L.black, 0, H0 + 0.002, 0));
  p.push(box(0.05, 0.05, 0.03, dark, -BUS_L / 2 + 0.03, H0 + 0.031, 0.024));
  p.push(cyl(0.0022, 0.0022, 0.056, 5, L.white, -BUS_L / 2 + 0.012, H0 + 0.032, -0.02, FLAT));
  // The band between the decks with its advertisement, the roof, the blinds.
  p.push(box(BUS_L + 0.002, 0.005, BUS_W + 0.002, L.cream, 0, H0 + 0.0635, 0, FLAT));
  const [paper, ink] = ADVERTS[Math.floor(Q() * ADVERTS.length)];
  for (const s of [-1, 1]) {
    p.push(box(0.15, 0.014, 0.002, paper, -0.01, H0 + 0.076, s * (BUS_W / 2 + 0.0008), FLAT));
    p.push(box(0.03, 0.01, 0.0025, ink, -0.06 + s * 0.012, H0 + 0.076, s * (BUS_W / 2 + 0.001), FLAT));
    p.push(cyl(0.005, 0.005, 0.0025, 8, ink, 0.03, H0 + 0.076, s * (BUS_W / 2 + 0.001), { r: [RIGHT, 0, 0], noCast: true }));
  }
  p.push(box(BUS_L, 0.008, BUS_W, color, 0, H0 + WALL + 0.004, 0));
  p.push(box(BUS_L - 0.024, 0.006, BUS_W - 0.018, dark, 0, H0 + WALL + 0.011, 0));
  p.push(box(0.003, 0.014, 0.05, '#ffe9a8', BUS_L / 2 + 0.001, H0 + 0.074, 0, FLAT));
  p.push(box(0.003, 0.01, 0.03, '#ffe9a8', -BUS_L / 2 - 0.001, H0 + 0.076, 0, FLAT));
  // The front: radiator, lamps, bumper.
  p.push(box(0.004, 0.022, 0.026, '#d8dce6', BUS_L / 2 + 0.001, H0 + 0.014, 0, FLAT));
  for (const s of [-1, 1]) {
    p.push(ball(0.006, lit(), BUS_L / 2 + 0.001, H0 + 0.012, s * 0.028, FLAT));
    p.push(box(0.003, 0.008, 0.008, '#ff5a3c', -BUS_L / 2 - 0.001, H0 + 0.012, s * 0.03, FLAT));
  }
  p.push(box(0.006, 0.006, BUS_W - 0.004, L.black, BUS_L / 2 + 0.002, H0 + 0.002, 0, FLAT));
  for (const x of [-0.098, 0.1]) for (const s of [-1, 1]) p.push(...wheelParts(0.02, 0.012, color, x, s * (BUS_W / 2 - 0.005)));
  // The top deck: who is up there today.
  const coats = dealt(Q, COATS);
  let n = 0;
  for (const x of [-0.125, -0.075, -0.025, 0.025, 0.075, 0.125]) {
    for (const s of [-1, 1]) {
      if (Q() < 0.3) continue;
      const kid = Q() < 0.2;
      const y = H0 + 0.066 + (kid ? 0.022 : 0.03);
      p.push(box(0.02, 0.03, 0.02, coats[n % coats.length], x - 0.004, y - 0.014, s * 0.022, FLAT));
      p.push(ball(kid ? 0.0095 : 0.0115, SKIN[n % 3], x - 0.004, y + 0.01, s * 0.022, FLAT));
      if (n % 4 === 1) p.push(cyl(0.0125, 0.0125, 0.006, 7, L.black, x - 0.004, y + 0.021, s * 0.022, FLAT));
      n += 1;
    }
  }
  // The conductor on the platform.
  p.push(box(0.016, 0.034, 0.016, L.navy, -BUS_L / 2 + 0.022, H0 + 0.023, -0.022, FLAT), ball(0.009, SKIN[seed % 3], -BUS_L / 2 + 0.022, H0 + 0.047, -0.022, FLAT));
  return p;
}

/** Sets a vehicle on its route (or leaves it where it is) and returns its tick. */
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

/**
 * A red double-decker, 0.33 long and 0.17 tall, nose toward +X on its path: an open platform at
 * the back with the conductor on it, a plain blind, an advertisement without a word on it, and
 * the top deck's passengers at their windows. With no `path` it stands at a stop, its nose toward
 * -X so that the platform is on the +z side, where the queue waits.
 */
export function bus({ path = null, color = L.red, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const craft = fuse(`bus|${color}|${s % 12}`, () => busParts(color, s % 12));
  g.add(craft);
  const moving = drive(g, craft, path, 0.15, { offset: s * 4.3 });
  if (moving) {
    g.userData.tick = moving;
  } else {
    craft.rotation.y = Math.PI;
    const Q = rng(s + 3);
    // The stop: a post with a plain flag, and whoever is waiting.
    const sx = 0.12;
    const sz = BUS_W / 2 + 0.065; // queue keeps 0.03 clear of the bus side
    g.add(cyl(0.0035, 0.0045, 0.17, 5, L.iron, sx, 0.085, sz), cyl(0.009, 0.009, 0.004, 6, L.iron, sx, 0.002, sz, FLAT));
    g.add(box(0.03, 0.026, 0.004, L.red, sx + 0.016, 0.156, sz), box(0.03, 0.007, 0.005, L.white, sx + 0.016, 0.156, sz, FLAT));
    const coats = dealt(Q, COATS);
    const queue = 2 + Math.floor(Q() * 2);
    for (let i = 0; i < queue; i++) {
      const hat = [null, L.black, '#8a5a3c', null][Math.floor(Q() * 4)];
      g.add(...personParts(coats[i], { head: SKIN[(s + i) % 3], hat, x: sx - 0.05 - i * 0.062, z: sz + (Q() - 0.5) * 0.02 }));
    }
    const late = fuse(`busLate|${coats[4]}|${s % 3}`, () => [...personParts(coats[4], { head: SKIN[(s + 1) % 3] }), box(0.02, 0.016, 0.008, '#8a5a3c', 0.026, 0.05, 0, FLAT)]);
    g.add(late);
    g.userData.tick = (env, ph = 0) => {
      // The last of the queue cannot keep still.
      const c = ((env.t + ph) % 4 + 4) % 4;
      late.position.set(sx - 0.05 - queue * 0.062 + hump(c, 1, 3) * 0.02, c < 1 ? Math.abs(Math.sin(c * Math.PI * 2)) * 0.012 : 0, sz + 0.004);
      craft.position.y = Math.abs(Math.sin(env.t * 17)) * 0.0008;
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

function cabParts(color) {
  const shade = tone(color, 0.1);
  const chrome = '#dfe3ec';
  const p = [
    box(0.2, 0.036, 0.074, color, 0, 0.032, 0),
    P(frustum(0.058, 0.066, 0.05, 0.054, 0.018), color, 0.068, 0.05, 0),
    box(0.112, 0.034, 0.064, pane(), -0.012, 0.066, 0),
    box(0.034, 0.036, 0.068, color, -0.064, 0.067, 0),
    P(frustum(0.03, 0.07, 0.016, 0.062, 0.022), color, -0.086, 0.05, 0, { r: [0, 0, 0] }),
    box(0.128, 0.006, 0.068, color, -0.014, 0.086, 0),
    box(0.1, 0.004, 0.056, shade, -0.02, 0.091, 0, FLAT),
    box(0.004, 0.024, 0.032, chrome, 0.099, 0.04, 0, FLAT),
    box(0.006, 0.006, 0.078, chrome, 0.101, 0.018, 0, FLAT),
    box(0.006, 0.006, 0.078, chrome, -0.101, 0.018, 0, FLAT),
    box(0.012, 0.008, 0.026, glow('#ffb03a', '#ff8a00', 0.8), 0.034, 0.093, 0, FLAT),
    box(0.2, 0.004, 0.08, L.black, 0, 0.014, 0, FLAT),
  ];
  for (const x of [0.044, -0.012, -0.046]) for (const s of [-1, 1]) p.push(box(0.005, 0.036, 0.005, color, x, 0.066, s * 0.031, FLAT));
  for (const s of [-1, 1]) {
    p.push(ball(0.007, lit(), 0.099, 0.044, s * 0.027, FLAT));
    p.push(box(0.003, 0.006, 0.01, '#ff5a3c', -0.101, 0.04, s * 0.028, FLAT));
    p.push(box(0.004, 0.004, 0.004, chrome, 0.012, 0.05, s * 0.0385, FLAT), box(0.004, 0.004, 0.004, chrome, -0.03, 0.05, s * 0.0385, FLAT));
    for (const x of [0.062, -0.062]) {
      p.push(...wheelParts(0.017, 0.012, chrome, x, s * 0.034));
      p.push(P(G.sph(1, 8, 3), color, x, 0.03, s * 0.036, { s: [0.027, 0.014, 0.01] }));
    }
  }
  // The driver, seen through the glass only as a cap; and the luggage beside him.
  p.push(ball(0.009, SKIN[0], 0.026, 0.074, -0.014, FLAT), cyl(0.0095, 0.0095, 0.004, 6, L.black, 0.026, 0.083, -0.014, FLAT));
  return p;
}

/**
 * A black cab, 0.2 long, nose toward +X on its path, its amber lamp lit. With no `path` it has
 * pulled up, nose toward -X, for somebody on the +z kerb with a suitcase and an arm in the air.
 */
export function cab({ path = null, color = L.black, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const craft = fuse(`cab|${color}`, () => cabParts(color));
  g.add(craft);
  const moving = drive(g, craft, path, 0.23, { offset: s * 2.9 + 1.3, bounce: 0.001, rate: 11 });
  if (moving) {
    g.userData.tick = moving;
  } else {
    craft.rotation.y = Math.PI;
    const coat = COATS[s % COATS.length];
    const px = 0.05;
    const pz = 0.09;
    g.add(...personParts(coat, { head: SKIN[s % 3], hat: s % 2 ? L.black : null, x: px, z: pz }));
    g.add(box(0.03, 0.024, 0.012, '#8a5a3c', px - 0.04, 0.012, pz + 0.006), box(0.012, 0.004, 0.004, L.black, px - 0.04, 0.026, pz + 0.006, FLAT));
    const arm = live(group(px + 0.02, 0.085, pz, box(0.006, 0.05, 0.006, coat, 0, 0.022, 0, FLAT), ball(0.006, SKIN[s % 3], 0, 0.05, 0, FLAT)));
    g.add(arm);
    g.userData.tick = (env, ph = 0) => {
      arm.rotation.z = -0.5 + Math.sin(env.t * 5 + ph) * 0.3;
      craft.position.y = Math.abs(Math.sin(env.t * 19)) * 0.0006;
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

// ---------------------------------------------------------------- street furniture

/** A glass globe on a collar, with an iron crown and a spike on top. */
function globeParts(x, y, z, r, iron) {
  return [
    cyl(r * 0.5, r * 0.34, r * 0.4, 6, iron, x, y + r * 0.2, z),
    P(G.sph(r, 8, 6), lit(), x, y + r * 1.25, z, FLAT),
    cyl(r * 0.46, r * 0.62, r * 0.3, 6, iron, x, y + r * 2.2, z, FLAT),
    P(G.cone(r * 0.24, r * 0.8, 5), iron, x, y + r * 2.74, z, FLAT),
  ];
}

/** One of the Embankment's dolphins: head down on the plinth, body wound up round the post. */
function dolphinParts(a0, color, belly) {
  const spine = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    const a = a0 + u * 3.6;
    const r = 0.021 - u * 0.011;
    spine.push([mm(Math.cos(a) * r), mm(0.044 + u * 0.074), mm(Math.sin(a) * r)]);
  }
  const [hx, , hz] = spine[0];
  const out = Math.atan2(hx, hz);
  const tip = spine[6];
  return [
    P(bar(spine.slice(0, 5), 0.0085, { sides: 5, seg: 10 }), color),
    P(bar(spine.slice(3), 0.0048, { sides: 4, seg: 6 }), color),
    P(G.sph(1, 6, 4), color, hx * 1.25, 0.04, hz * 1.25, { s: [0.012, 0.011, 0.016], r: [0.5, out, 0] }),
    P(G.cone(0.006, 0.014, 4), belly, hx * 1.9, 0.034, hz * 1.9, { r: [RIGHT + 0.4, out, 0], noCast: true }),
    ball(0.0028, gold(), hx * 1.5 + Math.cos(out) * 0.008, 0.046, hz * 1.5 - Math.sin(out) * 0.008, FLAT),
    P(G.cone(0.008, 0.02, 3), belly, tip[0] * 1.5, tip[1] + 0.008, tip[2] * 1.5, { r: [0.5, a0, 0.6], s: [1, 1, 0.4], noCast: true }),
    P(G.cone(0.008, 0.02, 3), belly, tip[0] * 1.5, tip[1] + 0.008, tip[2] * 1.5, { r: [-0.5, a0, -0.6], s: [1, 1, 0.4], noCast: true }),
  ];
}

/**
 * A London street lamp, about 0.26 tall. kind 0: the Embankment lamp, two dolphins wound round
 * its foot; 1: three globes on scrolled arms, a basket of flowers hung from one; 2: a gas lantern
 * with its ladder bar, and a robin on the bar; 3: a plain modern one that a gull has taken.
 */
export function lampPost({ kind = 0 } = {}) {
  const g = group();
  const k = ((kind | 0) % 4 + 4) % 4;
  const add = (...m) => g.add(...m);
  if (k === 0) {
    const iron = '#2d3a40';
    add(box(0.062, 0.014, 0.062, L.stoneDark, 0, 0.007, 0), box(0.05, 0.022, 0.05, L.stone, 0, 0.025, 0));
    add(P(turned([[0, 0], [0.02, 0], [0.02, 0.006], [0.011, 0.014], [0.0075, 0.03], [0.0062, 0.1], [0.0085, 0.106], [0.005, 0.114], [0.0045, 0.17], [0.009, 0.176], [0.009, 0.182], [0, 0.182]], 6), iron, 0, 0.036, 0));
    add(...dolphinParts(0.3, L.bronze, '#7fc2a6'), ...dolphinParts(0.3 + Math.PI, L.bronze, '#7fc2a6'));
    add(...globeParts(0, 0.216, 0, 0.02, iron));
    add(P(G.tor(0.022, 0.0025, 3, 8), iron, 0, 0.241, 0, { r: [RIGHT, 0, 0], noCast: true }));
  } else if (k === 1) {
    const iron = L.iron;
    add(P(turned([[0, 0], [0.022, 0], [0.022, 0.008], [0.014, 0.016], [0.011, 0.04], [0.014, 0.046], [0.0065, 0.056], [0.005, 0.2], [0.009, 0.206], [0.009, 0.212], [0, 0.212]], 6), iron));
    for (const s of [-1, 1]) {
      add(P(bar([[0, 0.15, 0], [s * 0.022, 0.146, 0], [s * 0.04, 0.156, 0], [s * 0.046, 0.176, 0]], 0.0034, { sides: 4, seg: 8 }), iron, 0, 0, 0, FLAT));
      add(P(bar([[0, 0.186, 0], [s * 0.02, 0.19, 0], [s * 0.03, 0.176, 0], [s * 0.02, 0.166, 0]], 0.0022, { sides: 3, seg: 8 }), iron, 0, 0, 0, FLAT));
      add(...globeParts(s * 0.046, 0.176, 0, 0.015, iron));
    }
    add(...globeParts(0, 0.212, 0, 0.019, iron));
    // A basket of flowers on a bracket.
    add(P(bar([[0, 0.12, 0], [0, 0.124, 0.03], [0, 0.112, 0.04]], 0.0022, { sides: 3, seg: 6 }), iron, 0, 0, 0, FLAT));
    add(P(G.sph(0.017, 7, 4), '#8a5a3c', 0, 0.094, 0.04, { s: [1, 0.8, 1] }), P(G.ico(0.017, 0), L.leaf, 0, 0.104, 0.04, FLAT));
    for (const [dx, dz, c] of [[0.012, 0.004, L.red], [-0.01, 0.008, L.pink], [0.002, -0.012, L.yellow], [-0.004, 0.014, L.violet]]) add(box(0.008, 0.008, 0.008, c, dx, 0.112 + dz * 0.2, 0.04 + dz, { r: [0.4, dx * 60, 0.3], noCast: true }));
  } else if (k === 2) {
    const iron = '#2f4a40';
    add(P(turned([[0, 0], [0.02, 0], [0.02, 0.01], [0.012, 0.02], [0.012, 0.05], [0.015, 0.054], [0.007, 0.064], [0.0055, 0.176], [0.01, 0.182], [0.01, 0.188], [0, 0.188]], 6), iron));
    add(box(0.074, 0.0045, 0.0045, iron, 0, 0.166, 0, FLAT));
    for (const s of [-1, 1]) add(ball(0.0045, iron, s * 0.038, 0.166, 0, FLAT));
    add(P(frustum(0.02, 0.02, 0.036, 0.036, 0.042), lit(), 0, 0.188, 0, FLAT));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(P(bar([[sx * 0.0105, 0.188, sz * 0.0105], [sx * 0.0185, 0.23, sz * 0.0185]], 0.0018, { sides: 3 }), iron, 0, 0, 0, FLAT));
    add(P(frustum(0.044, 0.044, 0.014, 0.014, 0.014), iron, 0, 0.23, 0), cyl(0.006, 0.008, 0.01, 5, iron, 0, 0.249, 0, FLAT), ball(0.005, gold(), 0, 0.258, 0, FLAT));
    const robin = fuse('robin', () => birdParts());
    add(robin);
    g.userData.tick = (env, ph = 0) => {
      const beat = (env.t + ph) / 1.7;
      const step = Math.floor(beat);
      const hop = smooth((beat - step) * 4);
      const at = (i) => 0.014 + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.02;
      robin.position.set(at(step) + (at(step + 1) - at(step)) * hop, 0.168 + Math.sin(hop * Math.PI) * 0.008, 0);
      robin.rotation.y = Math.sin(step * 2.3) * 1.2;
    };
  } else {
    const grey = '#8f99ad';
    add(cyl(0.011, 0.013, 0.03, 6, '#737c90', 0, 0.015, 0));
    add(P(bar([[0, 0.03, 0], [0, 0.14, 0], [0, 0.236, 0], [0.012, 0.258, 0], [0.04, 0.262, 0]], 0.0048, { sides: 5, seg: 12 }), grey));
    add(box(0.044, 0.007, 0.02, '#737c90', 0.058, 0.262, 0), box(0.036, 0.002, 0.014, lit(), 0.058, 0.2575, 0, FLAT));
    // A notice somebody has taped up: a cat, missing.
    add(box(0.022, 0.028, 0.002, L.white, 0, 0.1, 0.0058, FLAT), box(0.01, 0.008, 0.0024, '#f08a3c', 0, 0.1, 0.006, FLAT), box(0.006, 0.006, 0.0024, '#f08a3c', 0.004, 0.107, 0.006, FLAT));
    add(box(0.024, 0.003, 0.0026, L.yellow, 0, 0.113, 0.0058, FLAT));
    const gull = fuse('lampGull', () => birdParts('#fffaf0', '#fffaf0', 1.5));
    gull.position.set(0.058, 0.2655, 0);
    add(gull);
    g.userData.tick = (env, ph = 0) => {
      gull.rotation.y = RIGHT + Math.sin(Math.floor((env.t + ph) / 2.3) * 1.9) * 1.4 * smooth((((env.t + ph) / 2.3) % 1) * 5);
    };
  }
  if (g.userData.tick) g.userData.tick(STILL, 0);
  return g;
}

const BOX_GLASS = () => mat('#d6f0f8', { transparent: true, opacity: 0.32, depthWrite: false });

/**
 * A red telephone kiosk, 0.07 square and 0.19 tall. By seed somebody is inside on the telephone,
 * or somebody is inside and another waits outside with less and less patience, or the box is
 * empty and a pigeon walks about its roof. (Seed 1963 is a different box altogether.)
 */
export function phoneBox({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const odd = s === 1963;
  const paint = odd ? '#1f4f9a' : L.red;
  const dark = tone(paint, -0.08);
  const add = (...m) => g.add(...m);
  const S = 0.07;
  add(box(S + 0.006, 0.008, S + 0.006, odd ? dark : L.black, 0, 0.004, 0));
  add(box(S - 0.012, 0.004, S - 0.012, '#5a5266', 0, 0.01, 0, FLAT));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(box(0.008, 0.142, 0.008, paint, sx * (S / 2 - 0.004), 0.079, sz * (S / 2 - 0.004)));
  const bars = [];
  for (let i = 1; i < 8; i++) bars.push([-0.021, 0.018 + i * 0.01325, 0.021, 0.018 + i * 0.01325, 0.0022]);
  for (const x of [-0.011, 0.011]) bars.push([x, 0.018, x, 0.124, 0.0022]);
  for (let side = 0; side < 3; side++) {
    const a = [0, RIGHT, -RIGHT][side];
    const dx = Math.sin(a) * (S / 2 - 0.004);
    const dz = Math.cos(a) * (S / 2 - 0.004);
    add(P(pierced(S - 0.016, 0.142, 0.004, [[0, 0.018, 0.042, 0.106, 0]]), paint, dx - Math.sin(a) * 0.002, 0.008, dz - Math.cos(a) * 0.002, { r: [0, a, 0] }));
    add(inked(bars, paint, dx, 0.008, dz, { r: [0, a, 0], noCast: true }));
    add(box(0.044, 0.108, 0.001, BOX_GLASS(), dx * 0.96, 0.08, dz * 0.96, { r: [0, a, 0], noCast: true }));
  }
  add(box(S - 0.016, 0.142, 0.004, paint, 0, 0.079, -S / 2 + 0.006));
  add(box(0.004, 0.012, 0.003, gold(), 0.024, 0.07, S / 2 + 0.001, FLAT));
  // The telephone on the back wall.
  add(box(0.022, 0.03, 0.01, L.black, 0, 0.092, -S / 2 + 0.013, FLAT), box(0.014, 0.014, 0.004, '#d8dce6', 0, 0.09, -S / 2 + 0.019, FLAT));
  add(box(S + 0.004, 0.02, S + 0.004, paint, 0, 0.16, 0));
  for (let side = 0; side < 4; side++) {
    const a = side * RIGHT;
    add(box(0.048, 0.01, 0.002, lit(), Math.sin(a) * (S / 2 + 0.0025), 0.16, Math.cos(a) * (S / 2 + 0.0025), { r: [0, a, 0], noCast: true }));
  }
  add(P(squareDome(S + 0.004, S + 0.004, [[1, 0], [0.97, 0.008], [0.74, 0.018], [0.36, 0.024], [0, 0.026]]), dark, 0, 0.17, 0));
  if (odd) add(cyl(0.006, 0.006, 0.012, 6, lit(), 0, 0.2, 0, FLAT), P(G.cone(0.008, 0.006, 6), dark, 0, 0.209, 0, FLAT));

  const Q = rng(s);
  const mode = odd ? 2 : s % 3;
  const ticks = [];
  if (mode < 2) {
    const coat = pick(Q, COATS);
    const hat = pick(Q, [null, L.black, null, '#8a5a3c']);
    const caller = fuse(`caller|${coat}|${hat}|${s % 3}`, () => [
      ...personParts(coat, { head: SKIN[s % 3], hat }),
      box(0.006, 0.022, 0.008, L.black, 0.03, 0.12, 0.004, { r: [0, 0, 0.2], noCast: true }),
    ]);
    caller.scale.setScalar(0.8);
    add(caller);
    ticks.push((env, ph) => {
      // Listening, then a great deal to say.
      const c = ((env.t + ph) % 7 + 7) % 7;
      const talk = c > 3 ? 1 : 0;
      caller.position.set(0, 0.012 + talk * Math.abs(Math.sin(env.t * 6.5)) * 0.003, -0.004);
      caller.rotation.y = 0.5 + Math.sin(env.t * (talk ? 2.4 : 0.6) + ph) * (talk ? 0.35 : 0.12);
    });
    if (mode === 1) {
      const coat2 = pick(Q, COATS.filter((c) => c !== coat));
      const waiting = fuse(`waiting|${coat2}|${(s + 1) % 3}`, () => [...personParts(coat2, { head: SKIN[(s + 1) % 3] }), box(0.016, 0.02, 0.01, '#8a5a3c', 0.028, 0.04, 0, FLAT)]);
      add(waiting);
      ticks.push((env, ph) => {
        const c = ((env.t + ph) % 5 + 5) % 5;
        waiting.position.set(0.085, c < 1.2 ? Math.abs(Math.sin((c / 0.4) * Math.PI)) * 0.008 : 0, 0.04 + hump(c, 2, 4.6) * 0.03);
        waiting.rotation.y = -1 - hump(c, 2, 4.6) * 0.7;
      });
    }
  } else {
    const bird = fuse('boxPigeon', () => birdParts('#8d93a8', '#a9afc2', 1.25));
    add(bird);
    ticks.push((env, ph) => {
      const beat = (env.t + ph) / 2;
      const step = Math.floor(beat);
      const a = (step + smooth((beat - step) * 3)) * 0.8;
      bird.position.set(Math.sin(a) * 0.014, (odd ? 0.212 : 0.192) + Math.sin(smooth((beat - step) * 3) * Math.PI) * 0.005, Math.cos(a) * 0.014);
      bird.rotation.y = a + RIGHT;
    });
  }
  g.userData.tick = (env, ph = 0) => {
    for (const tick of ticks) tick(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A red pillar box, 0.11 tall: a letter that has stuck half way into the slot, and a robin on
 * the cap that hops about and looks at it.
 */
export function pillarBox() {
  const g = group();
  g.add(cyl(0.027, 0.028, 0.014, 10, L.black, 0, 0.007, 0));
  g.add(cyl(0.023, 0.023, 0.07, 10, L.red, 0, 0.049, 0));
  g.add(cyl(0.0265, 0.0245, 0.005, 10, L.redDark, 0, 0.0845, 0));
  g.add(P(turned([[0, 0], [0.0275, 0], [0.0285, 0.004], [0.026, 0.009], [0.016, 0.017], [0, 0.021]], 10), L.red, 0, 0.087, 0));
  g.add(box(0.024, 0.005, 0.004, L.black, 0, 0.074, 0.0215, FLAT));
  g.add(box(0.016, 0.018, 0.002, L.cream, 0, 0.054, 0.0232, FLAT), box(0.01, 0.003, 0.0024, L.black, 0, 0.058, 0.0234, FLAT));
  g.add(inked([[-0.012, 0.018, -0.012, 0.064, 0.0016], [0.012, 0.018, 0.012, 0.064, 0.0016]], L.redDark, 0, 0, 0.0226));
  g.add(box(0.016, 0.0012, 0.014, L.white, 0.002, 0.0745, 0.027, { r: [0.25, 0.1, 0.06], noCast: true }));
  g.add(box(0.004, 0.0016, 0.004, L.blue, 0.007, 0.0735, 0.031, { r: [0.25, 0.1, 0.06], noCast: true }));
  const robin = fuse('robin', () => birdParts());
  g.add(robin);
  g.userData.tick = (env, ph = 0) => {
    const beat = (env.t + ph) / 1.9;
    const step = Math.floor(beat);
    const hop = smooth((beat - step) * 4);
    const a = (step + hop) * 1.3;
    robin.position.set(Math.sin(a) * 0.008, 0.106 + Math.sin(hop * Math.PI) * 0.007, Math.cos(a) * 0.008 - 0.002);
    robin.rotation.set(step % 3 === 0 ? 0.5 * Math.sin(hop * Math.PI) : 0, a * 1.7, 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- trees

const BARK = '#b7ae88';

/**
 * A London plane in its iron guard, its bark coming off in patches. Two seeds in three it is in
 * full leaf (about 0.5 tall) with its seed balls hanging, and by seed a child's balloon is caught
 * in it; the third it has been pollarded to fists (about 0.33 tall) and a bird has built in the fork.
 */
export function londonPlane({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 7 + 1);
  const add = (...m) => g.add(...m);
  const pollard = s % 3 === 1;
  const TH = pollard ? 0.17 : mm(0.2 + Q() * 0.04);
  add(P(turned([[0, 0], [0.03, 0], [0.023, 0.02], [0.018, 0.07], [0.016, TH * 0.7], [0.019, TH], [0, TH]], 6), BARK));
  // Where the bark has come away: pale and olive patches.
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + Q();
    const y = 0.03 + (i / 6) * (TH - 0.05);
    add(P(G.sph(1, 5, 3), i % 2 ? '#eee6c4' : '#8f9a68', Math.sin(a) * 0.0165, y, Math.cos(a) * 0.0165, { s: [0.009, 0.014 + (i % 3) * 0.004, 0.004], r: [0, a, 0], noCast: true }));
  }
  // The guard, and the grating it stands on.
  add(cyl(0.052, 0.052, 0.003, 10, '#5a5266', 0, 0.0015, 0, FLAT), cyl(0.03, 0.03, 0.0035, 8, '#7a5a40', 0, 0.002, 0, FLAT));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(P(bar([[Math.sin(a) * 0.032, 0, Math.cos(a) * 0.032], [Math.sin(a) * 0.032, 0.07, Math.cos(a) * 0.032], [Math.sin(a) * 0.042, 0.092, Math.cos(a) * 0.042]].map((p) => p.map(mm)), 0.002, { sides: 3 }), L.iron, 0, 0, 0, FLAT));
  }
  for (const y of [0.022, 0.068]) add(P(G.tor(0.032, 0.0022, 3, 8), L.iron, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));

  if (pollard) {
    const limbs = 4 + (s % 2);
    const tips = [];
    for (let i = 0; i < limbs; i++) {
      const a = (i / limbs) * TAU + Q() * 0.5;
      const reach = 0.07 + Q() * 0.03;
      const rise = 0.07 + Q() * 0.05;
      const tip = [mm(Math.sin(a) * reach), mm(TH + rise), mm(Math.cos(a) * reach)];
      tips.push(tip);
      add(P(bar([[0, TH - 0.02, 0], [tip[0] * 0.6, TH + rise * 0.3, tip[2] * 0.6], tip], 0.0105, { sides: 5, seg: 6 }), BARK));
      add(P(G.ico(0.021, 0), i % 2 ? BARK : tone(BARK, -0.06), ...tip));
      // This year's shoots.
      for (let j = 0; j < 3; j++) {
        const b = a + (j - 1) * 0.9;
        add(P(G.cone(0.0035, 0.06 + j * 0.012, 3), '#9a8a5a', tip[0] + Math.sin(b) * 0.012, tip[1] + 0.04, tip[2] + Math.cos(b) * 0.012, { r: [Math.cos(b) * 0.35, 0, -Math.sin(b) * 0.35], noCast: true }));
        add(P(G.ico(0.011, 0), [L.leaf, L.leafLight, L.leafDark][j], tip[0] + Math.sin(b) * 0.024, tip[1] + 0.07 + j * 0.008, tip[2] + Math.cos(b) * 0.024, FLAT));
      }
    }
    add(P(G.ico(0.024, 0), tone(BARK, -0.04), 0, TH + 0.006, 0));
    // The nest in the fork.
    add(P(G.tor(0.014, 0.006, 4, 7), '#8a6a44', 0, TH + 0.03, 0, { r: [RIGHT, 0, 0] }));
    const bird = fuse('planeBird', () => birdParts('#3a3440', '#3a3440', 1.2));
    bird.position.set(0, TH + 0.028, 0);
    add(bird);
    g.userData.tick = (env, ph = 0) => {
      bird.rotation.y = Math.sin(Math.floor((env.t + ph) / 1.6) * 2.1) * 2;
      bird.position.y = TH + 0.028 + hump((env.t + ph) % 5, 0, 0.5) * 0.006;
    };
  } else {
    const crown = TH + 0.14;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + Q();
      add(P(bar([[0, TH - 0.02, 0], [Math.sin(a) * 0.04, TH + 0.05, Math.cos(a) * 0.04], [Math.sin(a) * 0.08, TH + 0.1, Math.cos(a) * 0.08]].map((p) => p.map(mm)), 0.008, { sides: 4, seg: 5 }), BARK));
    }
    const greens = ['#57c24a', '#3fae4c', '#86d653', '#49b85a', '#6fcf4a'];
    add(P(G.ico(0.12, 1), greens[s % 5], 0, crown, 0, { s: [1, 0.86, 1] }));
    const lumps = 5 + (s % 2);
    for (let i = 0; i < lumps; i++) {
      const a = (i / lumps) * TAU + Q();
      const r = 0.085 + Q() * 0.03;
      add(P(G.ico(mm(0.062 + Q() * 0.024), i % 2), greens[(s + i + 1) % 5], Math.sin(a) * r, crown - 0.03 + (i % 3) * 0.045, Math.cos(a) * r));
    }
    add(P(G.ico(0.07, 0), greens[(s + 2) % 5], 0.02, crown + 0.1, -0.01));
    // Seed balls on their strings.
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + Q() * 2;
      const x = Math.sin(a) * 0.1;
      const z = Math.cos(a) * 0.1;
      add(box(0.0018, 0.03, 0.0018, '#7a6a48', x, crown - 0.1, z, FLAT), ball(0.0075, '#9a7a4a', x, crown - 0.12, z, FLAT));
    }
    if (s % 3 === 0) {
      // Somebody's balloon, caught by its string.
      const tint = pick(Q, [L.red, L.yellow, L.blue, L.pink]);
      const balloon = live(group(0.07, crown + 0.13, 0.06, box(0.0015, 0.07, 0.0015, L.white, 0, 0.035, 0, FLAT), P(G.sph(0.03, 8, 6), tint, 0, 0.098, 0, { s: [1, 1.2, 1] }), P(G.cone(0.006, 0.008, 4), tint, 0, 0.062, 0, FLAT)));
      add(ghost(balloon));
      g.userData.tick = (env, ph = 0) => {
        balloon.rotation.set(Math.sin(env.t * 1.3 + ph) * 0.22, 0, 0.25 + Math.sin(env.t * 0.9 + ph * 2) * 0.2);
      };
    }
  }
  if (g.userData.tick) g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- on the river

/** A flat plate standing in the XY plane, `t` thick about z = 0: sails, flags, boards. */
function plate(points, t = 0.003) {
  return geo(`plate|${JSON.stringify(points)}|${t}`, () => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
  });
}

/** The outline of a hull `len` long and `wide` across, bow to +X; `blunt` squares the bow off. */
function hullLine(len, wide, blunt = 0) {
  const half = [[-0.5, 0.3], [-0.47, 0.44], [-0.36, 0.5], [0.1, 0.5], [0.3, 0.4 + blunt * 0.08], [0.43, 0.22 + blunt * 0.2]];
  const nose = blunt ? [[0.5, -blunt * 0.3], [0.5, blunt * 0.3]] : [[0.5, 0]];
  const pts = [...half.map(([x, z]) => [x, -z]), ...nose, ...half.slice().reverse()];
  return pts.map(([x, z]) => [mm(x * len), mm(z * wide)]);
}
const scaleLine = (pts, kx, kz = kx) => pts.map(([x, z]) => [mm(x * kx), mm(z * kz)]);
/** A hull slab from an outline; `keel` [y0, y1, k] narrows it to k of itself at y0. */
function hullSlab(pts, y0, h, keel = null) {
  return geo(`hull|${JSON.stringify(pts)}|${y0}|${h}|${keel}`, () => {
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

function bargeParts(Q) {
  const sail = '#a9452f';
  const sailDark = '#8f3a2a';
  const line = hullLine(0.3, 0.084, 0.5);
  const p = [
    P(hullSlab(line, -0.014, 0.04, [-0.014, 0.02, 0.8]), L.black),
    P(hullSlab(scaleLine(line, 1.006, 1.03), 0.02, 0.008), '#e0a83a'),
    P(hullSlab(scaleLine(line, 0.95, 0.86), 0.026, 0.003), '#d9b98a', 0, 0, 0, FLAT),
    box(0.1, 0.014, 0.05, '#7a4a2e', 0.0, 0.035, 0), box(0.104, 0.004, 0.054, '#d9b98a', 0.0, 0.043, 0, FLAT),
    box(0.036, 0.02, 0.04, '#7a4a2e', -0.09, 0.038, 0), box(0.04, 0.004, 0.044, L.cream, -0.09, 0.05, 0, FLAT),
    // The leeboards, one each side.
    ...[-1, 1].map((s) => P(G.cyl(0.03, 0.03, 0.004, 8), '#7a4a2e', 0.0, 0.012, s * 0.0445, { r: [RIGHT, 0, 0], s: [1, 1, 0.75] })),
    // Mast, sprit, bowsprit and the mizzen at the stern.
    cyl(0.004, 0.005, 0.3, 5, '#c9925e', 0.05, 0.178, 0),
    P(bar([[0.05, 0.05, 0.004], [-0.105, 0.262, 0.004]], 0.003, { sides: 4 }), '#c9925e'),
    P(bar([[0.13, 0.034, 0], [0.19, 0.05, 0]], 0.003, { sides: 4 }), '#c9925e'),
    cyl(0.0025, 0.003, 0.11, 4, '#c9925e', -0.135, 0.082, 0),
    P(plate([[0.046, 0.06], [-0.1, 0.066], [-0.106, 0.258], [0.046, 0.21]], 0.003), sail),
    P(plate([[0.046, 0.218], [-0.09, 0.262], [0.046, 0.32]], 0.003), sailDark),
    P(plate([[0.056, 0.06], [0.18, 0.05], [0.056, 0.27]], 0.003), sail),
    P(plate([[-0.132, 0.05], [-0.17, 0.056], [-0.132, 0.13]], 0.003), sailDark),
    P(plate([[0, 0], [-0.03, 0.008], [0, 0.016]], 0.002), L.red, 0.05, 0.322, 0, FLAT),
    // The skipper at the wheel, and the mate forward with a mug of tea.
    ...crewParts(L.navy, SKIN[0], -0.118, 0.028, 0.012, 0.42, L.black),
    cyl(0.011, 0.011, 0.003, 8, '#c9925e', -0.108, 0.058, 0.012, { r: [0, 0, RIGHT], noCast: true }),
    ...crewParts(pick(Q, ['#ffcb47', '#2fb85a', '#f08a3c']), SKIN[1], 0.1, 0.028, -0.014, 0.42),
    P(G.tor(0.01, 0.0035, 3, 8), '#e8c98a', 0.105, 0.031, 0.02, { r: [RIGHT, 0, 0], noCast: true }),
  ];
  return p;
}

function tugParts(Q) {
  const band = pick(Q, [L.red, '#f2b620', '#2f9fb0']);
  const line = hullLine(0.18, 0.072, 0.4);
  const p = [
    P(hullSlab(scaleLine(line, 1.01, 1.04), -0.014, 0.016), L.red),
    P(hullSlab(line, -0.012, 0.04, [-0.012, 0.02, 0.78]), L.black),
    P(hullSlab(scaleLine(line, 1.01, 1.05), 0.024, 0.006), band),
    P(hullSlab(scaleLine(line, 0.94, 0.84), 0.028, 0.003), '#d9b98a', 0, 0, 0, FLAT),
    // The wheelhouse: glass all round under a hat of a roof.
    box(0.05, 0.022, 0.044, L.cream, 0.018, 0.041, 0), box(0.044, 0.02, 0.038, pane(), 0.018, 0.062, 0), box(0.056, 0.005, 0.05, band, 0.018, 0.0745, 0),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => box(0.004, 0.022, 0.004, L.cream, 0.018 + sx * 0.021, 0.062, sz * 0.018, FLAT)),
    box(0.03, 0.016, 0.034, L.cream, -0.02, 0.038, 0),
    // The funnel.
    cyl(0.011, 0.012, 0.05, 8, L.black, -0.02, 0.07, 0), cyl(0.0122, 0.0126, 0.012, 8, band, -0.02, 0.078, 0, FLAT),
    // Towing bitts, the hook, a coil of rope, the mast and its lamp.
    box(0.006, 0.014, 0.03, L.iron, -0.056, 0.037, 0), box(0.02, 0.004, 0.004, L.iron, -0.066, 0.04, 0, FLAT),
    P(G.tor(0.009, 0.003, 3, 8), '#e8c98a', -0.07, 0.0315, 0.012, { r: [RIGHT, 0, 0], noCast: true }),
    cyl(0.002, 0.002, 0.05, 4, L.iron, 0.03, 0.1, 0, FLAT), ball(0.004, lit(), 0.03, 0.127, 0, FLAT),
    ...crewParts(L.navy, SKIN[2], 0.066, 0.03, 0, 0.36, '#f2b620'),
  ];
  // Old tyres along the sides for fenders.
  for (const s of [-1, 1]) for (const x of [-0.05, -0.005, 0.04]) p.push(P(G.tor(0.008, 0.0035, 4, 8), L.iron, x, 0.02, s * (x > 0.03 ? 0.034 : 0.038), FLAT));
  return p;
}

function cruiserParts(Q) {
  const line = hullLine(0.32, 0.086, 0.15);
  const trim = pick(Q, [L.blue, L.red, '#2f9fb0']);
  const p = [
    P(hullSlab(scaleLine(line, 1.008, 1.04), -0.014, 0.02), trim),
    P(hullSlab(line, -0.012, 0.044, [-0.012, 0.03, 0.84]), L.white),
    P(hullSlab(scaleLine(line, 0.95, 0.88), 0.032, 0.003), '#ecd2a0', 0, 0, 0, FLAT),
    box(0.19, 0.03, 0.058, pane(), -0.03, 0.05, 0),
    box(0.214, 0.005, 0.072, L.white, -0.03, 0.0705, 0), box(0.2, 0.002, 0.06, '#ecd2a0', -0.03, 0.074, 0, FLAT),
    box(0.03, 0.02, 0.04, pane(), 0.07, 0.084, 0), box(0.038, 0.004, 0.05, trim, 0.07, 0.096, 0),
    box(0.022, 0.008, 0.022, L.white, 0.118, 0.039, 0),
    cyl(0.002, 0.002, 0.06, 4, L.white, -0.142, 0.066, 0, FLAT),
    P(plate([[0, 0], [-0.028, 0.004], [-0.028, 0.02], [0, 0.022]], 0.002), trim, -0.143, 0.074, 0, FLAT),
    // A striped awning over the after end of the top deck.
    ...[0, 1, 2, 3].map((i) => box(0.02, 0.003, 0.066, i % 2 ? L.white : trim, -0.126 + i * 0.02, 0.118, 0)),
    ...[[-0.134, -1], [-0.134, 1], [-0.058, -1], [-0.058, 1]].map(([x, s]) => box(0.003, 0.044, 0.003, L.white, x, 0.095, s * 0.03, FLAT)),
  ];
  const posts = [0, 1, 2, 3, 4, 5, 6].map((i) => [mm((i - 3) * 0.028), 0.006, 0.02, 0.018, 0]);
  p.push(P(pierced(0.198, 0.032, 0.004, posts), L.white, -0.03, 0.036, 0.028), P(pierced(0.198, 0.032, 0.004, posts), L.white, -0.03, 0.036, -0.028, { r: [0, Math.PI, 0] }));
  for (const s of [-1, 1]) p.push(P(fence(0.21, 0.016, { pitch: 0.03, t: 0.003 }), L.white, -0.03, 0.073, s * 0.0345, FLAT));
  // The trippers: two rows on the top deck, one of them standing to point at something.
  const coats = dealt(Q, COATS).slice(0, 4);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 7; i++) {
      if ((i * 5 + row * 3) % 7 === 2) continue;
      const x = -0.122 + i * 0.026;
      const z = row ? 0.014 : -0.014;
      p.push(cyl(0.006, 0.008, 0.016, 5, coats[(i + row * 2) % 4], x, 0.083, z, FLAT), ball(0.0078, SKIN[(i + row) % 3], x, 0.096, z, FLAT, 5, 3));
    }
  }
  p.push(...crewParts(coats[0], SKIN[0], 0.046, 0.075, 0.02, 0.27), box(0.003, 0.003, 0.016, coats[0], 0.046, 0.099, 0.032, { r: [-0.5, 0, 0], noCast: true }));
  return p;
}

function clipperParts() {
  const navy = '#1c3566';
  const p = [];
  const float = scaleLine(hullLine(0.26, 0.026, 0), 1, 1);
  for (const s of [-1, 1]) p.push(P(hullSlab(float, -0.012, 0.03, [-0.012, 0.012, 0.6]), navy, 0, 0, s * 0.03), P(hullSlab(scaleLine(float, 1.004, 1.1), 0.014, 0.004), '#f2b620', 0, 0, s * 0.03, FLAT));
  p.push(box(0.2, 0.008, 0.084, L.white, -0.02, 0.024, 0));
  // The cabin: a long raked wedge of glass under a white roof.
  p.push(P(frustum(0.19, 0.074, 0.15, 0.066, 0.03, -0.014, 0), pane(), -0.018, 0.028, 0));
  p.push(P(frustum(0.156, 0.07, 0.12, 0.05, 0.008, -0.01, 0), L.white, -0.034, 0.058, 0));
  for (const x of [-0.09, -0.05, -0.01, 0.03]) for (const s of [-1, 1]) p.push(box(0.004, 0.03, 0.003, L.white, x, 0.043, s * 0.0355, { r: [0, 0, 0.12], noCast: true }));
  p.push(box(0.2, 0.006, 0.002, navy, -0.02, 0.031, 0.0425, FLAT), box(0.2, 0.006, 0.002, navy, -0.02, 0.031, -0.0425, FLAT));
  // The arch over the stern with its lamps, the aerial.
  p.push(P(bar([[-0.1, 0.028, -0.034], [-0.106, 0.07, -0.03], [-0.106, 0.074, 0.03], [-0.1, 0.028, 0.034]], 0.003, { sides: 4, seg: 8 }), L.white));
  p.push(ball(0.004, glow('#ff7a5a', '#ff3a1a', 0.7), -0.106, 0.079, 0, FLAT), cyl(0.001, 0.001, 0.04, 3, L.white, -0.02, 0.086, 0.01, FLAT));
  p.push(box(0.03, 0.002, 0.07, '#bfe6f2', -0.136, 0.0005, 0, FLAT));
  return p;
}

function policeParts() {
  const navy = '#1c3566';
  const line = hullLine(0.16, 0.058, 0.1);
  const p = [
    P(hullSlab(line, -0.012, 0.034, [-0.012, 0.014, 0.74]), navy),
    P(hullSlab(scaleLine(line, 0.94, 0.84), 0.022, 0.003), '#d8dce6', 0, 0, 0, FLAT),
    box(0.06, 0.016, 0.038, L.white, 0.006, 0.032, 0), box(0.05, 0.016, 0.034, pane(), 0.008, 0.048, 0), box(0.062, 0.004, 0.042, L.white, 0.006, 0.058, 0),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => box(0.003, 0.018, 0.003, L.white, 0.008 + sx * 0.024, 0.048, sz * 0.016, FLAT)),
    cyl(0.0018, 0.0018, 0.03, 4, L.white, -0.01, 0.075, 0, FLAT),
    box(0.002, 0.002, 0.03, L.white, -0.01, 0.082, 0, FLAT),
    ...crewParts(L.black, SKIN[1], -0.046, 0.024, 0, 0.36, L.black),
    P(G.tor(0.007, 0.0028, 3, 8), '#ff8a2a', -0.022, 0.04, 0.0205, FLAT),
  ];
  // The chequered band down each side.
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.push(box(0.014, 0.007, 0.002, i % 2 ? '#f2e03a' : '#2f6fd0', -0.05 + i * 0.014, 0.016, s * 0.0296, FLAT));
  return p;
}

const SPEEDS = { barge: 0.05, tug: 0.07, cruiser: 0.08, clipper: 0.17, rowers: 0.12, police: 0.15 };

/**
 * A boat of the Thames, bow toward +X, afloat. `kind`: barge (a sailing barge under red-brown
 * sails), tug (smoke from its funnel), cruiser (a trip boat with the trippers on deck), clipper (a
 * fast catamaran), rowers (an eight with its cox, rowing), police (a launch with a blue lamp).
 * With a `path` it sails it; without, it rides at its mooring.
 */
export function thamesBoat({ kind = 'cruiser', path = null, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const what = SPEEDS[kind] ? kind : 'cruiser';
  const Q = rng(s * 5 + what.length);
  const craft = live(group());
  craft.rotation.order = 'YXZ';
  g.add(craft);
  const ticks = [];
  let roll = 0.035;
  if (what === 'rowers') {
    const club = pick(Q, [['#2f6fd0', L.white], [L.red, L.white], ['#1f6b4a', '#ffcb47'], ['#7a3fa0', L.white]]);
    const shell = hullLine(0.3, 0.02, 0);
    craft.add(fuse(`eight|${club[0]}`, () => [
      P(hullSlab(shell, -0.006, 0.014, [-0.006, 0.004, 0.5]), '#f2d9a0'),
      P(hullSlab(scaleLine(shell, 0.9, 0.6), 0.008, 0.001), '#8e5a36', 0, 0, 0, FLAT),
      ...crewParts(L.navy, SKIN[1], -0.122, 0.006, 0, 0.26, club[1]),
      ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [box(0.003, 0.003, 0.03, L.iron, -0.084 + i * 0.026, 0.01, (i % 2 ? 1 : -1) * 0.012, FLAT)]),
    ]));
    const crew = fuse(`eightCrew|${club.join('')}`, () => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [
      box(0.01, 0.018, 0.012, club[0], -0.084 + i * 0.026, 0.017, 0),
      ball(0.0065, SKIN[i % 3], -0.084 + i * 0.026, 0.032, 0, FLAT, 5, 3),
      box(0.012, 0.004, 0.012, club[1], -0.078 + i * 0.026, 0.01, 0, FLAT),
    ]));
    craft.add(crew);
    const oars = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const side = i % 2 ? 1 : -1;
      const oar = fuse(`oar8|${club[0]}`, () => [cyl(0.0014, 0.0014, 0.07, 4, '#f2d9a0', 0, 0, 0.026, { r: [RIGHT, 0, 0] }), box(0.012, 0.002, 0.016, club[0], 0, 0, 0.066)]);
      oar.rotation.order = 'YXZ';
      oar.position.set(-0.084 + i * 0.026, 0.0125, side * 0.027);
      craft.add(oar);
      return { oar, side };
    });
    roll = 0.01;
    ticks.push((env) => {
      const f = env.t * 2.6 + s;
      const swing = Math.cos(f) * 0.55;
      const dip = 0.2 + 0.16 * Math.max(-1, Math.min(1, Math.sin(f) * 2.2));
      for (const { oar, side } of oars) oar.rotation.set(dip, side > 0 ? swing : Math.PI - swing, 0);
      crew.position.x = -Math.cos(f) * 0.005;
    });
  } else {
    const make = { barge: bargeParts, tug: tugParts, cruiser: cruiserParts, clipper: clipperParts, police: policeParts }[what];
    craft.add(fuse(`thames|${what}|${s % 6}`, () => make(rng(s % 6))));
    if (what === 'barge') roll = 0.05;
    if (what === 'clipper') roll = 0.012;
    if (what === 'tug') {
      const smoke = [0, 1, 2].map(() => {
        const m = ghost(live(P(G.ico(0.012, 0), puff(), 0, 0, 0, FLAT)));
        m.receiveShadow = false;
        craft.add(m);
        return m;
      });
      ticks.push((env) => smoke.forEach((m, i) => {
        const u = ((env.t * 0.5 + i / 3) % 1 + 1) % 1;
        m.position.set(-0.02 - u * 0.07, 0.1 + u * 0.09, Math.sin(u * 4 + i) * 0.008);
        m.scale.setScalar(0.5 + u * 1.5 - smooth((u - 0.7) / 0.3) * 1.95);
      }));
    }
    if (what === 'police') {
      const lamp = live(ball(0.005, glow('#5aa0ff', '#2f6fff', 1.2), -0.01, 0.093, 0, FLAT));
      craft.add(lamp);
      ticks.push((env) => {
        lamp.scale.setScalar(Math.sin(env.t * 9) > 0 ? 1.3 : 0.7);
      });
    }
  }
  const way = route(path, SPEEDS[what], 3.2);
  if (way) span(g, way.corners);
  else if (what !== 'rowers') {
    // At its mooring: a buoy off the bow and the line to it.
    const bow = { barge: 0.15, tug: 0.09, cruiser: 0.16, clipper: 0.13, police: 0.08 }[what];
    g.add(ball(0.012, '#ff8a2a', bow + 0.06, 0.004, 0.03, null, 7, 5), cyl(0.003, 0.003, 0.012, 5, L.white, bow + 0.06, 0.016, 0.03, FLAT));
    g.add(P(bar([[bow - 0.01, 0.03, 0.004], [mm(bow + 0.03), 0.012, 0.02], [mm(bow + 0.056), 0.014, 0.03]], 0.0014, { sides: 3, seg: 6 }), '#e8c98a', 0, 0, 0, FLAT));
  }
  g.userData.tick = (env, ph = 0) => {
    let turn = 0;
    if (way) {
      way.at(env.t + s * 5.1, SPOT);
      craft.position.set(SPOT.x, 0, SPOT.z);
      turn = SPOT.turn;
    }
    craft.position.y = Math.sin(env.t * 1.6 + ph) * 0.004;
    craft.rotation.set(Math.sin(env.t * 1.2 + ph) * roll, turn, Math.sin(env.t * 0.9 + ph * 2) * roll * 0.5);
    for (const tick of ticks) tick(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}
thamesBoat.level = 'water';

// ---------------------------------------------------------------- bridges

/** One side of an iron arch: the curved rib and the uprights from it to the deck, in the XY plane. */
function ironArch(spanLen, rise, low, depth) {
  return geo(`ironArch|${spanLen}|${rise}|${low}|${depth}`, () => {
    const N = 10;
    const top = [];
    const under = [];
    const curve = (u) => low + rise * (1 - (2 * u - 1) ** 2);
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      top.push([(u - 0.5) * spanLen, curve(u) + 0.011]);
      under.push([(u - 0.5) * spanLen, curve(u)]);
    }
    const s = new THREE.Shape([...under, ...top.reverse()].map(([x, y]) => new THREE.Vector2(x, y)));
    const parts = [new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)];
    const struts = Math.max(4, Math.round(spanLen / 0.03));
    for (let i = 1; i < struts; i++) {
      const u = i / struts;
      const y0 = curve(u) + 0.008;
      if (-y0 < 0.012) continue;
      parts.push(new THREE.BoxGeometry(0.004, -y0, depth * 0.6).translate((u - 0.5) * spanLen, y0 / 2, 0));
    }
    return mergeGeometries(parts.map((p) => {
      const q = p.index ? p.toNonIndexed() : p;
      q.deleteAttribute('uv');
      return q;
    }));
  });
}

/**
 * A plain iron road bridge along X: the roadway at bank level (y = 0) for `length`, 0.2 wide,
 * on `arches` low iron arches between stone piers that stand on the river bed; iron parapets, and
 * a lamp over every pier. `color` paints the ironwork.
 */
export function ironBridge({ length = 0.6, color = '#5fb596', arches = 3, lamps = true } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const len = Math.max(0.2, Number(length) || 0.6);
  const n = Math.max(1, Math.min(7, Math.round(arches) || 3));
  const dark = tone(color, -0.1);
  const PIER = 0.034;
  const bay = len / n;
  const DECK = -0.01;
  // The roadway and its pavements.
  add(box(len, 0.012, 0.2, L.stoneDark, 0, DECK + 0.006 + 0.002, 0));
  add(box(len, 0.003, 0.142, '#b9b1c9', 0, 0.0035, 0, FLAT));
  for (const s of [-1, 1]) add(box(len, 0.005, 0.026, '#f6ecd9', 0, 0.0055, s * 0.084, FLAT));
  add(box(len, 0.008, 0.206, dark, 0, DECK - 0.002, 0));
  for (let i = 0; i <= n; i++) {
    const x = mm(-len / 2 + i * bay);
    const end = i === 0 || i === n;
    const w = end ? PIER * 0.6 : PIER;
    const px = end ? x + (i ? -1 : 1) * w / 2 : x;
    // The pier, pointed up and down stream, with its cap; a plain plate on each face.
    add(box(mm(w), 0.094, 0.19, L.stone, px, -0.057, 0));
    for (const s of [-1, 1]) add(cyl(mm(w * 0.58), mm(w * 0.58), 0.086, 3, L.stone, px, -0.061, s * 0.095, { r: [0, s > 0 ? 0 : Math.PI, 0], s: [1, 1, 1.5] }));
    add(box(mm(w + 0.008), 0.008, 0.226, L.stoneDark, px, -0.014, 0));
    for (const s of [-1, 1]) {
      add(box(mm(w + 0.004), 0.05, 0.03, L.stone, px, 0.015, s * 0.103));
      add(box(mm(w + 0.01), 0.005, 0.036, L.stoneDark, px, 0.0425, s * 0.103, FLAT));
      if (!end) add(cyl(0.008, 0.008, 0.003, 8, gold(), px, 0.02, s * 0.1195, { r: [RIGHT, 0, 0], noCast: true }));
      if (lamps) {
        add(cyl(0.003, 0.0045, 0.04, 5, dark, px, 0.065, s * 0.103));
        add(...globeParts(px, 0.085, s * 0.103, 0.011, dark));
      }
    }
  }
  for (let i = 0; i < n; i++) {
    const cx = mm(-len / 2 + (i + 0.5) * bay);
    const clear = mm(bay - PIER * (n === 1 ? 0.6 * 2 : 1) + 0.004);
    const rise = Math.min(0.042, clear * 0.2);
    for (const z of [-0.092, 0, 0.092]) add(P(ironArch(clear, mm(rise), mm(-0.022 - rise), z ? 0.01 : 0.006), z ? color : dark, cx, DECK - 0.006, z));
    for (const s of [-1, 1]) {
      const run = mm(bay - PIER - 0.006);
      add(P(fence(run, 0.034, { pitch: 0.016, t: 0.004 }), color, cx, 0.006, s * 0.098, FLAT));
      add(box(run, 0.01, 0.003, color, cx, 0.012, s * 0.098, FLAT));
    }
  }
  return g;
}

// ---------------------------------------------------------------- the pub

const PUB_TILES = ['#1f5a3a', '#6a1f2a', '#1f3566', '#2a2630'];
const PUB_SIGNS = ['crown', 'anchor', 'swan', 'bell'];
const BRASS = '#e0c27a';
const warm = () => glow('#ffd98f', '#ffad3a', 0.55);

/** The picture on a pub sign, both faces, on a board in the YZ plane hung from its origin. */
function signParts(pic, ground) {
  const p = [
    box(0.0045, 0.064, 0.05, '#2a2630', 0, -0.04, 0),
    box(0.005, 0.056, 0.042, ground, 0, -0.04, 0),
    box(0.003, 0.006, 0.054, BRASS, 0, -0.005, 0, FLAT),
    ...[-1, 1].map((s) => box(0.0016, 0.012, 0.0016, L.iron, 0, -0.003, s * 0.018, FLAT)),
  ];
  for (const sx of [-1, 1]) {
    const x = sx * 0.0032;
    if (pic === 'crown') {
      p.push(box(0.002, 0.008, 0.026, '#ffcb47', x, -0.052, 0), box(0.0024, 0.0035, 0.028, '#c8232c', x, -0.052, 0, FLAT));
      for (const z of [-0.011, 0, 0.011]) p.push(P(G.cone(0.0055, 0.016, 4), '#ffcb47', x, -0.04, z, { s: [0.4, 1, 1], noCast: true }), ball(0.0025, L.white, x, -0.031, z, FLAT, 5, 3));
      p.push(ball(0.003, '#ffcb47', x, -0.026, 0, FLAT, 5, 3));
    } else if (pic === 'anchor') {
      p.push(box(0.002, 0.03, 0.004, '#ffcb47', x, -0.04, 0), box(0.002, 0.003, 0.02, '#ffcb47', x, -0.03, 0, FLAT));
      p.push(P(G.tor(0.0035, 0.0012, 3, 8), '#ffcb47', x, -0.023, 0, { r: [0, RIGHT, 0], noCast: true }));
      p.push(P(G.tor(0.012, 0.0018, 3, 8, Math.PI), '#ffcb47', x, -0.046, 0, { r: [Math.PI, RIGHT, 0], noCast: true }));
      for (const z of [-0.012, 0.012]) p.push(P(G.cone(0.003, 0.006, 3), '#ffcb47', x, -0.044, z, { s: [0.5, 1, 1], noCast: true }));
    } else if (pic === 'swan') {
      p.push(P(G.sph(1, 6, 4), L.white, x, -0.05, 0.004, { s: [0.002, 0.008, 0.015], noCast: true }));
      p.push(P(bar([[0, -0.046, -0.008], [0, -0.034, -0.012], [0, -0.026, -0.008], [0, -0.028, -0.002]], 0.0022, { sides: 3 }), L.white, x, 0, 0, FLAT));
      p.push(box(0.002, 0.003, 0.006, '#f08a3c', x, -0.0285, 0.002, FLAT), box(0.002, 0.003, 0.034, '#7fc8f0', x, -0.06, 0, FLAT));
    } else {
      p.push(P(turned([[0, 0], [0.014, 0], [0.012, 0.004], [0.008, 0.016], [0.007, 0.024], [0.003, 0.028], [0, 0.028]], 6), '#ffcb47', x, -0.062, 0, { s: [0.15, 1, 1], noCast: true }));
      p.push(ball(0.003, '#ffcb47', x, -0.064, 0.003, FLAT, 5, 3));
    }
  }
  return p;
}

/**
 * One front of the pub, in its own frame: the glazed-tile ground floor with its fascia, big
 * lit windows and the door (if `door`), flats above with sash windows, a cornice and parapet.
 */
function pubFront(f, len, { door = true, tile, wall, g0, ups, top, seed }) {
  const add = (...m) => f.add(...m);
  const tileLight = tone(tile, 0.1);
  const t = T;
  const holes = [];
  const ww = mm(Math.min(0.086, (len - (door ? 0.07 : 0.03)) / (door ? 2 : 1)));
  const wxs = door ? [mm(-len / 4 - 0.008), mm(len / 4 + 0.008)] : [0];
  for (const x of wxs) holes.push([x, 0.028, ww, mm(g0 - 0.07), 0]);
  if (door) holes.push([0, 0.006, 0.036, mm(g0 - 0.062), 1]);
  add(P(pierced(len, g0, t, holes), tile, 0, 0, -t));
  add(box(mm(len - 0.01), mm(g0 - 0.01), 0.002, warm(), 0, mm(g0 / 2), -t + 0.0012, FLAT));
  // Brass glazing bars with small lights along the top; panelled stallrisers under the windows.
  const bars = [];
  for (const x of wxs) {
    const y0 = 0.028;
    const y1 = g0 - 0.042;
    bars.push([x - ww / 2, y1 - 0.016, x + ww / 2, y1 - 0.016, 0.003], [x, y0, x, y1, 0.003]);
    for (const u of [-1 / 3, 1 / 3]) bars.push([x + u * ww, y1 - 0.016, x + u * ww, y1, 0.002]);
    add(box(mm(ww - 0.012), 0.012, 0.003, tileLight, x, 0.015, 0.0015, FLAT));
  }
  add(inked(bars, BRASS, 0, 0, -t + 0.005));
  if (door) {
    for (const s of [-1, 1]) add(box(0.017, mm(g0 - 0.062), 0.003, tone(tile, -0.04), s * 0.0093, mm(0.006 + (g0 - 0.062) / 2), -t + 0.004, FLAT));
    for (const s of [-1, 1]) add(box(0.011, 0.03, 0.002, warm(), s * 0.0093, mm(g0 - 0.08), -t + 0.0058, FLAT));
    add(box(0.05, 0.006, 0.022, L.stoneDark, 0, 0.003, 0.009));
    // A lantern either side of the door.
    for (const s of [-1, 1]) {
      const lx = s * 0.032;
      add(box(0.003, 0.003, 0.014, L.iron, lx, mm(g0 - 0.05), 0.007, FLAT));
      add(box(0.012, 0.016, 0.012, lit(), lx, mm(g0 - 0.062), 0.016, FLAT), P(G.cone(0.011, 0.01, 4), L.iron, lx, mm(g0 - 0.049), 0.016, { r: [0, Math.PI / 4, 0], noCast: true }), box(0.008, 0.003, 0.008, L.iron, lx, mm(g0 - 0.071), 0.016, FLAT));
    }
  }
  // Pilasters with gilt capitals, and the fascia over all, a gilt rule on it and no words.
  const posts = [-len / 2 + 0.007, len / 2 - 0.007, ...(door ? [-0.026, 0.026] : [])];
  for (const x of posts) {
    add(box(0.012, mm(g0 - 0.03), 0.008, tileLight, mm(x), mm((g0 - 0.03) / 2), 0.004));
    add(box(0.016, 0.01, 0.012, BRASS, mm(x), mm(g0 - 0.033), 0.006, FLAT));
  }
  add(box(mm(len + 0.006), 0.026, 0.014, tile, 0, mm(g0 - 0.016), 0.007));
  add(box(mm(len - 0.03), 0.004, 0.002, gold(), 0, mm(g0 - 0.016), 0.0145, FLAT), box(mm(len - 0.03), 0.002, 0.002, gold(), 0, mm(g0 - 0.025), 0.0145, FLAT));
  add(box(mm(len + 0.012), 0.006, 0.02, tone(tile, -0.05), 0, mm(g0 + 0.0), 0.008, FLAT));
  // Hanging baskets on brackets, between the windows of the upper floor.
  for (const x of door ? wxs.map((v) => mm(v - Math.sign(v) * 0.022)) : [0]) {
    add(P(bar([[x, g0 + 0.03, 0], [x, g0 + 0.032, 0.026], [x, g0 + 0.024, 0.03]], 0.0018, { sides: 3 }), L.iron, 0, 0, 0, FLAT));
    add(box(0.0012, 0.014, 0.0012, L.iron, x, mm(g0 + 0.017), 0.03, FLAT));
    add(P(G.sph(1, 7, 4), '#6a4a32', x, mm(g0 + 0.004), 0.03, { s: [0.016, 0.009, 0.016] }));
    add(P(G.ico(0.016, 1), L.leaf, x, mm(g0 + 0.008), 0.03, { s: [1, 0.7, 1] }));
    const tints = [L.red, L.pink, L.white, L.violet, L.yellow];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + seed;
      add(box(0.006, 0.006, 0.006, tints[(i + seed) % 5], mm(x + Math.sin(a) * 0.014), mm(g0 + 0.008 + (i % 2) * 0.006), mm(0.03 + Math.cos(a) * 0.014), { r: [a, a * 2, 0], noCast: true }));
      add(P(G.cone(0.003, 0.016, 3), i % 2 ? L.leafDark : L.leafLight, mm(x + Math.sin(a + 0.6) * 0.013), mm(g0 - 0.008), mm(0.03 + Math.cos(a + 0.6) * 0.013), { r: [Math.PI, 0, 0], noCast: true }));
    }
  }
  // Upstairs.
  const cols = len >= 0.24 ? 3 : len >= 0.14 ? 2 : 1;
  const at = (c) => mm((c - (cols - 1) / 2) * (len / cols));
  const up = [];
  let y = 0;
  ups.forEach((fh, k) => {
    for (let c = 0; c < cols; c++) up.push([at(c), mm(y + 0.016), 0.032, mm(fh - (k ? 0.036 : 0.04)), 0]);
    y += fh;
  });
  const upper = mm(ups.reduce((a, b) => a + b, 0));
  add(P(pierced(len, mm(upper + top), t, up), wall, 0, g0, -t));
  add(box(mm(len - 0.01), mm(upper - 0.01), 0.002, L.glass, 0, mm(g0 + upper / 2), -t + 0.0012, FLAT));
  add(inked(sashList(up), '#ffffff', 0, g0, -t + 0.005));
  const pale = wall === '#f4ead6' || wall === '#e8d6b8';
  for (const [x, y0, wd, tall] of up) {
    add(box(mm(wd + 0.008), 0.004, 0.008, pale ? '#d9c8a6' : L.cream, x, mm(g0 + y0 - 0.002), 0.003, FLAT));
    add(box(mm(wd + 0.012), 0.006, 0.008, pale ? '#d9c8a6' : L.cream, x, mm(g0 + y0 + tall + 0.006), 0.003, FLAT));
  }
  add(box(mm(len + 0.008), 0.008, 0.014, L.cream, 0, mm(g0 + upper + 0.002), 0.004));
  add(box(mm(len + 0.004), 0.004, 0.016, L.cream, 0, mm(g0 + upper + top + 0.002), -t / 2, FLAT));
}

/**
 * A London pub, 0.3 wide and about 0.36 tall, front to +z: a ground floor of glazed tiles with
 * lit windows behind brass bars, a fascia with a gilt rule (no words), lanterns at the door,
 * hanging baskets, a painted sign swinging from its bracket (a crown, an anchor, a swan or a
 * bell, by seed), and outside two drinkers at a barrel, one of them raising a glass now and then,
 * with a dog asleep at their feet. `corner`: it stands on a corner and shows a second front to +x.
 */
export function pub({ seed = 1, corner = false } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 11 + 3);
  const add = (...m) => g.add(...m);
  const W = 0.3;
  const ZF = 0.07;
  const ZB = -0.1;
  const tile = PUB_TILES[s % PUB_TILES.length];
  const wall = ['#b98a5c', '#f4ead6', '#c5523c', '#e8d6b8'][(s + 1) % 4];
  const g0 = 0.124;
  const ups = [0.088, 0.078];
  const top = 0.022;
  const H = g0 + ups[0] + ups[1];
  const pic = PUB_SIGNS[s % PUB_SIGNS.length];
  const bodyW = corner ? mm(W - T - 0.002) : W - 0.002;
  add(box(bodyW, H, mm(ZF - T - ZB), wall, mm(-W / 2 + 0.001 + bodyW / 2), H / 2, mm((ZB + ZF - T) / 2)));
  const opts = { tile, wall, g0, ups, top, seed: s };
  const front = group(0, 0, ZF);
  pubFront(front, W, { ...opts, door: true });
  add(front);
  if (corner) {
    const side = group(W / 2, 0, mm((ZF + ZB) / 2));
    side.rotation.y = RIGHT;
    pubFront(side, mm(ZF - ZB - 0.004), { ...opts, door: false });
    add(side);
  } else {
    // A plain side wall with its own cornice line carried round.
    add(box(0.008, 0.008, mm(ZF - ZB), L.cream, W / 2, mm(H + 0.002), mm((ZF + ZB) / 2), FLAT));
  }
  // Roof: a slate roof behind the parapet, two stacks of pots.
  add(P(ridgeRoof(mm(ZF - ZB - 0.02), W - 0.01, 0.05), SLATES[s % 3], 0, H, mm((ZF + ZB) / 2 - 0.006), { r: [0, RIGHT, 0] }));
  for (const sx of [-1, 1]) {
    add(box(0.03, 0.08, 0.07, tone(wall === '#f4ead6' ? '#b98a5c' : wall, -0.06), sx * 0.12, mm(H + 0.04), -0.03));
    add(box(0.038, 0.007, 0.078, L.cream, sx * 0.12, mm(H + 0.083), -0.03, FLAT));
    for (const dz of [-0.018, 0, 0.018]) add(cyl(0.006, 0.009, dz ? 0.024 : 0.032, 5, POTS[(s + (dz > 0 ? 1 : 0)) % 3], sx * 0.12, mm(H + 0.086 + (dz ? 0.012 : 0.016)), -0.03 + dz));
  }
  // The sign, from a scrolled bracket, swinging a little in the wind.
  const sy = mm(g0 + ups[0] * 0.72);
  const sx = corner ? W / 2 - 0.004 : W / 2 - 0.012;
  const sz = corner ? ZF - 0.004 : ZF;
  const arm = group(sx, 0, sz);
  arm.rotation.y = corner ? Math.PI / 4 : 0;
  arm.add(P(bar([[0, sy + 0.012, 0], [0, sy + 0.012, 0.076]], 0.0022, { sides: 4 }), L.iron, 0, 0, 0, FLAT));
  arm.add(P(bar([[0, sy - 0.03, 0.002], [0, sy - 0.01, 0.02], [0, sy + 0.004, 0.044], [0, sy + 0.011, 0.07]], 0.0018, { sides: 3 }), L.iron, 0, 0, 0, FLAT));
  arm.add(P(G.tor(0.006, 0.0014, 3, 8), L.iron, 0, sy - 0.004, 0.024, { r: [0, RIGHT, 0], noCast: true }), ball(0.004, BRASS, 0, sy + 0.012, 0.078, FLAT));
  add(arm);
  const ground = [L.red, L.navy, '#2f8fa0', '#1f5a3a'][s % 4];
  const sign = fuse(`pubSign|${pic}|${ground}`, () => signParts(pic, ground));
  sign.position.set(0, sy + 0.01, 0.048);
  arm.add(sign);
  // Outside: a barrel for a table, two pints on it, two drinkers and a dog.
  const bx = corner ? -0.07 : (s % 2 ? -0.075 : 0.075);
  const bz = ZF + 0.07;
  add(P(turned([[0, 0], [0.015, 0], [0.018, 0.02], [0.015, 0.04], [0, 0.04]], 9), L.wood, bx, 0, bz));
  for (const y of [0.008, 0.032]) add(cyl(0.0172, 0.0172, 0.003, 9, L.iron, bx, y, bz, FLAT));
  add(cyl(0.0145, 0.0145, 0.002, 9, L.woodDark, bx, 0.0405, bz, FLAT));
  add(cyl(0.0032, 0.0028, 0.011, 6, '#d98a2a', bx + 0.006, 0.047, bz - 0.004, FLAT), cyl(0.0034, 0.0034, 0.0025, 6, L.white, bx + 0.006, 0.0535, bz - 0.004, FLAT));
  const coats = dealt(Q, COATS);
  const k = 0.56;
  const a = [bx - 0.032, bz - 0.004];
  const b = [bx + 0.032, bz + 0.006];
  add(...crewParts(coats[0], SKIN[s % 3], a[0], 0, a[1], k, Q() < 0.5 ? '#8a5a3c' : null));
  // The second drinker raises a glass now and then.
  const toaster = fuse(`pubToast|${coats[1]}|${(s + 1) % 3}`, () => crewParts(coats[1], SKIN[(s + 1) % 3], 0, 0, 0, k, null));
  toaster.position.set(b[0], 0, b[1]);
  add(toaster);
  const armG = live(group(b[0] - 0.01, 0.056, b[1], box(0.0045, 0.024, 0.0045, coats[1], 0, -0.01, 0, FLAT), cyl(0.0032, 0.0028, 0.011, 6, '#d98a2a', 0, -0.024, 0.002, FLAT), cyl(0.0034, 0.0034, 0.0025, 6, L.white, 0, -0.0175, 0.002, FLAT)));
  add(armG);
  // A pint of the first drinker's on the barrel; the dog asleep at the barrel's foot.
  add(cyl(0.0032, 0.0028, 0.011, 6, '#d98a2a', bx - 0.006, 0.047, bz + 0.006, FLAT), cyl(0.0034, 0.0034, 0.0025, 6, L.white, bx - 0.006, 0.0535, bz + 0.006, FLAT));
  const dogCoat = ['#c98d5a', '#3a3038', '#f2e6d0'][s % 3];
  add(P(G.sph(1, 7, 4), dogCoat, bx + 0.004, 0.007, bz + 0.026, { s: [0.017, 0.007, 0.01] }), ball(0.006, dogCoat, bx + 0.021, 0.007, bz + 0.026, FLAT), box(0.005, 0.003, 0.006, '#6b4630', bx + 0.021, 0.011, bz + 0.022, FLAT));
  // A chalk board by the door: a drawn pint, not a word.
  const cx = corner ? 0.075 : -bx * 0.95;
  for (const sd of [-1, 1]) add(box(0.034, 0.05, 0.003, L.woodDark, cx, 0.025, mm(ZF + 0.03 + sd * 0.008), { r: [sd * 0.22, 0, 0] }));
  add(box(0.026, 0.038, 0.002, '#2a2e2c', cx, 0.027, ZF + 0.0395, { r: [0.22, 0, 0], noCast: true }));
  add(inked([[-0.005, -0.01, -0.004, 0.008, 0.008], [-0.006, 0.01, 0.006, 0.01, 0.003], [0.007, 0.002, 0.007, -0.004, 0.002]], '#f2e6c8', cx, 0.027, ZF + 0.041, { r: [0.22, 0, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    sign.rotation.z = Math.sin(env.t * 1.4 + ph) * 0.12 + Math.sin(env.t * 3.1 + ph * 2) * 0.03;
    const c = ((env.t + ph * 3) % 6 + 6) % 6;
    const up = smooth((c - 3) / 0.5) - smooth((c - 5) / 0.5);
    armG.rotation.x = -0.4 - up * 2.2;
    armG.rotation.z = -0.15;
    toaster.position.y = up * Math.abs(Math.sin(env.t * 9)) * 0.003;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- people of London

/** Foot guard from the hips up, at x, facing +z: tunic, cross belt, buttons, bearskin, rifle. */
function guardUpper(x, plume, skin) {
  const red = '#d42a2a';
  const p = [
    cyl(0.017, 0.02, 0.05, 6, red, x, 0.075, 0),
    cyl(0.0215, 0.0185, 0.012, 6, red, x, 0.054, 0),
    cyl(0.0205, 0.0205, 0.004, 6, L.white, x, 0.062, 0, FLAT),
    box(0.0035, 0.05, 0.003, L.white, x + 0.001, 0.082, 0.0172, { r: [0, 0, 0.55], noCast: true }),
    cyl(0.011, 0.014, 0.006, 6, L.navy, x, 0.102, 0, FLAT),
    ball(0.0105, skin, x, 0.114, 0.001, FLAT),
    P(G.sph(1, 7, 5), '#1c1a22', x, 0.139, -0.001, { s: [0.0165, 0.03, 0.0172] }),
    box(0.02, 0.0018, 0.0018, L.gold, x, 0.11, 0.009, FLAT),
  ];
  for (let i = 0; i < 4; i++) p.push(box(0.0028, 0.0028, 0.002, L.gold, x, 0.066 + i * 0.009, 0.0185 - i * 0.0006, FLAT));
  for (const s of [-1, 1]) {
    p.push(box(0.009, 0.044, 0.01, red, x + s * 0.0225, 0.078, 0, { r: [0, 0, s * 0.06] }));
    p.push(ball(0.0055, L.white, x + s * 0.0245, 0.054, 0.002, FLAT, 5, 3));
  }
  if (plume) p.push(P(G.cone(0.004, 0.022, 4), plume, x + (plume === L.red ? 0.016 : -0.016), 0.142, 0.002, { r: [0, 0, plume === L.red ? -0.15 : 0.15], noCast: true }));
  // The rifle, sloped on the left shoulder, its bayonet catching the light.
  p.push(box(0.0045, 0.085, 0.0055, '#5a3a26', x - 0.025, 0.1, 0.006, { r: [0.18, 0, 0.08] }));
  p.push(P(G.cone(0.0022, 0.022, 3), '#e8ecf4', x - 0.0285, 0.152, -0.0035, { r: [0.18, 0, 0.08], noCast: true }));
  return p;
}

/** One leg of each guard in a rank, hanging from the hip line (y = 0 here). */
const guardLegs = (xs, side) => xs.flatMap((x) => [
  box(0.0095, 0.046, 0.011, '#26252e', x + side * 0.0078, -0.023, 0),
  box(0.0105, 0.007, 0.016, '#111018', x + side * 0.0078, -0.0465, 0.002, FLAT),
]);

/** A cavalry horse and its trooper, horse facing +z, without its legs. */
function horseUpper(x, blues) {
  const coat = '#2a2228';
  const tunic = blues ? '#1f2f6a' : '#d42a2a';
  const plume = blues ? '#d42a2a' : L.white;
  const steel = '#e4e8f0';
  const p = [
    P(G.sph(1, 8, 5), coat, x, 0.085, 0, { s: [0.025, 0.028, 0.058] }),
    box(0.018, 0.05, 0.022, coat, x, 0.114, 0.05, { r: [0.6, 0, 0] }),
    box(0.013, 0.016, 0.038, coat, x, 0.124, 0.08, { r: [0.9, 0, 0] }),
    box(0.006, 0.05, 0.006, '#111018', x, 0.12, 0.04, { r: [0.6, 0, 0], noCast: true }),
    ...[-1, 1].map((s) => P(G.cone(0.0035, 0.01, 3), coat, x + s * 0.005, 0.148, 0.068, { noCast: true })),
    box(0.056, 0.004, 0.044, tunic, x, 0.108, -0.004, FLAT),
    box(0.058, 0.002, 0.046, L.gold, x, 0.1065, -0.004, FLAT),
    P(G.sph(1, 6, 3), L.white, x, 0.112, -0.004, { s: [0.021, 0.006, 0.02], noCast: true }),
    // The trooper: breeches and jackboots along the horse's flanks, tunic, cuirass, helmet.
    ...[-1, 1].flatMap((s) => [
      box(0.008, 0.012, 0.024, L.white, x + s * 0.022, 0.108, 0.006, { r: [0, 0, s * 0.3] }),
      box(0.009, 0.034, 0.011, '#111018', x + s * 0.025, 0.088, 0.016),
      box(0.008, 0.036, 0.009, tunic, x + s * 0.019, 0.13, 0.006, { r: [-0.5, 0, s * 0.1] }),
      ball(0.005, L.white, x + s * 0.016, 0.116, 0.024, FLAT, 5, 3),
    ]),
    cyl(0.014, 0.017, 0.042, 6, tunic, x, 0.135, -0.004),
    cyl(0.016, 0.017, 0.026, 6, steel, x, 0.142, -0.004),
    ball(0.0095, SKIN[0], x, 0.168, -0.002, FLAT),
    P(G.dome(0.012, 7, 3), steel, x, 0.17, -0.003, { s: [1, 1.2, 1] }),
    box(0.018, 0.002, 0.022, steel, x, 0.17, -0.003, FLAT),
    ball(0.0035, L.gold, x, 0.186, -0.003, FLAT, 5, 3),
    P(bar([[0, 0.188, -0.003], [0, 0.186, -0.014], [0, 0.17, -0.02], [0, 0.152, -0.018]], 0.0035, { sides: 4 }), plume, x, 0, 0, { noCast: true }),
    // The reins, and a sword at the slope.
    box(0.0015, 0.0015, 0.05, '#5a3a26', x - 0.008, 0.13, 0.04, { r: [0.3, 0, 0], noCast: true }),
    box(0.0015, 0.0015, 0.05, '#5a3a26', x + 0.008, 0.13, 0.04, { r: [0.3, 0, 0], noCast: true }),
    box(0.003, 0.07, 0.004, steel, x + 0.022, 0.15, 0.028, { r: [-0.35, 0, -0.1], noCast: true }),
  ];
  return p;
}
const horseLeg = (xs, side, front) => xs.flatMap((x) => [
  box(0.009, 0.056, 0.01, '#2a2228', x + side * 0.012, -0.028, 0),
  box(0.0105, 0.008, 0.012, '#111018', x + side * 0.012, -0.057, 0.001, FLAT),
]);

/**
 * The King's Guard. `n` foot guards side by side (red tunics, bearskins, rifles at the slope), the
 * regiment's plume by seed; with `march` they pace to and fro along X, in step, and about-turn
 * at the ends. `mounted`: troopers of the Household Cavalry on black horses instead, in red with
 * white plumes or in blue with red, trotting to and fro when they march. Standing still, a foot
 * guard has a pigeon that comes to sit on his bearskin; he does not flinch.
 */
export function guard({ n = 1, march = false, mounted = false, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const count = Math.max(1, Math.min(6, Math.round(n) || 1));
  const pitch = mounted ? 0.07 : 0.06;
  const xs = Array.from({ length: count }, (_, i) => mm((i - (count - 1) / 2) * pitch));
  const troop = live(group());
  const inner = group();
  troop.add(inner);
  g.add(troop);
  const ticks = [];
  let legs;
  if (!mounted) {
    const plume = [L.white, L.red, '#2f6fd0', null, '#2fb85a'][s % 5];
    inner.add(fuse(`guards|${count}|${plume}|${s % 3}`, () => xs.flatMap((x, i) => guardUpper(x, plume, SKIN[(s + i) % 3]))));
    legs = [-1, 1].map((side) => {
      const l = fuse(`guardLegs|${count}|${side}`, () => guardLegs(xs, side));
      l.position.y = 0.05;
      inner.add(l);
      return l;
    });
  } else {
    const blues = s % 2 === 1;
    inner.add(fuse(`cavalry|${count}|${blues}`, () => xs.flatMap((x) => horseUpper(x, blues))));
    legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([side, front]) => {
      const l = fuse(`horseLegs|${count}|${side}|${front}`, () => horseLeg(xs, side, front > 0));
      l.position.set(0, 0.064, front > 0 ? 0.036 : -0.04);
      inner.add(l);
      return l;
    });
    const tails = xs.map((x) => {
      const t = live(group(x, 0.098, -0.056, box(0.008, 0.05, 0.007, '#1c1a22', 0, -0.022, -0.004, { r: [0.25, 0, 0] })));
      inner.add(t);
      return t;
    });
    ticks.push((env, ph) => tails.forEach((t, i) => {
      t.rotation.z = Math.sin(env.t * 2.1 + i * 1.7 + ph) * 0.35 * hump(((env.t + i * 1.3 + ph) % 5 + 5) % 5, 0, 2);
    }));
  }
  const speed = mounted ? 0.09 : 0.055;
  const reach = mounted ? 0.16 : 0.13;
  const turnTime = mounted ? 2.2 : 1.2;
  const way = march ? route([[-reach, 0], [reach, 0]], speed, turnTime) : null;
  if (way) {
    inner.rotation.y = RIGHT;
    span(g, [[-reach - 0.08, 0.02, -count * pitch / 2 - 0.04], [reach + 0.08, 0.02, count * pitch / 2 + 0.04]]);
    const run = way.total / speed;
    ticks.push((env, ph) => {
      const t = Math.max(0, env.t + s * 1.7);
      way.at(t, SPOT);
      troop.position.set(SPOT.x, 0, SPOT.z);
      troop.rotation.y = SPOT.turn;
      const u = t % ((run + turnTime) * 2);
      const moving = u < run || (u > run + turnTime && u < run * 2 + turnTime);
      // A guard's step is slow and high; a horse trots on diagonal pairs.
      const f = t * (mounted ? 9 : 5.2);
      const swing = moving ? Math.sin(f) * (mounted ? 0.55 : 0.5) : 0;
      if (mounted) {
        legs[0].rotation.x = swing;
        legs[3].rotation.x = swing;
        legs[1].rotation.x = -swing;
        legs[2].rotation.x = -swing;
        inner.position.y = moving ? Math.abs(Math.sin(f)) * 0.004 : 0;
      } else {
        legs[0].rotation.x = swing;
        legs[1].rotation.x = -swing;
        inner.position.y = moving ? Math.abs(Math.sin(f)) * 0.003 : 0;
      }
    });
  } else if (!mounted && count === 1) {
    const bird = fuse('guardPigeon', () => birdParts('#8d93a8', '#b4a8c6', 1.15));
    g.add(bird);
    const flap = live(group(0, 0, 0, box(0.036, 0.003, 0.012, '#6f7690', 0, 0, 0, FLAT)));
    bird.add(flap);
    ticks.push((env, ph) => {
      const c = ((env.t + ph * 4 + s) % 11 + 11) % 11;
      // Flies in, sits on the bearskin a while, looks about, and flies off again.
      const inK = smooth((c - 1) / 1.4);
      const outK = smooth((c - 7.5) / 1.4);
      const k = inK - outK;
      const away = 1 - k;
      const dir = c < 5 ? 1 : -1;
      bird.visible = c > 1 && c < 8.9;
      bird.position.set(dir * away * 0.22, 0.168 + away * 0.12 + Math.sin(away * Math.PI) * 0.03, -away * 0.05);
      bird.rotation.y = k > 0.98 ? Math.sin(Math.floor(env.t * 1.3) * 2.4) * 1.2 : (dir > 0 ? -RIGHT : RIGHT);
      flap.visible = k < 0.98;
      flap.position.y = 0.016;
      flap.rotation.z = Math.sin(env.t * 30) * 0.5;
    });
  }
  g.userData.tick = (env, ph = 0) => {
    for (const tick of ticks) tick(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A constable from the hips up, facing +z, without arms: tunic, belt, buttons, the tall helmet. */
function bobbyParts(skin) {
  const navy = '#1c2440';
  const silver = '#e4e8f0';
  const p = [
    cyl(0.017, 0.02, 0.05, 6, navy, 0, 0.075, 0),
    cyl(0.021, 0.019, 0.012, 6, navy, 0, 0.054, 0),
    cyl(0.0205, 0.0205, 0.004, 6, '#111018', 0, 0.061, 0, FLAT),
    box(0.006, 0.004, 0.003, silver, 0, 0.061, 0.0205, FLAT),
    cyl(0.011, 0.014, 0.006, 6, navy, 0, 0.102, 0, FLAT),
    box(0.014, 0.004, 0.004, L.white, 0, 0.101, 0.011, FLAT),
    ball(0.0105, skin, 0, 0.114, 0.001, FLAT),
    // The helmet: tall and domed, a comb along the top, the star on the front, a rose knob.
    P(turned([[0, 0], [0.0155, 0], [0.0155, 0.002], [0.0128, 0.004], [0.0125, 0.018], [0.0105, 0.03], [0.0065, 0.038], [0.002, 0.041], [0, 0.041]], 8), navy, 0, 0.116, 0),
    box(0.003, 0.0025, 0.022, silver, 0, 0.1548, 0, FLAT),
    ball(0.0032, silver, 0, 0.159, 0, FLAT, 5, 3),
    P(G.cone(0.0065, 0.012, 6), silver, 0, 0.134, 0.0118, { r: [RIGHT, 0, 0], s: [1, 0.35, 1], noCast: true }),
    box(0.018, 0.0018, 0.0018, '#111018', 0, 0.108, 0.009, FLAT),
    // The radio clipped at the chest, and the buttons.
    box(0.008, 0.012, 0.005, '#111018', -0.009, 0.092, 0.016, FLAT),
  ];
  for (let i = 0; i < 4; i++) p.push(box(0.0026, 0.0026, 0.002, silver, 0.002, 0.066 + i * 0.009, 0.0186 - i * 0.0006, FLAT));
  for (const s of [-1, 1]) p.push(box(0.0095, 0.05, 0.011, '#26252e', s * 0.0078, 0.025, 0), box(0.0105, 0.007, 0.016, '#111018', s * 0.0078, 0.0035, 0.002, FLAT));
  return p;
}

/**
 * A London constable in his tall helmet, about 0.2 tall, facing +z. By seed he points the way
 * for somebody with a sweep of his arm, or rocks on his heels with his hands behind his back,
 * or stands by his bicycle and touches his helmet to passers-by.
 */
export function bobby({ seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const mode = s % 3;
  const navy = '#1c2440';
  const skin = SKIN[s % 3];
  const man = fuse(`bobby|${s % 3}`, () => bobbyParts(skin));
  g.add(man);
  const arm = (side) => live(group(side * 0.0225, 0.098, 0, box(0.009, 0.044, 0.01, navy, 0, -0.02, 0), ball(0.0055, L.white, 0, -0.044, 0.002, FLAT, 5, 3)));
  const left = arm(-1);
  const right = arm(1);
  man.add(left, right);
  if (mode === 2) {
    // His bicycle, stood beside him, a lamp on the front and a basket.
    const bx = 0.05;
    for (const z of [-0.03, 0.03]) g.add(P(G.tor(0.017, 0.0022, 3, 12), '#111018', bx, 0.019, z, { r: [0, RIGHT, 0] }), cyl(0.002, 0.002, 0.004, 4, '#aab4c4', bx, 0.019, z, { r: [0, 0, RIGHT], noCast: true }));
    g.add(P(bar([[bx, 0.019, -0.03], [bx, 0.042, -0.006], [bx, 0.044, 0.024], [bx, 0.019, 0.03]], 0.0022, { sides: 3 }), navy, 0, 0, 0, FLAT));
    g.add(P(bar([[bx, 0.042, -0.006], [bx, 0.019, 0.0], [bx, 0.019, -0.03]], 0.002, { sides: 3 }), navy, 0, 0, 0, FLAT));
    g.add(box(0.012, 0.004, 0.016, '#111018', bx, 0.048, -0.008, FLAT), box(0.026, 0.003, 0.004, '#aab4c4', bx, 0.054, 0.026, FLAT), box(0.018, 0.012, 0.016, '#c9925e', bx, 0.05, 0.036, FLAT));
    g.add(ball(0.004, lit(), bx, 0.047, 0.046, FLAT, 5, 3));
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3 + s;
    if (mode === 0) {
      // Points the way: arm up, a sweep down the street, arm down again.
      const c = ((t % 6) + 6) % 6;
      const up = smooth(c / 0.6) - smooth((c - 3.6) / 0.6);
      right.rotation.set(-up * 1.4, 0, up * (0.9 + Math.sin(c * 1.4) * 0.35));
      left.rotation.set(0, 0, -0.06);
      man.rotation.y = up * 0.5;
      man.position.y = 0;
    } else if (mode === 1) {
      // Hands behind his back, up on his toes and down again.
      left.rotation.set(0.5, 0, 0.25);
      right.rotation.set(0.5, 0, -0.25);
      man.position.y = Math.max(0, Math.sin(t * 2.2)) * 0.006;
      man.rotation.y = Math.sin(t * 0.4) * 0.3;
    } else {
      // A touch of the helmet now and then.
      const c = ((t % 5) + 5) % 5;
      const up = hump(c, 2.4, 3.6);
      right.rotation.set(-up * 2.2, 0, up * 0.3);
      left.rotation.set(-0.3, 0, -0.2);
      man.rotation.y = -0.3 + up * 0.2;
      man.position.y = 0;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** An umbrella's canopy over its handle, open and rib-tipped, centred on its shaft's top. */
function umbrellaParts(c, c2) {
  const p = [
    P(G.cone(0.056, 0.024, 8), c, 0, 0, 0),
    P(G.cone(0.03, 0.013, 8), c2, 0, 0.0085, 0, FLAT),
    cyl(0.0016, 0.0016, 0.012, 4, L.iron, 0, 0.016, 0, FLAT),
    cyl(0.0014, 0.0014, 0.06, 4, L.iron, 0, -0.04, 0, FLAT),
    P(G.tor(0.004, 0.0014, 3, 6, Math.PI), '#5a3a26', 0.004, -0.07, 0, { noCast: true }),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    p.push(ball(0.0022, L.iron, Math.sin(a) * 0.055, -0.012, Math.cos(a) * 0.055, FLAT, 4, 2));
  }
  return p;
}

/**
 * People out in the rain, `n` of them, each under an umbrella of a different colour, puddles
 * at their feet with rings spreading on them; one umbrella has blown inside out and its owner
 * is fighting it, and by seed a small dog in a coat trots along beside somebody.
 */
export function umbrellaFolk({ n = 3, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 17 + 9);
  const count = Math.max(1, Math.min(6, Math.round(n) || 3));
  const coats = dealt(Q, COATS);
  const tints = dealt(Q, [[L.red, L.white], [L.yellow, L.navy], [L.navy, L.white], ['#2fb85a', L.yellow], [L.pink, L.white], ['#26252e', '#26252e'], [L.teal, L.white], [L.orange, L.cream]]);
  const wrong = Math.floor(Q() * count);
  const ticks = [];
  const spots = [];
  for (let i = 0; i < count; i++) spots.push([mm((i - (count - 1) / 2) * 0.1 + (Q() - 0.5) * 0.02), mm((Q() - 0.5) * 0.06)]);
  spots.forEach(([x, z], i) => {
    const hat = [null, L.black, null, '#8a5a3c'][Math.floor(Q() * 4)];
    const who = fuse(`rainFolk|${coats[i]}|${hat}|${(s + i) % 3}`, () => [
      ...personParts(coats[i], { head: SKIN[(s + i) % 3], hat }),
      box(0.008, 0.04, 0.008, coats[i], 0.026, 0.104, 0.004, { r: [0, 0, -0.5] }),
      // Wellingtons.
      cyl(0.022, 0.024, 0.016, 6, [L.yellow, L.red, '#2fb85a', L.navy][(s + i) % 4], 0, 0.008, 0),
    ]);
    who.position.set(x, 0, z);
    g.add(who);
    const [c, c2] = tints[i];
    // A puddle under each, with a ring spreading on it.
    g.add(P(G.cyl(0.04 + (i % 2) * 0.012, 0.04 + (i % 2) * 0.012, 0.002, 10), '#9fd0ea', x + 0.03, 0.001, z + 0.035, { s: [1.3, 1, 0.8], noCast: true }));
    const ring = ghost(live(P(G.tor(0.01, 0.0012, 3, 10), '#e8f6ff', x + 0.03, 0.0026, z + 0.035, { r: [RIGHT, 0, 0], noCast: true })));
    g.add(ring);
    ticks.push((env, ph) => {
      const u = ((env.t * 0.8 + i * 0.37 + ph) % 1 + 1) % 1;
      ring.scale.set(0.3 + u * 2.6, 0.3 + u * 2.6, 1);
      ring.visible = u < 0.9;
    });
    const brolly = live(group(x + 0.02, 0.198, z + 0.004));
    if (i === wrong) {
      // Blown inside out: the canopy turned up like a tulip, and it will not come right.
      brolly.add(fuse(`brollyOut|${c}|${c2}`, () => [
        P(turned([[0.003, 0], [0.012, 0.004], [0.026, 0.018], [0.036, 0.036], [0.04, 0.048]], 8), c, 0, 0, 0),
        P(turned([[0.002, 0.001], [0.011, 0.006], [0.024, 0.02], [0.033, 0.037], [0.037, 0.047]], 8), c2, 0, 0, 0, FLAT),
        cyl(0.0014, 0.0014, 0.07, 4, L.iron, 0, -0.034, 0, FLAT),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
          const a = (k / 8) * TAU;
          return P(bar([[Math.sin(a) * 0.004, 0.002, Math.cos(a) * 0.004], [Math.sin(a) * 0.03, 0.03, Math.cos(a) * 0.03], [Math.sin(a) * 0.05, 0.058, Math.cos(a) * 0.05]].map((q) => q.map(mm)), 0.0013, { sides: 3 }), L.iron, 0, 0, 0, FLAT);
        }),
      ]));
      ticks.push((env, ph) => {
        const f = env.t * 3.1 + ph;
        brolly.rotation.set(Math.sin(f) * 0.35, 0, -0.3 + Math.sin(f * 1.7) * 0.4);
        who.rotation.set(0, Math.sin(f * 0.8) * 0.5, Math.sin(f) * 0.08);
        who.position.x = x + Math.sin(f * 0.6) * 0.008;
        brolly.position.x = who.position.x + 0.02;
      });
    } else {
      brolly.add(fuse(`brolly|${c}|${c2}`, () => umbrellaParts(c, c2)));
      ticks.push((env, ph) => {
        brolly.rotation.set(Math.sin(env.t * 1.3 + i * 2 + ph) * 0.06, 0, -0.18 + Math.sin(env.t * 0.9 + i + ph) * 0.05);
        who.position.y = Math.abs(Math.sin(env.t * 2 + i)) * 0.002;
      });
    }
    g.add(brolly);
  });
  if (s % 2 === 0) {
    // A dachshund in a red coat, trotting to and fro beside the first of them.
    const dog = fuse('rainDog', () => [
      P(G.sph(1, 6, 4), '#8a4a2a', 0, 0.024, 0, { s: [0.03, 0.011, 0.011] }),
      box(0.034, 0.012, 0.024, L.red, 0, 0.028, 0),
      box(0.034, 0.002, 0.026, L.white, 0, 0.034, 0, FLAT),
      ball(0.01, '#8a4a2a', 0.032, 0.034, 0, FLAT),
      box(0.014, 0.008, 0.009, '#8a4a2a', 0.044, 0.03, 0, FLAT),
      box(0.004, 0.014, 0.01, '#5a2e1a', 0.028, 0.03, 0.01, FLAT),
      box(0.004, 0.014, 0.01, '#5a2e1a', 0.028, 0.03, -0.01, FLAT),
      ...[[0.018, 0.006], [0.018, -0.006], [-0.018, 0.006], [-0.018, -0.006]].map(([dx, dz]) => box(0.005, 0.016, 0.005, '#5a2e1a', dx, 0.008, dz, FLAT)),
      box(0.016, 0.003, 0.003, '#8a4a2a', -0.036, 0.034, 0, { r: [0, 0, 0.5], noCast: true }),
    ]);
    g.add(dog);
    const [x0, z0] = spots[0];
    ticks.push((env, ph) => {
      const c = ((env.t * 0.5 + ph) % 2 + 2) % 2;
      const k = c < 1 ? smooth(c) : 1 - smooth(c - 1);
      dog.position.set(x0 - 0.05 + k * 0.1, Math.abs(Math.sin(env.t * 14)) * 0.003, z0 + 0.06);
      dog.rotation.y = c < 1 ? 0 : Math.PI;
    });
  }
  g.userData.tick = (env, ph = 0) => {
    for (const tick of ticks) tick(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- squares, steps, parks, animals

/** A garden tree standing on its origin: a turned trunk, a crown of lumps; `bloom` for blossom. */
function gardenTreeParts(x, z, h, r, greens, seed, bloom = null) {
  const p = [P(turned([[0, 0], [0.016, 0], [0.011, 0.02], [0.009, h * 0.8], [0.011, h], [0, h]].map((q) => q.map(mm)), 6), BARK, x, 0, z)];
  p.push(P(G.ico(r, 1), greens[0], x, h + r * 0.6, z, { s: [1, 0.85, 1] }));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + seed;
    p.push(P(G.ico(mm(r * 0.62), i % 2), greens[(i + 1) % greens.length], mm(x + Math.sin(a) * r * 0.7), mm(h + r * (0.4 + (i % 2) * 0.5)), mm(z + Math.cos(a) * r * 0.7)));
  }
  if (bloom) for (let i = 0; i < 6; i++) {
    const a = i * 2.3 + seed;
    p.push(box(0.012, 0.012, 0.012, bloom, mm(x + Math.sin(a) * r * 0.85), mm(h + r * (0.5 + (i % 3) * 0.3)), mm(z + Math.cos(a) * r * 0.85), { r: [a, a, 0], noCast: true }));
  }
  return p;
}

/**
 * A London garden square, `w` by `d`: iron railings round it on a stone kerb with a gate in the
 * front, a lawn, a gravel path round a centre that is a statue on a plinth (a pigeon on its
 * head) or a round pond with a jet and a duck, by seed; a great plane tree, a tree in blossom,
 * shrubs along the railings, beds of flowers, and a bench with somebody reading the paper.
 */
export function squareGarden({ w = 0.7, d = 0.5, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 13 + 7);
  const add = (...m) => g.add(...m);
  const W = mm(Math.max(0.3, Number(w) || 0.7));
  const D = mm(Math.max(0.24, Number(d) || 0.5));
  const ticks = [];
  // Kerb, lawn, the gravel path: a ring round the centre and a walk in from the gate.
  add(box(W, 0.012, D, L.stoneDark, 0, 0.006, 0));
  add(box(mm(W - 0.02), 0.006, mm(D - 0.02), '#5fc860', 0, 0.015, 0));
  const R = mm(Math.min(W, D) * 0.26);
  add(P(G.cyl(R + 0.03, R + 0.03, 0.004, 16), '#efe0c0', 0, 0.0185, 0, FLAT), P(G.cyl(R, R, 0.0045, 16), '#4fb850', 0, 0.019, 0, FLAT));
  add(box(0.05, 0.004, mm(D / 2 - R - 0.02), '#efe0c0', 0, 0.0185, mm((D / 2 - 0.01 + R + 0.02) / 2), FLAT));
  // The railings, with a gate in the front and ball-topped posts at the corners.
  const rail = L.iron;
  for (const sz of [-1, 1]) {
    if (sz > 0) {
      const len = mm(W / 2 - 0.04);
      for (const sx of [-1, 1]) add(P(fence(len, 0.05, { pitch: 0.014 }), rail, sx * (0.04 + len / 2), 0.012, mm(D / 2 - 0.004), FLAT));
      for (const sx of [-1, 1]) add(box(0.008, 0.07, 0.008, rail, sx * 0.034, 0.047, mm(D / 2 - 0.004)), ball(0.006, gold(), sx * 0.034, 0.085, mm(D / 2 - 0.004), FLAT));
      add(P(bar([[-0.03, 0.06, 0], [0, 0.072, 0], [0.03, 0.06, 0]], 0.002, { sides: 3 }), rail, 0, 0, mm(D / 2 - 0.004), FLAT));
    } else add(P(fence(W, 0.05, { pitch: 0.014 }), rail, 0, 0.012, mm(-D / 2 + 0.004), FLAT));
  }
  for (const sx of [-1, 1]) add(P(fence(D, 0.05, { pitch: 0.014 }), rail, mm(sx * (W / 2 - 0.004)), 0.012, 0, { r: [0, RIGHT, 0], noCast: true }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(box(0.012, 0.07, 0.012, L.stone, mm(sx * (W / 2 - 0.006)), 0.047, mm(sz * (D / 2 - 0.006))), ball(0.009, L.stone, mm(sx * (W / 2 - 0.006)), 0.089, mm(sz * (D / 2 - 0.006)), FLAT));
  // The centre.
  if (s % 2 === 0) {
    add(box(0.05, 0.02, 0.05, L.stoneDark, 0, 0.03, 0), box(0.036, 0.07, 0.036, L.stone, 0, 0.075, 0), box(0.044, 0.008, 0.044, L.stoneDark, 0, 0.114, 0));
    // A bronze worthy, one hand on his hip and one held out, in a frock coat.
    add(cyl(0.012, 0.016, 0.05, 6, L.bronze, 0, 0.143, 0), ball(0.009, L.bronze, 0, 0.177, 0, FLAT), cyl(0.0095, 0.0095, 0.012, 6, L.bronzeDark, 0, 0.19, 0, FLAT), cyl(0.015, 0.015, 0.002, 8, L.bronzeDark, 0, 0.185, 0, FLAT));
    add(box(0.006, 0.034, 0.007, L.bronze, 0.016, 0.16, 0.012, { r: [-1.0, 0, -0.4] }), box(0.006, 0.026, 0.007, L.bronze, -0.016, 0.148, 0.004, { r: [0, 0, 0.7] }));
    const bird = fuse('statuePigeon', () => birdParts('#8d93a8', '#a9afc2', 1));
    bird.position.set(0, 0.196, 0);
    add(bird);
    ticks.push((env, ph) => {
      bird.rotation.y = Math.sin(Math.floor((env.t + ph) / 1.4) * 2.7) * 1.6;
    });
  } else {
    add(P(turned([[0, 0], [R * 0.8, 0], [R * 0.82, 0.024], [R * 0.74, 0.024], [R * 0.74, 0.008], [0, 0.008]].map((q) => q.map(mm)), 14), L.stone, 0, 0.018, 0));
    add(P(G.cyl(mm(R * 0.74), mm(R * 0.74), 0.004, 14), '#7fc8f0', 0, 0.037, 0, FLAT));
    add(cyl(0.008, 0.012, 0.03, 6, L.stone, 0, 0.05, 0), cyl(0.02, 0.006, 0.008, 8, L.stone, 0, 0.068, 0));
    const jet = live(P(G.cone(0.006, 0.05, 5), mat('#e8f6ff', { transparent: true, opacity: 0.8 }), 0, 0.097, 0, FLAT));
    add(ghost(jet));
    const duck = fuse('squareDuck', () => duckParts('#fffaf0', 0, 0, 0.36));
    add(duck);
    ticks.push((env, ph) => {
      jet.scale.set(1, 0.85 + Math.sin(env.t * 6 + ph) * 0.15, 1);
      const a = env.t * 0.35 + ph;
      duck.position.set(Math.sin(a) * R * 0.5, 0.039, Math.cos(a) * R * 0.5);
      duck.rotation.y = a + Math.PI;
    });
  }
  // Trees: a great plane at the back, blossom at a front corner, shrubs along the railings.
  const greens = ['#57c24a', '#3fae4c', '#86d653', '#49b85a'];
  const side = s % 3 === 1 ? -1 : 1;
  add(...gardenTreeParts(mm(-side * W * 0.3), mm(-D * 0.28), mm(0.2 + Q() * 0.05), 0.085, greens, s));
  add(...gardenTreeParts(mm(side * W * 0.33), mm(-D * 0.25), 0.13, 0.055, ['#3fae4c', '#6fcf4a', '#2a9a4c'], s + 3));
  add(...gardenTreeParts(mm(side * W * 0.34), mm(D * 0.24), 0.11, 0.05, ['#ffb3cf', '#ff9fc0', '#ffd0e0'], s + 1, '#ffffff'));
  for (let i = 0; i < 4; i++) {
    const x = mm(-side * (W * 0.12 + i * 0.05));
    add(P(G.ico(0.024, 1), i % 2 ? L.leafDark : '#2f8a48', x, 0.03, mm(D / 2 - 0.035), { s: [1.2, 0.8, 1] }));
  }
  // Two beds of flowers either side of the walk.
  for (const sx of [-1, 1]) {
    const bx = mm(sx * 0.07);
    const bz = mm(D / 2 - 0.06);
    add(box(0.05, 0.008, 0.03, '#8a5a3c', bx, 0.019, bz, FLAT));
    const tints = [L.red, L.yellow, L.white, L.pink, L.violet];
    for (let i = 0; i < 5; i++) add(box(0.009, 0.009, 0.009, tints[(i + s + (sx > 0 ? 2 : 0)) % 5], mm(bx - 0.018 + i * 0.009), 0.027, mm(bz + ((i % 2) - 0.5) * 0.012), { r: [0.4, i, 0], noCast: true }));
  }
  // The bench, and the reader on it with the paper held up.
  const bx = mm(-side * W * 0.05);
  const bz = mm(-R - 0.03);
  const bench = group(bx, 0.018, bz);
  bench.add(box(0.07, 0.004, 0.02, L.wood, 0, 0.022, 0), box(0.07, 0.016, 0.004, L.wood, 0, 0.034, -0.01), ...[-1, 1].map((k) => box(0.004, 0.024, 0.02, L.iron, k * 0.03, 0.012, 0, FLAT)));
  add(bench);
  const coat = pick(Q, COATS);
  const reader = fuse(`squareReader|${coat}|${s % 3}`, () => [
    cyl(0.011, 0.014, 0.04, 6, coat, 0, 0.046, 0), ball(0.01, SKIN[s % 3], 0, 0.074, 0.002, FLAT),
    box(0.024, 0.008, 0.016, '#3a3440', 0, 0.026, 0.012, FLAT), box(0.008, 0.024, 0.006, '#3a3440', 0, 0.012, 0.022, FLAT),
  ]);
  reader.position.set(bx + 0.012, 0.018, bz);
  add(reader);
  const paper = live(group(bx + 0.012, 0.018 + 0.068, bz + 0.024, box(0.04, 0.03, 0.002, '#f4f0e6', 0, 0, 0, FLAT), box(0.03, 0.002, 0.0024, '#8f99ad', 0, 0.006, 0, FLAT), box(0.03, 0.002, 0.0024, '#8f99ad', 0, -0.004, 0, FLAT)));
  add(paper);
  ticks.push((env, ph) => {
    // Turns the page every so often.
    const c = ((env.t + ph * 2) % 7 + 7) % 7;
    paper.rotation.set(0.1, Math.sin(hump(c, 5, 6) * Math.PI) * 0.5, 0);
    paper.position.y = 0.086 - hump(c, 5, 6) * 0.01;
  });
  g.userData.tick = (env, ph = 0) => {
    for (const tick of ticks) tick(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The way down to the Underground: a stairwell between low stone walls with railings, its steps
 * going down toward -z to a dark tiled mouth; a lamp of blue glass on a post at the front corner
 * (no roundel, no words). Every few seconds somebody comes up the steps, stops at the top, pats
 * their pockets, and goes back down for whatever they forgot. About 0.12 by 0.2.
 */
export function tubeEntrance() {
  const g = group();
  const add = (...m) => g.add(...m);
  const WI = 0.07;
  const LEN = 0.16;
  const Z0 = LEN / 2;
  const WALL = 0.056;
  const N = 7;
  const tile = '#f1ead8';
  // The steps: from pavement level at the front down into the dark at the back.
  for (let i = 0; i < N; i++) {
    const top = mm(0.022 * (1 - i / N) + 0.002);
    const dz = LEN / N;
    const z = mm(Z0 - dz * (i + 0.5));
    add(box(WI, top, mm(dz + 0.001), tone('#cfc6b4', -i * 0.05), 0, mm(top / 2), z));
    add(box(WI, 0.002, 0.003, '#fff4d8', 0, mm(top + 0.0005), mm(Z0 - dz * i - 0.002), FLAT));
  }
  // A landing at the top so the steps meet the pavement, in two slopes of stone.
  add(box(mm(WI + 0.03), 0.004, 0.03, '#d8cfbd', 0, 0.002, mm(Z0 + 0.015)), box(WI, 0.002, 0.004, '#fff4d8', 0, 0.0245, mm(Z0 - 0.002), FLAT));
  // Walls either side and behind, tiled cream with a blue band inside, stone coping on top.
  for (const sx of [-1, 1]) {
    add(box(0.014, WALL, LEN + 0.03, L.stone, sx * (WI / 2 + 0.007), WALL / 2, 0.015));
    add(box(0.0016, 0.012, LEN, '#2f5fc0', sx * (WI / 2 - 0.0008), 0.026, 0, FLAT));
    add(box(0.02, 0.006, LEN + 0.034, L.stoneDark, sx * (WI / 2 + 0.007), WALL + 0.003, 0.015));
    add(P(fence(mm(LEN + 0.03), 0.038, { pitch: 0.012 }), L.iron, sx * (WI / 2 + 0.007), WALL + 0.006, 0.015, { r: [0, RIGHT, 0], noCast: true }));
  }
  add(P(pierced(WI + 0.028, WALL + 0.02, 0.014, [[0, 0.002, 0.05, 0.022, 1]]), tile, 0, 0, -Z0 - 0.014));
  add(box(0.05, 0.05, 0.004, '#0e0c14', 0, 0.025, -Z0 - 0.011, FLAT), box(WI + 0.028, WALL + 0.02, 0.004, L.stone, 0, mm((WALL + 0.02) / 2), -Z0 - 0.016));
  add(box(WI + 0.034, 0.006, 0.02, L.stoneDark, 0, WALL + 0.023, -Z0 - 0.007));
  add(P(fence(WI + 0.028, 0.038, { pitch: 0.012 }), L.iron, 0, WALL + 0.026, -Z0 - 0.007, FLAT));
  // The blue lamp on its post at the front corner.
  const lx = WI / 2 + 0.007;
  const lz = Z0 + 0.026;
  add(cyl(0.007, 0.009, 0.014, 6, L.iron, lx, 0.007, lz), cyl(0.003, 0.004, 0.15, 6, L.iron, lx, 0.089, lz));
  add(box(0.018, 0.024, 0.018, glow('#5a9aff', '#2f6fff', 0.9), lx, 0.176, lz, FLAT), P(G.cone(0.016, 0.014, 4), L.iron, lx, 0.195, lz, { r: [0, Math.PI / 4, 0] }), ball(0.004, L.iron, lx, 0.205, lz, FLAT));
  add(box(0.02, 0.004, 0.02, L.iron, lx, 0.163, lz, FLAT));
  // Who comes up, and goes down again.
  const coat = '#c8502a';
  const who = fuse('tubeForgetful', () => [...personParts(coat, { head: SKIN[1], hat: '#26252e' }), box(0.022, 0.018, 0.008, '#26252e', 0.026, 0.05, 0, FLAT)].map((m) => {
    m.scale.multiplyScalar(0.62);
    m.position.multiplyScalar(0.62);
    return m;
  }));
  add(who);
  const stepY = (z) => mm(0.022 * clamp01((z - (Z0 - LEN)) / LEN) + 0.002);
  g.userData.tick = (env, ph = 0) => {
    const c = ((env.t + ph * 5) % 9 + 9) % 9;
    // 0-3 climbing, 3-5.5 at the top patting pockets, 5.5-8 back down, 8-9 gone.
    const up = smooth(c / 3) - smooth((c - 5.5) / 2.5);
    const z = -Z0 + 0.01 + up * (LEN - 0.012);
    who.visible = c < 8.2 && z > -Z0 + 0.012;
    who.position.set(0, stepY(z) + (c < 3 || c > 5.5 ? Math.abs(Math.sin(env.t * 10)) * 0.003 : 0), z);
    who.rotation.y = c < 4.4 ? 0 : Math.PI;
    who.rotation.z = c > 3.2 && c < 4.6 ? Math.sin(env.t * 14) * 0.08 : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** One deck chair facing +z: wooden frame, a striped canvas sling, `rake` how far it leans back. */
function deckChairParts(c1, c2, rake = 0.95) {
  const wood = '#d9a868';
  const p = [];
  // Side rails: the back legs leaning back, the front legs, the arm rest.
  for (const sx of [-1, 1]) {
    const x = sx * 0.024;
    p.push(P(bar([[x, 0, -0.03], [x, Math.sin(rake) * 0.07, -0.03 - Math.cos(rake) * 0.07 * 0.4]], 0.0022, { sides: 4 }), wood, 0, 0, 0, FLAT));
    p.push(P(bar([[x, 0, 0.03], [x, 0.03, 0.006]], 0.0022, { sides: 4 }), wood, 0, 0, 0, FLAT));
    p.push(P(bar([[x, 0.03, 0.03], [x, 0.03, -0.03]], 0.002, { sides: 4 }), wood, 0, 0, 0, FLAT));
    p.push(P(bar([[x, 0, 0.03], [x, 0.03, 0.03]], 0.0022, { sides: 4 }), wood, 0, 0, 0, FLAT));
  }
  // The sling, from the top of the back down in a sag to the front rail: three stripes.
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.0153;
    const c = i % 2 ? c2 : c1;
    p.push(box(0.0152, 0.002, 0.05, c, x, 0.042, -0.042, { r: [-1.0, 0, 0] }));
    p.push(box(0.0152, 0.002, 0.04, c, x, 0.018, 0.006, { r: [0.35, 0, 0] }));
  }
  return p;
}

/**
 * Deck chairs in a park, `n` of them in a loose row along X, each in its own stripes; some
 * are empty and some hold a sleeper with a newspaper over his face, which lifts on every snore.
 */
export function deckChairs({ n = 3, seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const Q = rng(s * 23 + 1);
  const count = Math.max(1, Math.min(6, Math.round(n) || 3));
  const stripes = dealt(Q, [[L.red, L.white], ['#2fb85a', L.white], [L.blue, L.white], [L.yellow, L.white], [L.orange, L.cream], [L.navy, L.yellow]]);
  const ticks = [];
  const sleeper = Math.floor(Q() * count);
  for (let i = 0; i < count; i++) {
    const x = mm((i - (count - 1) / 2) * 0.085 + (Q() - 0.5) * 0.012);
    const z = mm((Q() - 0.5) * 0.04);
    const turn = (Q() - 0.5) * 0.6;
    const [c1, c2] = stripes[i % stripes.length];
    const chair = group(x, 0, z, ...deckChairParts(c1, c2));
    chair.rotation.y = turn;
    g.add(chair);
    const occupied = i === sleeper || (count > 2 && i === (sleeper + 2) % count);
    if (!occupied) {
      // Left on the empty one: a knotted handkerchief, or a paperback, or an ice cream.
      const k = (i + s) % 3;
      if (k === 0) chair.add(P(G.cone(0.01, 0.008, 4), L.white, 0, 0.026, 0.008, { noCast: true }));
      else if (k === 1) chair.add(box(0.016, 0.003, 0.012, L.red, 0.004, 0.025, 0.01, { r: [0.35, 0.3, 0], noCast: true }));
      else chair.add(P(G.cone(0.004, 0.012, 5), '#e8b86a', 0.004, 0.03, 0.01, { r: [Math.PI, 0, 0], noCast: true }), ball(0.0045, L.pink, 0.004, 0.038, 0.01, FLAT, 5, 3));
      continue;
    }
    const coat = pick(Q, COATS);
    const body = fuse(`deckSleeper|${coat}|${(s + i) % 3}`, () => [
      box(0.03, 0.018, 0.04, coat, 0, 0.036, -0.026, { r: [-0.95, 0, 0] }),
      box(0.026, 0.012, 0.03, '#3a3440', 0, 0.026, 0.012, { r: [0.3, 0, 0] }),
      box(0.024, 0.024, 0.01, '#3a3440', 0, 0.012, 0.03, FLAT),
      ball(0.011, SKIN[(s + i) % 3], 0, 0.068, -0.05, FLAT),
      box(0.008, 0.005, 0.022, coat, 0.02, 0.034, -0.004, { r: [0.4, 0, 0], noCast: true }),
    ]);
    chair.add(body);
    // The newspaper over his face, rising on the snore.
    const paper = live(group(0, 0.074, -0.044, box(0.03, 0.0016, 0.022, '#f4f0e6', -0.008, 0, 0, { r: [0, 0, 0.5], noCast: true }), box(0.03, 0.0016, 0.022, '#ece6d8', 0.008, 0, 0, { r: [0, 0, -0.5], noCast: true })));
    paper.rotation.x = -0.6;
    chair.add(paper);
    ticks.push((env, ph) => {
      const c = ((env.t * 0.45 + i * 0.3 + ph) % 1 + 1) % 1;
      const lift = hump(c, 0.55, 0.8);
      paper.position.y = 0.074 + lift * 0.008;
      paper.rotation.x = -0.6 - lift * 0.3;
      body.position.y = Math.sin(c * TAU) * 0.0012;
    });
  }
  if (ticks.length) {
    g.userData.tick = (env, ph = 0) => {
      for (const tick of ticks) tick(env, ph);
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

/**
 * A grey squirrel sitting up on its haunches with a nut, about 0.07 tall with its tail, facing
 * +z. It nibbles, stops dead, looks round, flicks its tail; acorn cups lie at its feet.
 */
export function squirrel({ seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const fur = ['#8f8f9c', '#9a9284', '#a07a5a'][s % 3];
  const belly = '#f2ece0';
  const add = (...m) => g.add(...m);
  const body = fuse(`squirrelBody|${fur}`, () => [
    P(G.sph(1, 7, 5), fur, 0, 0.018, 0, { s: [0.013, 0.019, 0.012] }),
    P(G.sph(1, 6, 4), belly, 0, 0.02, 0.006, { s: [0.009, 0.014, 0.008], noCast: true }),
    P(G.sph(1, 6, 4), fur, 0, 0.007, -0.002, { s: [0.016, 0.008, 0.014] }),
    ...[-1, 1].map((k) => box(0.006, 0.003, 0.012, fur, k * 0.008, 0.0015, 0.006, FLAT)),
  ]);
  add(body);
  const head = live(group(0, 0.036, 0.003));
  head.add(fuse(`squirrelHead|${fur}`, () => [
    P(G.sph(1, 6, 5), fur, 0, 0.006, 0.002, { s: [0.009, 0.009, 0.011] }),
    P(G.cone(0.005, 0.008, 4), fur, 0, 0.005, 0.013, { r: [RIGHT, 0, 0], noCast: true }),
    ball(0.0016, '#1a1620', 0, 0.006, 0.017, FLAT, 4, 3),
    ...[-1, 1].flatMap((k) => [
      ball(0.002, '#1a1620', k * 0.005, 0.009, 0.008, FLAT, 4, 3),
      P(G.cone(0.0028, 0.009, 3), fur, k * 0.005, 0.017, -0.001, { r: [0, 0, -k * 0.2], noCast: true }),
    ]),
  ]));
  add(head);
  const paws = live(group(0, 0.026, 0.01, ...[-1, 1].map((k) => box(0.003, 0.009, 0.003, fur, k * 0.003, 0, 0, FLAT)), ball(0.0045, '#b07a3a', 0, 0.006, 0.003, FLAT, 5, 3), P(G.cyl(0.0048, 0.004, 0.003, 6), '#6a4a2a', 0, 0.009, 0.003, FLAT)));
  add(paws);
  // The tail: a plume in an S up its back, made of overlapping puffs.
  const tail = live(group(0, 0.008, -0.012));
  tail.add(fuse(`squirrelTail|${fur}`, () => [[0, 0.004, -0.006, 0.008], [0, 0.016, -0.012, 0.01], [0, 0.03, -0.012, 0.011], [0, 0.044, -0.006, 0.011], [0, 0.054, 0.002, 0.009]].map(([x, y, z, r], i) => P(G.sph(1, 6, 4), i === 4 ? tone(fur, 0.12) : fur, x, y, z, { s: [r * 0.8, r, r] }))));
  add(tail);
  for (const [x, z] of [[0.022, 0.018], [-0.018, 0.024]]) add(P(G.dome(0.004, 6, 2), '#8a6a3a', x, 0, z, { r: [Math.PI, 0, 0], noCast: true }));
  add(P(G.sph(1, 5, 3), '#c98a3a', 0.03, 0.002, 0.004, { s: [0.006, 0.0025, 0.004], r: [0, 0.6, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3 + s * 1.3;
    const c = ((t % 6) + 6) % 6;
    const alert = c > 3.5 && c < 5.5 ? 1 : 0;
    // Nibbling: paws and head bob fast; alert: still, head snaps round, tail flicks.
    paws.position.y = 0.026 + (alert ? 0.004 : Math.abs(Math.sin(t * 16)) * 0.002);
    head.rotation.set(alert ? -0.15 : 0.25 + Math.sin(t * 16) * 0.06, alert ? Math.sin(Math.floor(c * 3) * 2.1) * 1.1 : 0, 0);
    tail.rotation.x = alert ? Math.sin(t * 22) * 0.2 : Math.sin(t * 1.3) * 0.06;
    body.position.y = alert ? 0.002 : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A fox, nose toward +X, without its legs; `curled` lays it down nose to tail instead. */
function foxParts(curled) {
  const fox = '#e8742a';
  const dark = '#2a2026';
  const white = '#fff6ea';
  if (curled) {
    return [
      P(G.sph(1, 8, 5), fox, 0, 0.014, 0, { s: [0.034, 0.014, 0.026] }),
      P(G.sph(1, 6, 4), fox, 0.022, 0.018, 0.014, { s: [0.012, 0.01, 0.012] }),
      P(G.cone(0.007, 0.014, 4), fox, 0.03, 0.016, 0.026, { r: [RIGHT, 0, 0], noCast: true }),
      ball(0.002, dark, 0.03, 0.016, 0.034, FLAT, 4, 3),
      ...[-1, 1].map((k) => P(G.cone(0.0045, 0.011, 3), dark, 0.022 + k * 0.006, 0.03, 0.012, { noCast: true })),
      // The brush wrapped round to the nose, its white tip under the chin.
      P(bar([[-0.03, 0.012, -0.004], [-0.02, 0.012, 0.024], [0.004, 0.012, 0.032], [0.02, 0.012, 0.034]], 0.009, { sides: 6, seg: 12 }), fox),
      P(G.sph(1, 6, 4), white, 0.024, 0.012, 0.036, { s: [0.008, 0.007, 0.007], noCast: true }),
    ];
  }
  return [
    P(G.sph(1, 8, 5), fox, 0, 0.045, 0, { s: [0.036, 0.016, 0.014] }),
    P(G.sph(1, 6, 4), white, 0.026, 0.04, 0, { s: [0.012, 0.012, 0.01], noCast: true }),
    P(G.sph(1, 6, 5), fox, 0.042, 0.058, 0, { s: [0.012, 0.011, 0.011] }),
    P(G.cone(0.007, 0.022, 4), fox, 0.06, 0.054, 0, { r: [0, 0, -RIGHT], noCast: true }),
    P(G.cone(0.0055, 0.012, 4), white, 0.058, 0.05, 0, { r: [0, 0, -RIGHT], noCast: true }),
    ball(0.0025, dark, 0.071, 0.054, 0, FLAT, 4, 3),
    ...[-1, 1].flatMap((k) => [
      P(G.cone(0.005, 0.014, 3), dark, 0.04, 0.073, k * 0.006, { noCast: true }),
      ball(0.0016, dark, 0.05, 0.061, k * 0.006, FLAT, 4, 3),
    ]),
    // The brush, held out level, white at the tip.
    P(bar([[-0.03, 0.048, 0], [-0.05, 0.046, 0], [-0.066, 0.05, 0]], 0.009, { sides: 6, seg: 8 }), fox),
    P(G.sph(1, 6, 4), white, -0.072, 0.051, 0, { s: [0.009, 0.008, 0.008], noCast: true }),
  ];
}

/**
 * An urban fox. By seed it trots to and fro along X on black-stockinged legs with somebody's
 * chip paper in its jaws, turning round at the ends and stopping to look about; or it lies curled
 * asleep on a low brick garden wall (part of the prop), an ear twitching, an eye opening now and
 * then. About 0.15 long.
 */
export function urbanFox({ seed = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const add = (...m) => g.add(...m);
  if (s % 2 === 1) {
    // The wall, with its coping, ivy down one end; the fox asleep on top.
    const wallH = 0.06;
    add(box(0.2, wallH, 0.04, '#b5573a', 0, wallH / 2, 0), box(0.21, 0.008, 0.048, L.stoneDark, 0, wallH + 0.004, 0));
    add(inked([[-0.1, 0.02, 0.1, 0.02, 0.0015], [-0.1, 0.04, 0.1, 0.04, 0.0015]], '#9a4a32', 0, 0, 0.0204));
    for (let i = 0; i < 5; i++) add(P(G.ico(0.012, 0), i % 2 ? L.leafDark : L.leaf, mm(0.075 + (i % 2) * 0.012), mm(0.012 + i * 0.012), 0.02, FLAT));
    const fox = fuse('foxCurled', () => foxParts(true));
    fox.position.set(-0.02, wallH + 0.008, 0);
    add(fox);
    const ear = live(P(G.cone(0.0045, 0.011, 3), '#2a2026', 0.008, wallH + 0.038, 0.012, { noCast: true }));
    const eye = live(box(0.004, 0.0025, 0.002, '#ffd84a', 0.006, wallH + 0.028, 0.026, FLAT));
    add(ear, eye);
    // The wall stands for a garden, so the prop sits on a strip of pavement of its own.
    g.userData.tick = (env, ph = 0) => {
      const t = env.t + ph * 4;
      const c = ((t % 7) + 7) % 7;
      ear.rotation.z = hump(c, 1, 1.3) * 0.7 + hump(c, 1.5, 1.8) * 0.5;
      eye.visible = c > 4 && c < 5.2;
      fox.scale.y = 1 + Math.sin(t * 1.8) * 0.04;
    };
    g.userData.tick(STILL, 0);
    return g;
  }
  const craft = live(group());
  g.add(craft);
  craft.add(fuse('foxTrot', () => foxParts(false)));
  // The chip paper in its jaws.
  craft.add(fuse('foxChips', () => [box(0.014, 0.012, 0.012, '#f4f0e6', 0.072, 0.048, 0, { r: [0.3, 0.4, 0.2] }), box(0.004, 0.006, 0.004, '#ffd84a', 0.072, 0.056, 0.002, FLAT)]));
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([front, side]) => {
    const l = fuse('foxLeg', () => [box(0.006, 0.032, 0.006, '#e8742a', 0, -0.012, 0), box(0.0065, 0.016, 0.0065, '#2a2026', 0, -0.026, 0.0)]);
    l.position.set(front * 0.022, 0.036, side * 0.008);
    craft.add(l);
    return { l, phase: front === side ? 0 : Math.PI };
  });
  const speed = 0.1;
  const reach = 0.12;
  const way = route([[-reach, 0], [reach, 0]], speed, 1.6);
  span(g, [[-reach - 0.08, 0.02, -0.03], [reach + 0.08, 0.02, 0.03]]);
  const run = way.total / speed;
  g.userData.tick = (env, ph = 0) => {
    const t = Math.max(0, env.t + s * 2.1);
    way.at(t, SPOT);
    craft.position.set(SPOT.x, 0, SPOT.z);
    craft.rotation.y = SPOT.turn;
    const u = t % ((run + 1.6) * 2);
    const moving = u < run || (u > run + 1.6 && u < run * 2 + 1.6);
    for (const { l, phase } of legs) l.rotation.z = moving ? Math.sin(t * 14 + phase) * 0.6 : 0;
    craft.position.y = moving ? Math.abs(Math.sin(t * 14)) * 0.003 : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}
