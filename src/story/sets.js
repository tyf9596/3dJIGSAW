// The sets of the story demo: a stand-in jigsaw cube, the hero's room in a New York brownstone,
// the skyline outside it, a night sky, a desk with a postcard. Built from the game's kit, in its
// flat colours; static parts are merged per colour (STORY.part) so a set costs few draw calls.
import * as THREE from 'three';
import { G, P, group, glow, geo, bar, turned, slab, roundedRect, pierced, ridgeRoof } from '../three/kit.js';
import { STORY } from '../three/props/story/story.js';

const { part, pieceGeo, sparkleGeo, jigsaw, table, stool, lamp, mug, steam, keystone } = STORY;
const PI = Math.PI;
const FLAT = { noCast: true };
const dice = (i) => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};

// ---------------------------------------------------------------- the stand-in cube

/**
 * Each face of the cube is a 2 x 2 picture whose big shape crosses the seams, so that a tile in
 * the wrong place, or turned, shows at once. n is the face's normal, u its first axis.
 */
export const CUBE_FACES = [
  { n: [0, 1, 0], u: [1, 0, 0], base: '#93d36e', motif: 'pond', deco: 'tree' },
  { n: [0, 0, 1], u: [1, 0, 0], base: '#efe0c4', motif: 'roads', deco: 'house' },
  { n: [1, 0, 0], u: [0, 0, -1], base: '#ffd9a8', motif: 'flower', deco: 'bush' },
  { n: [-1, 0, 0], u: [0, 0, 1], base: '#ffc6d6', motif: 'pond', deco: 'tree' },
  { n: [0, 0, -1], u: [-1, 0, 0], base: '#b8e3f0', motif: 'roads', deco: 'house' },
  { n: [0, -1, 0], u: [1, 0, 0], base: '#d9c19a', motif: 'flower', deco: 'bush' },
];
export const SLOTS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const quarterTurn = (sx, sz) => (sx > 0 ? (sz > 0 ? 0 : PI / 2) : (sz > 0 ? -PI / 2 : PI));

/** One tile of the cube, 1 x 1, its slab on y 0 .. 0.08, laid out as at home in slot (sx, sz) of face f. */
function tileParts(f, sx, sz) {
  const F = CUBE_FACES[f];
  const g = group();
  g.add(P(G.box(0.94, 0.08, 0.94), F.base, 0, 0.04, 0));
  const corner = group(-sx * 0.47, 0.08, -sz * 0.47);
  corner.rotation.y = quarterTurn(sx, sz);
  const q = (r, h, c, y = 0) => corner.add(P(G.cyl(r, r, h, 10, PI / 2), c, 0, y + h / 2, 0, FLAT));
  if (F.motif === 'pond') {
    q(0.5, 0.008, '#f3e2b8');
    q(0.42, 0.016, '#6fcbe6');
    q(0.16, 0.022, '#9fe0f0');
  } else if (F.motif === 'flower') {
    q(0.44, 0.012, '#ff86ad');
    q(0.3, 0.018, '#ffb0c8');
    q(0.13, 0.024, '#ffd24d');
  } else {
    corner.add(P(G.box(0.94, 0.01, 0.13), '#8a8199', 0.47, 0.005, 0.065, FLAT));
    corner.add(P(G.box(0.13, 0.01, 0.94), '#8a8199', 0.065, 0.005, 0.47, FLAT));
    for (let i = 0; i < 4; i++) {
      corner.add(P(G.box(0.08, 0.012, 0.016), '#fff3c4', 0.24 + i * 0.2, 0.006, 0.06, FLAT));
      corner.add(P(G.box(0.016, 0.012, 0.08), '#fff3c4', 0.06, 0.006, 0.24 + i * 0.2, FLAT));
    }
  }
  const d = group(sx * 0.27, 0.08, sz * 0.27);
  if (F.deco === 'tree') {
    d.add(P(G.cyl(0.03, 0.04, 0.14, 6), '#a0653f', 0, 0.07, 0));
    d.add(P(G.ico(0.13, 1), '#33c653', 0, 0.22, 0));
    d.add(P(G.ico(0.08, 1), '#86e04f', 0.05, 0.3, 0.03));
  } else if (F.deco === 'house') {
    d.add(P(G.box(0.22, 0.16, 0.2), '#fff1d6', 0, 0.08, 0));
    d.add(P(ridgeRoof(0.26, 0.24, 0.12), '#ee6450', 0, 0.16, 0, { r: [0, PI / 2, 0] }));
    d.add(P(G.box(0.05, 0.08, 0.01), '#8e5632', 0.04, 0.04, 0.101, FLAT));
  } else {
    d.add(P(G.ico(0.11, 1), '#4cc27c', 0, 0.09, 0));
    for (let i = 0; i < 4; i++) d.add(P(G.sph(0.025, 5, 4), ['#ff86ad', '#ffd24d'][i % 2], Math.cos(i * 1.6) * 0.08, 0.16, Math.sin(i * 1.6) * 0.08, FLAT));
  }
  g.add(corner, d);
  return g;
}

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/**
 * A jigsaw cube `size` across, centred on the origin: a dark core and 24 tiles. `place(tile,
 * face, slot, turns)` puts a tile into any slot, turned by quarter turns; `frame(face, slot)` is a
 * slot's position, orientation and normal. Without `top` the top face gets no tiles.
 */
export function standInCube({ size = 2, top = true } = {}) {
  const root = group();
  const k = size / 2;
  root.add(P(G.box(size, size, size), '#4b3554', 0, 0, 0));
  const tiles = [];
  CUBE_FACES.forEach((F, f) => {
    if (!top && f === 0) return;
    SLOTS.forEach(([sx, sz], s) => {
      const g = part(`cubeTile|${f}|${sx}|${sz}`, () => tileParts(f, sx, sz));
      g.scale.setScalar(k);
      root.add(g);
      tiles.push({ g, face: f, slot: s });
    });
  });
  const frame = (f, s, out = 0) => {
    const F = CUBE_FACES[f];
    const n = V(F.n);
    const u = V(F.u);
    const v = new THREE.Vector3().crossVectors(u, n);
    const [sx, sz] = SLOTS[s];
    const pos = n.clone().multiplyScalar(k + out).addScaledVector(u, sx * k / 2).addScaledVector(v, sz * k / 2);
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, n, v));
    return { pos, quat, n, u, v };
  };
  const place = (tile, f, s, turns = 0, out = 0) => {
    const fr = frame(f, s, out);
    tile.g.position.copy(fr.pos);
    tile.g.quaternion.copy(fr.quat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turns * PI / 2));
    tile.g.visible = true;
  };
  for (const t of tiles) place(t, t.face, t.slot);
  return { group: root, tiles, frame, place, size, outer: k + 0.08 * k };
}

// ---------------------------------------------------------------- sky

/** A gradient for scene.background. */
export function gradient(stops, radial = true) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d');
  const g = radial ? x.createRadialGradient(128, 112, 0, 128, 112, 200) : x.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const SUNSET = [[0, '#fff5e1'], [0.34, '#ffe0b8'], [0.64, '#ffbfa8'], [1, '#d3a6e6']];
export const NIGHT = [[0, '#1b1640'], [0.55, '#2c2466'], [1, '#55408c']];

/** Stars on a dome and a round moon. */
export function nightSky() {
  const g = group();
  g.add(part('stars', () => {
    const s = group();
    for (let i = 0; i < 90; i++) {
      const a = dice(i) * PI * 2;
      const e = 0.12 + dice(i + 50) * 1.1;
      const r = 60;
      s.add(P(sparkleGeo(), glow('#fffbe8', '#fff3c4', 1), Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r - 8, Math.cos(a) * Math.cos(e) * r, { s: 0.5 + dice(i + 9) * 0.7, r: [0, a + PI, 0], ...FLAT }));
    }
    return s;
  }));
  const moon = group(-4.5, 7.6, -22);
  moon.add(P(G.sph(1.6, 20, 14), glow('#fff6d8', '#ffe9a8', 0.95), 0, 0, 0, FLAT));
  for (const [x, y, r] of [[0.5, 0.4, 0.3], [-0.4, -0.3, 0.42], [0.2, -0.7, 0.2]]) moon.add(P(G.sph(r, 8, 6), glow('#f3e2b0', '#e8cf86', 0.8), x, y, 1.45 - r * 0.3, { s: [1, 1, 0.35], ...FLAT }));
  g.add(moon);
  return g;
}

// ---------------------------------------------------------------- New York

const LIT = () => glow('#ffe39a', '#ffbf47', 0.9);
const DARK = '#3a2e4a';

/** Windows on a wall facing +z: cols x rows on w x h starting at y0, some lit. */
function windowGrid(g, w, h, y0, z, cols, rows, seed, { ww = 0.09, wh = 0.12, lit = 0.45, x0 = 0 } = {}) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + (cols > 1 ? (c / (cols - 1) - 0.5) * (w - ww * 2.2) : 0);
      const y = y0 + (rows > 1 ? (r / (rows - 1)) * (h - wh * 2) : 0) + wh / 2;
      const on = dice(seed * 31 + r * 7 + c * 3) < lit;
      g.add(P(G.box(ww, wh, 0.02), on ? LIT() : DARK, x, y, z, FLAT));
    }
  }
}

/** Windows on a wall facing +x, as windowGrid. */
function sideGrid(g, d, h, y0, x, cols, rows, seed, opts = {}) {
  const s = group(x, 0, 0);
  s.rotation.y = PI / 2;
  windowGrid(s, d, h, y0, 0, cols, rows, seed, opts);
  g.add(s);
}

/** The skyline's buildings, by kind; each stands on y = 0, front to +z, as one merged figure. */
const KINDS = {
  brown: (b) => {
    const g = group();
    g.add(P(G.box(b.w, b.h, b.d), '#9a5544', 0, b.h / 2, 0));
    g.add(P(G.box(b.w + 0.08, 0.06, b.d + 0.08), '#f3d9b8', 0, b.h + 0.03, 0));
    g.add(P(G.box(b.w + 0.04, 0.04, b.d + 0.04), '#c98d5a', 0, b.h - 0.05, 0));
    windowGrid(g, b.w, b.h - 0.35, 0.3, b.d / 2 + 0.005, 3, 3, b.seed, { lit: 0.6 });
    g.add(P(G.box(0.16, 0.24, 0.02), '#5a3426', 0, 0.12 + 0.06, b.d / 2 + 0.006, FLAT));
    for (let i = 0; i < 3; i++) g.add(P(G.box(0.26, 0.04, 0.08), '#c98d5a', 0, 0.02 + i * 0.04, b.d / 2 + 0.2 - i * 0.07));
    sideGrid(g, b.d, b.h - 0.35, 0.3, b.w / 2 + 0.005, 2, 3, b.seed + 5, { lit: 0.3 });
    return g;
  },
  water: (b) => {
    const g = group();
    g.add(P(G.box(b.w, b.h, b.d), '#5d8fa3', 0, b.h / 2, 0));
    g.add(P(G.box(b.w + 0.06, 0.05, b.d + 0.06), '#e8edf5', 0, b.h + 0.025, 0));
    windowGrid(g, b.w, b.h - 0.2, 0.15, b.d / 2 + 0.005, 3, 5, b.seed);
    sideGrid(g, b.d, b.h - 0.2, 0.15, b.w / 2 + 0.005, 3, 5, b.seed + 3, { lit: 0.3 });
    const t = group(0.12, b.h + 0.05, -0.05);
    for (const [x, z] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) t.add(P(G.cyl(0.012, 0.012, 0.2, 4), '#4b3f52', x, 0.1, z));
    t.add(P(G.cyl(0.15, 0.15, 0.24, 12), '#b07a4a', 0, 0.32, 0));
    for (const y of [0.24, 0.36]) t.add(P(G.tor(0.152, 0.008, 4, 14), '#4b3f52', 0, y, 0, { r: [PI / 2, 0, 0] }));
    t.add(P(G.cone(0.17, 0.12, 12), '#8e5632', 0, 0.5, 0));
    t.add(P(G.sph(0.02, 5, 4), '#4b3f52', 0, 0.57, 0));
    g.add(t);
    return g;
  },
  slab: (b) => {
    const g = group();
    g.add(P(G.box(b.w, b.h, b.d), b.color || '#4f6fb0', 0, b.h / 2, 0));
    for (let i = 0; i < 4; i++) g.add(P(G.box(0.03, b.h - 0.1, 0.04), '#3e5a96', (i / 3 - 0.5) * (b.w - 0.1), b.h / 2, b.d / 2 + 0.01));
    windowGrid(g, b.w, b.h - 0.3, 0.2, b.d / 2 + 0.005, 3, 9, b.seed, { ww: 0.1, wh: 0.1, lit: 0.5 });
    sideGrid(g, b.d, b.h - 0.3, 0.2, b.w / 2 + 0.005, 3, 9, b.seed + 2, { ww: 0.1, wh: 0.1, lit: 0.35 });
    g.add(P(G.box(b.w * 0.5, 0.18, b.d * 0.5), '#3e5a96', 0, b.h + 0.09, 0));
    g.add(P(G.cyl(0.01, 0.01, 0.3, 4), '#d8dbe8', 0.1, b.h + 0.33, 0));
    g.add(P(G.sph(0.03, 5, 4), glow('#ff6b6b', '#ff3b3b', 1.2), 0.1, b.h + 0.49, 0, FLAT));
    return g;
  },
  spire: (b) => {
    const g = group();
    const tiers = [[b.w, b.h * 0.55], [b.w * 0.78, b.h * 0.25], [b.w * 0.55, b.h * 0.12], [b.w * 0.34, b.h * 0.08]];
    let y = 0;
    tiers.forEach(([w, h], i) => {
      g.add(P(G.box(w, h, w), i % 2 ? '#f6dcbc' : '#f3d0a8', 0, y + h / 2, 0));
      g.add(P(G.box(w + 0.05, 0.035, w + 0.05), '#ffe9c8', 0, y + h, 0));
      windowGrid(g, w, h - 0.12, y + 0.06, w / 2 + 0.005, Math.max(2, Math.round(w * 4)), Math.max(1, Math.round(h * 3)), b.seed + i, { ww: 0.05, wh: 0.1, lit: 0.55 });
      sideGrid(g, w, h - 0.12, y + 0.06, w / 2 + 0.005, Math.max(2, Math.round(w * 4)), Math.max(1, Math.round(h * 3)), b.seed + i + 9, { ww: 0.05, wh: 0.1, lit: 0.4 });
      y += h;
    });
    g.add(P(G.cyl(0.08, 0.1, 0.25, 8), '#e8edf5', 0, y + 0.125, 0));
    g.add(P(G.cyl(0.11, 0.11, 0.05, 8), glow('#ffe39a', '#ffbf47', 1.1), 0, y + 0.13, 0, FLAT));
    g.add(P(G.cone(0.07, 0.45, 8), '#e8edf5', 0, y + 0.47, 0));
    g.add(P(G.cyl(0.008, 0.008, 0.35, 4), '#d8dbe8', 0, y + 0.85, 0));
    return g;
  },
  crown: (b) => {
    const g = group();
    g.add(P(G.box(b.w, b.h, b.d), '#dfe3ee', 0, b.h / 2, 0));
    for (const s of [-1, 1]) g.add(P(G.box(0.05, b.h, 0.05), '#b9c0d4', s * (b.w / 2 - 0.02), b.h / 2, b.d / 2));
    windowGrid(g, b.w, b.h - 0.2, 0.15, b.d / 2 + 0.005, 3, 8, b.seed, { ww: 0.08, wh: 0.1, lit: 0.5 });
    sideGrid(g, b.d, b.h - 0.2, 0.15, b.w / 2 + 0.005, 3, 8, b.seed + 4, { ww: 0.08, wh: 0.1, lit: 0.35 });
    let y = b.h;
    [[0.36, 0.3], [0.27, 0.26], [0.18, 0.22], [0.1, 0.18]].forEach(([r, h], i) => {
      g.add(P(G.cone(r, h, 4), '#eef1f8', 0, y + h / 2, 0, { r: [0, PI / 4, 0] }));
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * PI * 2;
        g.add(P(G.box(0.05, 0.07, 0.01), glow('#bfe8ff', '#7fcfff', 1), Math.sin(a) * r * 0.5, y + h * 0.3, Math.cos(a) * r * 0.5, { r: [0, a, 0], ...FLAT }));
      }
      y += h * 0.55;
    });
    g.add(P(G.cyl(0.006, 0.012, 0.5, 4), '#d8dbe8', 0, y + 0.25, 0));
    return g;
  },
  block: (b) => {
    const g = group();
    g.add(P(G.box(b.w, b.h, b.d), b.color || '#6a5a9c', 0, b.h / 2, 0));
    g.add(P(G.box(b.w + 0.05, 0.05, b.d + 0.05), '#8a7ab8', 0, b.h + 0.025, 0));
    windowGrid(g, b.w, b.h - 0.2, 0.15, b.d / 2 + 0.005, 3, Math.round(b.h * 2.6), b.seed, { lit: 0.4 });
    sideGrid(g, b.d, b.h - 0.2, 0.15, b.w / 2 + 0.005, 3, Math.round(b.h * 2.6), b.seed + 6, { lit: 0.3 });
    g.add(P(G.box(0.2, 0.14, 0.2), '#4b3f52', -b.w * 0.2, b.h + 0.12, -0.1));
    return g;
  },
};

/**
 * The skyline across the street from the hero's room: buildings by letter, each with its home
 * spot [x, z] and footprint. A, D and C are the ones the witch moves.
 */
export const SKYLINE = {
  A: { kind: 'brown', x: -1.7, z: -2.7, w: 0.9, d: 0.8, h: 1.25, seed: 1 },
  D: { kind: 'water', x: 1.3, z: -2.9, w: 0.8, d: 0.8, h: 1.5, seed: 2 },
  B: { kind: 'slab', x: -0.95, z: -4.3, w: 0.7, d: 0.7, h: 2.7, seed: 3 },
  C: { kind: 'spire', x: 0.25, z: -4.4, w: 0.95, d: 0.95, h: 3.4, seed: 4 },
  E: { kind: 'crown', x: 3.25, z: -4.4, w: 0.8, d: 0.8, h: 2.9, seed: 5 },
  F: { kind: 'block', x: -2.4, z: -4.9, w: 0.9, d: 0.9, h: 2.1, seed: 6 },
  G: { kind: 'brown', x: -3.3, z: -2.8, w: 0.8, d: 0.8, h: 1.0, seed: 7 },
  H: { kind: 'slab', x: -1.2, z: -5.9, w: 1.0, d: 0.8, h: 3.3, seed: 8, color: '#5b7cc0' },
  I: { kind: 'block', x: 1.0, z: -5.9, w: 1.0, d: 0.8, h: 2.6, seed: 9, color: '#7a5aa8' },
  J: { kind: 'block', x: 3.3, z: -5.9, w: 0.9, d: 0.8, h: 2.0, seed: 10, color: '#c9774f' },
};
/** Where the witch drops the spire tower: an empty lot. */
export const C_WRONG = [2.2, -5.1];

export function skyline() {
  const root = group();
  const buildings = {};
  for (const [id, b] of Object.entries(SKYLINE)) {
    const g = group(b.x, 0, b.z);
    g.add(part(`ny|${id}`, () => KINDS[b.kind](b)));
    root.add(g);
    buildings[id] = { ...b, g };
  }
  // The street: road, kerbs, sidewalk, two lamps, two little trees.
  root.add(part('nyStreet', () => {
    const s = group();
    s.add(P(G.box(8, 0.008, 0.9), '#4a4560', 0, 0.004, -1.75, FLAT));
    for (let i = 0; i < 8; i++) s.add(P(G.box(0.4, 0.01, 0.05), '#fff3c4', -3.5 + i, 0.006, -1.75, FLAT));
    s.add(P(G.box(8, 0.03, 0.06), '#b9b0c8', 0, 0.015, -2.23, FLAT));
    s.add(P(G.box(8, 0.03, 0.06), '#b9b0c8', 0, 0.015, -1.27, FLAT));
    for (const x of [-2.6, 2.4]) {
      s.add(P(G.cyl(0.02, 0.025, 0.9, 6), '#3d2b35', x, 0.45, -2.15));
      s.add(P(bar([[x, 0.9, -2.15], [x, 0.98, -2.05], [x, 0.96, -1.95]], 0.012, { sides: 4 }), '#3d2b35'));
      s.add(P(G.sph(0.05, 8, 6), glow('#fff0b0', '#ffc95a', 1.2), x, 0.92, -1.95, FLAT));
    }
    for (const x of [-0.6, 0.9]) {
      s.add(P(G.cyl(0.025, 0.03, 0.3, 6), '#8e5632', x, 0.15, -2.4));
      s.add(P(G.ico(0.17, 1), '#2f9b78', x, 0.42, -2.4));
    }
    return s;
  }));
  return { group: root, buildings };
}

// ---------------------------------------------------------------- the hero's room

/** Where things stand in the room (the hero faces +z with their back to the window). */
export const ROOM = { heroZ: -0.62, seat: 0.34, top: 0.52, near: -0.62 + 0.145, pitch: 0.08, wallZ: -1.0, wallT: 0.15, win: [-0.9, 0.9, 0.75, 2.35] };

export function room() {
  const g = group();
  const R = ROOM;
  // Floor of planks, with the room on the street side of the wall.
  g.add(part('roomFloor', () => {
    const f = group();
    for (let i = 0; i < 16; i++) f.add(P(G.box(0.245, 0.04, 2.15), i % 3 === 0 ? '#c98d5a' : i % 3 === 1 ? '#bd7b45' : '#d49a64', -1.875 + i * 0.25, -0.02, 0.075));
    f.add(P(G.cyl(0.62, 0.62, 0.012, 24), '#e86f5a', 0.15, 0.006, 0.35, FLAT));
    f.add(P(G.cyl(0.46, 0.46, 0.016, 24), '#ffd24d', 0.15, 0.008, 0.35, FLAT));
    f.add(P(G.cyl(0.26, 0.26, 0.02, 20), '#2fb8a8', 0.15, 0.01, 0.35, FLAT));
    return f;
  }));
  // The back wall, wallpapered inside and brownstone outside, with the window cut through.
  const [x0, x1, y0, y1] = R.win;
  const hole = [[(x0 + x1) / 2, y0, x1 - x0, y1 - y0, 0]];
  g.add(part('roomWall', () => {
    const w = group();
    w.add(P(pierced(4, 3.0, 0.07, hole), '#ffd7a8', 0, 0, R.wallZ - 0.07));
    w.add(P(pierced(4, 3.0, 0.08, hole), '#8a4b3a', 0, 0, R.wallZ - R.wallT));
    for (let i = 0; i < 9; i++) w.add(P(G.box(0.05, 3.0, 0.004), '#ffc995', -1.8 + i * 0.45, 1.5, R.wallZ + 0.002, FLAT));
    w.add(P(G.box(4, 0.12, 0.03), '#f3d9b8', 0, 0.06, R.wallZ + 0.015));
    // Window: reveal, sash frames, bars, sill inside and out, lintel and keystone outside.
    const fr = '#fff3dc';
    const W = x1 - x0;
    const H = y1 - y0;
    w.add(P(G.box(W + 0.16, 0.08, 0.2), fr, 0, y0 - 0.04, R.wallZ - 0.02));
    w.add(P(G.box(W + 0.12, 0.07, 0.05), fr, 0, y1 + 0.035, R.wallZ + 0.01));
    for (const s of [-1, 1]) w.add(P(G.box(0.07, H, 0.05), fr, s * (W / 2 + 0.035), (y0 + y1) / 2, R.wallZ + 0.01));
    w.add(P(G.box(W, 0.06, 0.04), fr, 0, (y0 + y1) / 2, R.wallZ - 0.06));
    for (const yy of [y0 + H * 0.25, y0 + H * 0.75]) w.add(P(G.box(W, 0.025, 0.03), fr, 0, yy, R.wallZ - 0.06));
    w.add(P(G.box(0.025, H, 0.03), fr, 0, (y0 + y1) / 2, R.wallZ - 0.06));
    w.add(P(G.box(W + 0.3, 0.06, 0.12), '#f3d9b8', 0, y0 - 0.03, R.wallZ - R.wallT - 0.04));
    w.add(P(G.box(W + 0.3, 0.12, 0.06), '#f3d9b8', 0, y1 + 0.06, R.wallZ - R.wallT - 0.02));
    w.add(P(keystone(0.14, 0.2, 0.2, 0.07), '#f3d9b8', 0, y1 + 0.02, R.wallZ - R.wallT - 0.03));
    w.add(P(G.box(4.1, 0.1, 0.12), '#f3d9b8', 0, 2.95, R.wallZ - R.wallT - 0.02));
    // Curtains, tied back.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = s * (W / 2 + 0.06 + i * 0.07);
        w.add(P(G.cyl(0.045, 0.06, H + 0.15, 6), i % 2 ? '#2f9fd0' : '#3fb0e0', x, y0 + (H + 0.15) / 2 - 0.05, R.wallZ + 0.07));
      }
      w.add(P(G.tor(0.12, 0.02, 4, 10), '#ffcb47', s * (W / 2 + 0.16), y0 + H * 0.4, R.wallZ + 0.07, { r: [PI / 2, 0, 0], s: [1.3, 1, 0.6] }));
    }
    w.add(P(G.cyl(0.02, 0.02, W + 0.9, 6), '#8e5632', 0, y1 + 0.13, R.wallZ + 0.08, { r: [0, 0, PI / 2] }));
    // A shelf of puzzle boxes left of the window, a finished jigsaw framed on the right.
    w.add(P(G.box(0.7, 0.04, 0.22), '#a8703f', -1.55, 1.55, R.wallZ + 0.11));
    const boxes = [['#e86f5a', 0.18], ['#5fb0e8', 0.13], ['#ffd24d', 0.16], ['#7a6fd8', 0.11]];
    let y = 1.57;
    boxes.forEach(([c, h], i) => {
      w.add(P(G.box(0.4 - i * 0.04, h * 0.5, 0.18), c, -1.55 + (i % 2) * 0.04, y + h * 0.25, R.wallZ + 0.11, { r: [0, (i - 1.5) * 0.08, 0] }));
      w.add(P(G.box(0.2, h * 0.3, 0.004), '#fff3dc', -1.55 + (i % 2) * 0.04, y + h * 0.25, R.wallZ + 0.2 + 0.003, FLAT));
      y += h * 0.5;
    });
    w.add(P(G.box(0.62, 0.48, 0.04), '#8e5632', 1.5, 1.7, R.wallZ + 0.02));
    w.add(P(G.box(0.54, 0.4, 0.02), '#fff3dc', 1.5, 1.7, R.wallZ + 0.04));
    return w;
  }));
  const pic = jigsaw({ cols: 5, rows: 4, pitch: 0.09, board: false, res: 6 });
  pic.group.rotation.x = PI / 2;
  pic.group.position.set(1.5, 1.7 - 0.18 + 0.36, ROOM.wallZ + 0.05);
  g.add(part('roomPicture', () => pic.group));
  // The side wall on the left, a plant in the corner.
  g.add(part('roomSide', () => {
    const s = group();
    s.add(P(G.box(0.07, 3.0, 2.15), '#ffcf9a', -2.035, 1.5, 0.075));
    s.add(P(G.box(0.08, 3.0, 2.15), '#8a4b3a', -2.11, 1.5, 0.075));
    s.add(P(G.box(0.03, 0.12, 2.15), '#f3d9b8', -1.99, 0.06, 0.075));
    s.add(P(G.cyl(0.16, 0.12, 0.28, 10), '#e2702f', -1.7, 0.14, -0.7));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      s.add(P(G.sph(1, 7, 5), i % 2 ? '#3fae6e' : '#4cc27c', -1.7 + Math.cos(a) * 0.12, 0.42 + (i % 3) * 0.08, -0.7 + Math.sin(a) * 0.12, { s: [0.07, 0.22, 0.05], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] }));
    }
    return s;
  }));
  // The jigsaw table, stool, lamp, mug, a pile of loose pieces and the backpack on the floor.
  const tb = table({ w: 1.2, d: 0.6, top: R.top });
  tb.position.z = R.near;
  g.add(part('roomTable', () => tb));
  const st = stool({ seat: R.seat });
  st.position.z = R.heroZ;
  g.add(part('roomStool', () => st));
  const lp = lamp();
  lp.position.set(0.46, R.top, R.near + 0.42);
  lp.rotation.y = PI + 0.5;
  g.add(part('roomLamp', () => lp));
  const m = mug('#ff8fb0');
  m.position.set(0.45, R.top, R.near + 0.12);
  g.add(part('roomMug', () => m));
  const smoke = steam();
  smoke.position.copy(m.position);
  smoke.scale.setScalar(1.2);
  g.add(smoke);
  g.add(part('roomPile', () => {
    const p = group();
    for (const [x, z, a, c] of [[-0.325, 0.03, 0.4, '#ffd9a8'], [-0.43, 0.07, 1.9, '#e86f5a'], [-0.33, 0.19, 2.6, '#7a6fd8'], [-0.47, 0.25, 0.9, '#ffb84d']]) {
      p.add(P(pieceGeo(1, 6), c, x, R.top + 0.0065, R.near + z, { s: [R.pitch, R.pitch, 0.012], r: [-PI / 2, 0, a] }));
    }
    const box = group(-0.4, R.top, R.near + 0.45);
    box.rotation.y = 0.3;
    box.add(P(G.box(0.26, 0.06, 0.18), '#e86f5a', 0, 0.03, 0));
    box.add(P(G.box(0.2, 0.004, 0.13), '#ffd9a8', 0, 0.061, 0, FLAT));
    box.add(P(G.box(0.06, 0.004, 0.06), '#5fb0e8', 0.05, 0.063, -0.02, FLAT));
    p.add(box);
    return p;
  }));
  const pack = group(0.32, 0, R.heroZ - 0.05);
  pack.rotation.y = -0.5;
  pack.add(part('roomPack', () => add(group(),
    P(G.box(0.17 * 1.2, 0.15 * 1.2, 0.08 * 1.2), '#3fa0d8', 0, 0.09, 0),
    P(G.box(0.182 * 1.2, 0.032 * 1.2, 0.092 * 1.2), '#2f7fb8', 0, 0.19, 0),
    P(G.box(0.13, 0.1, 0.006), '#a8e2f7', 0, 0.1, 0.05, FLAT),
    P(pieceGeo(1, 6), '#ffd24d', 0.05, 0.23, 0, { s: [0.07, 0.07, 0.014], r: [0.1, 0.2, 0.5] }))));
  g.add(pack);
  return { group: g, steam: smoke, lampAt: new THREE.Vector3(0.46, R.top + 0.24, R.near + 0.34) };
}

function add(g, ...m) {
  for (const x of m) g.add(x);
  return g;
}

// ---------------------------------------------------------------- the postcard

/** A desk top on y = 0, a pencil and two loose pieces on it. */
export function desk() {
  return part('desk', () => {
    const g = group();
    for (let i = 0; i < 7; i++) g.add(P(G.box(0.85, 0.08, 4.2), i % 2 ? '#c98d5a' : '#d49a64', -2.55 + i * 0.85, -0.04, 0));
    const pen = group(-1.25, 0.03, 0.75);
    pen.rotation.set(0, 0.5, 0);
    pen.add(P(G.cyl(0.03, 0.03, 0.6, 6), '#ffcb47', 0, 0, 0, { r: [PI / 2, 0, 0] }));
    pen.add(P(G.cone(0.03, 0.09, 6), '#f3d2a2', 0, 0, 0.345, { r: [PI / 2, 0, 0] }));
    pen.add(P(G.cone(0.011, 0.03, 5), '#3d2b35', 0, 0, 0.38, { r: [PI / 2, 0, 0] }));
    pen.add(P(G.cyl(0.032, 0.032, 0.05, 7), '#c9c6d6', 0, 0, -0.325, { r: [PI / 2, 0, 0] }));
    pen.add(P(G.cyl(0.03, 0.03, 0.05, 7), '#ff8fb0', 0, 0, -0.375, { r: [PI / 2, 0, 0] }));
    g.add(pen);
    for (const [x, z, a, c] of [[1.55, 0.9, 0.5, '#e86f5a'], [1.85, 0.6, 2.1, '#5fb0e8']]) g.add(P(pieceGeo(1, 8), c, x, 0.02, z, { s: [0.22, 0.22, 0.04], r: [-PI / 2, 0, a] }));
    return g;
  });
}

/** The size of the postcard. */
export const CARD = { w: 1.7, d: 1.12, t: 0.024 };

/**
 * A postcard lying flat, face up, centred on the origin, its underside on y = 0: a white border,
 * and a picture of the mended city at sunset. Returns the group; userData.city is the spot of the
 * tower on the picture (where the witch's dotted path starts).
 */
export function postcard() {
  const g = part('postcard', () => {
    const c = group();
    const { w, d, t } = CARD;
    c.add(P(geo('stCard', () => slab(roundedRect(w, d, 0.04), 0, t)), '#fffaf0'));
    const top = t;
    const pw = w - 0.14;
    const pd = d - 0.14;
    const layer = (y, h) => top + 0.001 + y * 0.0025 + h / 2;
    // Sky in bands, sun, water, a far row, the skyline, the bridge.
    const bands = ['#ffe3b8', '#ffc9a8', '#f7a8b8', '#c9a0e8'];
    bands.forEach((col, i) => c.add(P(G.box(pw, 0.002, pd / bands.length), col, 0, layer(0, 0.002), -pd / 2 + (pd / bands.length) * (i + 0.5), FLAT)));
    c.add(P(G.cyl(0.16, 0.16, 0.003, 18), '#fff3c4', -0.45, layer(1, 0.003), -0.2, FLAT));
    c.add(P(G.box(pw, 0.004, 0.2), '#6fcbe6', 0, layer(2, 0.004), pd / 2 - 0.1, FLAT));
    for (let i = 0; i < 5; i++) c.add(P(G.box(0.12, 0.005, 0.012), '#bfe8f5', -0.6 + i * 0.3, layer(3, 0.005), pd / 2 - 0.08 + (i % 2) * 0.05, FLAT));
    const sky = [[-0.72, 0.18, 0.3, '#b48ad8'], [-0.5, 0.14, 0.45, '#9a76c8'], [-0.3, 0.16, 0.25, '#b48ad8'], [0.38, 0.18, 0.4, '#9a76c8'], [0.6, 0.14, 0.3, '#b48ad8'], [0.74, 0.12, 0.22, '#9a76c8']];
    const base = pd / 2 - 0.2;
    for (const [x, ww, h, col] of sky) c.add(P(G.box(ww, 0.004, h), col, x, layer(4, 0.004), base - h / 2, FLAT));
    const front = [[-0.62, 0.16, 0.2, '#e86f5a'], [-0.42, 0.14, 0.32, '#5fb0e8'], [-0.22, 0.12, 0.26, '#ffb84d'], [0.2, 0.14, 0.3, '#7a6fd8'], [0.4, 0.12, 0.22, '#e86f5a'], [0.62, 0.15, 0.36, '#4f6fb0']];
    for (const [x, ww, h, col] of front) {
      c.add(P(G.box(ww, 0.004, h), col, x, layer(5, 0.004), base - h / 2, FLAT));
      for (let k = 0; k < 3; k++) c.add(P(G.box(0.022, 0.003, 0.03), '#ffe39a', x - ww * 0.25 + (k % 2) * ww * 0.4, layer(6, 0.003), base - h * 0.3 - k * 0.06, FLAT));
    }
    // The spire tower in the middle, stepped, the tallest.
    let y = base;
    for (const [ww, h] of [[0.2, 0.3], [0.15, 0.12], [0.1, 0.08], [0.06, 0.06]]) {
      c.add(P(G.box(ww, 0.004, h), '#f3d0a8', 0, layer(7, 0.004), y - h / 2, FLAT));
      y -= h;
    }
    c.add(P(flat3([[-0.03, 0], [0.03, 0], [0, -0.16]]), '#e8edf5', 0, layer(8, 0.004), y, FLAT));
    // The bridge across the water, on the right.
    for (const x of [0.15, 0.6]) c.add(P(G.box(0.05, 0.005, 0.2), '#c98d5a', x, layer(9, 0.005), pd / 2 - 0.2, FLAT));
    c.add(P(G.box(0.7, 0.005, 0.025), '#a8703f', 0.375, layer(9, 0.005), pd / 2 - 0.12, FLAT));
    c.add(P(bar([[0.15, layer(10, 0), pd / 2 - 0.29], [0.375, layer(10, 0), pd / 2 - 0.16], [0.6, layer(10, 0), pd / 2 - 0.29]], 0.006, { sides: 3 }), '#7a4a32', 0, 0, 0, FLAT));
    return c;
  });
  g.userData.city = new THREE.Vector3(0, CARD.t + 0.03, -0.3);
  return g;
}

/** A triangle (or any polygon) of [x, z] points, flat on the ground plane, 0.004 thick. */
function flat3(points) {
  return geo(`stPoly|${JSON.stringify(points)}`, () => {
    const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false });
    g.rotateX(-PI / 2);
    g.translate(0, -0.002, 0);
    return g;
  });
}

/** A postage stamp with a scalloped edge, face up, underside on y = 0; and its postmark beside it. */
export function stamp() {
  return part('stamp', () => {
    const g = group();
    const s = 0.3;
    g.add(P(G.box(s, 0.012, s), '#fffaf0', 0, 0.006, 0));
    for (let i = 0; i < 7; i++) {
      for (const [x, z] of [[-s / 2, 0], [s / 2, 0], [0, -s / 2], [0, s / 2]]) {
        const k = (i / 6 - 0.5) * s;
        g.add(P(G.cyl(0.018, 0.018, 0.012, 8), '#fffaf0', x || k, 0.006, z || k));
      }
    }
    g.add(P(G.box(s - 0.06, 0.004, s - 0.06), '#f6b42c', 0, 0.014, 0, FLAT));
    g.add(P(pieceGeo(1, 8), glow('#8ff7ea', '#2fe0c8', 0.5), -0.015, 0.018, 0.015, { s: [0.13, 0.13, 0.006], r: [-PI / 2, 0, 0], ...FLAT }));
    return g;
  });
}

/** The postmark: rings and waves of ink, flat. */
export function postmark() {
  return part('postmark', () => {
    const g = group();
    g.add(P(G.tor(0.17, 0.008, 3, 28), '#3d2b55', 0, 0.002, 0, { r: [PI / 2, 0, 0], ...FLAT }));
    g.add(P(G.tor(0.12, 0.006, 3, 24), '#3d2b55', 0, 0.002, 0, { r: [PI / 2, 0, 0], ...FLAT }));
    g.add(P(pieceGeo(1, 6), '#3d2b55', -0.01, 0.002, 0.01, { s: [0.08, 0.08, 0.004], r: [-PI / 2, 0, 0], ...FLAT }));
    for (let k = 0; k < 3; k++) {
      const pts = [];
      for (let i = 0; i <= 8; i++) pts.push([-0.22 - i * 0.05, 0.002, -0.07 + k * 0.07 + Math.sin(i * 1.4) * 0.018]);
      g.add(P(bar(pts, 0.006, { sides: 3 }), '#3d2b55', 0, 0, 0, FLAT));
    }
    return g;
  });
}
