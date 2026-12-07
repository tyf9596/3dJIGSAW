// The fabric of the city: houses, and the odd things that stand among them.
//
// A street of identical boxes is what makes a model town dull, so no two houses of a row are
// alike: each row is dealt from a seed, and its houses differ in width, height, depth, colour and
// roof; one may lean on its neighbour or be squeezed thin between two. A row also takes `quirks`,
// the small life of a street: a cat that changes roofs, washing on a line, a smoking chimney, a
// roof garden. When the face a row stands on is finished, people come out onto its roofs.
// Same contract as the other prop files: stand on y = 0, front to +z, optional userData.tick.
import * as THREE from 'three';
import { G, P, group, mat, glow, frustum, archWall, pierced, squareDome, bar, cornice, dentils, railing, warp, crafted } from '../kit.js';
import { clamp01, smooth, sinceOf, hump, live, ghost, fuse, person, SKIN } from './act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;

function rng(seed) {
  let a = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tone(hex, lightness) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, lightness);
  return `#${c.getHexString()}`;
}

const WALLS = {
  paris: ['#fff1d6', '#fbe0c0', '#f6d3c4', '#ece4f4', '#dcecd6', '#fde9a8', '#f4c9a8', '#fffaf0'],
  canal: ['#ffd24d', '#ff9fb0', '#8fd6c9', '#9fc3ff', '#ffb27a', '#c7a6ff', '#fff1d6'],
};
const ZINC = ['#7f93b3', '#6b82a8', '#8fa3bd'];
const TILE = ['#d9735a', '#c9614c', '#e08a5a'];
const SHOP = ['#b03a48', '#2f7d5b', '#2f4f8f', '#e0a030', '#4a4458', '#c95a8a'];
const AWNING = ['#e4483c', '#2f9b78', '#3a6fd4', '#ffcb47', '#ff8fb0'];
const SHUTTER = ['#3f8f7a', '#3a6fd4', '#b03a48', '#8a5a3c'];
const WINDOW = '#4d618c';
const IRON = '#4b3f52';
const BRICK = '#c9785a';
const POT = '#e8956a';
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false });

const FLOOR = 0.075;
const BASE = 0.09;
/** A prop is posed once with this as it is built, for the flat city, where nothing moves. */
const STILL = { t: 0, since: -1, party: 0 };

/**
 * One house into `g`. `s`: x (its centre along the row), w, d, floors, front (z of the street
 * front), wall, trim, roof ('mansard' | 'gable' | 'flat'), roofColor, shop (a colour, or null),
 * awning, shutters (a colour, or null), flowers, balcony, lean. Returns where its roof is.
 */
function buildHouse(g, s) {
  return crafted() ? buildHouseFine(g, s) : buildHousePlain(g, s);
}

const SKIN_T = 0.012;

/** The top edge of a street gable `w` wide rising `rise` over its eaves at `y`: stepped, or a bell. */
function gableCrown(w, y, rise, stepped) {
  const half = w / 2;
  const right = stepped
    ? [[half, y + rise * 0.3], [half * 0.66, y + rise * 0.3], [half * 0.66, y + rise * 0.6], [half * 0.34, y + rise * 0.6], [half * 0.34, y + rise * 0.86], [half * 0.14, y + rise * 0.86], [half * 0.14, y + rise]]
    : [[half, y + rise * 0.16], [half * 0.8, y + rise * 0.2], [half * 0.62, y + rise * 0.42], [half * 0.5, y + rise * 0.66], [half * 0.3, y + rise * 0.8], [half * 0.16, y + rise * 0.96], [half * 0.08, y + rise]];
  return [...right, ...right.map(([x, yy]) => [-x, yy]).reverse()].map(([x, yy]) => [mm(x), mm(yy)]);
}

/**
 * The same house as buildHousePlain, made with more care: the windows are openings in the wall
 * with glass behind them, taller on the first floor and lower under the roof, arched in some
 * houses; shops have arcades or a big pane under a striped awning, and some a hanging sign;
 * balconies have iron railings; the roofs are broken mansards with dormers, bells with a flag,
 * or shaped gables to the street. Last, the whole house is pushed a little out of true.
 * It takes one more field: `id`, a number that deals what the row's own deal does not decide.
 */
function buildHouseFine(g, s) {
  const { w, d, floors } = s;
  const Q = rng(s.id || 7);
  const step = mm((Q() - 0.5) * 0.02);
  const front = s.front + step;
  const upper = mm(floors * FLOOR);
  const h = mm(BASE + upper);
  const zc = front - d / 2;
  const back = front - d;
  const house = group(s.x, 0, 0);
  g.add(house);
  const add = (...m) => house.add(...m);
  const trim = s.trim;
  const cols = Math.max(1, Math.min(4, Math.round(w / 0.078)));
  const at = (c) => mm((c - (cols - 1) / 2) * (w / cols));
  const look = Q();
  const arched = look < 0.3 ? 'noble' : look < 0.5 ? 'top' : look < 0.62 ? 'all' : '';
  const slim = w < 0.15;
  const street = s.roof === 'gable' && s.gableFront;

  // The body, a little behind where the walls will be, so that there is room for the glass.
  add(box(w, h, mm(d - SKIN_T * 2 - 0.004), s.wall, 0, h / 2, zc));

  // Ground floor.
  const foot = s.shop || tone(s.wall, -0.08);
  const holes = [];
  if (s.shop) {
    if (Q() < 0.5) {
      const n = Math.max(1, Math.round(w / 0.09));
      const wide = mm(Math.min(0.06, (w / n) * 0.64));
      for (let i = 0; i < n; i++) holes.push([mm((i - (n - 1) / 2) * (w / n)), 0.006, wide, mm(0.066 - wide / 2), 1]);
      add(box(mm(w - 0.014), 0.07, 0.002, pane(), 0, 0.042, front - SKIN_T - 0.001, FLAT));
      add(box(0.02, 0.05, 0.004, '#3d2b35', holes[holes.length - 1][0], 0.031, front - SKIN_T + 0.002, FLAT));
    } else {
      holes.push([mm(-w * 0.15), 0.016, mm(w * 0.5), 0.05, 0], [mm(w * 0.3), 0.006, 0.03, 0.062, 0]);
      add(box(mm(w * 0.54), 0.056, 0.002, pane(), -w * 0.15, 0.042, front - SKIN_T - 0.001, FLAT));
      add(box(0.034, 0.066, 0.002, '#3d2b35', w * 0.3, 0.038, front - SKIN_T - 0.001, FLAT));
      add(box(mm(w * 0.5), 0.005, 0.006, tone(s.shop, 0.3), -w * 0.15, 0.042, front - SKIN_T + 0.004, FLAT));
    }
    const lean = { r: [0.42, 0, 0] };
    add(box(mm(w * 0.94), 0.01, 0.07, s.awning, 0, BASE - 0.006, front + 0.03, lean));
    const stripes = Math.max(2, Math.round((w * 0.94) / 0.044));
    if (Q() < 0.6) for (let i = 0; i < stripes; i++) add(box(mm((w * 0.94) / stripes / 2), 0.011, 0.0705, '#fffaf0', mm((i - (stripes - 1) / 2) * ((w * 0.94) / stripes)), BASE - 0.006, front + 0.03, { r: [0.42, 0, 0], noCast: true }));
    add(box(mm(w * 0.94), 0.014, 0.006, '#fffaf0', 0, BASE - 0.024, front + 0.062, FLAT));
    if (Q() < 0.55 && floors >= 2) {
      // A sign hung out over the pavement on an iron bracket.
      const side = Q() < 0.5 ? -1 : 1;
      const sx = side * (w / 2 - 0.02);
      add(P(bar([[0, 0, 0], [0, 0.012, 0.03], [0, 0, 0.056]], 0.003, { sides: 3 }), IRON, sx, BASE + 0.05, front, FLAT));
      add(box(0.006, 0.034, 0.034, s.awning, sx, BASE + 0.028, front + 0.04));
      add(cyl(0.011, 0.011, 0.008, 8, '#fffaf0', sx, BASE + 0.028, front + 0.04, { r: [0, 0, RIGHT], noCast: true }));
    }
  } else {
    const dx = mm(-w * 0.22);
    holes.push([dx, 0.006, 0.034, 0.048, 1]);
    add(box(0.04, 0.074, 0.002, s.shutters || '#8a5a3c', dx, 0.041, front - SKIN_T - 0.001, FLAT));
    add(box(0.004, 0.06, 0.004, '#3d2b35', dx, 0.036, front - SKIN_T + 0.001, FLAT));
    add(box(0.054, 0.008, 0.026, '#d9d0c4', dx, 0.004, front + 0.012, FLAT));
    if (w > 0.13) {
      holes.push([mm(w * 0.2), 0.034, 0.032, 0.036, 0]);
      add(box(0.038, 0.042, 0.002, WINDOW, w * 0.2, 0.052, front - SKIN_T - 0.001, FLAT));
      add(box(0.04, 0.005, 0.01, trim, w * 0.2, 0.031, front + 0.004, FLAT));
    }
  }
  add(P(pierced(w, BASE, SKIN_T, holes), foot, 0, 0, front - SKIN_T));
  add(box(w, BASE, SKIN_T + 0.004, foot, 0, BASE / 2, back + (SKIN_T + 0.004) / 2));

  // The floors above: one wall with every window cut through it, front and back.
  const panes = [];
  const rows = [];
  for (let f = 0; f < floors; f++) {
    const attic = f === floors - 1 && floors >= 3;
    const round = arched === 'all' || (arched === 'noble' && f === 0) || (arched === 'top' && attic);
    const wide = 0.026;
    const tall = f === 0 && floors >= 2 ? 0.048 : attic ? 0.032 : 0.04;
    const y0 = mm(f * FLOOR + (f === 0 ? 0.013 : 0.017));
    rows.push({ f, y0, tall, round, attic });
    for (let c = 0; c < cols; c++) panes.push([at(c), y0, wide, round ? mm(tall - wide / 2) : tall, round ? 1 : 0]);
  }
  const rise = street ? mm(Math.min(0.13, w * 0.62)) : 0;
  const crown = street ? gableCrown(w, upper, rise, Q() < 0.5) : null;
  if (street) panes.push([0, mm(upper + rise * 0.2), 0.03, 0, 2]);
  add(P(pierced(w, upper, SKIN_T, panes, crown), s.wall, 0, BASE, front - SKIN_T));
  add(P(pierced(w, upper, SKIN_T, panes.filter((p) => p[4] !== 2)), s.wall, 0, BASE, back + SKIN_T, { r: [0, Math.PI, 0] }));
  add(box(mm(w - 0.014), mm(upper - 0.014), 0.002, WINDOW, 0, BASE + upper / 2, front - SKIN_T - 0.001, FLAT));
  add(box(mm(w - 0.014), mm(upper - 0.014), 0.002, WINDOW, 0, BASE + upper / 2, back + SKIN_T + 0.001, FLAT));
  if (street) add(box(0.04, 0.04, 0.002, WINDOW, 0, BASE + upper + rise * 0.2 + 0.015, front - SKIN_T - 0.001, FLAT));
  add(box(mm(w + 0.008), 0.01, mm(d + 0.008), trim, 0, BASE, zc, FLAT));

  // What hangs on the windows: sills, shutters, flower boxes, and the iron of the balconies.
  const juliet = !s.balcony && Q() < 0.45;
  for (const { f, y0, tall } of rows) {
    const y = BASE + y0;
    for (let c = 0; c < cols; c++) {
      const x = at(c);
      add(box(0.034, 0.005, 0.01, trim, x, y - 0.003, front + 0.004, FLAT));
      if (s.shutters) for (const sx of [-1, 1]) add(box(0.009, tall, 0.005, s.shutters, x + sx * 0.018, y + tall / 2, front + 0.003, FLAT));
      if (s.flowers && f < 2) {
        add(box(0.04, 0.012, 0.016, '#3f9a52', x, y + 0.004, front + 0.011, FLAT));
        add(box(0.012, 0.012, 0.012, f ? '#ffd24d' : '#ff6f91', x - 0.009, y + 0.014, front + 0.013, FLAT));
        add(box(0.012, 0.012, 0.012, f ? '#ff6f91' : '#fffaf0', x + 0.009, y + 0.013, front + 0.012, FLAT));
      } else if (juliet && f === 0 && floors >= 2) {
        add(...railing(0.036, 0.02, IRON, { pitch: 0.009, bar: 0.003, x, y: y - 0.002, z: front + 0.008 }));
      }
    }
  }
  if (s.balcony && floors >= 3) {
    const y = mm(BASE + FLOOR + 0.006);
    add(box(mm(w * 0.94), 0.007, 0.03, tone(s.wall, -0.16), 0, y, front + 0.015));
    add(...railing(mm(w * 0.92), 0.024, IRON, { pitch: 0.011, bar: 0.003, y: y + 0.003, z: front + 0.028 }));
    for (const sx of [-1, 1]) add(box(0.003, 0.024, 0.026, IRON, sx * w * 0.46, y + 0.015, front + 0.015, FLAT));
  }

  let top = h;
  const stack = { x: w / 2 - 0.022, z: zc };
  const dark = tone(s.roofColor, -0.08);
  if (!street) {
    add(...cornice(w, d, h, trim, { steps: 2, out: 0.01, h: 0.006, z: zc }));
    add(...dentils(mm(w - 0.004), h - 0.005, front + 0.004, tone(s.wall, 0.04), { size: 0.007, pitch: 0.02 }));
    top = h + 0.012;
  }
  if (street) {
    // A steep roof behind the gable, its ridge running back from the street.
    const deep = mm(d - SKIN_T - 0.006);
    add(P(frustum(mm(w + 0.004), deep, 0.006, deep, mm(rise * 0.84)), s.roofColor, 0, top, back + deep / 2 + 0.001));
    add(box(0.034, mm(rise * 0.5 + 0.07), 0.034, BRICK, stack.x - 0.03, top + (rise * 0.5 + 0.07) / 2, zc - d * 0.2));
    for (const dz of [-0.008, 0.008]) add(cyl(0.007, 0.009, 0.028, 5, POT, stack.x - 0.03, top + rise * 0.5 + 0.084, zc - d * 0.2 + dz));
    stack.x -= 0.03;
    stack.z = zc - d * 0.2;
    stack.y = top + rise * 0.5 + 0.1;
    top += rise * 0.84;
  } else if (s.roof === 'gable') {
    add(P(frustum(mm(w + 0.012), mm(d + 0.03), mm(w + 0.012), 0.014, 0.095), s.roofColor, 0, top, zc));
    add(box(mm(w + 0.016), 0.008, 0.02, dark, 0, top + 0.095, zc, FLAT));
    add(box(0.036, 0.14, 0.036, BRICK, stack.x - 0.02, top + 0.07, zc - d * 0.2));
    add(box(0.044, 0.008, 0.044, tone(BRICK, -0.1), stack.x - 0.02, top + 0.142, zc - d * 0.2, FLAT));
    for (const dz of [-0.008, 0.008]) add(cyl(0.007, 0.009, 0.028, 5, POT, stack.x - 0.02, top + 0.158, zc - d * 0.2 + dz));
    stack.x -= 0.02;
    stack.z = zc - d * 0.2;
    stack.y = top + 0.174;
    top += 0.095;
  } else if (s.roof === 'flat') {
    add(box(w, 0.022, d, trim, 0, top + 0.011, zc));
    add(box(mm(w - 0.03), 0.004, mm(d - 0.03), tone(s.roofColor, 0.1), 0, top + 0.023, zc, FLAT));
    add(box(0.04, 0.07, 0.04, BRICK, stack.x - 0.01, top + 0.057, zc - d * 0.25));
    add(cyl(0.008, 0.01, 0.028, 5, POT, stack.x - 0.01, top + 0.106, zc - d * 0.25));
    stack.x -= 0.01;
    stack.z = zc - d * 0.25;
    stack.y = top + 0.12;
    top += 0.022;
  } else if (slim) {
    // A squeezed house wears a bell, with a walk round its top and a pennant.
    const bell = 0.12;
    add(P(squareDome(mm(w + 0.014), mm(d + 0.014), [[1, 0], [0.98, 0.03], [0.82, 0.07], [0.56, 0.098], [0.4, 0.112], [0.36, bell], [0, bell]]), s.roofColor, 0, top, zc));
    const tw = mm((w + 0.014) * 0.36);
    const td = mm((d + 0.014) * 0.36);
    for (const sz of [-1, 1]) add(...railing(tw, 0.016, IRON, { pitch: 0.012, bar: 0.003, y: top + bell, z: zc + sz * td / 2 }));
    add(cyl(0.003, 0.003, 0.1, 4, IRON, 0, top + bell + 0.05, zc, FLAT));
    add(P(G.sph(0.008, 6, 4), gold(), 0, top + bell + 0.102, zc, FLAT));
    add(P(G.cone(0.016, 0.04, 3), s.awning, 0.02, top + bell + 0.082, zc, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
    stack.x = 0;
    stack.y = top + bell + 0.02;
    top += bell;
  } else if (Q() < 0.3) {
    // A dome over the whole house, as on the grand corners: a round window in it, iron on its crown.
    const high = mm(0.13 + Q() * 0.03);
    add(P(squareDome(mm(w + 0.014), mm(d + 0.014), [[1, 0], [0.98, 0.04], [0.88, 0.078], [0.7, 0.108], [0.46, mm(high - 0.012)], [0.32, mm(high - 0.004)], [0.32, high], [0, high]]), s.roofColor, 0, top, zc));
    add(box(mm((w + 0.014) * 0.34), 0.006, mm((d + 0.014) * 0.34), dark, 0, top + high, zc, FLAT));
    add(cyl(0.022, 0.022, 0.03, 8, s.wall, 0, top + 0.05, front - 0.014, { r: [RIGHT - 0.5, 0, 0] }));
    add(cyl(0.014, 0.014, 0.004, 8, WINDOW, 0, top + 0.058, front - 0.001, { r: [RIGHT - 0.5, 0, 0], noCast: true }));
    for (const sx of [-1, 1]) add(cyl(0.003, 0.003, 0.03, 4, IRON, sx * w * 0.12, top + high + 0.015, zc, FLAT));
    add(box(mm(w * 0.26), 0.004, 0.004, IRON, 0, top + high + 0.022, zc, FLAT));
    add(cyl(0.003, 0.003, 0.05, 4, IRON, 0, top + high + 0.025, zc, FLAT));
    add(P(G.sph(0.007, 6, 4), gold(), 0, top + high + 0.052, zc, FLAT));
    const tall = mm(high + 0.03);
    add(box(0.034, tall, mm(Math.min(0.08, d - 0.1)), BRICK, stack.x, top + tall / 2, zc));
    for (const dz of [-0.018, 0.018]) add(cyl(0.007, 0.009, 0.028, 5, POT, stack.x, top + tall + 0.014, zc + dz));
    stack.y = top + tall + 0.03;
    top += high;
  } else {
    // The broken roof of Paris: a steep slope with dormers, a shallow one over it, zinc on the ridge.
    const low = 0.066;
    const high = 0.022;
    const w1 = mm(w - 0.028);
    const d1 = mm(d - 0.062);
    add(P(frustum(mm(w + 0.012), mm(d + 0.012), w1, d1, low), s.roofColor, 0, top, zc));
    add(P(frustum(w1, d1, mm(w - 0.09), mm(Math.max(0.03, d - 0.14)), high), dark, 0, top + low, zc));
    add(box(mm(w1 + 0.006), 0.005, mm(d1 + 0.006), tone(s.roofColor, 0.12), 0, top + low, zc, FLAT));
    const dormers = Math.min(3, cols);
    const round = Q() < 0.35;
    for (let c = 0; c < dormers; c++) {
      const x = mm((c - (dormers - 1) / 2) * (w / dormers));
      if (round) {
        add(cyl(0.02, 0.02, 0.04, 8, s.wall, x, top + 0.034, front - 0.026, { r: [RIGHT, 0, 0] }));
        add(cyl(0.013, 0.013, 0.004, 8, WINDOW, x, top + 0.034, front - 0.005, { r: [RIGHT, 0, 0], noCast: true }));
      } else {
        add(box(0.034, 0.04, 0.046, s.wall, x, top + 0.028, front - 0.028));
        add(box(0.02, 0.026, 0.004, WINDOW, x, top + 0.03, front - 0.004, FLAT));
        add(P(frustum(0.046, 0.054, 0.003, 0.054, 0.018), dark, x, top + 0.048, front - 0.028));
      }
    }
    // The tall party-wall stack with its row of pots, the signature of a Paris roof.
    const tall = mm(low + high + 0.05);
    add(box(0.034, tall, mm(Math.min(0.09, d - 0.1)), BRICK, stack.x, top + tall / 2, zc));
    add(box(0.04, 0.008, mm(Math.min(0.09, d - 0.1) + 0.008), tone(BRICK, -0.1), stack.x, top + tall, zc, FLAT));
    for (const dz of [-0.022, 0, 0.022]) add(cyl(0.007, 0.009, 0.028, 5, POT, stack.x, top + tall + 0.018, zc + dz));
    stack.y = top + tall + 0.034;
    top += low + high;
  }

  // Out of true: wider or narrower toward the roof, and leaning on a neighbour.
  const swell = (Q() - 0.36) * 0.2;
  const lean = (s.lean || 0) + (Q() - 0.5) * 0.04;
  warp(house, (p) => {
    const k = Math.max(0, p.y) / h;
    p.x = p.x * (1 + swell * k) - lean * p.y;
  });
  const grow = 1 + swell * Math.min(1.2, top / h);
  return {
    x: s.x - lean * top, w: mm(w * grow), d, zc, top, roof: street ? 'gable' : slim && s.roof === 'mansard' ? 'flat' : s.roof, front, h,
    stack: { x: s.x + stack.x * grow - lean * stack.y, y: stack.y, z: stack.z },
  };
}

function buildHousePlain(g, s) {
  const { w, d, floors, front } = s;
  const h = mm(BASE + floors * FLOOR);
  const zc = front - d / 2;
  const house = group(s.x, 0, 0);
  house.rotation.z = s.lean || 0;
  g.add(house);
  const add = (m) => house.add(m);

  add(box(w, BASE, d, s.shop || tone(s.wall, -0.08), 0, BASE / 2, zc));
  if (s.shop) {
    add(box(mm(w * 0.5), 0.048, 0.008, pane(), -w * 0.16, 0.046, front + 0.002, FLAT));
    add(box(0.03, 0.062, 0.008, '#3d2b35', w * 0.3, 0.031, front + 0.002, FLAT));
    add(box(mm(w * 0.94), 0.01, 0.07, s.awning, 0, BASE - 0.006, front + 0.03, { r: [0.42, 0, 0] }));
    add(box(mm(w * 0.94), 0.014, 0.006, '#fffaf0', 0, BASE - 0.024, front + 0.062, FLAT));
  } else {
    add(box(0.034, 0.066, 0.008, s.shutters || '#8a5a3c', -w * 0.22, 0.033, front + 0.002, FLAT));
    add(box(0.03, 0.036, 0.008, WINDOW, w * 0.2, 0.05, front + 0.002, FLAT));
    add(box(0.05, 0.012, 0.03, '#d9d0c4', -w * 0.22, 0.006, front + 0.015, FLAT));
  }
  add(box(w, mm(floors * FLOOR), d, s.wall, 0, mm(BASE + (floors * FLOOR) / 2), zc));
  add(box(mm(w + 0.008), 0.01, mm(d + 0.008), s.trim, 0, BASE, zc, FLAT));

  const cols = Math.max(1, Math.min(4, Math.round(w / 0.078)));
  for (let f = 0; f < floors; f++) {
    const y = mm(BASE + f * FLOOR + 0.042);
    for (let c = 0; c < cols; c++) {
      const x = mm((c - (cols - 1) / 2) * (w / cols));
      add(box(0.026, 0.04, 0.008, WINDOW, x, y, front + 0.001, FLAT));
      add(box(0.026, 0.04, 0.008, WINDOW, x, y, front - d - 0.001, FLAT));
      if (s.shutters) for (const sx of [-1, 1]) add(box(0.008, 0.042, 0.006, s.shutters, x + sx * 0.018, y, front + 0.004, FLAT));
      if (s.flowers && f < 2) {
        add(box(0.04, 0.012, 0.016, '#3f9a52', x, y - 0.026, front + 0.009, FLAT));
        add(box(0.012, 0.012, 0.012, f ? '#ffd24d' : '#ff6f91', x - 0.009, y - 0.016, front + 0.011, FLAT));
        add(box(0.012, 0.012, 0.012, f ? '#ff6f91' : '#fffaf0', x + 0.009, y - 0.017, front + 0.01, FLAT));
      }
    }
  }
  if (s.balcony && floors >= 3) {
    const y = mm(BASE + FLOOR + 0.008);
    add(box(mm(w * 0.9), 0.006, 0.026, IRON, 0, y, front + 0.013));
    add(box(mm(w * 0.9), 0.02, 0.004, IRON, 0, y + 0.012, front + 0.026, FLAT));
  }
  add(box(mm(w + 0.014), 0.012, mm(d + 0.014), s.trim, 0, h + 0.006, zc));

  let top = h + 0.012;
  const stack = { x: w / 2 - 0.022, z: zc };
  if (s.roof === 'gable') {
    add(P(frustum(mm(w + 0.012), mm(d + 0.03), mm(w + 0.012), 0.014, 0.095), s.roofColor, 0, top, zc));
    add(box(0.036, 0.14, 0.036, BRICK, stack.x - 0.02, top + 0.07, zc - d * 0.2));
    for (const dz of [-0.008, 0.008]) add(cyl(0.007, 0.009, 0.028, 5, POT, stack.x - 0.02, top + 0.154, zc - d * 0.2 + dz));
    stack.x -= 0.02;
    stack.z = zc - d * 0.2;
    stack.y = top + 0.17;
    top += 0.095;
  } else if (s.roof === 'flat') {
    add(box(w, 0.022, d, s.trim, 0, top + 0.011, zc));
    add(box(mm(w - 0.03), 0.004, mm(d - 0.03), tone(s.roofColor, 0.1), 0, top + 0.023, zc, FLAT));
    add(box(0.04, 0.07, 0.04, BRICK, stack.x - 0.01, top + 0.057, zc - d * 0.25));
    add(cyl(0.008, 0.01, 0.028, 5, POT, stack.x - 0.01, top + 0.106, zc - d * 0.25));
    stack.x -= 0.01;
    stack.z = zc - d * 0.25;
    stack.y = top + 0.12;
    top += 0.022;
  } else {
    const rise = 0.078;
    add(P(frustum(mm(w + 0.012), mm(d + 0.012), mm(w - 0.036), mm(d - 0.08), rise), s.roofColor, 0, top, zc));
    add(box(mm(w - 0.036), 0.008, mm(d - 0.08), tone(s.roofColor, -0.08), 0, top + rise + 0.004, zc, FLAT));
    const dormers = Math.min(2, cols);
    for (let c = 0; c < dormers; c++) {
      const x = mm((c - (dormers - 1) / 2) * (w / dormers));
      add(box(0.032, 0.038, 0.034, s.wall, x, top + 0.03, front - 0.026));
      add(box(0.018, 0.022, 0.006, WINDOW, x, top + 0.03, front - 0.007, FLAT));
      add(box(0.04, 0.006, 0.04, tone(s.roofColor, -0.08), x, top + 0.052, front - 0.026, FLAT));
    }
    // The tall party-wall stack with its row of pots, the signature of a Paris roof.
    add(box(0.034, mm(rise + 0.05), mm(Math.min(0.09, d - 0.1)), BRICK, stack.x, top + (rise + 0.05) / 2, zc));
    for (const dz of [-0.022, 0, 0.022]) add(cyl(0.007, 0.009, 0.028, 5, POT, stack.x, top + rise + 0.064, zc + dz));
    stack.y = top + rise + 0.08;
    top += rise + 0.008;
  }
  return { x: s.x, w, d, zc, top, stack: { x: s.x + stack.x, y: stack.y, z: stack.z }, roof: s.roof, front, h };
}

/** A cat, nose toward +X; the tail is its own part so that it can swish. */
function cat(colour) {
  const g = live(group());
  const body = fuse(`cat|${colour}`, () => [
    box(0.062, 0.03, 0.028, colour, 0, 0.033, 0),
    box(0.03, 0.028, 0.03, colour, 0.04, 0.05, 0),
    P(G.cone(0.008, 0.016, 3), colour, 0.044, 0.072, 0.009),
    P(G.cone(0.008, 0.016, 3), colour, 0.044, 0.072, -0.009),
    box(0.008, 0.02, 0.008, colour, 0.02, 0.01, 0.009),
    box(0.008, 0.02, 0.008, colour, 0.02, 0.01, -0.009),
    box(0.008, 0.02, 0.008, colour, -0.022, 0.01, 0.009),
    box(0.008, 0.02, 0.008, colour, -0.022, 0.01, -0.009),
    box(0.012, 0.012, 0.031, '#fffaf0', 0.05, 0.043, 0),
  ]);
  const tail = group(-0.03, 0.04, 0);
  tail.add(box(0.008, 0.05, 0.008, colour, 0, 0.025, 0));
  g.add(body, tail);
  g.userData.tail = tail;
  return ghost(g);
}

/**
 * A terrace of `n` houses along local X, `length` long, fronts to +Z. `seed` deals the houses;
 * `palette` is 'paris' (pale stone and zinc) or 'canal' (painted fronts); `shops` puts a shop in
 * every ground floor (otherwise in about half). `quirks`, any of:
 *   cat, smoke, laundry, flowers, garden, flags, antenna   something on or about the roofs
 *   lean      one house leans on its neighbour
 *   narrow    one house is squeezed thin, and is the tallest
 *   awnings   every house keeps a shop
 */
export function houseRow({ n = 4, length = 1.2, seed = 1, palette = 'paris', quirks = [], shops = false } = {}) {
  const R = rng(seed);
  const pick = (list) => list[Math.floor(R() * list.length)];
  const has = (name) => quirks.includes(name);
  const g = group();
  const count = Math.max(1, Math.round(n));

  const narrow = has('narrow') && count >= 3 ? 1 + Math.floor(R() * (count - 2)) : -1;
  const weights = Array.from({ length: count }, (_, i) => (i === narrow ? 0.45 : 0.8 + R() * 0.7));
  const sum = weights.reduce((a, b) => a + b, 0);
  const floors = [];
  for (let i = 0; i < count; i++) {
    let f = 2 + Math.floor(R() * 4);
    if (i && f === floors[i - 1]) f = f >= 5 ? 2 : f + 1 + Math.floor(R() * 2);
    floors.push(Math.min(5, f));
  }
  if (narrow >= 0) floors[narrow] = Math.max(floors[narrow - 1], floors[narrow + 1]) + 1;
  const leaning = has('lean') && count >= 2 ? Math.floor(R() * count) : -1;
  const lowest = floors.indexOf(Math.min(...floors));
  const gardenAt = has('garden') ? lowest : -1;
  const walls = WALLS[palette] || WALLS.paris;
  const allShops = shops || has('awnings');
  const flowered = has('flowers') ? Math.floor(R() * count) : -1;

  const houses = [];
  let x = -length / 2;
  let lastWall = '';
  for (let i = 0; i < count; i++) {
    const w = mm((length * weights[i]) / sum);
    let wall = pick(walls);
    if (wall === lastWall) wall = walls[(walls.indexOf(wall) + 1) % walls.length];
    lastWall = wall;
    const roll = R();
    const roof = i === gardenAt ? 'flat' : i === narrow ? 'mansard' : roll < 0.55 ? 'mansard' : roll < 0.8 ? 'gable' : 'flat';
    const shop = allShops || R() < 0.5;
    houses.push(buildHouse(g, {
      x: x + w / 2, w, d: mm(0.16 + Math.floor(R() * 3) * 0.02), floors: floors[i], front: 0.1,
      wall, trim: tone(wall, -0.1), roof,
      roofColor: roof === 'gable' ? pick(TILE) : pick(ZINC),
      shop: shop ? pick(SHOP) : null, awning: pick(AWNING),
      shutters: R() < 0.3 || i === flowered ? pick(SHUTTER) : null,
      flowers: i === flowered, balcony: R() < 0.4,
      lean: i === leaning ? (R() < 0.5 ? -1 : 1) * 0.085 : (R() - 0.5) * 0.024,
      id: seed * 100 + i, gableFront: palette === 'canal',
    }));
    x += w;
  }

  const ticks = [];
  const byHeight = houses.map((_, i) => i).sort((a, b) => houses[b].top - houses[a].top);

  if (has('garden')) {
    const hs = houses[gardenAt];
    const roofY = hs.top;
    g.add(box(mm(hs.w * 0.7), 0.02, 0.03, '#3f9a52', hs.x, roofY + 0.012, hs.front - 0.025));
    g.add(box(0.03, 0.02, mm(hs.d * 0.5), '#3f9a52', hs.x - hs.w / 2 + 0.025, roofY + 0.012, hs.zc));
    g.add(cyl(0.018, 0.014, 0.022, 6, '#cf7d5d', hs.x - hs.w * 0.2, roofY + 0.011, hs.zc - hs.d * 0.2));
    g.add(P(G.ico(0.034, 1), '#33c653', hs.x - hs.w * 0.2, roofY + 0.05, hs.zc - hs.d * 0.2));
    g.add(cyl(0.003, 0.003, 0.08, 4, IRON, hs.x + hs.w * 0.14, roofY + 0.04, hs.zc, FLAT));
    g.add(P(G.cone(0.05, 0.03, 8), '#e4483c', hs.x + hs.w * 0.14, roofY + 0.09, hs.zc));
    g.add(P(G.cone(0.052, 0.008, 8), '#fffaf0', hs.x + hs.w * 0.14, roofY + 0.076, hs.zc, FLAT));
  }

  if (has('antenna')) {
    const hs = houses[byHeight[0]];
    g.add(box(0.004, 0.1, 0.004, IRON, hs.x - hs.w * 0.2, hs.top + 0.05, hs.zc, FLAT));
    for (const [y, l] of [[0.07, 0.05], [0.085, 0.036], [0.1, 0.024]]) g.add(box(l, 0.004, 0.004, IRON, hs.x - hs.w * 0.2, hs.top + y, hs.zc, FLAT));
    const tank = houses[byHeight[Math.min(1, count - 1)]];
    for (const [dx, dz] of [[-0.016, -0.016], [0.016, -0.016], [-0.016, 0.016], [0.016, 0.016]]) g.add(box(0.005, 0.03, 0.005, IRON, tank.x + dx, tank.top + 0.015, tank.zc + dz, FLAT));
    g.add(cyl(0.028, 0.028, 0.045, 8, '#b98045', tank.x, tank.top + 0.052, tank.zc));
    g.add(P(G.cone(0.032, 0.022, 8), '#8e5632', tank.x, tank.top + 0.086, tank.zc));
  }

  if (has('flags')) {
    const hs = houses[byHeight[0]];
    const y = BASE + FLOOR * 1.4;
    g.add(box(0.005, 0.12, 0.005, IRON, hs.x, y + 0.04, hs.front + 0.03, { r: [0.6, 0, 0], noCast: true }));
    const flag = live(group(hs.x, y + 0.085, hs.front + 0.064));
    ['#3a6fd4', '#fffaf0', '#e4483c'].forEach((c, i) => flag.add(box(0.022, 0.05, 0.005, c, 0.011 + i * 0.022, -0.02, 0, FLAT)));
    g.add(flag);
    ticks.push((env, ph) => {
      flag.rotation.y = Math.sin(env.t * 2.6 + ph) * 0.4;
    });
  }

  if (has('laundry') && count >= 2) {
    // A line over the lower of two neighbours, from the taller one's wall to a pole.
    let at = 0;
    let best = 0;
    for (let i = 0; i < count - 1; i++) {
      const gap = Math.abs(houses[i].top - houses[i + 1].top);
      if (gap > best) {
        best = gap;
        at = i;
      }
    }
    const low = houses[at].top < houses[at + 1].top ? houses[at] : houses[at + 1];
    const side = low === houses[at] ? 1 : -1; // the taller neighbour is on this side
    const x0 = low.x + side * (low.w / 2);
    const x1 = low.x - side * (low.w / 2 - 0.012);
    const y = low.top + 0.085;
    const z = low.zc;
    g.add(box(0.007, 0.09, 0.007, IRON, x1, low.top + 0.045, z, FLAT));
    g.add(box(mm(Math.abs(x1 - x0)), 0.004, 0.004, '#fffaf0', (x0 + x1) / 2, y, z, FLAT));
    const tints = ['#fffaf0', '#e4483c', '#3a6fd4', '#ffcb47', '#ff9fc0'];
    const hung = Math.max(2, Math.min(4, Math.floor(Math.abs(x1 - x0) / 0.04)));
    const cloths = [];
    for (let i = 0; i < hung; i++) {
      const c = live(group(x0 + ((x1 - x0) * (i + 0.6)) / (hung + 0.2), y, z));
      c.add(box(0.03, i % 2 ? 0.036 : 0.05, 0.004, tints[i % tints.length], 0, i % 2 ? -0.02 : -0.027, 0, FLAT));
      g.add(c);
      cloths.push(c);
    }
    ticks.push((env, ph) => {
      cloths.forEach((c, i) => {
        c.rotation.x = Math.sin(env.t * 2.3 + ph + i * 0.9) * 0.3;
      });
    });
  }

  if (has('smoke')) {
    const hs = houses[byHeight[Math.min(count - 1, 1)]];
    const puffs = [0, 1, 2].map(() => {
      const p = ghost(live(P(G.sph(0.022, 7, 5), puff(), 0, 0, 0, FLAT)));
      g.add(p);
      return p;
    });
    ticks.push((env, ph) => {
      puffs.forEach((p, i) => {
        const k = (env.t * 0.42 + i / 3 + ph) % 1;
        const fade = 1 - smooth((k - 0.7) / 0.3);
        p.position.set(hs.stack.x + Math.sin(k * 4 + i) * 0.012 + k * 0.05, hs.stack.y + k * 0.24, hs.stack.z);
        p.scale.setScalar((0.5 + k * 1.3) * fade + 0.001);
      });
    });
  }

  if (has('cat') && count >= 2) {
    // It keeps to two neighbouring roofs and changes between them every few seconds.
    const a = houses[byHeight[0]];
    const ai = houses.indexOf(a);
    const b = houses[ai + 1 < count ? ai + 1 : ai - 1];
    const puss = cat(R() < 0.5 ? '#3d2b35' : '#f2823a');
    puss.scale.setScalar(1.25);
    g.add(puss);
    const seat = (hs) => new THREE.Vector3(hs.x - 0.01, hs.top, hs.zc + (hs.roof === 'gable' ? 0 : 0.02));
    const pa = seat(a);
    const pb = seat(b);
    ticks.push((env, ph) => {
      const s = (env.t + ph * 1.5) % 9;
      const u = s < 3.8 ? 0 : s < 4.5 ? (s - 3.8) / 0.7 : s < 8.3 ? 1 : 1 - (s - 8.3) / 0.7;
      const k = smooth(u);
      puss.position.lerpVectors(pa, pb, k);
      puss.position.y += Math.sin(u * Math.PI) * 0.1;
      const since = sinceOf(env);
      if (since >= 0 && since < 5) puss.position.y += Math.abs(Math.sin(env.t * 9)) * 0.03 * (1 - since / 5);
      const toB = s >= 3.8 && s < 8.3;
      puss.rotation.y = (pb.x > pa.x) === toB ? 0 : Math.PI;
      puss.userData.tail.rotation.z = 0.5 + Math.sin(env.t * 4 + ph) * 0.45;
    });
  }

  // Whoever lives here comes out onto the roofs when the face is finished.
  const fans = byHeight.slice(0, Math.min(2, count)).map((i, k) => {
    const hs = houses[i];
    const p = ghost(person(['#e4483c', '#3a6fd4', '#ffcb47'][(seed + k) % 3], { head: SKIN[(seed + k) % 3] }));
    p.scale.setScalar(0.8);
    p.position.set(hs.x + (k ? 0.03 : -0.03), hs.top, hs.zc - 0.01);
    p.visible = false;
    g.add(p);
    return { p, y: hs.top };
  });
  ticks.push((env, ph) => {
    const s = sinceOf(env);
    const level = s < 0 ? 0 : Math.max(1 - smooth((s - 6) / 3), 0.5 * hump(s % 8, 0, 2));
    fans.forEach(({ p, y }, k) => {
      p.visible = s >= 0.2 + k * 0.3;
      const rise = smooth((s - 0.2 - k * 0.3) / 0.35);
      p.position.y = y - 0.13 * (1 - rise) + level * 0.05 * Math.abs(Math.sin(env.t * 8 + k * 1.9 + ph));
    });
  });

  g.userData.tick = (env, ph) => {
    for (const tick of ticks) tick(env, ph);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** One house on its own: `w` wide, `floors` high, in `color`, with a `roof` and, if wanted, a `lean`. */
export function house({ w = 0.2, d = 0.18, floors = 3, color = '#fff1d6', roof = 'mansard', seed = 1, lean = 0, shop = false } = {}) {
  const R = rng(seed);
  const g = group();
  const hs = buildHouse(g, {
    x: 0, w, d, floors, front: d / 2, wall: color, trim: tone(color, -0.1), roof,
    roofColor: roof === 'gable' ? TILE[Math.floor(R() * TILE.length)] : ZINC[Math.floor(R() * ZINC.length)],
    shop: shop ? SHOP[Math.floor(R() * SHOP.length)] : null, awning: AWNING[Math.floor(R() * AWNING.length)],
    shutters: SHUTTER[Math.floor(R() * SHUTTER.length)], flowers: true, balcony: false, lean,
  });
  const puffs = [0, 1].map(() => {
    const p = ghost(live(P(G.sph(0.02, 7, 5), puff(), 0, 0, 0, FLAT)));
    g.add(p);
    return p;
  });
  g.userData.tick = (env, ph) => {
    puffs.forEach((p, i) => {
      const k = (env.t * 0.4 + i / 2 + ph) % 1;
      p.position.set(hs.stack.x + k * 0.04 + lean * 0.3, hs.stack.y + k * 0.2, hs.stack.z);
      p.scale.setScalar((0.5 + k * 1.2) * (1 - smooth((k - 0.7) / 0.3)) + 0.001);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** The café on the corner: awnings on both street fronts, a turret on the corner that looks at +X +Z. */
export function cornerCafe() {
  const g = group();
  const wall = '#fff1d6';
  const w = 0.32;
  const h = BASE + 3 * FLOOR;
  g.add(box(w, BASE, w, '#b03a48', 0, BASE / 2, 0));
  g.add(box(w, 3 * FLOOR, w, wall, 0, BASE + (3 * FLOOR) / 2, 0));
  g.add(box(w + 0.008, 0.01, w + 0.008, tone(wall, -0.1), 0, BASE, 0, FLAT));
  g.add(box(w + 0.014, 0.012, w + 0.014, tone(wall, -0.1), 0, h + 0.006, 0));
  g.add(P(frustum(w + 0.012, w + 0.012, w - 0.07, w - 0.07, 0.08), ZINC[1], 0, h + 0.012, 0));
  g.add(box(w - 0.07, 0.008, w - 0.07, tone(ZINC[1], -0.08), 0, h + 0.096, 0, FLAT));
  for (const side of [0, 1]) {
    // side 0: the +Z front; side 1: the +X front
    const turn = side ? RIGHT : 0;
    const face = group();
    face.rotation.y = turn;
    face.add(box(w * 0.94, 0.012, 0.09, '#e4483c', 0, BASE - 0.008, w / 2 + 0.038, { r: [0.42, 0, 0] }));
    for (const sx of [-0.105, -0.035, 0.035, 0.105]) face.add(box(0.03, 0.013, 0.092, '#fffaf0', sx, BASE - 0.0075, w / 2 + 0.038, { r: [0.42, 0, 0], noCast: true }));
    face.add(box(w * 0.6, 0.05, 0.008, pane(), -0.02, 0.046, w / 2 + 0.002, FLAT));
    face.add(box(w * 0.5, 0.022, 0.008, gold(), 0, BASE + 0.022, w / 2 + 0.003, FLAT));
    for (let f = 0; f < 3; f++) {
      for (const x of [-0.09, 0, 0.09]) {
        if (f === 0 && x === 0) continue;
        face.add(box(0.03, 0.042, 0.008, WINDOW, x, BASE + f * FLOOR + 0.045, w / 2 + 0.001, FLAT));
      }
    }
    face.add(box(w * 0.9, 0.006, 0.026, IRON, 0, BASE + FLOOR + 0.008, w / 2 + 0.013));
    for (const x of [-0.09, 0.09]) face.add(box(0.034, 0.014, 0.016, '#ff6f91', x, BASE + FLOOR + 0.018, w / 2 + 0.014, FLAT));
    g.add(face);
  }
  // the corner turret, with its slate cap and a gilt ball
  const c = w / 2 - 0.01;
  g.add(cyl(0.062, 0.062, h + 0.05, 10, wall, c, (h + 0.05) / 2, c));
  for (let f = 0; f < 3; f++) g.add(box(0.03, 0.04, 0.03, WINDOW, c + 0.036, BASE + f * FLOOR + 0.045, c + 0.036, { r: [0, Math.PI / 4, 0], noCast: true }));
  g.add(cyl(0.07, 0.07, 0.012, 10, tone(wall, -0.1), c, h + 0.056, c));
  g.add(P(G.cone(0.072, 0.15, 10), ZINC[1], c, h + 0.137, c));
  g.add(P(G.sph(0.014, 6, 4), gold(), c, h + 0.22, c, FLAT));
  g.add(box(0.036, 0.11, 0.07, BRICK, -w / 2 + 0.03, h + 0.065, -0.04));
  for (const dz of [-0.02, 0, 0.02]) g.add(cyl(0.007, 0.009, 0.028, 5, POT, -w / 2 + 0.03, h + 0.134, -0.04 + dz));
  return g;
}

// ---------------------------------------------------------------- things that stand among the houses

/** A big wheel, turning; its cars hang level all the way round. Faces +Z. */
export function ferrisWheel({ r = 0.4 } = {}) {
  const g = group();
  const hub = r + 0.12;
  const white = '#fffaf0';
  g.add(box(0.5, 0.03, 0.26, '#d9d0e4', 0, 0.015, 0));
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const len = Math.hypot(0.2, hub);
      g.add(box(0.022, len, 0.022, white, sx * 0.1, hub / 2 + 0.015, sz * 0.085, { r: [0, 0, sx * Math.atan2(0.2, hub)] }));
    }
  }
  g.add(cyl(0.03, 0.03, 0.2, 8, gold(), 0, hub, 0, { r: [RIGHT, 0, 0] }));
  const wheel = live(group(0, hub, 0));
  for (const sz of [-1, 1]) {
    wheel.add(P(G.tor(r, 0.011, 4, 28), white, 0, 0, sz * 0.04, FLAT));
    wheel.add(P(G.tor(r * 0.5, 0.008, 4, 20), '#ff8fb0', 0, 0, sz * 0.04, FLAT));
    for (let i = 0; i < 4; i++) wheel.add(box(r * 2, 0.008, 0.008, white, 0, 0, sz * 0.04, { r: [0, 0, (i * Math.PI) / 4], noCast: true }));
  }
  const tints = ['#e4483c', '#ffcb47', '#3a6fd4', '#fffaf0', '#ff8fb0', '#2fb8a8', '#ff9a3c', '#8f5bd6'];
  const cars = tints.map((tint, i) => {
    const a = (i / tints.length) * TAU;
    const car = group(Math.cos(a) * r, Math.sin(a) * r, 0);
    car.add(box(0.066, 0.046, 0.06, tint, 0, -0.04, 0));
    car.add(box(0.07, 0.01, 0.064, white, 0, -0.012, 0, FLAT));
    car.add(box(0.05, 0.018, 0.062, '#cfeaf5', 0, -0.03, 0, FLAT));
    wheel.add(car);
    return car;
  });
  g.add(wheel);
  g.userData.tick = (env, ph) => {
    const a = env.t * (0.22 + (env.party || 0) * 0.5) + ph;
    wheel.rotation.z = a;
    for (const car of cars) car.rotation.z = -a;
  };
  return g;
}

/** The opera house: an arcade and a loggia of columns, a green copper dome, gilt figures on the corners. Front to +Z. */
export function operaHouse() {
  const g = group();
  const stone = '#f8ead0';
  const shade = '#e9d6b0';
  const copper = '#6fbfa6';
  g.add(box(0.96, 0.05, 0.6, shade, 0, 0.025, 0));
  g.add(box(0.86, 0.3, 0.46, stone, 0, 0.2, -0.02));
  g.add(P(archWall(0.86, 0.05, 0.19, 0.03, [-0.32, -0.16, 0, 0.16, 0.32].map((x) => [x, 0.05, 0.1])), shade, 0, 0, 0.225));
  for (const x of [-0.32, -0.16, 0, 0.16, 0.32]) g.add(box(0.07, 0.09, 0.008, '#3d2b35', x, 0.095, 0.214, FLAT));
  g.add(box(0.9, 0.014, 0.08, shade, 0, 0.197, 0.235));
  for (let i = 0; i < 6; i++) {
    const x = -0.36 + i * 0.144;
    for (const dx of [-0.014, 0.014]) g.add(cyl(0.009, 0.011, 0.12, 6, '#fffaf0', x + dx, 0.264, 0.258));
  }
  for (const x of [-0.288, -0.144, 0, 0.144, 0.288]) g.add(box(0.06, 0.08, 0.008, WINDOW, x, 0.26, 0.212, FLAT));
  g.add(box(0.92, 0.03, 0.56, shade, 0, 0.339, 0));
  g.add(box(0.86, 0.06, 0.46, stone, 0, 0.384, -0.02));
  for (const x of [-0.3, -0.1, 0.1, 0.3]) g.add(cyl(0.02, 0.02, 0.008, 8, gold(), x, 0.384, 0.212, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.9, 0.016, 0.5, shade, 0, 0.422, -0.02));
  // gilt groups on the two front corners
  for (const sx of [-1, 1]) {
    g.add(box(0.07, 0.03, 0.07, shade, sx * 0.39, 0.445, 0.17));
    g.add(P(G.cone(0.026, 0.09, 5), gold(), sx * 0.39, 0.505, 0.17));
    for (const wing of [-1, 1]) g.add(box(0.05, 0.012, 0.016, gold(), sx * 0.39 + wing * 0.03, 0.525, 0.17, { r: [0, 0, wing * 0.7], noCast: true }));
  }
  // the dome over the hall
  g.add(cyl(0.2, 0.21, 0.06, 14, stone, 0, 0.46, -0.02));
  g.add(P(G.dome(0.2, 14, 5), copper, 0, 0.49, -0.02, { s: [1, 0.62, 1] }));
  g.add(cyl(0.03, 0.04, 0.05, 8, stone, 0, 0.63, -0.02));
  g.add(P(G.sph(0.022, 6, 4), gold(), 0, 0.67, -0.02, FLAT));
  // the stage house behind, with its gable and the god with the lyre on top
  g.add(box(0.56, 0.24, 0.16, stone, 0, 0.55, -0.2));
  g.add(P(frustum(0.6, 0.2, 0.02, 0.2, 0.1), copper, 0, 0.67, -0.2));
  g.add(P(G.cone(0.03, 0.1, 5), gold(), 0, 0.82, -0.2));
  g.add(P(G.tor(0.03, 0.007, 4, 8, Math.PI), gold(), 0, 0.875, -0.2, { r: [0, 0, Math.PI], noCast: true }));
  // the two round pavilions at the sides
  for (const sx of [-1, 1]) {
    g.add(cyl(0.09, 0.09, 0.26, 10, stone, sx * 0.47, 0.18, -0.06));
    g.add(cyl(0.1, 0.1, 0.02, 10, shade, sx * 0.47, 0.32, -0.06));
    g.add(P(G.dome(0.09, 10, 4), copper, sx * 0.47, 0.33, -0.06, { s: [1, 0.8, 1] }));
  }
  return g;
}

/**
 * A giraffe, nose toward +X: the one that walked to Paris. Its neck sways; when the face is
 * finished it stretches up and nods. With `eats` there is something leafy a neck's length in
 * front of it, a little above its back: then it reaches down for that instead, pulls a frond
 * off, and chews it with its head in the air, every thirteen seconds.
 */
export function giraffe({ eats = false } = {}) {
  const g = group();
  const coat = '#f5c84b';
  const spot = '#b0692f';
  const body = fuse('giraffe|body', () => {
    const parts = [box(0.2, 0.1, 0.085, coat, 0, 0.29, 0), box(0.012, 0.09, 0.012, spot, -0.105, 0.26, 0)];
    for (const [x, z] of [[0.075, 0.03], [0.075, -0.03], [-0.075, 0.03], [-0.075, -0.03]]) {
      parts.push(box(0.026, 0.25, 0.026, coat, x, 0.125, z), box(0.03, 0.03, 0.03, spot, x, 0.015, z));
    }
    for (const [x, y, z] of [[0.04, 0.31, 0.044], [-0.05, 0.28, 0.044], [0.0, 0.26, 0.044], [0.05, 0.3, -0.044], [-0.03, 0.31, -0.044], [-0.07, 0.27, -0.044]]) {
      parts.push(box(0.034, 0.03, 0.004, spot, x, y, z));
    }
    return parts;
  });
  const neck = fuse('giraffe|neck', () => {
    const parts = [box(0.044, 0.34, 0.044, coat, 0, 0.17, 0), box(0.1, 0.05, 0.048, coat, 0.04, 0.35, 0), box(0.03, 0.03, 0.05, '#fffaf0', 0.08, 0.342, 0)];
    for (const z of [-0.014, 0.014]) parts.push(cyl(0.005, 0.005, 0.03, 4, spot, 0.005, 0.39, z), box(0.01, 0.02, 0.006, coat, -0.012, 0.37, z * 2.2));
    for (const [y, z] of [[0.06, 0.023], [0.15, -0.023], [0.24, 0.023], [0.11, -0.023], [0.2, 0.023]]) parts.push(box(0.03, 0.03, 0.004, spot, 0, y, z));
    parts.push(box(0.008, 0.26, 0.012, spot, -0.024, 0.2, 0));
    return parts;
  });
  neck.position.set(0.085, 0.31, 0);
  const frond = live(group(0.1, 0.33, 0));
  frond.add(box(0.11, 0.008, 0.036, '#33c653', 0.03, 0, 0, { r: [0, 0, -0.5], noCast: true }));
  frond.add(box(0.09, 0.008, 0.03, '#1c9c48', 0.02, -0.012, 0.012, { r: [0, 0.6, -0.95], noCast: true }));
  frond.visible = false;
  if (eats) neck.add(frond);
  g.add(body, neck);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const sway = Math.sin(env.t * 0.9 + ph) * 0.08;
    if (!eats) {
      const glad = s < 0 ? 0 : Math.max(1 - smooth((s - 5) / 2), 0.5 * hump(s % 9, 0, 2.4));
      neck.rotation.z = -0.5 + sway + glad * (0.38 + Math.sin(env.t * 7) * 0.1);
      return;
    }
    // Down to the leaves, a tug or two, up again with a frond, and a long chew.
    const c = s < 1 ? -1 : (s - 1) % 13;
    const down = c < 0 ? 0 : smooth(c / 1.5) * (1 - smooth((c - 3.2) / 1.1));
    const tug = c >= 1.5 && c < 3.2 ? Math.sin(c * 15) * 0.035 : 0;
    const chew = c < 0 ? 0 : smooth((c - 3.6) / 0.9) * (1 - smooth((c - 8) / 1));
    neck.rotation.z = -0.5 + sway * (1 - down) - 0.52 * down + tug + chew * (0.16 + Math.sin(c * 11) * 0.03);
    frond.visible = c >= 3 && c < 8.6;
    if (frond.visible) frond.scale.setScalar(Math.max(0.05, 1 - smooth((c - 4.5) / 4)));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** The statue in the middle of the Place de la République: a bronze figure on a stone drum, a lion at her feet. */
export function marianne() {
  const g = group();
  const stone = '#f3e6cc';
  const shade = '#e2d1b1';
  const bronze = '#4fa58c';
  g.add(cyl(0.24, 0.27, 0.05, 14, shade, 0, 0.025, 0));
  g.add(cyl(0.17, 0.19, 0.1, 12, stone, 0, 0.1, 0));
  g.add(cyl(0.11, 0.13, 0.26, 10, stone, 0, 0.28, 0));
  g.add(cyl(0.14, 0.14, 0.02, 10, shade, 0, 0.42, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    g.add(box(0.05, 0.09, 0.05, stone, Math.sin(a) * 0.15, 0.195, Math.cos(a) * 0.15, { r: [0, a, 0] }));
  }
  g.add(cyl(0.035, 0.06, 0.24, 7, bronze, 0, 0.55, 0));
  g.add(P(G.sph(0.034, 7, 5), bronze, 0, 0.7, 0));
  g.add(P(G.cone(0.024, 0.04, 5), bronze, 0, 0.74, -0.006));
  g.add(box(0.022, 0.16, 0.022, bronze, 0.05, 0.69, 0, { r: [0, 0, -0.35] }));
  g.add(P(G.sph(0.016, 6, 4), gold(), 0.08, 0.775, 0, FLAT));
  g.add(box(0.05, 0.08, 0.014, bronze, -0.05, 0.56, 0.02, { r: [0.1, 0.3, 0.1] }));
  g.add(box(0.11, 0.05, 0.05, bronze, 0, 0.075, 0.2));
  g.add(box(0.045, 0.05, 0.05, bronze, 0.06, 0.11, 0.2));
  return g;
}

/** A bed of tulips, `w` by `d`, in one `color`: stone edging, dark earth, and the flowers in rows. */
export function flowerBed({ w = 0.5, d = 0.15, color = '#ff7fb0' } = {}) {
  const g = group();
  g.add(box(mm(w + 0.03), 0.016, mm(d + 0.03), '#f6ecd9', 0, 0.008, 0, FLAT));
  g.add(box(w, 0.02, d, '#8a5a3c', 0, 0.012, 0, FLAT));
  const cols = Math.max(2, Math.round(w / 0.055));
  const rows = Math.max(1, Math.round(d / 0.05));
  const pale = tone(color, 0.12);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = mm((c - (cols - 1) / 2) * (w / cols) + (r % 2 ? 0.012 : -0.012));
      const z = mm((r - (rows - 1) / 2) * (d / rows));
      const tall = (c + r) % 3 === 0 ? 0.012 : 0;
      g.add(box(0.006, mm(0.03 + tall), 0.006, '#2f9a48', x, mm(0.022 + (0.03 + tall) / 2), z, FLAT));
      g.add(P(G.ico(0.017, 0), (c + r) % 2 ? color : pale, x, mm(0.06 + tall), z, FLAT));
    }
  }
  return g;
}

/**
 * A glasshouse along local Z: a vaulted nave and a taller pavilion in the middle. With
 * `plant: 'palm'` the palm inside has grown out through the roof.
 */
export function glasshouse({ plant = '' } = {}) {
  const g = group();
  const white = '#f6f6fb';
  const glass = mat('#c9f0f4', { emissive: '#7fd4e8', emissiveIntensity: 0.3 });
  g.add(box(0.3, 0.05, 0.64, white, 0, 0.025, 0));
  g.add(box(0.26, 0.15, 0.6, glass, 0, 0.125, 0));
  g.add(P(G.cyl(0.13, 0.13, 0.6, 12, Math.PI), glass, 0, 0.2, 0, { r: [RIGHT, RIGHT, 0] }));
  for (const z of [-0.3, -0.2, -0.1, 0.1, 0.2, 0.3]) {
    g.add(P(G.tor(0.132, 0.007, 3, 10, Math.PI), white, 0, 0.2, z, FLAT));
    for (const sx of [-1, 1]) g.add(box(0.01, 0.15, 0.012, white, sx * 0.131, 0.125, z, FLAT));
  }
  g.add(box(0.012, 0.012, 0.62, white, 0, 0.332, 0, FLAT));
  // the middle pavilion
  g.add(box(0.34, 0.3, 0.22, glass, 0, 0.2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.014, 0.3, 0.014, white, sx * 0.17, 0.2, sz * 0.11, FLAT));
  g.add(box(0.36, 0.014, 0.24, white, 0, 0.355, 0, FLAT));
  g.add(P(frustum(0.34, 0.22, 0.1, 0.06, 0.09), glass, 0, 0.36, 0));
  g.add(box(0.1, 0.012, 0.06, white, 0, 0.455, 0, FLAT));
  if (plant === 'palm') {
    g.add(cyl(0.014, 0.02, 0.24, 6, '#a0653f', 0, 0.56, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.add(box(0.15, 0.008, 0.04, i % 2 ? '#33c653' : '#1c9c48', Math.cos(a) * 0.065, 0.675, Math.sin(a) * 0.065, { r: [0, -a, -0.45] }));
    }
    g.add(P(G.sph(0.022, 6, 4), '#ffcb47', 0.012, 0.67, 0.01, FLAT));
  } else {
    g.add(cyl(0.004, 0.004, 0.07, 4, white, 0, 0.495, 0, FLAT));
    g.add(P(G.sph(0.012, 6, 4), gold(), 0, 0.535, 0, FLAT));
  }
  g.add(box(0.07, 0.11, 0.008, '#4d618c', 0, 0.105, 0.303, FLAT));
  return g;
}
