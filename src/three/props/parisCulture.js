// Paris beyond its buildings: what is on the table, in the wardrobe, on the court and on the screen.
// Each is built far too big, to stand at the middle of a face and run across its four tiles, so
// that a piece carries a recognisable part of one object: a quarter of a croissant is a clue.
import * as THREE from 'three';
import { G, P, group, polySlab, glow, mat } from '../kit.js';
import { clamp01, smooth, sinceOf, live, ghost, fuse, heartGeo, cycle } from './act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const K = {
  china: '#fffdf6', cream: '#f8ead0', linen: '#f1e3c8', foam: '#f7e6cb',
  red: '#e4483c', rouge: '#dc2f5a', pink: '#ff9fc4', blue: '#3a6fd4', navy: '#27376b',
  gold: '#ffcb47', brass: '#e9b23a', leaf: '#33c653',
  crust: '#f3b250', toast: '#d98a36', choux: '#eab768', coffee: '#7a4a2a', choc: '#8a5a3c',
  wood: '#c9925e', woodDark: '#9b653b', night: '#2f2b3d', plum: '#4b4270',
  steel: '#d5dae3', steelDark: '#9aa0ad', glass: '#e6f1f6',
  bottle: '#1f6a45', wine: '#8e1f3f', cheese: '#ffd257', rind: '#f0a93a', grape: '#7a48b8',
  line: '#fff6ea', ball: '#d8f24a',
};
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 10, h = 7) => P(G.sph(r, w, h), c, x, y, z, o);
const STEAM = mat('#ffffff', { transparent: true, opacity: 0.6, depthWrite: false });

// ---------------------------------------------------------------- the table

/** A checked tablecloth laid flat: n stripes each way, stronger where they cross. */
export function gingham({ size = 1.92, n = 6, color = K.red, soft = '#f9b3aa' } = {}) {
  const g = group();
  const cell = size / (n * 2);
  for (let i = 0; i < n; i++) {
    const p = -size / 2 + cell * (i * 2 + 1);
    g.add(box(cell, 0.004, size, soft, p, 0.002, 0, { noCast: true }));
    g.add(box(size, 0.004, cell, soft, 0, 0.002, p, { noCast: true }));
    for (let j = 0; j < n; j++) g.add(box(cell, 0.004, cell, color, p, 0.005, -size / 2 + cell * (j * 2 + 1), { noCast: true }));
  }
  return g;
}

/** A café crème on its saucer, a heart drawn in the foam. */
export function coffeeCup({ color = K.blue } = {}) {
  const g = group();
  g.add(cyl(0.5, 0.36, 0.05, 20, K.china, 0, 0.025, 0));
  g.add(P(G.tor(0.47, 0.014, 4, 20), color, 0, 0.05, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.21, 0.23, 0.03, 16, K.china, 0, 0.065, 0));
  g.add(cyl(0.33, 0.2, 0.36, 18, K.china, 0, 0.26, 0));
  g.add(cyl(0.31, 0.292, 0.05, 18, color, 0, 0.345, 0, { noCast: true }));
  g.add(cyl(0.295, 0.295, 0.01, 18, K.coffee, 0, 0.438, 0, { noCast: true }));
  for (const s of [-1, 1]) g.add(cyl(0.07, 0.07, 0.006, 10, K.foam, s * 0.058, 0.446, -0.04, { noCast: true }));
  g.add(box(0.142, 0.006, 0.142, K.foam, 0, 0.446, 0.035, { r: [0, Math.PI / 4, 0], noCast: true }));
  g.add(P(G.tor(0.1, 0.032, 6, 12), K.china, 0.36, 0.27, 0));
  const spoon = group(-0.05, 0.062, 0.41);
  spoon.rotation.y = 0.25;
  spoon.add(box(0.26, 0.012, 0.028, K.steel, 0.02, 0, 0));
  spoon.add(P(G.sph(0.05, 8, 5), K.steel, -0.14, 0.004, 0, { s: [1.2, 0.3, 0.85] }));
  g.add(spoon);
  // Two lumps of sugar on the saucer. When the face is finished they jump into the cup.
  const lumps = [[-0.4, 0.088, -0.12, 0.4], [-0.37, 0.088, 0.02, -0.2]].map((home) => {
    const lump = live(box(0.075, 0.075, 0.075, K.china, home[0], home[1], home[2], { r: [0, home[3], 0] }));
    g.add(lump);
    return [lump, home];
  });
  // Steam, all the time: three puffs that swell as they rise and thin out again.
  const puffs = [0, 1, 2].map(() => {
    const puff = ghost(live(P(G.sph(1, 8, 6), STEAM, 0, 0.6, 0, { noCast: true })));
    puff.receiveShadow = false;
    g.add(puff);
    return puff;
  });
  // The splash a lump makes, and what the steam turns into for a moment afterwards.
  const splash = ghost(fuse('coffee-splash', () => [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * TAU;
    return ball(0.12, i % 2 ? K.foam : K.coffee, Math.sin(a), 0, Math.cos(a), { noCast: true }, 6, 4);
  })));
  splash.visible = false;
  g.add(splash);
  const heart = ghost(live(P(heartGeo(), glow('#ff8fb0', '#ff2f6d', 0.55), 0, 0.9, 0, { noCast: true })));
  heart.visible = false;
  g.add(heart);
  const JUMP = 0.7;
  const steam = (t) => puffs.forEach((puff, j) => {
    const k = (((t * 0.36 + j / 3) % 1) + 1) % 1;
    puff.position.set((j - 1) * 0.08 + Math.sin(k * 5 + j * 2) * 0.05, 0.5 + k * 0.52, Math.cos(k * 4 + j) * 0.04);
    puff.scale.setScalar(Math.max(0.001, Math.sin(k * Math.PI) * (0.06 + j * 0.014)));
  });
  steam(0.4);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    steam(env.t + ph);
    let plop = -1;
    lumps.forEach(([lump, [x, y, z, turn]], i) => {
      const u = s - 0.6 - i * 0.9;
      lump.visible = u < JUMP;
      if (u >= JUMP) plop = u - JUMP;
      const k = clamp01(u / JUMP);
      lump.position.set(x + (-0.04 - x) * k, y + (0.43 - y) * k + Math.sin(k * Math.PI) * 0.46, z - z * k);
      lump.rotation.set(k * 7, turn + k * 5, 0);
    });
    splash.visible = plop >= 0 && plop < 0.45;
    if (splash.visible) {
      const k = plop / 0.45;
      splash.position.set(-0.04, 0.45 + Math.sin(k * Math.PI) * 0.2, 0);
      splash.scale.set(0.1 + k * 0.24, 1 - k * 0.6, 0.1 + k * 0.24);
    }
    // Sweetened: the steam makes a heart, which floats up and goes.
    const h = smooth((s - 2.6) / 0.7) * (1 - smooth((s - 6.6) / 0.8));
    heart.visible = h > 0.01;
    if (heart.visible) {
      heart.position.set(Math.sin(env.t * 1.6) * 0.04, 0.82 + smooth((s - 2.6) / 4.8) * 0.34, 0);
      heart.scale.setScalar(h * 0.26 * (1 + Math.sin(env.t * 5) * 0.06));
      // It turns as it rises, so that it shows its shape whichever side the face is seen from.
      heart.rotation.y = env.t * 2.2;
    }
  };
  return g;
}

/** A croissant: a fat crescent of baked bands. */
export function croissant() {
  const g = group();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const a = t * 2.5;
    const r = 0.24 * (1 - Math.abs(t) * 1.3) + 0.03;
    g.add(P(G.sph(1, 8, 6), i % 2 ? K.toast : K.crust, Math.sin(a) * 0.4, r * 0.82, 0.28 - Math.cos(a) * 0.4,
      { s: [r * 0.64, r * 0.82, r * 1.12], r: [0, -a, 0] }));
  }
  return g;
}

/** A baguette lying along local X. */
export function baguette() {
  const g = group();
  g.add(P(G.sph(1, 10, 6), K.crust, 0, 0.07, 0, { s: [0.52, 0.07, 0.085] }));
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.17;
    g.add(box(0.11, 0.012, 0.026, '#fbe3ae', x, 0.068 + 0.07 * Math.sqrt(1 - (x / 0.52) ** 2), 0, { r: [0, 0.7, 0], noCast: true }));
  }
  return g;
}

/** A bottle of red and a filled glass. */
export function wine({ open = false } = {}) {
  const g = group();
  g.add(cyl(0.13, 0.13, 0.5, 12, K.bottle, 0, 0.25, 0));
  g.add(cyl(0.05, 0.13, 0.14, 12, K.bottle, 0, 0.57, 0));
  g.add(cyl(0.045, 0.05, 0.14, 10, K.bottle, 0, 0.71, 0));
  // `open` leaves the capsule off: a little scene has it, and pops it (finalesCentre.js)
  if (!open) g.add(cyl(0.054, 0.054, 0.12, 10, K.rouge, 0, 0.8, 0));
  else g.add(cyl(0.034, 0.034, 0.006, 10, K.wine, 0, 0.782, 0, { noCast: true }));
  g.add(P(G.cyl(0.134, 0.134, 0.22, 12, Math.PI), K.cream, 0, 0.27, 0, { r: [0, -RIGHT, 0], noCast: true }));
  g.add(P(G.cyl(0.137, 0.137, 0.05, 12, Math.PI), K.rouge, 0, 0.27, 0, { r: [0, -RIGHT, 0], noCast: true }));
  const glass = group(0.34, 0, 0.16);
  glass.add(cyl(0.1, 0.11, 0.016, 12, K.glass, 0, 0.008, 0));
  glass.add(cyl(0.014, 0.014, 0.2, 6, K.glass, 0, 0.115, 0));
  glass.add(cyl(0.125, 0.04, 0.17, 12, K.wine, 0, 0.3, 0));
  glass.add(cyl(0.112, 0.125, 0.11, 12, K.glass, 0, 0.44, 0));
  g.add(glass);
  return g;
}

/** A wedge of holey cheese, and a round one in its wooden box. */
export function cheese() {
  const g = group();
  g.add(P(polySlab([[-0.3, 0], [0.24, -0.2], [0.32, 0], [0.24, 0.2]], 0, 0.24), K.cheese));
  for (const [x, z, r] of [[0.1, 0.05, 0.042], [-0.06, -0.02, 0.03], [0.2, -0.08, 0.028]]) {
    g.add(cyl(r, r, 0.006, 8, K.rind, x, 0.241, z, { noCast: true }));
  }
  for (const [x, y, r] of [[0, 0.13, 0.042], [-0.14, 0.08, 0.03], [0.13, 0.07, 0.034]]) {
    g.add(ball(r, K.rind, x, y, (x + 0.3) * 0.37, { s: [1, 1, 0.3], r: [0, -0.355, 0], noCast: true }, 8, 6));
  }
  g.add(cyl(0.2, 0.2, 0.05, 14, K.wood, 0.05, 0.025, -0.45));
  g.add(cyl(0.185, 0.185, 0.08, 14, K.china, 0.05, 0.07, -0.45));
  return g;
}

/** A bunch of grapes. */
export function grapes({ color = K.grape } = {}) {
  const g = group();
  [[-0.1, 0, 0.1], [-0.05, 0.05], [0]].forEach((row, j) => row.forEach((x) => g.add(ball(0.06, color, x, 0.06, j * 0.095, null, 8, 6))));
  for (const [x, z] of [[-0.05, 0.03], [0.05, 0.03], [0, 0.11]]) g.add(ball(0.06, color, x, 0.14, z, null, 8, 6));
  g.add(cyl(0.012, 0.012, 0.1, 5, K.woodDark, 0, 0.14, -0.08, { r: [0.9, 0, 0] }));
  g.add(P(G.ico(0.07, 0), K.leaf, 0.07, 0.12, -0.1, { s: [1, 0.25, 1] }));
  return g;
}

/** A wine barrel standing on end. */
export function cask() {
  const g = group();
  g.add(cyl(0.2, 0.17, 0.2, 12, K.wood, 0, 0.1, 0));
  g.add(cyl(0.17, 0.2, 0.2, 12, K.wood, 0, 0.3, 0));
  g.add(cyl(0.205, 0.205, 0.03, 12, K.night, 0, 0.2, 0, { noCast: true }));
  g.add(cyl(0.184, 0.18, 0.025, 12, K.night, 0, 0.05, 0, { noCast: true }));
  g.add(cyl(0.18, 0.184, 0.025, 12, K.night, 0, 0.35, 0, { noCast: true }));
  g.add(cyl(0.15, 0.15, 0.006, 12, K.woodDark, 0, 0.402, 0, { noCast: true }));
  return g;
}

// ---------------------------------------------------------------- the pastry shop

const MACARON = ['#ff9fc4', '#b9e07c', '#ffe06a', '#b9a0ec', '#9a6a4a', '#ff7fa0'];

function macaron(r, color) {
  const m = group();
  m.add(cyl(r, r * 0.88, 0.05, 14, color, 0, 0.025, 0));
  m.add(cyl(r * 0.94, r * 0.94, 0.034, 14, K.foam, 0, 0.066, 0));
  m.add(cyl(r * 0.8, r, 0.055, 14, color, 0, 0.11, 0));
  return m;
}

/** A tower of macarons on a cake stand; count 1 with stand false is one loose macaron. */
export function macarons({ count = 6, stand = true, first = 0 } = {}) {
  const g = group();
  let y = 0;
  if (stand) {
    g.add(cyl(0.2, 0.26, 0.04, 14, K.china, 0, 0.02, 0));
    g.add(cyl(0.045, 0.07, 0.17, 10, K.china, 0, 0.125, 0));
    g.add(cyl(0.44, 0.38, 0.035, 18, K.china, 0, 0.2275, 0));
    g.add(P(G.tor(0.43, 0.012, 4, 18), K.brass, 0, 0.246, 0, { r: [RIGHT, 0, 0], noCast: true }));
    y = 0.245;
  }
  for (let i = 0; i < count; i++) {
    const m = macaron(count > 1 ? 0.32 - i * (0.2 / (count - 1)) : 0.2, MACARON[(first + i) % MACARON.length]);
    m.position.set(Math.sin(i * 2.4) * 0.018, y, Math.cos(i * 2.4) * 0.018);
    m.rotation.y = i * 0.7;
    g.add(m);
    y += 0.1375;
  }
  if (count > 1) {
    g.add(ball(0.05, K.rouge, 0, y + 0.04, 0, null, 7, 5));
    g.add(P(G.ico(0.035, 0), K.leaf, 0.03, y + 0.085, 0, { s: [1, 0.3, 1] }));
  }
  return g;
}

/** An éclair along local X. */
export function eclair({ glaze = K.choc } = {}) {
  const g = group();
  g.add(P(G.sph(1, 10, 6), K.choux, 0, 0.07, 0, { s: [0.26, 0.07, 0.09] }));
  g.add(P(G.sph(1, 10, 6), glaze, 0, 0.098, 0, { s: [0.23, 0.05, 0.075] }));
  return g;
}

/** A strawberry tart. */
export function tart() {
  const g = group();
  g.add(cyl(0.21, 0.17, 0.07, 12, K.choux, 0, 0.035, 0));
  g.add(cyl(0.18, 0.18, 0.012, 12, K.foam, 0, 0.074, 0, { noCast: true }));
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    g.add(P(G.cone(0.05, 0.09, 6), K.red, Math.cos(a) * 0.11, 0.12, Math.sin(a) * 0.11));
  }
  g.add(P(G.cone(0.055, 0.1, 6), K.red, 0, 0.125, 0));
  return g;
}

/** A paper doily with a scalloped edge, flat on the ground. */
export function doily({ r = 0.8, color = K.china } = {}) {
  const g = group();
  g.add(cyl(r, r, 0.008, 28, color, 0, 0.004, 0, { noCast: true }));
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n;
    g.add(cyl(r * 0.16, r * 0.16, 0.008, 10, color, Math.cos(a) * r, 0.004, Math.sin(a) * r, { noCast: true }));
  }
  g.add(P(G.tor(r * 0.78, 0.006, 3, 28), '#ffc6d8', 0, 0.009, 0, { r: [RIGHT, 0, 0], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- the studio and the bookshop

/** A painter's palette lying flat, with its dabs of paint and a brush. */
export function palette() {
  const g = group();
  g.add(P(G.cyl(0.46, 0.46, 0.05, 18), K.wood, 0, 0.025, 0, { s: [1, 1, 0.76] }));
  g.add(cyl(0.065, 0.065, 0.052, 10, K.woodDark, 0.27, 0.026, 0.12, { noCast: true }));
  [K.red, '#ff9a3c', K.gold, K.leaf, K.blue, '#8f5bd6', K.china].forEach((c, i) => {
    const a = 2.5 + i * 0.42;
    g.add(P(G.sph(0.07, 8, 5), c, Math.cos(a) * 0.33, 0.055, Math.sin(a) * 0.33 * 0.76, { s: [1, 0.5, 1] }));
  });
  const brush = group(-0.02, 0.072, 0.14);
  brush.rotation.set(0, 0.5, RIGHT);
  brush.add(cyl(0.014, 0.02, 0.46, 6, '#f4d9a8', 0, -0.05, 0));
  brush.add(cyl(0.022, 0.022, 0.06, 6, K.steel, 0, 0.2, 0));
  brush.add(P(G.cone(0.026, 0.1, 6), K.red, 0, 0.28, 0));
  g.add(brush);
  return g;
}

/** An easel with a finished canvas, and the painter's beret left on its corner. */
export function easel() {
  const g = group();
  const front = group();
  front.rotation.x = -0.2;
  front.add(box(0.036, 1, 0.036, K.wood, -0.2, 0.5, 0, { r: [0, 0, -0.14] }));
  front.add(box(0.036, 1, 0.036, K.wood, 0.2, 0.5, 0, { r: [0, 0, 0.14] }));
  front.add(box(0.62, 0.03, 0.08, K.woodDark, 0, 0.31, 0.035));
  front.add(box(0.58, 0.48, 0.03, K.china, 0, 0.565, 0.035));
  front.add(box(0.52, 0.42, 0.006, '#bfe6ff', 0, 0.565, 0.052, { noCast: true }));
  front.add(box(0.52, 0.11, 0.008, K.leaf, 0, 0.41, 0.054, { noCast: true }));
  front.add(P(G.cone(0.06, 0.3, 4), '#b5573a', 0.07, 0.56, 0.056, { s: [1, 1, 0.15], noCast: true }));
  front.add(cyl(0.05, 0.05, 0.008, 10, K.gold, -0.15, 0.69, 0.054, { r: [RIGHT, 0, 0], noCast: true }));
  front.add(box(0.1, 0.03, 0.06, K.woodDark, 0, 0.82, 0.03));
  front.add(P(G.sph(0.12, 10, 6), K.navy, 0.25, 0.83, 0.04, { s: [1, 0.42, 1], r: [0, 0, -0.35] }));
  front.add(cyl(0.008, 0.008, 0.035, 5, K.navy, 0.27, 0.885, 0.04));
  g.add(front);
  g.add(box(0.036, 1.02, 0.036, K.wood, 0, 0.475, -0.37, { r: [0.362, 0, 0] }));
  return g;
}

function book(w, h, d, color) {
  const b = group();
  b.add(box(w, 0.022, d, color, 0, 0.011, 0));
  b.add(box(w, 0.022, d, color, 0, h - 0.011, 0));
  b.add(box(0.024, h, d, color, -w / 2 + 0.012, h / 2, 0));
  b.add(box(w - 0.05, h - 0.04, d - 0.04, K.cream, 0.008, h / 2, 0, { noCast: true }));
  b.add(box(0.028, h * 0.45, d * 0.5, K.gold, -w / 2 + 0.012, h / 2, 0, { noCast: true }));
  return b;
}

/** A stack of books with one left open on top, and a pair of reading glasses. */
export function books() {
  const g = group();
  let y = 0;
  [[0.92, 0.17, 0.64, K.red, 0.12], [0.82, 0.14, 0.58, K.blue, -0.3], [0.74, 0.18, 0.52, '#2fb878', 0.22], [0.62, 0.12, 0.46, '#8f5bd6', -0.1]]
    .forEach(([w, h, d, c, turn]) => {
      const b = book(w, h, d, c);
      b.position.y = y;
      b.rotation.y = turn;
      g.add(b);
      y += h;
    });
  const open = group(0, y, 0);
  open.rotation.y = -0.15;
  open.add(box(0.6, 0.014, 0.42, K.navy, 0, 0.007, 0));
  for (const s of [-1, 1]) {
    const page = group(s * 0.15, 0.05, 0);
    page.rotation.z = s * 0.16;
    page.add(box(0.28, 0.04, 0.38, K.cream));
    for (let i = 0; i < 4; i++) page.add(box(0.2, 0.004, 0.02, '#c2b294', 0, 0.022, -0.12 + i * 0.08, { noCast: true }));
    open.add(page);
  }
  g.add(open);
  for (const s of [-1, 1]) g.add(P(G.tor(0.09, 0.014, 5, 14), K.night, 0.3 + s * 0.11, 0.016, 0.52, { r: [RIGHT, 0, 0] }));
  g.add(box(0.05, 0.012, 0.014, K.night, 0.3, 0.016, 0.52));
  return g;
}

// ---------------------------------------------------------------- the wardrobe

/** A ball gown on a dressmaker's form. */
export function gown({ color = K.rouge, trim = '#ff8fb0' } = {}) {
  const g = group();
  g.add(cyl(0.15, 0.46, 0.64, 14, color, 0, 0.34, 0));
  g.add(cyl(0.47, 0.48, 0.035, 14, trim, 0, 0.03, 0));
  g.add(cyl(0.35, 0.375, 0.035, 14, trim, 0, 0.25, 0, { noCast: true }));
  g.add(cyl(0.255, 0.28, 0.035, 14, trim, 0, 0.45, 0, { noCast: true }));
  const torso = group(0, 0.66, 0);
  torso.scale.set(1, 1, 0.76);
  torso.add(cyl(0.12, 0.155, 0.06, 12, K.night, 0, 0.03, 0));
  torso.add(cyl(0.185, 0.12, 0.24, 12, color, 0, 0.18, 0));
  torso.add(P(G.sph(0.185, 12, 6), K.linen, 0, 0.3, 0, { s: [1, 0.42, 1] }));
  torso.add(cyl(0.05, 0.065, 0.09, 8, K.linen, 0, 0.4, 0));
  torso.add(cyl(0.058, 0.058, 0.016, 8, K.brass, 0, 0.452, 0));
  torso.add(ball(0.028, K.brass, 0, 0.485, 0, null, 7, 5));
  g.add(torso);
  for (const s of [-1, 1]) g.add(P(G.sph(0.07, 6, 5), K.night, s * 0.07, 0.7, -0.13, { s: [1, 0.7, 0.4] }));
  return g;
}

/** A spool of thread with the needle stuck in it. */
export function spool({ color = K.blue } = {}) {
  const g = group();
  g.add(cyl(0.15, 0.15, 0.035, 12, K.wood, 0, 0.0175, 0));
  g.add(cyl(0.11, 0.11, 0.25, 12, color, 0, 0.16, 0));
  g.add(cyl(0.15, 0.15, 0.035, 12, K.wood, 0, 0.3025, 0));
  g.add(cyl(0.04, 0.04, 0.006, 8, K.woodDark, 0, 0.322, 0, { noCast: true }));
  g.add(cyl(0.008, 0.004, 0.42, 5, K.steel, 0.06, 0.36, 0.02, { r: [0, 0, -0.5] }));
  return g;
}

/** Dressmaker's scissors lying open, blades toward +X. */
export function scissors({ color = K.red } = {}) {
  const g = group();
  for (const s of [-1, 1]) {
    const half = group(0, s > 0 ? 0.034 : 0.02, 0);
    half.rotation.y = s * 0.28;
    half.add(P(polySlab([[0, -0.032], [0.5, 0], [0, 0.032]], 0, 0.014), K.steel));
    half.add(box(0.2, 0.014, 0.03, K.steel, -0.1, 0.007, 0));
    half.add(P(G.tor(0.075, 0.02, 5, 14), color, -0.27, 0.007, s * 0.04, { r: [RIGHT, 0, 0] }));
    g.add(half);
  }
  g.add(cyl(0.026, 0.026, 0.034, 8, K.night, 0, 0.037, 0));
  return g;
}

/** A bottle of perfume. */
export function perfume() {
  const g = group();
  g.add(box(0.28, 0.3, 0.14, '#ffc66b', 0, 0.15, 0));
  g.add(box(0.2, 0.22, 0.146, '#ffe2a6', 0, 0.15, 0, { noCast: true }));
  g.add(box(0.12, 0.07, 0.152, K.china, 0, 0.13, 0, { noCast: true }));
  g.add(box(0.12, 0.03, 0.09, K.brass, 0, 0.315, 0));
  g.add(cyl(0.035, 0.035, 0.05, 8, K.brass, 0, 0.355, 0));
  g.add(P(G.ico(0.07, 0), K.night, 0, 0.44, 0));
  return g;
}

/** A striped hat box tied with a ribbon. */
export function hatBox({ color = K.rouge } = {}) {
  const g = group();
  g.add(cyl(0.2, 0.2, 0.17, 14, K.china, 0, 0.085, 0));
  for (let i = 0; i < 7; i++) {
    g.add(P(G.cyl(0.203, 0.203, 0.168, 1, TAU / 14), '#ffb3c8', 0, 0.085, 0, { r: [0, (i * TAU) / 7, 0], noCast: true }));
  }
  g.add(cyl(0.215, 0.215, 0.05, 14, color, 0, 0.195, 0));
  g.add(box(0.44, 0.012, 0.04, K.night, 0, 0.222, 0, { noCast: true }));
  g.add(box(0.04, 0.012, 0.44, K.night, 0, 0.222, 0, { noCast: true }));
  for (const s of [-1, 1]) g.add(P(G.sph(0.06, 6, 5), K.night, s * 0.05, 0.25, 0, { s: [1, 0.6, 0.5], r: [0, 0, s * 0.4] }));
  return g;
}

// ---------------------------------------------------------------- the games

/** A clay court's lines and net, along local X. The face's own ground is the clay. */
export function tennisCourt({ length = 1.7 } = {}) {
  const g = group();
  const L = length / 2;
  const W = L * 0.46;
  const S = W * 0.75;
  const V = L * 0.54;
  const t = 0.024;
  const line = (w, d, x, z) => g.add(box(w, 0.006, d, K.line, x, 0.003, z, { noCast: true }));
  for (const s of [-1, 1]) {
    line(t, W * 2 + t, s * L, 0);
    line(L * 2, t, 0, s * W);
    line(L * 2, t, 0, s * S);
    line(t, S * 2, s * V, 0);
  }
  line(V * 2, t, 0, 0);
  g.add(box(0.014, 0.1, W * 2 + 0.12, K.night, 0, 0.06, 0));
  g.add(box(0.02, 0.016, W * 2 + 0.12, K.china, 0, 0.115, 0, { noCast: true }));
  for (const s of [-1, 1]) g.add(cyl(0.016, 0.016, 0.14, 6, K.night, 0, 0.07, s * (W + 0.06)));
  return g;
}

/** A racket lying flat, head toward -Z. */
export function racket({ color = K.blue } = {}) {
  const g = group();
  const y = 0.03;
  g.add(P(G.tor(0.26, 0.03, 6, 18), color, 0, y, -0.3, { r: [RIGHT, 0, 0], s: [0.8, 1, 1] }));
  for (let i = -2; i <= 2; i++) {
    g.add(box(0.008, 0.008, 0.52 * Math.sqrt(1 - ((i * 0.07) / 0.208) ** 2), K.china, i * 0.07, y, -0.3, { noCast: true }));
  }
  for (let i = -3; i < 3; i++) {
    const z = (i + 0.5) * 0.08;
    g.add(box(0.416 * Math.sqrt(1 - (z / 0.26) ** 2), 0.008, 0.008, K.china, 0, y, -0.3 + z, { noCast: true }));
  }
  for (const s of [-1, 1]) g.add(box(0.03, 0.03, 0.29, color, s * 0.05, y, 0.065, { r: [0, -s * 0.354, 0] }));
  g.add(cyl(0.028, 0.03, 0.44, 8, K.night, 0, y, 0.4, { r: [RIGHT, 0, 0] }));
  g.add(cyl(0.036, 0.036, 0.03, 8, K.china, 0, y, 0.625, { r: [RIGHT, 0, 0] }));
  return g;
}

/** A tennis ball. */
export function tennisBall() {
  const g = group();
  g.add(ball(0.15, K.ball, 0, 0.15, 0, null, 14, 10));
  g.add(P(G.tor(0.151, 0.012, 4, 20), K.china, 0, 0.15, 0, { r: [0.5, 0.4, 0], noCast: true }));
  return g;
}

/** Three steel boules and the little jack they are thrown at. */
export function boules() {
  const g = group();
  const one = (x, z, c, tilt) => {
    g.add(ball(0.17, c, x, 0.17, z, null, 14, 10));
    g.add(P(G.tor(0.171, 0.007, 3, 20), K.steelDark, x, 0.17, z, { r: [RIGHT + tilt, tilt, 0], noCast: true }));
    g.add(P(G.tor(0.171, 0.007, 3, 20), K.steelDark, x, 0.17, z, { r: [tilt, RIGHT - tilt, 0.3], noCast: true }));
  };
  one(-0.34, 0.08, K.steel, 0.3);
  one(0.3, 0.3, '#e3c08a', -0.4);
  one(0.16, -0.36, K.steel, 0.9);
  g.add(ball(0.055, '#ff7a2f', -0.04, 0.055, -0.02, null, 8, 6));
  return g;
}

/** A football pitch's markings and goals, along local X. The face's own ground is the grass. */
export function pitch({ length = 1.66 } = {}) {
  const g = group();
  const L = length / 2;
  const W = L * 0.65;
  const t = 0.022;
  const line = (w, d, x, z) => g.add(box(w, 0.006, d, K.line, x, 0.004, z, { noCast: true }));
  for (let i = 1; i < 6; i += 2) g.add(box(L / 3, 0.003, W * 2, '#6fdc52', -L + (i + 0.5) * (L / 3), 0.0015, 0, { noCast: true }));
  for (const s of [-1, 1]) {
    line(t, W * 2 + t, s * L, 0);
    line(L * 2, t, 0, s * W);
    line(t, W * 1.1 + t, s * L * 0.7, 0);
    for (const q of [-1, 1]) line(L * 0.3, t, s * L * 0.85, q * W * 0.55);
    for (const q of [-1, 1]) g.add(box(0.02, 0.12, 0.02, K.china, s * L, 0.06, q * 0.12));
    g.add(box(0.02, 0.02, 0.26, K.china, s * L, 0.12, 0));
    g.add(box(0.08, 0.1, 0.24, '#e9eef5', s * (L + 0.045), 0.05, 0, { noCast: true }));
  }
  line(t, W * 2, 0, 0);
  g.add(P(G.tor(L * 0.22, 0.011, 3, 24), K.line, 0, 0.005, 0, { r: [RIGHT, 0, 0], noCast: true }));
  return g;
}

/** A football. */
export function football() {
  const g = group();
  const r = 0.17;
  g.add(ball(r, K.china, 0, r, 0, null, 14, 10));
  const spots = [[0, 1, 0], [0.89, 0.45, 0], [0.28, 0.45, 0.85], [-0.72, 0.45, 0.53], [-0.72, 0.45, -0.53], [0.28, 0.45, -0.85],
    [0.72, -0.45, 0.53], [-0.28, -0.45, 0.85], [-0.89, -0.45, 0], [-0.28, -0.45, -0.85], [0.72, -0.45, -0.53]];
  for (const [x, y, z] of spots) {
    const m = P(G.cyl(0.055, 0.055, 0.012, 5), K.night, x * r * 0.985, r + y * r * 0.985, z * r * 0.985, { noCast: true });
    m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(x, y, z).normalize());
    g.add(m);
  }
  return g;
}

/** The rooster of France, facing +X, its tail in the colours of the flag. */
export function rooster() {
  const g = group();
  for (const s of [-1, 1]) {
    g.add(cyl(0.02, 0.02, 0.22, 5, K.gold, 0.02, 0.11, s * 0.08));
    g.add(box(0.12, 0.016, 0.035, K.gold, 0.06, 0.008, s * 0.08));
    g.add(P(G.sph(1, 8, 5), K.blue, -0.02, 0.44, s * 0.2, { s: [0.2, 0.13, 0.05], r: [0, 0, 0.25] }));
  }
  g.add(P(G.sph(1, 10, 7), K.china, 0, 0.42, 0, { s: [0.3, 0.23, 0.21] }));
  g.add(cyl(0.09, 0.16, 0.3, 8, K.china, 0.2, 0.62, 0, { r: [0, 0, -0.4] }));
  g.add(cyl(0.11, 0.17, 0.09, 8, K.gold, 0.16, 0.53, 0, { r: [0, 0, -0.4], noCast: true }));
  g.add(ball(0.1, K.china, 0.27, 0.8, 0, null, 8, 6));
  for (let i = 0; i < 3; i++) g.add(P(G.sph(0.05, 6, 5), K.red, 0.21 + i * 0.055, 0.9 + (i === 1 ? 0.02 : 0), 0, { s: [1, 1.1, 0.5] }));
  g.add(P(G.sph(0.04, 6, 5), K.red, 0.34, 0.71, 0, { s: [0.7, 1.3, 0.6] }));
  g.add(P(G.cone(0.035, 0.1, 5), K.gold, 0.4, 0.8, 0, { r: [0, 0, -RIGHT] }));
  for (const s of [-1, 1]) g.add(ball(0.017, K.night, 0.32, 0.83, s * 0.085, null, 6, 5));
  [K.blue, K.navy, K.china, K.red, K.rouge].forEach((c, i) => {
    const a = 1.75 + i * 0.3;
    g.add(P(G.sph(1, 7, 5), c, -0.24 + Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.2, (i - 2) * 0.012, { s: [0.24, 0.055, 0.05], r: [0, 0, a] }));
  });
  return g;
}

/** The flag on its pole. */
export function tricolore() {
  const g = group();
  g.add(cyl(0.012, 0.016, 0.6, 5, K.china, 0, 0.3, 0));
  [K.blue, K.china, K.red].forEach((c, i) => g.add(box(0.075, 0.15, 0.012, c, 0.05 + i * 0.075, 0.51, 0)));
  g.add(ball(0.02, K.gold, 0, 0.61, 0, null, 6, 5));
  return g;
}

// ---------------------------------------------------------------- the pictures and the flea market

/** A length of film laid flat along local X: frames between two rows of sprocket holes. */
export function filmStrip({ length = 2.4, width = 0.36 } = {}) {
  const g = group();
  g.add(box(length, 0.008, width, K.night, 0, 0.004, 0, { noCast: true }));
  const n = Math.round(length / 0.3);
  const step = length / n;
  const tones = ['#ffe9a8', '#ffb3c8', '#a8e0ff', '#c8f0a8'];
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + step * (i + 0.5);
    g.add(box(step * 0.8, 0.004, width * 0.56, tones[i % 4], x, 0.01, 0, { noCast: true }));
    for (const s of [-1, 1]) {
      for (const dx of [-0.25, 0.25]) g.add(box(step * 0.2, 0.004, width * 0.09, K.china, x + dx * step, 0.01, s * width * 0.4, { noCast: true }));
    }
  }
  return g;
}

/** A hand-cranked film camera on its tripod, lens toward +Z. */
export function filmCamera() {
  const g = group();
  for (let i = 0; i < 3; i++) {
    const leg = group(0, 0.5, 0, P(G.box(0.036, 0.6, 0.036), K.wood, 0, -0.25, 0.15, { r: [-0.54, 0, 0] }));
    leg.rotation.y = (i * TAU) / 3 + 0.5;
    g.add(leg);
  }
  g.add(cyl(0.07, 0.09, 0.06, 8, K.night, 0, 0.52, 0));
  g.add(box(0.3, 0.3, 0.42, K.plum, 0, 0.7, 0));
  g.add(box(0.306, 0.05, 0.426, K.red, 0, 0.64, 0, { noCast: true }));
  g.add(cyl(0.085, 0.085, 0.12, 10, K.steel, 0, 0.71, 0.27, { r: [RIGHT, 0, 0] }));
  g.add(cyl(0.1, 0.1, 0.06, 10, K.night, 0, 0.71, 0.35, { r: [RIGHT, 0, 0] }));
  g.add(cyl(0.075, 0.075, 0.012, 10, '#7fd6f0', 0, 0.71, 0.381, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.07, 0.09, 0.22, K.night, 0.18, 0.77, -0.04));
  const reel = (r, x, y, z) => {
    g.add(cyl(r, r, 0.06, 14, K.night, x, y, z, { r: [0, 0, RIGHT] }));
    g.add(cyl(r * 0.3, r * 0.3, 0.07, 8, K.steel, x, y, z, { r: [0, 0, RIGHT], noCast: true }));
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + r * 9;
      g.add(cyl(r * 0.24, r * 0.24, 0.066, 8, '#8d86a8', x, y + Math.sin(a) * r * 0.62, z + Math.cos(a) * r * 0.62, { r: [0, 0, RIGHT], noCast: true }));
    }
  };
  reel(0.16, -0.02, 1, 0.13);
  reel(0.19, 0.03, 1.03, -0.2);
  return g;
}

/**
 * A clapperboard, its stick raised. It claps when the face is finished, and again every `every`
 * seconds, which is when the popcorn beside it goes off (finalesOuter.js).
 */
export function clapper({ every = 11 } = {}) {
  const g = group();
  const b = group();
  b.rotation.x = -0.3;
  b.add(box(0.54, 0.34, 0.03, K.night, 0, 0.17, 0));
  for (let i = 0; i < 3; i++) b.add(box(0.4 - i * 0.08, 0.016, 0.004, K.china, -0.04 * i, 0.26 - i * 0.08, 0.017, { noCast: true }));
  const bar = (parent, x0, y) => {
    parent.add(box(0.54, 0.06, 0.036, K.china, x0 + 0.27, y + 0.03, 0));
    for (let i = 0; i < 4; i++) parent.add(box(0.068, 0.062, 0.04, K.night, x0 + 0.067 + i * 0.135, y + 0.03, 0, { noCast: true }));
  };
  bar(b, -0.27, 0.34);
  // the stick moves, so it is not part of the board: it hangs in a frame of its own, leaning as the board does
  const hinge = live(group());
  hinge.rotation.x = -0.3;
  const stick = group(-0.27, 0.4, 0);
  stick.rotation.z = 0.3;
  bar(stick, 0, 0);
  hinge.add(stick);
  g.add(b, hinge);
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0, every);
    const raised = c > every - 0.8 ? smooth((c - (every - 0.8)) / 0.6) * 0.35 : 0;
    const shut = c < 0 ? 0 : c < 0.1 ? c / 0.1 : 1 - smooth((c - 0.8) / 0.9);
    stick.rotation.z = (0.3 + raised) * (1 - shut);
  };
  return g;
}

/** A striped bucket of popcorn. */
export function popcorn() {
  const g = group();
  g.add(cyl(0.17, 0.115, 0.28, 10, K.china, 0, 0.14, 0));
  for (let i = 0; i < 5; i++) {
    g.add(P(G.cyl(0.173, 0.118, 0.282, 1, TAU / 10), K.red, 0, 0.14, 0, { r: [0, (i * TAU) / 5, 0], noCast: true }));
  }
  [[0, 0.3, 0], [0.08, 0.29, 0.04], [-0.08, 0.29, 0.03], [0.02, 0.29, -0.09], [-0.05, 0.3, -0.06], [0.07, 0.3, -0.05],
    [-0.02, 0.29, 0.09], [0.03, 0.36, 0.01], [-0.04, 0.35, -0.01]]
    .forEach(([x, y, z], i) => g.add(P(G.ico(0.05, 0), i % 3 ? '#fff3c4' : '#ffd95a', x, y, z, { r: [i, i * 2, 0] })));
  return g;
}

/** A wind-up gramophone, its brass horn opening toward +X +Z. */
export function gramophone() {
  const g = group();
  g.add(box(0.52, 0.2, 0.52, K.wood, 0, 0.1, 0));
  g.add(box(0.56, 0.03, 0.56, K.woodDark, 0, 0.215, 0));
  g.add(box(0.56, 0.03, 0.56, K.woodDark, 0, 0.015, 0));
  g.add(cyl(0.21, 0.21, 0.02, 18, K.night, 0.03, 0.24, 0.03));
  g.add(cyl(0.07, 0.07, 0.024, 10, K.red, 0.03, 0.242, 0.03, { noCast: true }));
  g.add(cyl(0.012, 0.012, 0.04, 5, K.steel, 0.03, 0.262, 0.03));
  g.add(cyl(0.03, 0.036, 0.3, 8, K.brass, -0.2, 0.38, -0.2));
  g.add(ball(0.046, K.brass, -0.2, 0.53, -0.2, null, 8, 6));
  g.add(box(0.22, 0.014, 0.02, K.steel, -0.1, 0.27, -0.1, { r: [0, -Math.PI / 4, 0] }));
  const turn = group(-0.2, 0.53, -0.2);
  turn.rotation.y = Math.PI / 4;
  const horn = group();
  horn.rotation.x = 0.95;
  horn.add(cyl(0.07, 0.03, 0.16, 10, K.brass, 0, 0.08, 0));
  horn.add(cyl(0.17, 0.07, 0.18, 12, K.brass, 0, 0.25, 0));
  horn.add(cyl(0.36, 0.17, 0.16, 14, K.brass, 0, 0.42, 0));
  horn.add(cyl(0.33, 0.33, 0.006, 14, '#c98a26', 0, 0.502, 0, { noCast: true }));
  horn.add(cyl(0.2, 0.2, 0.006, 14, '#a8691a', 0, 0.505, 0, { noCast: true }));
  horn.add(cyl(0.09, 0.09, 0.006, 10, '#7d4a12', 0, 0.508, 0, { noCast: true }));
  horn.add(P(G.tor(0.36, 0.014, 4, 18), K.gold, 0, 0.5, 0, { r: [RIGHT, 0, 0] }));
  turn.add(horn);
  g.add(turn);
  g.add(cyl(0.012, 0.012, 0.12, 5, K.steel, 0.32, 0.12, 0, { r: [0, 0, RIGHT] }));
  g.add(ball(0.028, K.red, 0.38, 0.12, 0, null, 6, 5));
  return g;
}

/** A gilt-framed picture leaning back on its prop. tone 1 is a sunset, 0 a landscape. */
export function frame({ tone = 0 } = {}) {
  const g = group();
  const f = group();
  f.rotation.x = -0.28;
  f.add(box(0.34, 0.4, 0.03, K.brass, 0, 0.2, 0));
  f.add(box(0.26, 0.32, 0.034, tone ? '#ffd9a8' : '#a8dcff', 0, 0.2, 0, { noCast: true }));
  f.add(box(0.26, 0.1, 0.036, tone ? K.rouge : K.leaf, 0, 0.09, 0, { noCast: true }));
  f.add(cyl(0.04, 0.04, 0.038, 8, tone ? K.gold : K.china, 0.06, 0.27, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(f);
  g.add(box(0.03, 0.36, 0.03, K.woodDark, 0, 0.17, -0.16, { r: [0.35, 0, 0] }));
  return g;
}

/** A blue and white vase of flowers. */
export function vase() {
  const g = group();
  g.add(cyl(0.09, 0.05, 0.12, 10, K.china, 0, 0.06, 0));
  g.add(cyl(0.05, 0.09, 0.1, 10, K.blue, 0, 0.17, 0));
  g.add(cyl(0.06, 0.05, 0.04, 10, K.china, 0, 0.24, 0));
  [[0, 0.38, 0, K.pink], [0.06, 0.34, 0.03, K.gold], [-0.06, 0.35, -0.02, K.red]].forEach(([x, y, z, c]) => {
    g.add(cyl(0.006, 0.006, 0.12, 4, K.leaf, x * 0.6, y - 0.07, z * 0.6));
    g.add(P(G.ico(0.045, 0), c, x, y, z));
  });
  return g;
}
