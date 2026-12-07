// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// This file: the buildings and monuments of Paris. Each keeps the name, the arguments, the
// footprint and the origin of the model it replaces, and every point a little scene measures on
// it (those are marked SCENE below: change them and the scene no longer fits).
import * as THREE from 'three';
import {
  G, P, group, mat, glow, frustum, ridgeRoof, archWall, pierced, openings, turned, squareDome, column, bar,
  cornice, dentils, railing,
} from '../../kit.js';
import { live, ghost, fuse, personParts, perched, flight, dice, SKIN, sinceOf, cycle, smooth } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const K = {
  cream: '#f8ead0', shade: '#e9d6b0', dark: '#cdb68c', stone: '#e7dcc8', stoneShade: '#d5c7ab', carved: '#fff8ea',
  slate: '#5b7fb5', slateDark: '#40608f', zinc: '#8fa3bd', white: '#fffaf0', snow: '#f6f6fb',
  red: '#e4483c', redDark: '#b3332d', blue: '#3a6fd4', yellow: '#ffcb47', green: '#2fb85a',
  window: '#3d5b8a', night: '#4b4038', iron: '#4b3f52', wood: '#c9925e', woodDark: '#7f3b2a',
  glass: '#9fdff0', glassDeep: '#57bfd9', leaf: '#2fc257', leafDark: '#1c9c48', leafLight: '#84e04f',
  copper: '#4fb89c', copperDark: '#3a9c84', bronze: '#3f9e86', bronzeDark: '#2f7f6c', concrete: '#dcd8e4',
};
const FLAT = { noCast: true };
const STILL = { t: 0, since: -1, party: 0 };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o = null, w = 7, h = 5) => P(G.sph(mm(r), w, h), c, x, y, z, o);
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const pane = (c = K.glass) => mat(c, { emissive: K.glassDeep, emissiveIntensity: 0.28 });
const lamp = () => glow('#ffe08a', '#ffb84a', 0.8);
const puffMat = () => mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false });

function tone(hex, lightness) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, lightness);
  return `#${c.getHexString()}`;
}

/** A round bar from a to b ([x, y, z] each), of radius r0 at a and r1 at b. */
function rod(a, b, r0, r1, color, seg = 6, o = null) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  return P(G.cyl(mm(r1), mm(r0), mm(len), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
    { ...o, r: [Math.atan2(dz, dy), 0, -Math.asin(dx / len)] });
}

/** The same parts on several sides of a square thing: `make(k)` gives the meshes of the side that faces +z. */
function fourSides(g, make, sides = [0, 1, 2, 3]) {
  for (const k of sides) {
    const side = group(0, 0, 0, ...make(k));
    side.rotation.y = k * RIGHT;
    g.add(side);
  }
}

/** A peg person, smaller than life, standing at x, y, z. */
function figure(g, x, y, z, body, { head = SKIN[0], hat = null, s = 0.55, turn = 0 } = {}) {
  const who = group(x, y, z, ...personParts(body, { head, hat }));
  who.scale.setScalar(s);
  who.rotation.y = turn;
  g.add(who);
  return who;
}

/** A carved figure on a block, `h` high in all, its feet at x, y, z. */
function statue(x, y, z, h = 0.08, color = K.carved, lean = 0) {
  const k = h / 0.08;
  return [
    box(0.026 * k, 0.012 * k, 0.026 * k, color, x, y + 0.006 * k, z),
    cyl(0.008 * k, 0.013 * k, 0.05 * k, 5, color, x, y + 0.037 * k, z, { r: [0, 0, lean] }),
    ball(0.0095 * k, color, x - lean * 0.05 * k, y + 0.07 * k, z, null, 6, 4),
  ];
}

// ---------------------------------------------------------------- the Concorde obelisk

/**
 * The obelisk of Luxor: pink granite on its pedestal, a column of signs cut down every face, the
 * gilded drawings of how it was raised, the gilded tip.
 */
export function obelisk() {
  const g = group();
  const LIME = '#f3e6cc';
  const LIME_SHADE = '#e2d1b1';
  const GRANITE = '#e9bfa2';
  const CUT = '#cf9779';
  const gilt = glow('#ffc93c', '#ffb300', 0.6);
  g.add(box(0.09, 0.01, 0.09, LIME_SHADE, 0, 0.005, 0));
  g.add(box(0.074, 0.01, 0.074, LIME, 0, 0.015, 0));
  g.add(box(0.058, 0.012, 0.058, LIME_SHADE, 0, 0.026, 0));
  g.add(box(0.048, 0.05, 0.048, LIME, 0, 0.057, 0));
  g.add(box(0.057, 0.008, 0.057, LIME_SHADE, 0, 0.086, 0));
  g.add(box(0.045, 0.008, 0.045, LIME, 0, 0.094, 0));
  const FOOT = 0.098;
  const H = 0.285;
  const W0 = 0.04;
  const W1 = 0.025;
  g.add(P(frustum(W0, W0, W1, W1, H), GRANITE, 0, FOOT, 0));
  g.add(P(frustum(W1, W1, 0.002, 0.002, 0.042), gilt, 0, FOOT + H, 0));
  const lean = Math.atan2((W0 - W1) / 2, H);
  // The signs, [width, height, offset]: bars, uprights, squares, pairs.
  const SIGNS = [[0.014, 0.004, 0], [0.005, 0.016, -0.004], [0.011, 0.011, 0], [0.005, 0.013, 0.004], [0.015, 0.005, 0], [0.008, 0.008, -0.003], [0.004, 0.018, 0], [0.013, 0.004, 0.001], [0.009, 0.012, 0]];
  fourSides(g, (k) => {
    const parts = [
      box(0.03, 0.003, 0.002, gilt, 0, 0.044, 0.0245, FLAT),
      box(0.009, 0.009, 0.002, gilt, -0.009, 0.064, 0.0245, FLAT),
      box(0.02, 0.003, 0.002, gilt, 0.007, 0.062, 0.0245, { r: [0, 0, 0.55], noCast: true }),
    ];
    let y = 0.016;
    for (let i = 0; i < 9; i++) {
      const [w, h, dx] = SIGNS[(i + k * 2) % SIGNS.length];
      const half = W0 / 2 - ((W0 - W1) / 2) * ((y + h / 2) / H);
      const fit = half / (W0 / 2);
      parts.push(box(w * fit, h, 0.002, CUT, dx * fit, FOOT + y + h / 2, half, { r: [-lean, 0, 0], noCast: true }));
      y += h + 0.0175;
    }
    return parts;
  });
  return g;
}

// ---------------------------------------------------------------- the Statue of Liberty

/**
 * The small Liberty of the Isle of Swans, in green copper on her stone pedestal: the robe and its
 * folds, the crown of seven rays, the tablet in one arm and the torch held high in the other.
 * SCENE (swanLake): the flame of the torch is at x 0.135, y 1.25, z 0.
 */
export function liberty() {
  const g = group();
  const cu = K.copper;
  const fold = K.copperDark;
  // The pedestal: three steps, a tapering shaft with a bronze plate on each face, a cornice.
  g.add(box(0.26, 0.03, 0.26, K.dark, 0, 0.015, 0));
  g.add(box(0.225, 0.03, 0.225, K.shade, 0, 0.045, 0));
  g.add(box(0.2, 0.026, 0.2, K.stone, 0, 0.073, 0));
  g.add(P(frustum(0.18, 0.18, 0.15, 0.15, 0.31), K.stone, 0, 0.086, 0));
  g.add(...cornice(0.15, 0.15, 0.396, K.shade, { steps: 3, out: 0.03, h: 0.012 }));
  g.add(box(0.19, 0.028, 0.19, K.stone, 0, 0.446, 0));
  fourSides(g, () => [
    box(0.096, 0.15, 0.006, K.shade, 0, 0.24, 0.0825, { r: [-0.048, 0, 0], noCast: true }),
    box(0.076, 0.13, 0.006, K.bronzeDark, 0, 0.24, 0.0845, { r: [-0.048, 0, 0], noCast: true }),
    P(G.tor(0.021, 0.006, 4, 8), gold(), 0, 0.255, 0.088, { r: [-0.048, 0, 0], noCast: true }),
    box(0.04, 0.006, 0.004, gold(), 0, 0.2, 0.089, { r: [-0.048, 0, 0], noCast: true }),
  ]);

  // The figure, built from her feet up and set on the pedestal a little over life size.
  const lady = group(0, 0.46, 0);
  lady.scale.setScalar(1.08);
  g.add(lady);
  // Her robe, wider at the hem and gathered at the waist, a little flattened front to back.
  lady.add(P(turned([[0, 0], [0.09, 0], [0.094, 0.02], [0.078, 0.15], [0.062, 0.3], [0.058, 0.37], [0.07, 0.415], [0.062, 0.44], [0.028, 0.468], [0, 0.468]], 9), cu, 0, 0, 0, { s: [1, 1, 0.86] }));
  // The folds: three pleats down the skirt and the mantle thrown across from hip to shoulder.
  for (const [x, top] of [[-0.034, 0.2], [0, 0.23], [0.034, 0.19]]) {
    lady.add(rod([x * 1.25, 0.012, 0.079 - Math.abs(x) * 0.28], [x * 0.8, top, 0.063 - Math.abs(x) * 0.25], 0.009, 0.005, fold, 4));
  }
  lady.add(P(bar([[-0.062, 0.2, 0.03], [-0.03, 0.27, 0.058], [0.02, 0.36, 0.056], [0.058, 0.425, 0.022]], 0.013, { sides: 5 }), fold));
  lady.add(P(bar([[-0.03, 0.03, -0.07], [-0.01, 0.2, -0.058], [0.02, 0.38, -0.048]], 0.011, { sides: 4 }), fold));
  // Head, hair and the crown.
  lady.add(cyl(0.02, 0.026, 0.034, 6, cu, 0, 0.478, 0));
  lady.add(ball(0.04, cu, 0, 0.525, 0.002, { s: [0.92, 1.06, 0.96] }, 8, 6));
  lady.add(ball(0.022, fold, 0, 0.52, -0.036, null, 6, 4));
  lady.add(cyl(0.042, 0.042, 0.012, 8, fold, 0, 0.545, 0.002));
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.4;
    lady.add(P(G.cone(0.0085, 0.066, 4), cu, Math.sin(a) * 0.066, 0.535 + Math.cos(a) * 0.066, 0.006, { r: [0, 0, -a] }));
  }
  // The arm with the torch. SCENE: the flame stands at (0.135, 1.25, 0) on the pedestal's own scale.
  lady.add(rod([0.046, 0.42, 0], [0.082, 0.505, 0], 0.031, 0.024, fold, 6));
  lady.add(rod([0.074, 0.48, 0], [0.121, 0.63, 0], 0.022, 0.015, cu, 6));
  lady.add(ball(0.018, cu, 0.123, 0.636, 0, null, 6, 4));
  lady.add(cyl(0.008, 0.006, 0.05, 5, cu, 0.125, 0.657, 0));
  lady.add(cyl(0.029, 0.012, 0.024, 7, cu, 0.125, 0.69, 0));
  lady.add(cyl(0.032, 0.032, 0.006, 7, fold, 0.125, 0.704, 0));
  lady.add(P(turned([[0, 0], [0.017, 0.006], [0.021, 0.024], [0.013, 0.05], [0, 0.076]], 6), glow('#ffcb47', '#ff9a1f', 0.8), 0.125, 0.705, 0, FLAT));
  // The other arm, bent, and the tablet held against it.
  lady.add(rod([-0.058, 0.425, 0], [-0.084, 0.31, 0.02], 0.026, 0.02, fold, 6));
  lady.add(rod([-0.084, 0.31, 0.02], [-0.06, 0.325, 0.07], 0.018, 0.015, cu, 6));
  lady.add(box(0.056, 0.09, 0.015, cu, -0.07, 0.36, 0.076, { r: [-0.22, 0.3, 0.12] }));
  lady.add(box(0.036, 0.004, 0.004, fold, -0.068, 0.375, 0.085, { r: [-0.22, 0.3, 0.12], noCast: true }));
  lady.add(box(0.036, 0.004, 0.004, fold, -0.068, 0.355, 0.089, { r: [-0.22, 0.3, 0.12], noCast: true }));
  // Gulls: one on the pedestal, one on the lowest step.
  g.add(perched('liberty', [[0.074, 0.46, 0.074], [-0.1, 0.03, 0.108]], '#fffaf0', '#fffaf0'));
  return g;
}

// ---------------------------------------------------------------- the July Column

/** The Génie of Liberty, gilt, poised on one foot on its globe: the globe's foot at y = 0. */
function genieParts() {
  const paint = gold();
  const bright = glow('#ffe27a', '#ffb300', 0.9);
  const GLOBE = 0.04;
  const TOE = GLOBE * 2 - 0.004;
  const HIP = TOE + 0.092;
  const NECK = HIP + 0.088;
  return [
    ball(GLOBE, paint, 0, GLOBE, 0, null, 8, 6),
    // the standing leg, the one flung back, the body leaning into its stride
    rod([0.002, TOE, 0.004], [-0.008, HIP, 0], 0.006, 0.013, paint, 5),
    rod([0.01, HIP, -0.004], [0.018, HIP - 0.04, -0.072], 0.013, 0.006, paint, 5),
    rod([0, HIP - 0.008, 0], [0, NECK, 0.022], 0.016, 0.021, paint, 6),
    ball(0.017, paint, 0, NECK + 0.02, 0.03, null, 6, 5),
    P(G.cone(0.006, 0.016, 4), bright, 0, NECK + 0.042, 0.034, FLAT),
    // the torch held high, and the broken chain trailing from the other hand
    rod([0.02, NECK - 0.008, 0.02], [0.05, NECK + 0.064, 0.05], 0.007, 0.006, paint, 5),
    P(G.cone(0.011, 0.034, 5), bright, 0.053, NECK + 0.086, 0.053, FLAT),
    rod([-0.02, NECK - 0.008, 0.016], [-0.066, NECK - 0.04, -0.012], 0.007, 0.006, paint, 5),
    P(bar([[-0.066, NECK - 0.04, -0.012], [-0.074, NECK - 0.07, -0.016], [-0.066, NECK - 0.096, -0.01], [-0.072, NECK - 0.118, -0.014]], 0.004, { sides: 4 }), paint, 0, 0, 0, FLAT),
    // the wings, lifted
    ...[-1, 1].map((sx) => P(G.cone(0.034, 0.15, 4), paint, sx * 0.05, NECK + 0.03, -0.045, { r: [-0.55, 0, -sx * 0.7], s: [1, 1, 0.32] })),
    ...[-1, 1].map((sx) => P(G.cone(0.022, 0.09, 4), paint, sx * 0.032, NECK - 0.02, -0.04, { r: [-0.9, 0, -sx * 0.9], s: [1, 1, 0.32] })),
  ];
}

/**
 * Bastille: the bronze column on its round marble base, banded with the names in gold, a gallery
 * round its capital and the gilded Génie on top. `bare` leaves the figure off, for the little
 * scene that has it fly (finalesOuter.js). SCENE (genie): the gallery floor is at y = 1.46, clear
 * in the middle, and the figure the scene brings stands its ball there.
 */
export function julyColumn({ bare = false } = {}) {
  const g = group();
  const bronze = K.bronze;
  const deep = K.bronzeDark;
  // The round base: a kerb with its iron fence, a step, the marble drum with the doors of the vault.
  g.add(P(turned([[0, 0], [0.4, 0], [0.4, 0.02], [0.362, 0.03], [0, 0.03]], 16), K.shade));
  g.add(P(turned([[0, 0], [0.33, 0], [0.33, 0.018], [0.318, 0.026], [0, 0.026]], 16), K.cream, 0, 0.03, 0));
  g.add(P(turned([[0, 0], [0.284, 0], [0.284, 0.014], [0.27, 0.02], [0.27, 0.088], [0.288, 0.096], [0.288, 0.108], [0.262, 0.116], [0, 0.116]], 16), K.white, 0, 0.056, 0));
  const RAIL = 0.382;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    g.add(cyl(0.004, 0.005, 0.05, 4, K.iron, Math.cos(a) * RAIL, 0.055, Math.sin(a) * RAIL, FLAT));
    g.add(P(G.cone(0.007, 0.016, 4), gold(), Math.cos(a) * RAIL, 0.088, Math.sin(a) * RAIL, FLAT));
  }
  for (const y of [0.048, 0.074]) g.add(P(G.tor(RAIL, 0.0035, 4, 16), K.iron, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  fourSides(g, () => [
    P(pierced(0.078, 0.086, 0.012, [[0, 0, 0.042, 0.046, 1]]), K.shade, 0, 0.066, 0.262, FLAT),
    box(0.05, 0.07, 0.004, deep, 0, 0.1, 0.266, FLAT),
    ball(0.006, gold(), 0.012, 0.094, 0.269, FLAT, 5, 4),
  ]);
  // The square pedestal: bronze plates with their wreaths, a rooster at each corner.
  g.add(box(0.275, 0.026, 0.275, K.shade, 0, 0.185, 0));
  g.add(box(0.232, 0.132, 0.232, K.white, 0, 0.264, 0));
  g.add(...cornice(0.232, 0.232, 0.33, K.shade, { steps: 3, out: 0.022, h: 0.01 }));
  fourSides(g, (k) => [
    box(0.156, 0.092, 0.006, deep, 0, 0.264, 0.117, FLAT),
    ...(k % 2
      ? [box(0.1, 0.006, 0.004, gold(), 0, 0.284, 0.121, FLAT), box(0.07, 0.006, 0.004, gold(), 0, 0.264, 0.121, FLAT), box(0.1, 0.006, 0.004, gold(), 0, 0.244, 0.121, FLAT)]
      : [P(G.tor(0.026, 0.007, 4, 10), gold(), 0, 0.264, 0.121, FLAT), ball(0.01, gold(), 0, 0.264, 0.121, FLAT, 6, 4)]),
  ]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cock = group(sx * 0.112, 0.36, sz * 0.112);
      cock.rotation.y = Math.atan2(sx, sz);
      cock.add(ball(1, gold(), 0, 0.02, 0, { s: [0.014, 0.017, 0.02] }, 6, 4));
      cock.add(ball(0.01, gold(), 0, 0.042, 0.014, null, 5, 4));
      cock.add(P(G.cone(0.012, 0.036, 4), gold(), 0, 0.036, -0.02, { r: [-0.7, 0, 0], s: [0.45, 1, 1] }));
      cock.add(P(G.cone(0.005, 0.012, 3), glow('#ff6a4d', '#ff3d1f', 0.5), 0, 0.055, 0.014, FLAT));
      g.add(cock);
    }
  }
  // The shaft: its foot mouldings, three drums of names, the collars between them.
  g.add(P(turned([[0, 0], [0.118, 0], [0.123, 0.012], [0.108, 0.024], [0.108, 0.032], [0.1, 0.044], [0, 0.044]], 12), deep, 0, 0.36, 0));
  const R0 = 0.094;
  const R1 = 0.07;
  const SHAFT = 0.404;
  const TOP = 1.36;
  const rAt = (y) => R0 + (R1 - R0) * ((y - SHAFT) / (TOP - SHAFT)) ** 1.25;
  g.add(P(turned([[0, 0], [R0, 0], [mm(rAt(0.72)), 0.316], [mm(rAt(1.04)), 0.636], [R1, mm(TOP - SHAFT)], [0, mm(TOP - SHAFT)]], 12), bronze, 0, SHAFT, 0));
  for (const y of [0.64, 0.9, 1.14]) {
    const r = rAt(y);
    g.add(cyl(r + 0.011, r + 0.013, 0.03, 12, deep, 0, y, 0));
    g.add(cyl(r + 0.015, r + 0.015, 0.007, 12, gold(), 0, y, 0, FLAT));
    for (let i = 0; i < 4; i++) g.add(ball(0.012, gold(), Math.sin(i * RIGHT) * (r + 0.014), y, Math.cos(i * RIGHT) * (r + 0.014), FLAT, 5, 4));
  }
  // The names: short gold lines down every other face of each drum.
  [[0.44, 0.61], [0.675, 0.87], [0.93, 1.115], [1.165, 1.33]].forEach(([y0, y1], drum) => {
    const rows = Math.round((y1 - y0) / 0.034);
    for (let i = 0; i < 12; i += 2) {
      const a = ((i + (drum % 2) + 0.5) / 12) * TAU;
      for (let row = 0; row < rows; row++) {
        const y = y0 + ((row + 0.5) * (y1 - y0)) / rows;
        const r = rAt(y) * Math.cos(Math.PI / 12) + 0.0005;
        g.add(box(0.024 - (row % 3) * 0.004, 0.006, 0.003, gold(), Math.sin(a) * r, y, Math.cos(a) * r, { r: [0, a, 0], noCast: true }));
      }
    }
  });
  // The capital and the gallery round its top.
  g.add(P(turned([[0, 0], [0.078, 0], [0.084, 0.01], [0.074, 0.018], [0.076, 0.03], [0.096, 0.058], [0.11, 0.07], [0, 0.07]], 12), bronze, 0, TOP - 0.004, 0));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    g.add(P(G.cone(0.013, 0.04, 4), gold(), Math.sin(a) * 0.084, TOP + 0.036, Math.cos(a) * 0.084, { r: [0.5 * Math.cos(a), 0, -0.5 * Math.sin(a)], noCast: true }));
  }
  g.add(box(0.226, 0.03, 0.226, deep, 0, 1.445, 0)); // SCENE: its top is the perch, y = 1.46
  fourSides(g, () => railing(0.214, 0.028, deep, { pitch: 0.027, bar: 0.006, y: 1.46, z: 0.104 }));
  if (bare) return g;
  // The lantern, and the Génie on its globe.
  g.add(P(turned([[0, 0], [0.052, 0], [0.052, 0.008], [0.036, 0.014], [0.034, 0.044], [0.046, 0.05], [0.046, 0.056], [0.022, 0.07], [0, 0.07]], 8), bronze, 0, 1.46, 0));
  const figureTop = group(0, 1.522, 0, ...genieParts());
  g.add(figureTop);
  return g;
}

// ---------------------------------------------------------------- the windmill of Montmartre

const CAT = '#2b2633';
const catEye = () => glow('#ffe27a', '#ffd000', 1);

/** A black cat sitting, front to +z, about 0.13 tall, its tail curled up beside it. */
const catSitting = () => [
  ball(1, CAT, 0, 0.036, 0, { s: [0.03, 0.04, 0.034] }),
  ball(0.025, CAT, 0, 0.09, 0.012),
  ...[-1, 1].flatMap((s) => [
    P(G.cone(0.011, 0.026, 4), CAT, s * 0.015, 0.118, 0.012, FLAT),
    ball(0.006, catEye(), s * 0.01, 0.094, 0.034, FLAT, 5, 4),
  ]),
  P(bar([[0.018, 0.012, -0.022], [0.044, 0.016, -0.028], [0.052, 0.05, -0.022], [0.04, 0.084, -0.018]], 0.006, { sides: 4 }), CAT, 0, 0, 0, FLAT),
];

/**
 * The same cat holding on for dear life: spread flat against the plane z = 0, head toward +y,
 * looking back over its shoulder at whoever is watching.
 */
const catClinging = () => [
  ball(1, CAT, 0, 0, 0.02, { s: [0.027, 0.042, 0.02] }),
  ball(0.023, CAT, 0, 0.052, 0.024),
  ...[-1, 1].flatMap((s) => [
    P(G.cone(0.01, 0.024, 4), CAT, s * 0.014, 0.078, 0.022, FLAT),
    ball(0.0075, catEye(), s * 0.01, 0.056, 0.044, FLAT, 5, 4),
    box(0.011, 0.04, 0.011, CAT, s * 0.032, 0.03, 0.01, { r: [0, 0, -s * 0.75], noCast: true }),
    box(0.011, 0.04, 0.011, CAT, s * 0.03, -0.034, 0.01, { r: [0, 0, s * 0.6], noCast: true }),
  ]),
  P(bar([[0, -0.036, 0.02], [0.012, -0.062, 0.026], [-0.004, -0.086, 0.03], [0.008, -0.1, 0.034]], 0.0055, { sides: 4 }), CAT, 0, 0, 0, FLAT),
];

/** The four sails as they stand at rest, about the hub at the origin, in the plane z = 0. */
const sailParts = () => {
  const WOOD = K.woodDark;
  const parts = [
    cyl(0.04, 0.04, 0.012, 8, WOOD, 0, 0, 0, { r: [RIGHT, 0, 0] }),
    ball(0.028, gold(), 0, 0, 0.012, null, 6, 4),
  ];
  for (let i = 0; i < 4; i++) {
    const b = i * RIGHT;
    const c = Math.cos(b);
    const s = Math.sin(b);
    const put = (mesh) => {
      const { x, y } = mesh.position;
      mesh.position.set(x * c - y * s, x * s + y * c, mesh.position.z);
      mesh.rotation.z = b;
      parts.push(mesh);
    };
    put(box(0.02, 0.385, 0.014, WOOD, 0, 0.2, 0));
    put(box(0.008, 0.29, 0.008, WOOD, 0.106, 0.24, 0));
    put(box(0.005, 0.28, 0.005, WOOD, 0.058, 0.24, 0, FLAT));
    for (let j = 0; j < 6; j++) put(box(0.1, 0.007, 0.007, WOOD, 0.058, 0.1 + j * 0.056, 0, FLAT));
    // the cloth, reefed back from the two inner bays, and a red band where it is tied
    put(box(0.09, 0.166, 0.003, K.white, 0.058, 0.296, -0.003));
    put(box(0.09, 0.05, 0.003, K.red, 0.058, 0.184, -0.003));
    put(ball(0.008, gold(), 0, 0.398, 0.004, FLAT, 5, 4));
    put(ball(0.008, gold(), 0.106, 0.39, 0.004, FLAT, 5, 4));
  }
  return parts;
};

/**
 * The red windmill of Montmartre: a ten-sided tower on a stone base, a gallery round it with the
 * miller at the rail, a bell-shaped cap with a fantail behind, lattice sails that turn across all
 * four tiles. With `cat`, a black cat sits on the cap, and when the face is finished it takes a
 * ride on a sail, which goes round a good deal faster than it had in mind; it does so again every
 * `every` seconds. The sails stand clear of the mill, and the cat rides on their front.
 */
export function moulin({ cat = false, every = 14 } = {}) {
  const g = group();
  const TURN = Math.PI / 10; // ten sides, one of them square to the front
  const WOOD = K.woodDark;
  const FOOT = 0.08;
  const SHAPE = [[0.178, 0], [0.16, 0.1], [0.14, 0.25], [0.126, 0.38], [0.12, 0.41]];
  /** How far a face of the tower is from the axis at height y. */
  const wallAt = (y) => {
    const h = Math.min(0.41, Math.max(0, y - FOOT));
    let i = 0;
    while (i < SHAPE.length - 2 && SHAPE[i + 1][1] < h) i += 1;
    const [r0, y0] = SHAPE[i];
    const [r1, y1] = SHAPE[i + 1];
    return (r0 + ((r1 - r0) * (h - y0)) / (y1 - y0)) * Math.cos(TURN);
  };
  const round = { r: [0, TURN, 0] };

  // The stone base, with a few of its stones standing proud, and the steps up to the door.
  g.add(P(turned([[0, 0], [0.22, 0], [0.22, 0.022], [0.206, 0.03], [0.2, 0.07], [0.186, 0.08], [0, 0.08]], 10), K.cream, 0, 0, 0, round));
  for (const [k, y, w] of [[1, 0.05, 0.05], [3, 0.042, 0.04], [4, 0.056, 0.05], [6, 0.046, 0.045], [8, 0.054, 0.05], [9, 0.04, 0.04]]) {
    const a = k * 2 * TURN;
    g.add(box(w, 0.018, 0.006, K.shade, Math.sin(a) * 0.1915, y, Math.cos(a) * 0.1915, { r: [0, a, 0], noCast: true }));
  }
  g.add(box(0.11, 0.028, 0.05, K.shade, 0, 0.014, 0.22));
  g.add(box(0.09, 0.056, 0.03, K.shade, 0, 0.028, 0.208));

  // The tower.
  g.add(P(turned([[0, 0], ...SHAPE, [0, 0.41]], 10), K.red, 0, FOOT, 0, round));
  g.add(cyl(0.181, 0.184, 0.016, 10, K.white, 0, FOOT + 0.008, 0, round));
  g.add(cyl(0.128, 0.129, 0.02, 10, K.white, 0, 0.462, 0, round));
  // The door in its white porch, and the windows: one of them lit.
  g.add(P(pierced(0.086, 0.118, 0.03, [[0, 0, 0.046, 0.066, 1]]), K.white, 0, FOOT, 0.156));
  g.add(box(0.05, 0.092, 0.004, WOOD, 0, FOOT + 0.046, 0.176, FLAT));
  g.add(ball(0.005, gold(), 0.012, FOOT + 0.044, 0.179, FLAT, 5, 4));
  const windowAt = (k, y, kind) => {
    const a = k * 2 * TURN;
    const r = wallAt(y);
    const w = group(Math.sin(a) * r, y, Math.cos(a) * r);
    w.rotation.order = 'YXZ';
    w.rotation.set(-0.13, a, 0);
    if (kind === 'round') {
      w.add(cyl(0.021, 0.021, 0.012, 8, K.white, 0, 0, 0, { r: [RIGHT, 0, 0] }));
      w.add(cyl(0.013, 0.013, 0.014, 8, K.window, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
    } else {
      w.add(box(0.044, 0.06, 0.012, K.white, 0, 0, 0));
      w.add(box(0.028, 0.044, 0.014, kind === 'lit' ? lamp() : K.window, 0, 0, 0, FLAT));
      w.add(box(0.004, 0.044, 0.016, K.white, 0, 0, 0, FLAT));
      w.add(box(0.052, 0.006, 0.02, K.white, 0, -0.031, 0.003, FLAT));
    }
    g.add(w);
  };
  windowAt(0, 0.365, 'lit');
  windowAt(3, 0.31);
  windowAt(7, 0.31);
  windowAt(5, 0.37);
  windowAt(2, 0.425, 'round');
  windowAt(8, 0.425, 'round');

  // The gallery: a deck on struts, a white rail round it, and the miller looking out.
  const DECK = 0.2;
  g.add(cyl(0.18, 0.176, 0.012, 10, K.wood, 0, DECK + 0.006, 0, round));
  for (let i = 0; i < 10; i++) {
    const a = (2 * i + 1) * TURN;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    g.add(rod([sa * 0.148, DECK - 0.045, ca * 0.148], [sa * 0.172, DECK + 0.002, ca * 0.172], 0.005, 0.005, WOOD, 4, FLAT));
    g.add(box(0.007, 0.036, 0.007, K.white, sa * 0.175, DECK + 0.03, ca * 0.175, { r: [0, a, 0], noCast: true }));
  }
  g.add(P(G.tor(0.175, 0.0045, 4, 10), K.white, 0, DECK + 0.048, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.tor(0.175, 0.003, 4, 10), K.white, 0, DECK + 0.028, 0, { r: [RIGHT, 0, 0], noCast: true }));
  figure(g, Math.sin(1.25) * 0.163, DECK + 0.012, Math.cos(1.25) * 0.163, K.white, { head: SKIN[1], hat: K.red, s: 0.5, turn: 1.25 });

  // The cap: a bell of ten gores, the housing the windshaft comes out of, the fantail behind.
  const CAP = 0.47;
  const CROWN = CAP + 0.18;
  g.add(P(turned([[0, 0], [0.15, 0], [0.156, 0.016], [0.12, 0.056], [0.078, 0.122], [0.05, 0.166], [0.045, 0.18], [0, 0.18]], 10), K.redDark, 0, CAP, 0, round));
  g.add(cyl(0.158, 0.158, 0.007, 10, K.white, 0, CAP + 0.0125, 0, round));
  // the lamps of the Moulin Rouge, one at every corner of the eaves
  for (let i = 0; i < 10; i++) {
    const a = (2 * i + 1) * TURN;
    g.add(ball(0.009, lamp(), Math.sin(a) * 0.16, CAP + 0.006, Math.cos(a) * 0.16, FLAT, 5, 4));
  }
  const HUB = 0.535;
  const SAIL_Z = 0.214;
  g.add(box(0.058, 0.05, 0.062, WOOD, 0, HUB, 0.13));
  g.add(P(ridgeRoof(0.074, 0.074, 0.026), K.redDark, 0, HUB + 0.025, 0.128));
  g.add(cyl(0.015, 0.019, 0.07, 6, WOOD, 0, HUB, 0.178, { r: [RIGHT, 0, 0] }));
  const FAN = [0, CAP + 0.132, -0.2];
  for (const sx of [-1, 1]) g.add(rod([sx * 0.034, CAP + 0.05, -0.122], [sx * 0.004, FAN[1], FAN[2] + 0.008], 0.005, 0.004, WOOD, 4));
  g.add(rod([0, CAP + 0.14, -0.07], [0, FAN[1], FAN[2] + 0.008], 0.004, 0.004, WOOD, 4, FLAT));
  const fan = fuse('moulin-fan', () => [
    cyl(0.009, 0.009, 0.014, 6, gold(), 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }),
    ...[0, 1, 2, 3, 4, 5].map((j) => box(0.016, 0.046, 0.003, j % 2 ? K.white : K.red, Math.sin((j * TAU) / 6) * 0.032, Math.cos((j * TAU) / 6) * 0.032, 0, { r: [0, 0, (-j * TAU) / 6] })),
  ]);
  fan.position.set(FAN[0], FAN[1], FAN[2]);
  g.add(fan);

  // The sails, on the end of the windshaft and well clear of the gallery behind them.
  const sails = fuse('moulin-sails', sailParts);
  sails.position.set(0, HUB, SAIL_Z);
  g.add(sails);

  let sitting = null;
  let riding = null;
  if (cat) {
    sitting = ghost(fuse('moulin-cat-sitting', catSitting));
    sitting.position.set(0, CROWN, 0);
    g.add(sitting);
    // On the sail that points up at rest: flat on the front of its cloth, paws over both edges.
    riding = ghost(fuse('moulin-cat-clinging', catClinging));
    riding.position.set(0.058, 0.25, 0.006);
    riding.visible = false;
    sails.add(riding);
  } else {
    // Nobody up there: a weather vane.
    g.add(cyl(0.004, 0.004, 0.08, 4, K.iron, 0, CROWN + 0.04, 0, FLAT));
    g.add(ball(0.012, gold(), 0, CROWN + 0.084, 0, FLAT, 6, 4));
    g.add(box(0.08, 0.005, 0.005, K.iron, 0, CROWN + 0.058, 0, FLAT));
    g.add(P(G.cone(0.012, 0.03, 4), gold(), 0.05, CROWN + 0.058, 0, { r: [0, 0, -RIGHT], s: [1, 1, 0.4], noCast: true }));
    g.add(box(0.022, 0.022, 0.004, gold(), -0.042, CROWN + 0.058, 0, FLAT));
  }
  const RIDE = 6.5;
  g.userData.tick = (env, ph) => {
    const c = cat ? cycle(sinceOf(env), 0.3, every) : -1;
    // the ride: six turns more than the sails would have made, gathering speed and losing it again
    const k = c < 0 ? 0 : Math.min(1, c / RIDE);
    sails.rotation.z = env.t * (0.8 + env.party * 2.5) + ph + Math.PI * 12 * (k - Math.sin(Math.PI * 2 * k) / (Math.PI * 2));
    fan.rotation.z = -env.t * 5;
    if (!cat) return;
    const on = c >= 0 && c < RIDE;
    riding.visible = on;
    sitting.visible = !on;
    if (on) riding.scale.setScalar(1.5 * Math.min(1, c / 0.25, (RIDE - c) / 0.25));
    // back on the cap, and the mill is still going round as far as the cat can tell
    const dizzy = c >= RIDE ? 1 - smooth((c - RIDE) / 4) : 0;
    sitting.scale.setScalar(1.5 * (c >= RIDE ? Math.min(1, (c - RIDE) / 0.25) : 1));
    sitting.rotation.set(Math.sin(env.t * 5) * 0.25 * dizzy, c >= RIDE ? dizzy * 6 : 0, Math.cos(env.t * 5) * 0.25 * dizzy);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the train

/**
 * A steam train along local X, its engine at the +X end: a tank engine with a brass dome, a tall
 * chimney that smokes and a driver at the cab window, and `cars - 1` carriages behind it in the
 * same colour. Every part is a mesh of its own directly under the group, so that a scene can fuse
 * the train into one figure and drive it.
 */
export function train({ color = K.red, cars = 3 } = {}) {
  const g = group();
  const n = Math.max(1, Math.round(cars));
  const DARK = '#3a3340';
  const top = tone(color, -0.17);
  const brass = gold();
  const across = { r: [RIGHT, 0, 0] };
  const along = { r: [0, 0, RIGHT] };
  const wheel = (x, r, z) => {
    g.add(cyl(r, r, 0.008, 10, DARK, x, r, z, across));
    g.add(cyl(r * 0.5, r * 0.5, 0.01, 6, K.cream, x, r, z, { r: [RIGHT, 0, 0], noCast: true }));
  };

  // The carriages: windows cut in both sides, a waist stripe, a roof with its vents, bellows between.
  const holes = openings(0.206, 5, 1, { y: 0.008, wide: 0.026, tall: 0.022, margin: 0.016 });
  for (let i = 0; i < n - 1; i++) {
    const x = (i - (n - 1) / 2) * 0.24;
    g.add(box(0.196, 0.012, 0.066, DARK, x, 0.034, 0));
    for (const dx of [-0.062, 0.062]) for (const sz of [-1, 1]) wheel(x + dx, 0.016, sz * 0.036);
    g.add(box(0.206, 0.032, 0.084, color, x, 0.056, 0));
    g.add(box(0.208, 0.005, 0.086, K.cream, x, 0.0705, 0, FLAT));
    g.add(box(0.194, 0.04, 0.068, '#cfeaf5', x, 0.092, 0, FLAT));
    g.add(P(pierced(0.206, 0.04, 0.007, holes), color, x, 0.072, 0.035));
    g.add(P(pierced(0.206, 0.04, 0.007, holes), color, x, 0.072, -0.035, { r: [0, Math.PI, 0] }));
    for (const sx of [-1, 1]) g.add(box(0.007, 0.04, 0.084, color, x + sx * 0.0995, 0.092, 0));
    g.add(P(frustum(0.212, 0.09, 0.2, 0.05, 0.014), top, x, 0.112, 0));
    for (const dx of [-0.05, 0.05]) g.add(box(0.022, 0.006, 0.022, DARK, x + dx, 0.128, 0, FLAT));
    g.add(box(0.036, 0.046, 0.05, DARK, x + 0.12, 0.078, 0));
  }

  // The engine.
  const xe = ((n - 1) / 2) * 0.24;
  g.add(box(0.3, 0.012, 0.066, DARK, xe + 0.045, 0.036, 0));
  for (const sz of [-1, 1]) {
    for (const dx of [-0.012, 0.045, 0.102]) wheel(xe + dx, 0.024, sz * 0.037);
    g.add(box(0.122, 0.005, 0.003, '#e9edf5', xe + 0.045, 0.026, sz * 0.0425, FLAT));
    wheel(xe + 0.162, 0.013, sz * 0.036);
    wheel(xe - 0.078, 0.015, sz * 0.036);
    g.add(box(0.03, 0.016, 0.012, top, xe + 0.15, 0.036, sz * 0.04));
    g.add(cyl(0.007, 0.007, 0.012, 6, DARK, xe + 0.207, 0.042, sz * 0.026, along));
  }
  g.add(box(0.14, 0.014, 0.04, DARK, xe + 0.085, 0.048, 0));
  g.add(box(0.19, 0.005, 0.082, top, xe + 0.092, 0.056, 0));
  g.add(cyl(0.031, 0.031, 0.17, 10, color, xe + 0.085, 0.083, 0, along));
  for (const dx of [0.045, 0.14]) g.add(cyl(0.0322, 0.0322, 0.005, 10, brass, xe + dx, 0.083, 0, { r: [0, 0, RIGHT], noCast: true }));
  g.add(cyl(0.033, 0.033, 0.03, 10, DARK, xe + 0.182, 0.083, 0, along));
  g.add(cyl(0.023, 0.023, 0.004, 10, '#5a5263', xe + 0.199, 0.083, 0, { r: [0, 0, RIGHT], noCast: true }));
  g.add(ball(0.006, brass, xe + 0.203, 0.083, 0, FLAT, 5, 4));
  g.add(ball(0.0075, lamp(), xe + 0.195, 0.121, 0, FLAT, 5, 4));
  const STACK = xe + 0.174;
  g.add(P(turned([[0, 0], [0.012, 0], [0.0105, 0.022], [0.017, 0.036], [0.017, 0.042], [0, 0.042]], 8), DARK, STACK, 0.112, 0));
  g.add(cyl(0.018, 0.018, 0.005, 8, brass, STACK, 0.1525, 0, FLAT));
  g.add(cyl(0.016, 0.017, 0.006, 8, brass, xe + 0.1, 0.114, 0, FLAT));
  g.add(P(G.dome(0.016, 8, 3), brass, xe + 0.1, 0.117, 0));
  g.add(cyl(0.005, 0.005, 0.022, 5, brass, xe + 0.04, 0.123, 0, FLAT));
  // The cab, the driver at its window, the coal bunker behind.
  g.add(box(0.064, 0.07, 0.07, DARK, xe - 0.04, 0.08, 0, FLAT));
  g.add(P(pierced(0.076, 0.078, 0.006, [[0.006, 0.038, 0.036, 0.026, 0]]), color, xe - 0.04, 0.042, 0.036));
  g.add(P(pierced(0.076, 0.078, 0.006, [[-0.006, 0.038, 0.036, 0.026, 0]]), color, xe - 0.04, 0.042, -0.036, { r: [0, Math.PI, 0] }));
  for (const dx of [-0.075, -0.005]) g.add(box(0.006, 0.078, 0.084, color, xe + dx, 0.081, 0));
  g.add(P(frustum(0.094, 0.096, 0.086, 0.06, 0.009), top, xe - 0.04, 0.12, 0));
  g.add(ball(0.0115, SKIN[0], xe - 0.032, 0.096, 0.03, FLAT, 6, 5));
  g.add(cyl(0.012, 0.012, 0.005, 6, '#2f4f8f', xe - 0.032, 0.108, 0.03, FLAT));
  g.add(box(0.03, 0.052, 0.08, color, xe - 0.093, 0.068, 0));
  g.add(box(0.026, 0.01, 0.07, '#2b2633', xe - 0.093, 0.097, 0, FLAT));
  if (n > 1) g.add(box(0.03, 0.008, 0.012, DARK, xe - 0.118, 0.036, 0, FLAT));
  // The buffer beam and the cowcatcher.
  g.add(box(0.008, 0.02, 0.082, K.yellow, xe + 0.199, 0.04, 0));
  g.add(P(frustum(0.03, 0.08, 0.006, 0.046, 0.027, -0.011, 0), K.yellow, xe + 0.205, 0.004, 0));

  // Smoke, all the time: three puffs that swell as they rise from the chimney and thin out.
  const puffs = [0, 1, 2].map(() => {
    const p = ghost(live(P(G.sph(1, 7, 5), puffMat(), STACK, 0.16, 0, FLAT)));
    p.receiveShadow = false;
    g.add(p);
    return p;
  });
  const smoke = (t) => puffs.forEach((p, i) => {
    const u = (((t * 0.5 + i / 3) % 1) + 1) % 1;
    p.position.set(STACK - u * 0.07, 0.16 + u * 0.13, Math.sin(u * 5 + i * 2) * 0.008);
    p.scale.setScalar(Math.max(0.001, (0.01 + 0.019 * u) * Math.sqrt(Math.sin(u * Math.PI))));
  });
  smoke(0.5);
  g.userData.tick = (env, ph = 0) => smoke(env.t + ph);
  return g;
}

// ---------------------------------------------------------------- the palace wing

const POT = '#d9825b';

/** A dormer window rising from the eaves, facing +z: the middle of its sill at x, y, z. */
function dormer(x, y, z, turn = 0) {
  const d = group(x, y, z,
    box(0.04, 0.04, 0.036, K.cream, 0, 0.02, 0),
    box(0.022, 0.026, 0.003, K.window, 0, 0.021, 0.018, FLAT),
    P(ridgeRoof(0.05, 0.044, 0.018), K.slateDark, 0, 0.04, 0));
  d.rotation.y = turn;
  return d;
}

/** A chimney stack on a roof, its foot at x, y, z: `h` high, with its cap and two pots. */
const chimney = (x, y, z, h) => [
  box(0.026, h, 0.04, K.cream, x, y + h / 2, z),
  box(0.032, 0.006, 0.046, K.shade, x, y + h + 0.003, z, FLAT),
  cyl(0.006, 0.007, 0.016, 5, POT, x, y + h + 0.014, z - 0.01, FLAT),
  cyl(0.006, 0.007, 0.016, 5, POT, x, y + h + 0.014, z + 0.01, FLAT),
];

/**
 * A palace wing along local X, after the Luxembourg: an arcade below and tall windows above, a
 * slate mansard with dormers and chimneys, a pavilion at either end under a steep slate roof, and
 * in the middle the clock pavilion over the gate, which goes right through: columns, a clock in
 * its pediment, a slate dome, a lantern and the flag. Two guards keep the gate.
 */
export function longHall({ length = 1.7 } = {}) {
  const g = group();
  const CW = 0.3; // the clock pavilion
  const ends = length >= 1;
  const EW = ends ? 0.2 : 0;
  const W = mm(Math.max(0.1, (length - CW) / 2 - (ends ? EW : 0.008)));
  const H = 0.23;
  const D = 0.2;
  const E = H + 0.016; // the eaves of the wings

  for (const sx of [-1, 1]) {
    const cx = sx * (CW / 2 + W / 2);
    const nb = Math.max(1, Math.round(W / 0.1));
    const xs = Array.from({ length: nb }, (_, i) => mm(-W / 2 + ((i + 0.5) * W) / nb));
    g.add(box(W, H, D - 0.02, K.window, cx, H / 2, 0));
    g.add(P(pierced(W, H, 0.012, xs.flatMap((x) => [[x, 0.018, 0.052, 0.068, 1], [x, 0.14, 0.036, 0.064, 0]])), K.cream, cx, 0, D / 2 - 0.012));
    g.add(P(pierced(W, H, 0.012, xs.flatMap((x) => [[x, 0.018, 0.044, 0.08, 0], [x, 0.14, 0.036, 0.064, 0]])), K.cream, cx, 0, 0.012 - D / 2, { r: [0, Math.PI, 0] }));
    xs.forEach((x, i) => {
      // the tall windows: their bars, and a lamp lit behind one in three
      g.add(box(0.004, 0.064, 0.004, K.white, cx + x, 0.172, D / 2 - 0.006, FLAT));
      g.add(box(0.036, 0.004, 0.004, K.white, cx + x, 0.186, D / 2 - 0.006, FLAT));
      if ((i + (sx > 0 ? 1 : 0)) % 3 === 1) g.add(box(0.036, 0.064, 0.002, lamp(), cx + x, 0.172, D / 2 - 0.0095, FLAT));
      if (i > 0) g.add(box(0.012, H, 0.005, K.shade, cx + x - W / nb / 2, H / 2, D / 2 + 0.0025, FLAT));
      g.add(dormer(cx + x, E, D / 2 - 0.018));
      if ((i + (sx > 0 ? 0 : 1)) % 2 === 0) g.add(dormer(cx - x, E, 0.018 - D / 2, Math.PI));
    });
    g.add(box(W, 0.008, D + 0.012, K.shade, cx, 0.126, 0));
    g.add(...cornice(W, D, H, K.shade, { steps: 2, out: 0.01, h: 0.008, x: cx }));
    g.add(...railing(W, 0.02, K.carved, { pitch: 0.034, bar: 0.005, x: cx, y: E, z: D / 2 + 0.004 }));
    // the mansard, run a little way into the pavilions at either end of it
    const a = CW / 2 - 0.02;
    const b = CW / 2 + W + (ends ? 0.02 : 0.008);
    g.add(P(frustum(mm(b - a), D + 0.012, mm(b - a), 0.06, 0.085), K.slate, (sx * (a + b)) / 2, E, 0));
    g.add(box(mm(b - a), 0.006, 0.066, K.slateDark, (sx * (a + b)) / 2, E + 0.088, 0));
    g.add(...chimney(cx - sx * W * 0.22, E + 0.08, 0, 0.06));
    if (W > 0.3) g.add(...chimney(cx + sx * W * 0.26, E + 0.08, 0, 0.05));
    if (!ends) g.add(box(0.008, H, D, K.cream, sx * (CW / 2 + W + 0.004), H / 2, 0));
  }

  // The end pavilions.
  const PD = 0.26;
  const PH = 0.29;
  if (ends) {
    for (const sx of [-1, 1]) {
      const p = group(sx * (length / 2 - EW / 2), 0, 0);
      const arch = (x) => [x, 0.018, 0.052, 0.068, 1];
      const door = (x) => [x, 0.018, 0.044, 0.08, 0];
      const tall = (x) => [x, 0.14, 0.036, 0.08, 0];
      p.add(box(EW - 0.024, PH, PD - 0.024, K.window, 0, PH / 2, 0));
      p.add(P(pierced(EW, PH, 0.012, [arch(-0.045), arch(0.045), tall(-0.045), tall(0.045), [0, 0.236, 0.03, 0, 2]]), K.cream, 0, 0, PD / 2 - 0.012));
      p.add(P(pierced(EW, PH, 0.012, [door(-0.045), door(0.045), tall(-0.045), tall(0.045)]), K.cream, 0, 0, 0.012 - PD / 2, { r: [0, Math.PI, 0] }));
      p.add(P(pierced(PD - 0.024, PH, 0.012, [arch(-0.06), arch(0.06), tall(-0.06), tall(0.06)]), K.cream, sx * (EW / 2 - 0.012), 0, 0, { r: [0, sx * RIGHT, 0] }));
      p.add(box(0.012, PH, PD - 0.024, K.cream, -sx * (EW / 2 - 0.006), PH / 2, 0));
      for (const cxx of [-1, 1]) for (const cz of [-1, 1]) p.add(box(0.016, PH, 0.016, K.shade, cxx * (EW / 2 - 0.006), PH / 2, cz * (PD / 2 - 0.006)));
      for (const x of [-0.045, 0.045]) {
        p.add(box(0.004, 0.08, 0.004, K.white, x, 0.18, PD / 2 - 0.006, FLAT));
        p.add(box(0.036, 0.004, 0.004, K.white, x, 0.196, PD / 2 - 0.006, FLAT));
      }
      p.add(box(EW + 0.012, 0.008, PD + 0.012, K.shade, 0, 0.126, 0));
      p.add(...cornice(EW, PD, PH, K.shade, { steps: 2, out: 0.012, h: 0.009 }));
      // the steep slate roof, its zinc flat, the spikes at either end of the ridge
      const top = PH + 0.018;
      p.add(P(squareDome(EW + 0.016, PD + 0.016, [[0, 0], [1, 0], [0.9, 0.025], [0.66, 0.085], [0.5, 0.14], [0.46, 0.15], [0, 0.15]]), K.slate, 0, top, 0));
      p.add(box(0.104, 0.008, 0.132, K.zinc, 0, top + 0.152, 0));
      p.add(box(0.004, 0.008, 0.1, K.iron, 0, top + 0.16, 0, FLAT));
      for (const sz of [-1, 1]) p.add(P(G.cone(0.006, 0.034, 4), gold(), 0, top + 0.173, sz * 0.054, FLAT));
      p.add(dormer(0, top, PD / 2 - 0.012));
      p.add(...chimney(-sx * (EW / 2 - 0.028), top + 0.04, -0.04, 0.13));
      g.add(p);
    }
  }

  // The clock pavilion: the gate below, right through; three windows above between pilasters.
  const CD = 0.26;
  const CH = 0.31;
  const LOW = 0.165;
  const UP = mm(CH - LOW);
  const front = CD / 2;
  g.add(P(archWall(CW, 0, LOW, CD, [[0, 0.055, 0.1]]), K.cream, 0, 0, 0));
  for (const sx of [-1, 1]) {
    for (const y of [0.045, 0.085, 0.125]) g.add(box(0.09, 0.004, CD + 0.004, K.shade, sx * 0.106, y, 0, FLAT));
    g.add(box(0.012, UP, CD - 0.024, K.cream, sx * (CW / 2 - 0.006), LOW + UP / 2, 0));
    // paired columns on a plinth either side of the gate, and the pilasters that carry on above them
    g.add(box(0.086, 0.03, 0.032, K.shade, sx * 0.1025, 0.015, front + 0.016));
    for (const x of [0.075, 0.13]) {
      g.add(column(0.123, 0.01, K.carved, { x: sx * x, y: 0.03, z: front + 0.016, seg: 6 }));
      g.add(box(0.014, UP, 0.006, K.shade, sx * x, LOW + UP / 2, front + 0.003, FLAT));
    }
    g.add(box(0.09, 0.011, 0.036, K.carved, sx * 0.1025, 0.1585, front + 0.016));
    figure(g, sx * 0.1025, 0, front + 0.052, K.blue, { head: SKIN[sx > 0 ? 0 : 2], hat: K.red, s: 0.5 });
  }
  g.add(box(CW + 0.02, 0.012, CD + 0.02, K.shade, 0, LOW, 0));
  g.add(box(CW - 0.024, UP, CD - 0.024, K.window, 0, LOW + UP / 2, 0));
  const upper = [[-0.1025, 0.03, 0.036, 0.07, 1], [0, 0.03, 0.046, 0.074, 1], [0.1025, 0.03, 0.036, 0.07, 1]];
  g.add(P(pierced(CW, UP, 0.012, upper), K.cream, 0, LOW, front - 0.012));
  g.add(P(pierced(CW, UP, 0.012, upper), K.cream, 0, LOW, 0.012 - front, { r: [0, Math.PI, 0] }));
  g.add(box(0.046, 0.094, 0.002, lamp(), 0, LOW + 0.079, front - 0.0095, FLAT));
  g.add(...cornice(CW, CD, CH, K.shade, { steps: 2, out: 0.014, h: 0.01 }));
  g.add(...dentils(CW, CH - 0.006, front + 0.005, K.carved, { size: 0.009, pitch: 0.022 }));
  // the clock in its round-headed pediment
  const ROOF = CH + 0.02;
  g.add(P(pierced(0.2, 0.012, 0.02, [], [[0.08, 0.05], [0.045, 0.08], [0, 0.092], [-0.045, 0.08], [-0.08, 0.05]]), K.cream, 0, ROOF, front - 0.022));
  g.add(cyl(0.031, 0.031, 0.006, 10, gold(), 0, ROOF + 0.045, front - 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.025, 0.025, 0.008, 10, K.white, 0, ROOF + 0.045, front - 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.004, 0.02, 0.002, K.iron, 0, ROOF + 0.054, front + 0.004, FLAT));
  g.add(box(0.014, 0.004, 0.002, K.iron, 0.006, ROOF + 0.045, front + 0.004, FLAT));
  // the dome, its lantern, the flag
  g.add(P(squareDome(CW - 0.03, CD - 0.03, [[0, 0], [1, 0], [0.98, 0.03], [0.86, 0.08], [0.62, 0.125], [0.34, 0.15], [0.3, 0.156], [0, 0.156]]), K.slate, 0, ROOF, 0));
  const LANTERN = ROOF + 0.156;
  g.add(P(turned([[0, 0], [0.036, 0], [0.036, 0.008], [0.026, 0.012], [0.026, 0.05], [0.034, 0.054], [0.034, 0.06], [0, 0.06]], 8), K.cream, 0, LANTERN, 0));
  fourSides(g, () => [box(0.014, 0.028, 0.004, K.window, 0, LANTERN + 0.031, 0.0245, FLAT)]);
  g.add(P(G.cone(0.034, 0.04, 8), K.slateDark, 0, LANTERN + 0.08, 0));
  g.add(ball(0.008, gold(), 0, LANTERN + 0.102, 0, FLAT, 6, 4));
  g.add(cyl(0.003, 0.003, 0.07, 4, K.iron, 0, LANTERN + 0.137, 0, FLAT));
  const flag = live(group(0, LANTERN + 0.154, 0,
    box(0.013, 0.028, 0.003, K.blue, 0.009, 0, 0, FLAT),
    box(0.013, 0.028, 0.003, K.white, 0.022, 0, 0, FLAT),
    box(0.013, 0.028, 0.003, K.red, 0.035, 0, 0, FLAT)));
  g.add(flag);
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 3 + ph) * 0.35;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the castle keep

/**
 * The keep of Vincennes: a tall square tower with a round turret on every corner, corbelled out
 * at the top under a flat battlemented roof, inside a square of walls with a tower at each corner
 * and a gatehouse in front. The roof is flat at exactly y = 1 and nothing but one slim lookout
 * stands on it, because a dragon sleeps there; the wall walks are level at y = 0.22 and clear
 * from tower to tower, because the watch paces them.
 */
export function castleKeep() {
  const g = group();
  const STONE = K.cream;
  const SHADE = K.shade;
  const DARK = K.night;
  const HALF = 0.18;
  const BODY = 0.93;
  const DECK = 1; // SCENE: the dragon lands and sleeps on this roof
  const EIGHTH = Math.PI / 8;

  // The keep.
  g.add(P(frustum(0.42, 0.42, 0.37, 0.37, 0.07), SHADE, 0, 0, 0));
  g.add(box(0.332, BODY, 0.332, DARK, 0, BODY / 2, 0));
  const rest = [[-0.03, 0.34, 0.034, 0.05, 1], [0.03, 0.34, 0.034, 0.05, 1], [0, 0.52, 0.014, 0.07, 0], [0, 0.67, 0.04, 0.06, 1], [0, 0.82, 0.014, 0.06, 0]];
  fourSides(g, (k) => [
    P(pierced(0.2, BODY, 0.012, [k === 0 ? [0, 0.075, 0.06, 0.07, 1] : [0, 0.17, 0.014, 0.07, 0], ...rest]), STONE, 0, 0, HALF - 0.012),
    ...dentils(0.165, 0.921, HALF + 0.012, SHADE, { size: 0.014, pitch: 0.0275 }),
    ...[-0.055, 0, 0.055].map((x) => box(0.034, 0.05, 0.022, STONE, x, DECK + 0.025, 0.191)),
  ]);
  g.add(box(0.06, 0.1, 0.003, K.woodDark, 0, 0.125, HALF - 0.009, FLAT));
  g.add(ball(0.005, gold(), 0.016, 0.12, HALF - 0.006, FLAT, 5, 4));
  g.add(box(0.04, 0.08, 0.002, lamp(), 0, 0.71, 0.1672, FLAT));
  [0.075, 0.05, 0.025].forEach((h, i) => g.add(box(0.09, h, 0.03, SHADE, 0, h / 2, 0.205 + i * 0.03)));
  for (const y of [0.28, 0.62]) g.add(box(0.372, 0.012, 0.372, SHADE, 0, y, 0));
  g.add(box(0.404, 0.07, 0.404, STONE, 0, 0.965, 0));
  const turret = turned([[0, 0], [0.108, 0], [0.108, 0.05], [0.095, 0.08], [0.095, 0.885], [0.112, 0.93], [0.112, DECK], [0, DECK]], 8);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const out = Math.atan2(sx, sz);
      const t = group(sx * HALF, 0, sz * HALF, P(turret, STONE, 0, 0, 0, { r: [0, EIGHTH, 0] }));
      for (const y of [0.28, 0.62]) t.add(cyl(0.1, 0.1, 0.012, 8, SHADE, 0, y, 0, { r: [0, EIGHTH, 0] }));
      for (const y of [0.42, 0.76]) t.add(box(0.012, 0.055, 0.004, DARK, Math.sin(out) * 0.0875, y, Math.cos(out) * 0.0875, { r: [0, out, 0], noCast: true }));
      for (const da of [-2, -1, 0, 1, 2]) {
        const a = out + (da * Math.PI) / 4;
        t.add(box(0.038, 0.05, 0.02, STONE, Math.sin(a) * 0.1, DECK + 0.025, Math.cos(a) * 0.1, { r: [0, a, 0] }));
      }
      g.add(t);
    }
  }
  // The lookout: slim, on a corner, out of the way of anything that lands here.
  const LX = -0.141;
  const LZ = -0.141;
  g.add(P(turned([[0, 0], [0.03, 0], [0.028, 0.17], [0.038, 0.2], [0.038, 0.225], [0, 0.225]], 8), STONE, LX, DECK, LZ));
  g.add(P(turned([[0, 0], [0.044, 0], [0.04, 0.012], [0.012, 0.075], [0, 0.08]], 8), K.slate, LX, DECK + 0.225, LZ));
  g.add(box(0.012, 0.03, 0.004, DARK, LX + 0.021, DECK + 0.13, LZ + 0.021, { r: [0, Math.PI / 4, 0], noCast: true }));
  g.add(cyl(0.003, 0.003, 0.05, 4, K.iron, LX, DECK + 0.325, LZ, FLAT));
  const flag = live(group(LX, DECK + 0.335, LZ,
    box(0.046, 0.026, 0.003, K.red, 0.025, 0, 0, FLAT),
    box(0.046, 0.007, 0.004, gold(), 0.025, 0, 0, FLAT)));
  g.add(flag);

  // The walls: a walk on top, a battlemented parapet along its outer edge.
  const R = 0.62;
  const WALK = 0.22; // SCENE: the watch paces the front and the back wall at this height
  g.add(P(archWall(1.2, 0, WALK, 0.098, [[0, 0.065, 0.09]]), STONE, 0, 0, 0.619));
  g.add(box(1.2, WALK, 0.098, STONE, 0, WALK / 2, -0.619));
  for (const sx of [-1, 1]) g.add(box(0.098, WALK, 1.2, STONE, sx * 0.619, WALK / 2, 0));
  fourSides(g, (k) => [
    box(1.2, 0.03, 0.022, STONE, 0, WALK + 0.015, 0.679),
    ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => box(0.05, 0.035, 0.022, STONE, i * 0.1, WALK + 0.0475, 0.679)),
    ...[-0.35, 0.35].map((x) => box(0.5, 0.03, 0.014, SHADE, x, 0.015, 0.672)),
    ...[-0.45, -0.3, -0.15, 0.15, 0.3, 0.45].filter((x) => k % 2 === 0 || Math.abs(x) > 0.2).map((x) => box(0.01, 0.06, 0.004, DARK, x, 0.125, 0.6685, FLAT)),
  ]);
  const tower = turned([[0, 0], [0.09, 0], [0.09, 0.03], [0.078, 0.05], [0.078, 0.37], [0.084, 0.385], [0.084, 0.42], [0, 0.42]], 8);
  const cap = turned([[0, 0], [0.098, 0], [0.09, 0.02], [0.04, 0.12], [0.01, 0.2], [0, 0.2]], 8);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const out = Math.atan2(sx, sz);
      g.add(P(tower, STONE, sx * R, 0, sz * R, { r: [0, EIGHTH, 0] }));
      g.add(P(cap, K.slate, sx * R, 0.42, sz * R, { r: [0, EIGHTH, 0] }));
      g.add(ball(0.008, gold(), sx * R, 0.625, sz * R, FLAT, 5, 4));
      g.add(box(0.01, 0.05, 0.004, DARK, sx * R + Math.sin(out) * 0.072, 0.27, sz * R + Math.cos(out) * 0.072, { r: [0, out, 0], noCast: true }));
    }
    // a square tower half way along each side wall
    g.add(box(0.17, 0.34, 0.17, STONE, sx * 0.63, 0.17, 0));
    g.add(box(0.19, 0.03, 0.19, STONE, sx * 0.63, 0.355, 0));
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(box(0.045, 0.035, 0.045, STONE, sx * 0.63 + a * 0.0725, 0.3875, b * 0.0725));
    g.add(P(G.cone(0.095, 0.1, 4), K.slate, sx * 0.63, 0.42, 0, { r: [0, Math.PI / 4, 0] }));
    g.add(box(0.004, 0.06, 0.012, DARK, sx * 0.7155, 0.22, 0, FLAT));
  }

  // The gatehouse: a screen over the gate between two turrets, the portcullis half up, the bridge down.
  const GZ = 0.712;
  g.add(P(archWall(0.19, 0, 0.31, 0.03, [[0, 0.065, 0.09]]), STONE, 0, 0, 0.69));
  for (const x of [-0.05, 0, 0.05]) g.add(box(0.03, 0.03, 0.03, STONE, x, 0.325, 0.69));
  g.add(box(0.05, 0.09, 0.004, K.red, 0, 0.235, 0.7065, FLAT));
  g.add(box(0.05, 0.012, 0.005, gold(), 0, 0.25, 0.7065, FLAT));
  for (const x of [-0.04, -0.02, 0, 0.02, 0.04]) g.add(box(0.005, 0.07, 0.005, K.iron, x, 0.125, 0.69, FLAT));
  g.add(box(0.12, 0.005, 0.005, K.iron, 0, 0.095, 0.69, FLAT));
  g.add(box(0.15, 0.01, 0.1, K.wood, 0, 0.005, 0.755));
  for (const z of [0.73, 0.755, 0.78]) g.add(box(0.15, 0.002, 0.004, K.woodDark, 0, 0.0105, z, FLAT));
  for (const sx of [-1, 1]) {
    g.add(P(turned([[0, 0], [0.05, 0], [0.045, 0.03], [0.045, 0.3], [0.052, 0.32], [0.052, 0.35], [0, 0.35]], 8), STONE, sx * 0.115, 0, GZ));
    g.add(P(G.cone(0.058, 0.11, 8), K.slate, sx * 0.115, 0.405, GZ));
    g.add(ball(0.007, gold(), sx * 0.115, 0.464, GZ, FLAT, 5, 4));
    g.add(box(0.008, 0.05, 0.004, DARK, sx * 0.115, 0.2, GZ + 0.0445, FLAT));
  }

  // The yard: a well, a stable against the wall, casks, two of the garrison.
  const WELL = [0.37, 0.36];
  g.add(cyl(0.045, 0.05, 0.04, 8, SHADE, WELL[0], 0.02, WELL[1]));
  g.add(cyl(0.034, 0.034, 0.004, 8, pane(K.glassDeep), WELL[0], 0.041, WELL[1], FLAT));
  for (const sx of [-1, 1]) g.add(box(0.007, 0.075, 0.007, K.woodDark, WELL[0] + sx * 0.042, 0.0775, WELL[1], FLAT));
  g.add(P(ridgeRoof(0.11, 0.075, 0.035), K.redDark, WELL[0], 0.112, WELL[1]));
  g.add(box(0.12, 0.09, 0.32, K.wood, -0.51, 0.045, -0.2));
  g.add(box(0.16, 0.01, 0.35, K.redDark, -0.5, 0.118, -0.2, { r: [0, 0, -0.38] }));
  for (const z of [-0.28, -0.12]) g.add(box(0.004, 0.065, 0.07, DARK, -0.449, 0.0325, z, FLAT));
  for (const [x, z] of [[-0.41, 0.12], [-0.45, 0.16], [-0.4, 0.17]]) g.add(cyl(0.016, 0.016, 0.036, 6, K.wood, x, 0.018, z));
  figure(g, 0.26, 0, 0.44, K.zinc, { head: SKIN[1], hat: K.red, s: 0.6, turn: 0.3 });
  figure(g, -0.2, 0, 0.4, K.blue, { head: SKIN[0], hat: K.zinc, s: 0.6, turn: -0.5 });

  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 3 + ph) * 0.4;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the station with the clock tower

/** The top edge of a round-headed wall, for `pierced`: half a circle of radius r standing on y. */
const halfRound = (r, y, n = 8) => Array.from({ length: n - 1 }, (_, i) => [mm(r * Math.cos(((i + 1) * Math.PI) / n)), mm(y + r * Math.sin(((i + 1) * Math.PI) / n))]);

/**
 * The Gare de Lyon: the square clock tower in front, a clock on every face with a minute hand
 * that goes round, a balcony under the clocks, a zinc dome and its lantern; behind it the long
 * hall under a glass vault, glazed arches along the front, fan windows in its gable ends, and at
 * the back the arches and the two doors that give onto the platforms.
 */
export function clockTower() {
  const g = group();
  const WALL = K.cream;
  const SHADE = K.shade;
  const HW = 1.3;
  const HD = 0.44;
  const HZ = -0.32;
  const HH = 0.25;
  const EAVES = HH + 0.018;
  const VR = 0.185;

  // The hall. SCENE: its back wall stands at z = -0.54, with a door at x = +-0.225.
  g.add(box(HW - 0.024, HH, HD - 0.024, WALL, 0, HH / 2, HZ));
  const bays = [0.195, 0.32, 0.445, 0.57];
  g.add(P(pierced(HW, HH, 0.012, [...bays.map((x) => -x).reverse(), ...bays].map((x) => [x, 0.02, 0.08, 0.13, 1])), WALL, 0, 0, -0.112));
  g.add(box(HW - 0.03, 0.2, 0.003, pane(), 0, 0.105, -0.1095, FLAT));
  for (const sx of [-1, 1]) {
    for (const x of bays) {
      g.add(box(0.006, 0.165, 0.004, K.white, sx * x, 0.1025, -0.105, FLAT));
      g.add(box(0.08, 0.006, 0.004, K.white, sx * x, 0.15, -0.105, FLAT));
      g.add(box(0.016, HH, 0.006, SHADE, sx * (x + 0.0625), HH / 2, -0.097, FLAT));
    }
    g.add(...railing(0.5, 0.022, K.carved, { pitch: 0.03, x: sx * 0.39, y: EAVES, z: -0.094 }));
    // the gable end: two windows below, a fan window above
    const end = group(sx * (HW / 2 - 0.014), 0, HZ,
      P(pierced(HD, HH, 0.012, [[-0.1, 0.03, 0.07, 0.11, 1], [0.1, 0.03, 0.07, 0.11, 1]]), WALL, 0, 0, 0.002),
      box(0.3, 0.19, 0.003, K.window, 0, 0.125, 0.0035, FLAT),
      P(pierced(mm(VR * 2 + 0.024), 0.004, 0.014, [[0, 0.03, 0.24, 0.002, 1]], halfRound(VR + 0.012, 0.004)), WALL, 0, EAVES, 0),
      P(pierced(0.26, 0.002, 0.004, [], halfRound(0.13, 0.002)), pane(), 0, EAVES + 0.026, 0.005),
      ...[1, 2, 3].map((k) => box(0.005, 0.12, 0.004, K.white, Math.cos((k * Math.PI) / 4) * 0.06, EAVES + 0.03 + Math.sin((k * Math.PI) / 4) * 0.06, 0.011, { r: [0, 0, (k * Math.PI) / 4 - RIGHT], noCast: true })));
    end.rotation.y = sx * RIGHT;
    g.add(end);
  }
  g.add(...cornice(HW, HD, HH, SHADE, { steps: 2, out: 0.012, h: 0.009, z: HZ }));
  // the glass vault, its ribs and purlins, the vent along the ridge
  g.add(P(G.cyl(VR, VR, HW - 0.028, 12, Math.PI), pane('#b6e3ee'), 0, EAVES, HZ, { r: [0, 0, RIGHT] }));
  for (const x of [-0.52, -0.26, 0, 0.26, 0.52]) g.add(P(G.tor(VR + 0.002, 0.006, 4, 10, Math.PI), K.white, x, EAVES, HZ, { r: [0, RIGHT, 0], noCast: true }));
  for (const sz of [-1, 1]) g.add(box(HW - 0.03, 0.005, 0.005, K.white, 0, EAVES + VR * 0.72, HZ + sz * VR * 0.7, FLAT));
  g.add(box(1.1, 0.02, 0.04, K.white, 0, EAVES + VR + 0.006, HZ));
  g.add(P(ridgeRoof(0.07, 1.12, 0.018), K.zinc, 0, EAVES + VR + 0.016, HZ, { r: [0, RIGHT, 0] }));
  // the platform side
  g.add(P(archWall(HW, 0, HH, 0.012, [[-0.45, 0.085, 0.1], [-0.225, 0.04, 0.09], [0, 0.085, 0.1], [0.225, 0.04, 0.09], [0.45, 0.085, 0.1]]), WALL, 0, 0, -0.534));
  for (const x of [-0.45, 0, 0.45]) {
    g.add(box(0.18, 0.19, 0.003, pane(), x, 0.095, -0.5285, FLAT));
    g.add(box(0.006, 0.185, 0.004, K.white, x, 0.0925, -0.532, FLAT));
    g.add(box(0.17, 0.006, 0.004, K.white, x, 0.1, -0.532, FLAT));
  }
  for (const x of [-0.225, 0.225]) g.add(box(0.085, 0.135, 0.003, K.night, x, 0.0675, -0.5285, FLAT));

  // The tower.
  const TH = 1.05;
  g.add(box(0.3, 0.05, 0.3, SHADE, 0, 0.025, 0));
  g.add(box(0.14, 0.025, 0.04, SHADE, 0, 0.0125, 0.168));
  g.add(box(0.236, TH, 0.236, K.window, 0, TH / 2, 0));
  const high = [[0, 0.27, 0.05, 0.15, 1], [-0.045, 0.54, 0.032, 0.08, 1], [0.045, 0.54, 0.032, 0.08, 1]];
  const hands = [];
  fourSides(g, (k) => {
    const hand = live(group(0, 0.9, 0.1445, box(0.006, 0.07, 0.003, K.iron, 0, 0.03, 0, FLAT), ball(0.007, gold(), 0, 0, 0, FLAT, 5, 4)));
    hands.push(hand);
    return [
      P(pierced(0.26, TH, 0.012, [k === 0 ? [0, 0.05, 0.076, 0.1, 1] : [0, 0.08, 0.05, 0.09, 1], ...high]), WALL, 0, 0, 0.118),
      box(0.02, TH, 0.02, SHADE, 0.122, TH / 2, 0.122),
      // the balcony under the clock
      ...dentils(0.26, 0.692, 0.137, SHADE, { size: 0.012, pitch: 0.037 }),
      ...railing(0.31, 0.03, K.carved, { pitch: 0.03, y: 0.714, z: 0.151 }),
      // the clock: its gilt rim, its face, the four hours, the hour hand; the minute hand goes round
      cyl(0.095, 0.095, 0.012, 14, gold(), 0, 0.9, 0.134, { r: [RIGHT, 0, 0], noCast: true }),
      cyl(0.084, 0.084, 0.016, 14, K.white, 0, 0.9, 0.134, { r: [RIGHT, 0, 0], noCast: true }),
      ...[0, 1, 2, 3].map((q) => box(0.008, 0.016, 0.003, K.iron, Math.sin(q * RIGHT) * 0.07, 0.9 + Math.cos(q * RIGHT) * 0.07, 0.143, { r: [0, 0, -q * RIGHT], noCast: true })),
      box(0.009, 0.045, 0.003, K.iron, -0.0173, 0.91, 0.1435, { r: [0, 0, Math.PI / 3], noCast: true }),
      hand,
      ...dentils(0.26, TH - 0.008, 0.137, K.carved, { size: 0.012, pitch: 0.03 }),
    ];
  });
  for (const y of [0.22, 0.5]) g.add(box(0.276, 0.012, 0.276, SHADE, 0, y, 0));
  g.add(box(0.31, 0.014, 0.31, K.carved, 0, 0.707, 0));
  g.add(box(0.05, 0.19, 0.002, lamp(), 0, 0.365, 0.1195, FLAT));
  g.add(box(0.076, 0.13, 0.003, K.woodDark, 0, 0.115, 0.1215, FLAT));
  g.add(box(0.15, 0.006, 0.06, pane(), 0, 0.208, 0.156, { r: [0.25, 0, 0] }));
  for (const sx of [-1, 1]) g.add(rod([sx * 0.07, 0.25, 0.131], [sx * 0.07, 0.203, 0.18], 0.003, 0.003, K.iron, 4, FLAT));
  g.add(...cornice(0.26, 0.26, TH, SHADE, { steps: 2, out: 0.02, h: 0.012 }));
  const ROOF = TH + 0.024;
  g.add(P(squareDome(0.28, 0.28, [[0, 0], [1, 0], [0.95, 0.03], [0.8, 0.1], [0.52, 0.19], [0.36, 0.235], [0.33, 0.25], [0, 0.25]]), K.zinc, 0, ROOF, 0));
  fourSides(g, () => [
    box(0.05, 0.05, 0.04, K.zinc, 0, ROOF + 0.065, 0.108),
    cyl(0.014, 0.014, 0.004, 8, K.night, 0, ROOF + 0.068, 0.129, { r: [RIGHT, 0, 0], noCast: true }),
    P(ridgeRoof(0.06, 0.05, 0.02), K.slateDark, 0, ROOF + 0.09, 0.106),
  ]);
  g.add(P(turned([[0, 0], [0.042, 0], [0.042, 0.01], [0.03, 0.016], [0.03, 0.06], [0.044, 0.066], [0.044, 0.074], [0, 0.074]], 8), WALL, 0, ROOF + 0.25, 0));
  fourSides(g, () => [box(0.016, 0.03, 0.004, K.night, 0, ROOF + 0.288, 0.0285, FLAT)]);
  g.add(P(turned([[0, 0], [0.046, 0], [0.04, 0.02], [0.016, 0.05], [0.008, 0.07], [0, 0.07]], 8), K.zinc, 0, ROOF + 0.324, 0));
  g.add(ball(0.012, gold(), 0, ROOF + 0.4, 0, FLAT, 6, 4));
  g.add(P(G.cone(0.008, 0.09, 5), gold(), 0, ROOF + 0.452, 0, FLAT));

  // Travellers at the door, pigeons where pigeons sit.
  figure(g, 0.085, 0, 0.2, K.red, { head: SKIN[1], s: 0.6, turn: 0.4 });
  figure(g, -0.1, 0, 0.205, K.blue, { head: SKIN[2], hat: K.yellow, s: 0.6, turn: -0.3 });
  g.add(box(0.022, 0.018, 0.012, K.woodDark, 0.125, 0.009, 0.205, FLAT));
  g.add(perched('clockTower', [[0.07, 0.744, 0.151], [-0.33, EAVES + 0.022, -0.094], [0.47, EAVES + 0.022, -0.094], [0.5, EAVES + 0.022, -0.094]]));

  g.userData.tick = (env) => {
    for (const hand of hands) hand.rotation.z = -env.t * 0.35;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the terminus

/**
 * A terminus, after the Gare du Nord: a stone front of three great glazed arches between paired
 * columns, statues along the top and a clock in the pediment, and behind it the train shed, a
 * glass vault on white ribs. An engine stands half out of the far end with steam up.
 */
export function station() {
  const g = group();
  const FZ = 0.36;
  const FD = 0.2;
  const FRONT = FZ + FD / 2;
  const TOP = 0.5;
  const FLOOR = 0.06;
  const ARCHES = [[-0.42, 0.11, 0.2], [0, 0.17, 0.24], [0.42, 0.11, 0.2]];

  // The front.
  g.add(P(archWall(1.4, 0, TOP, FD, ARCHES), K.cream, 0, 0, FZ));
  g.add(box(1.44, 0.016, 0.07, K.shade, 0, 0.008, FRONT + 0.03));
  for (const [x, r, spring] of ARCHES) {
    const leaves = r > 0.15 ? 3 : 2;
    g.add(P(pierced(mm(r * 2), spring, 0.006, [], halfRound(r, spring)), pane(), x, 0, FZ - 0.003));
    g.add(box(r * 2, 0.01, 0.014, K.white, x, spring, FZ, FLAT));
    g.add(box(r * 2, 0.008, 0.012, K.white, x, 0.115, FZ, FLAT));
    for (let i = 0; i < leaves; i++) {
      const dx = ((i + 0.5) / leaves - 0.5) * r * 1.7;
      g.add(box(0.05, 0.105, 0.01, K.woodDark, x + dx, 0.0525, FZ + 0.002, FLAT));
      g.add(box(0.006, spring - 0.115, 0.012, K.white, x + dx, (spring + 0.115) / 2, FZ, FLAT));
    }
    for (const k of [1, 2, 3]) {
      const a = (k * Math.PI) / 4;
      g.add(box(0.006, r * 0.96, 0.012, K.white, x + Math.cos(a) * r * 0.48, spring + Math.sin(a) * r * 0.48, FZ, { r: [0, 0, a - RIGHT], noCast: true }));
    }
  }
  // paired columns on pedestals between the arches, a statue over each pair
  for (const x of [-0.615, -0.24, 0.24, 0.615]) {
    g.add(box(0.11, 0.07, 0.05, K.shade, x, 0.035, FRONT + 0.025));
    for (const dx of [-0.03, 0.03]) g.add(column(0.36, 0.014, K.carved, { x: x + dx, y: 0.07, z: FRONT + 0.025, seg: 6 }));
    g.add(box(0.115, 0.03, 0.054, K.carved, x, 0.445, FRONT + 0.025));
    g.add(...statue(x, TOP + 0.024, FRONT + 0.02, 0.1, K.carved, x > 0 ? 0.12 : -0.12));
  }
  g.add(...cornice(1.4, FD, TOP, K.shade, { steps: 2, out: 0.02, h: 0.012, z: FZ }));
  g.add(...dentils(1.4, TOP - 0.008, FRONT + 0.006, K.carved, { size: 0.011, pitch: 0.04 }));
  const ROOF = TOP + 0.024;
  for (const sx of [-1, 1]) g.add(...railing(0.27, 0.03, K.carved, { pitch: 0.03, bar: 0.005, x: sx * 0.427, y: ROOF, z: FRONT - 0.01 }));
  // the attic over the middle arch: a clock in its pediment, the figure of the city on top
  g.add(box(0.44, 0.1, 0.16, K.cream, 0, ROOF + 0.05, FZ));
  g.add(box(0.47, 0.012, 0.19, K.shade, 0, ROOF + 0.106, FZ));
  g.add(P(pierced(0.44, 0.004, 0.16, [], [[0, 0.1]]), K.cream, 0, ROOF + 0.112, FZ - 0.08));
  g.add(cyl(0.04, 0.04, 0.008, 12, gold(), 0, ROOF + 0.052, FZ + 0.081, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.033, 0.033, 0.012, 12, K.white, 0, ROOF + 0.052, FZ + 0.081, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.005, 0.026, 0.003, K.iron, 0, ROOF + 0.063, FZ + 0.088, FLAT));
  g.add(box(0.018, 0.005, 0.003, K.iron, 0.008, ROOF + 0.052, FZ + 0.088, FLAT));
  g.add(...statue(0, ROOF + 0.208, FZ, 0.12, K.carved));
  for (const sx of [-1, 1]) g.add(...statue(sx * 0.19, ROOF + 0.112, FZ + 0.05, 0.075, K.carved, sx * 0.1));

  // The shed: a floor with three tracks, a glass vault on ribs, a glazed screen at the far end.
  g.add(box(1.04, FLOOR, 1.2, K.concrete, 0, FLOOR / 2, -0.35));
  for (const x of [-0.3, 0, 0.3]) for (const dx of [-0.03, 0.03]) g.add(box(0.006, 0.004, 1.19, K.iron, x + dx, FLOOR + 0.002, -0.35, FLAT));
  for (const sx of [-1, 1]) g.add(box(0.03, 0.08, 1.1, K.cream, sx * 0.505, FLOOR + 0.04, -0.3));
  g.add(P(turned([[0.5, 0], [0.5, 1.12]], 12, Math.PI, RIGHT), pane('#b6e3ee'), 0, FLOOR, -0.85, { r: [RIGHT, 0, 0] }));
  for (const z of [0.08, -0.11, -0.3, -0.49, -0.68, -0.845]) g.add(P(G.tor(0.503, 0.008, 4, 12, Math.PI), K.white, 0, FLOOR, z, FLAT));
  for (const sx of [-1, 1]) g.add(box(0.008, 0.008, 1.1, K.white, sx * 0.357, FLOOR + 0.357, -0.3, FLAT));
  g.add(box(0.1, 0.03, 0.96, K.white, 0, FLOOR + 0.508, -0.3));
  g.add(P(ridgeRoof(0.15, 1, 0.03), K.zinc, 0, FLOOR + 0.523, -0.3));
  g.add(P(pierced(1, 0.004, 0.012, [[-0.3, 0.006, 0.16, 0.1, 1], [0, 0.006, 0.16, 0.1, 1], [0.3, 0.006, 0.16, 0.1, 1]], halfRound(0.5, 0.004, 12)), pane('#b6e3ee'), 0, FLOOR, -0.851));
  for (const k of [1, 2, 3, 4, 5]) {
    const a = (k * Math.PI) / 6;
    g.add(box(0.006, 0.26, 0.006, K.white, Math.cos(a) * 0.36, FLOOR + Math.sin(a) * 0.36, -0.853, { r: [0, 0, a - RIGHT], noCast: true }));
  }
  g.add(P(G.tor(0.23, 0.006, 4, 10, Math.PI), K.white, 0, FLOOR, -0.853, FLAT));
  // the engine, half out of the middle portal
  const engine = train({ color: K.green, cars: 1 });
  engine.position.set(0, FLOOR, -0.73);
  engine.rotation.y = RIGHT;
  g.add(engine);

  // Travellers on the steps, lamps, pigeons on the cornice.
  figure(g, -0.08, 0.016, FRONT + 0.035, K.red, { head: SKIN[0], s: 0.6, turn: 0.2 });
  figure(g, 0.05, 0.016, FRONT + 0.04, K.blue, { head: SKIN[2], hat: K.yellow, s: 0.6, turn: -0.4 });
  figure(g, 0.4, 0.016, FRONT + 0.035, K.yellow, { head: SKIN[1], hat: K.woodDark, s: 0.6, turn: 0.1 });
  g.add(box(0.022, 0.018, 0.012, K.woodDark, 0.085, 0.025, FRONT + 0.045, FLAT));
  for (const sx of [-1, 1]) {
    g.add(cyl(0.004, 0.006, 0.15, 5, K.iron, sx * 0.33, 0.091, FRONT + 0.045, FLAT));
    g.add(ball(0.013, lamp(), sx * 0.33, 0.176, FRONT + 0.045, FLAT, 6, 4));
  }
  g.add(perched('station', [[-0.5, ROOF + 0.03, FRONT - 0.01], [-0.46, ROOF + 0.03, FRONT - 0.01], [0.14, ROOF + 0.112, FZ + 0.06]]));

  g.userData.tick = (env, ph = 0) => engine.userData.tick(env, ph);
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the great library

/**
 * The national library: four glass towers like open books at the corners of a wooden esplanade
 * that is climbed by steps on every side, each tower with its floors ruled in white and a
 * patchwork of wooden shutters behind the glass, never the same on two faces; in the middle, sunk
 * below the deck, a garden of pines and birches, with birds going round above it.
 */
export function library() {
  const g = group();
  const DECK = 0.08;
  const H = 1.15;
  const GLASS = pane('#bfe6ee');
  const PIT = 0.9;

  // The esplanade: three steps of timber round the pit.
  for (const [w, h, c, hole] of [[1.56, 0.027, '#a8703f', 0.96], [1.5, 0.054, '#b98250', 0.93], [1.44, DECK, K.wood, PIT]]) {
    const t = mm((w - hole) / 2);
    for (const s of [-1, 1]) {
      g.add(box(w, h, t, c, 0, h / 2, s * (hole / 2 + t / 2)));
      g.add(box(t, h, hole, c, s * (hole / 2 + t / 2), h / 2, 0));
    }
  }
  fourSides(g, () => [
    ...[-2, -1, 0, 1, 2].map((i) => box(0.004, 0.002, 0.27, K.woodDark, i * 0.2, DECK + 0.001, 0.585, FLAT)),
    box(PIT, 0.05, 0.004, GLASS, 0, 0.05, PIT / 2 - 0.002, FLAT),
    ...railing(PIT, 0.03, K.iron, { pitch: 0.22, y: DECK, z: PIT / 2 + 0.004 }),
  ]);

  // The garden.
  g.add(box(PIT + 0.02, 0.012, PIT + 0.02, K.leafDark, 0, 0.006, 0));
  for (let i = 0; i < 12; i++) {
    const x = ((i % 4) - 1.5) * 0.2 + (dice(i * 2.7 + 1) - 0.5) * 0.1;
    const z = (Math.floor(i / 4) - 1) * 0.26 + (dice(i * 4.1 + 2) - 0.5) * 0.1;
    const h = mm(0.24 + dice(i * 1.9 + 3) * 0.18);
    if (i % 3 === 1) {
      g.add(cyl(0.005, 0.007, h * 0.7, 5, K.white, x, h * 0.35, z, FLAT));
      g.add(P(G.ico(0.05, 0), K.leafLight, x, h * 0.75, z, { s: [1, 1.3, 1] }));
    } else {
      g.add(cyl(0.006, 0.009, h * 0.5, 5, K.woodDark, x, h * 0.25, z, FLAT));
      g.add(P(G.cone(0.055, mm(h * 0.5), 6), K.leafDark, x, h * 0.55, z));
      g.add(P(G.cone(0.04, mm(h * 0.4), 6), K.leaf, x, h * 0.8, z));
    }
  }

  // The towers.
  let n = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      n += 1;
      [[0.36, 0.12, sx * 0.56, sz * 0.68], [0.12, 0.36, sx * 0.68, sz * 0.56]].forEach(([w, d, x, z], arm) => {
        g.add(box(w, H, d, GLASS, x, DECK + H / 2, z));
        for (let j = 1; j < 9; j++) g.add(box(w + 0.004, 0.008, d + 0.004, K.white, x, DECK + (j * H) / 9, z, FLAT));
        g.add(box(w + 0.012, 0.016, d + 0.012, K.zinc, x, DECK + H + 0.008, z));
        // the free end of the arm in steel
        if (arm === 0) g.add(box(0.012, H, d + 0.008, K.snow, x - sx * (w / 2 - 0.004), DECK + H / 2, z));
        else g.add(box(w + 0.008, H, 0.012, K.snow, x, DECK + H / 2, z - sz * (d / 2 - 0.004)));
        // the shutters behind the glass, drawn where the readers wanted shade
        for (const face of [-1, 1]) {
          for (let c = -1; c <= 1; c++) {
            for (let r = 0; r < 9; r++) {
              const v = dice(n * 17.3 + arm * 5.1 + face * 2.3 + c * 7.7 + r * 3.1);
              if (v < 0.74) continue;
              const tint = v > 0.93 ? K.white : v > 0.84 ? '#e3b481' : K.wood;
              const y = DECK + ((r + 0.5) * H) / 9;
              if (arm === 0) g.add(box(0.1, 0.1, 0.004, tint, x + c * 0.11, y, z + face * (d / 2 + 0.001), FLAT));
              else g.add(box(0.004, 0.1, 0.1, tint, x + face * (w / 2 + 0.001), y, z + c * 0.11, FLAT));
            }
          }
        }
      });
      g.add(box(0.09, 0.04, 0.09, K.concrete, sx * 0.67, DECK + H + 0.036, sz * 0.67));
    }
  }
  g.add(cyl(0.003, 0.003, 0.08, 4, K.iron, 0.67, DECK + H + 0.096, 0.67, FLAT));
  g.add(ball(0.009, glow('#ff6a5a', '#ff2a1a', 1), 0.67, DECK + H + 0.14, 0.67, FLAT, 5, 4));

  // Readers on the deck, and the birds over the garden.
  figure(g, 0.2, DECK, 0.6, K.red, { head: SKIN[0], s: 0.6, turn: 0.5 });
  figure(g, -0.14, DECK, 0.56, K.blue, { head: SKIN[2], hat: K.yellow, s: 0.6, turn: -0.2 });
  figure(g, 0.6, DECK, 0.1, K.yellow, { head: SKIN[1], s: 0.6, turn: 1.4 });
  figure(g, -0.58, DECK, -0.2, K.white, { head: SKIN[0], hat: K.red, s: 0.6, turn: -1.5 });
  figure(g, 0.1, DECK, -0.6, K.green, { head: SKIN[1], s: 0.6, turn: 3 });
  const birds = flight({ key: 'library', n: 5, spread: 0.09 });
  g.add(birds);
  g.userData.tick = (env, ph = 0) => {
    const a = env.t * 0.5 + ph;
    birds.position.set(Math.sin(a) * 0.3, 0.66 + Math.sin(env.t * 1.3 + ph) * 0.05, Math.cos(a) * 0.3);
    birds.rotation.y = a + RIGHT;
    birds.userData.flap(env.t);
  };
  g.userData.tick(STILL, 0);
  return g;
}
