// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// This file: the park buildings and the waterside structures of Paris. Each keeps the name, the
// arguments, the footprint and the origin of the builder it replaces; where a little scene is
// played on one of them, the points that scene stands on are named in the builder's comment.
import * as THREE from 'three';
import { G, P, C, group, mat, glow, geo, frustum, archWall, pierced, turned, squareDome, bar, railing, dentils, ridgeRoof, column } from '../../kit.js';
import { live, ghost, fuse, dice, personParts, flight, SKIN } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const K = {
  cream: '#f8ead0', shade: '#e9d6b0', dark: '#cdb68c', deep: '#b39a72', white: '#fffaf0', snow: '#f6f6fb',
  slate: '#5b7fb5', slateDark: '#40608f', zinc: '#8fa3bd', night: '#4b4038', ink: '#3d2b35',
  copper: '#4fae8f', copperDark: '#3b9478', iron: '#3d8f6a', ironDark: '#2f7355',
  red: '#e4483c', redDark: '#b3332d', blue: '#3a6fd4', yellow: '#ffcb47', pink: '#ff8fb0',
  wood: '#c9925e', woodDark: '#a06a3c', timber: '#7a4a2c',
  leaf: '#2fc257', leafDark: '#1c9c48', leafLight: '#84e04f', trunk: '#a0653f',
  rock: '#bfa98c', rockLight: '#d4c2a4', rockDark: '#a08a70',
  water: '#4cc3ee',
};
const FLAT = { noCast: true };
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lampGlow = () => glow('#ffe08a', '#ffb84a', 0.8);
const water = () => mat(K.water, { emissive: K.water, emissiveIntensity: 0.3 });
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;

/** A quarter ellipse as a profile for turned(): `r` out at the foot, `h` up at the axis, cut off at `stop` (0..1). */
const domeProfile = (r, h, n = 5, stop = 1) => Array.from({ length: n + 1 }, (_, i) => {
  const e = (i / n) * RIGHT * stop;
  return [mm(Math.cos(e) * r), mm(Math.sin(e) * h)];
});

/** A peg person at a fraction of full size, standing at x, y, z. */
function folk(body, x, y, z, { s = 0.5, head = SKIN[0], hat = null, turn = 0 } = {}) {
  const who = group(x, y, z, ...personParts(body, { head, hat }));
  who.scale.setScalar(s);
  who.rotation.y = turn;
  return who;
}

/** A pigeon sitting at x, y, z, its head toward `turn`. */
function pigeon(x, y, z, turn = 0, body = '#8d93a8') {
  const b = group(x, y, z);
  b.rotation.y = turn;
  b.add(P(G.sph(1, 6, 4), body, 0, 0.012, 0, { s: [0.011, 0.011, 0.018], noCast: true }));
  b.add(P(G.sph(0.008, 5, 4), '#a9afc2', 0, 0.026, 0.011, FLAT));
  b.add(box(0.004, 0.003, 0.006, '#ffab3a', 0, 0.025, 0.02, FLAT));
  return b;
}

// ---------------------------------------------------------------- the rotunda

/**
 * A round classical pavilion, as Ledoux built them at the gates of Paris: three steps, a ring of
 * twelve columns round a cella with doors to the four winds, a deep entablature, an attic drum
 * with round windows, a low copper dome with its lantern. Pigeons wheel over it.
 */
export function rotunda() {
  const g = group();
  const N = 12;
  const STEP = TAU / N;
  const FLOOR = 0.06;
  const COL = 0.36;
  const dark = K.slateDark;

  // Three steps and the floor of the walk round the cella.
  g.add(P(turned([[0, 0], [0.29, 0], [0.29, 0.02], [0.264, 0.02], [0.264, 0.04], [0.246, 0.04], [0.246, FLOOR], [0, FLOOR]], 20), K.shade));
  g.add(cyl(0.236, 0.236, 0.004, 20, K.cream, 0, FLOOR + 0.002, 0, FLAT));

  // The cella: twelve flat walls round a dark core, a door or a window cut through each.
  const R = 0.14;
  const wide = mm(2 * R * Math.sin(STEP / 2));
  const apo = R * Math.cos(STEP / 2);
  const SKIN_T = 0.012;
  const door = pierced(wide, COL, SKIN_T, [[0, 0, 0.04, 0.2, 1]]);
  const pane = pierced(wide, COL, SKIN_T, [[0, 0.1, 0.03, 0.12, 1]]);
  g.add(cyl(mm(apo - SKIN_T + 0.001), mm(apo - SKIN_T + 0.001), COL, 12, dark, 0, FLOOR + COL / 2, 0, { r: [0, STEP / 2, 0] }));
  for (let i = 0; i < N; i++) {
    const a = i * STEP;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const isDoor = i % 3 === 0;
    g.add(P(isDoor ? door : pane, K.cream, s * (apo - SKIN_T), FLOOR, c * (apo - SKIN_T), { r: [0, a, 0] }));
    if (isDoor) {
      // the leaves of the door, one of them ajar on the front
      g.add(box(0.019, 0.21, 0.004, K.woodDark, s * (apo - 0.008) - c * 0.0105, FLOOR + 0.105, c * (apo - 0.008) + s * 0.0105, { r: [0, a, 0], noCast: true }));
      if (i) g.add(box(0.019, 0.21, 0.004, K.woodDark, s * (apo - 0.008) + c * 0.0105, FLOOR + 0.105, c * (apo - 0.008) - s * 0.0105, { r: [0, a, 0], noCast: true }));
      else g.add(box(0.019, 0.21, 0.004, K.woodDark, 0.026, FLOOR + 0.105, apo + 0.006, { r: [0, 1.1, 0], noCast: true }));
    } else {
      g.add(box(0.036, 0.006, 0.01, K.shade, s * (apo + 0.003), FLOOR + 0.097, c * (apo + 0.003), { r: [0, a, 0], noCast: true }));
    }
  }
  g.add(P(turned([[0.136, 0], [0.15, 0], [0.15, 0.02], [0.136, 0.026]], 12), K.shade, 0, FLOOR, 0, { r: [0, STEP / 2, 0] }));

  // The ring of columns, each in front of a corner of the cella.
  const RING = 0.214;
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) * STEP;
    g.add(column(COL, 0.02, K.white, { x: mm(Math.sin(a) * RING), y: FLOOR, z: mm(Math.cos(a) * RING), seg: 7 }));
  }

  // Architrave, frieze with its triglyphs, and a cornice that throws a deep shadow.
  const ENT = FLOOR + COL;
  g.add(P(turned([[0, 0], [0.24, 0], [0.24, 0.02], [0.236, 0.022], [0.236, 0.046], [0.25, 0.05], [0.272, 0.058], [0.272, 0.068], [0.2, 0.074], [0, 0.074]], 20), K.cream, 0, ENT, 0));
  for (let i = 0; i < 24; i++) {
    const a = (i + 0.5) * (TAU / 24);
    g.add(box(0.016, 0.022, 0.006, K.dark, Math.sin(a) * 0.237, ENT + 0.034, Math.cos(a) * 0.237, { r: [0, a, 0], noCast: true }));
  }
  const TOP = ENT + 0.07;

  // An urn over every second column.
  const urn = turned([[0.011, 0], [0.005, 0.012], [0.013, 0.026], [0.008, 0.038], [0, 0.05]], 5);
  for (let i = 0; i < N; i += 2) {
    const a = (i + 0.5) * STEP;
    g.add(P(urn, K.white, Math.sin(a) * 0.245, TOP - 0.004, Math.cos(a) * 0.245));
  }

  // The attic drum: a round window in each of its twelve sides.
  const DR = 0.166;
  const dWide = mm(2 * DR * Math.sin(STEP / 2));
  const dApo = DR * Math.cos(STEP / 2);
  const DRUM = 0.096;
  const eye = pierced(dWide, DRUM, 0.01, [[0, 0.026, 0.044, 0, 2]]);
  g.add(cyl(mm(dApo - 0.009), mm(dApo - 0.009), DRUM, 12, dark, 0, TOP + DRUM / 2, 0, { r: [0, STEP / 2, 0] }));
  for (let i = 0; i < N; i++) {
    const a = i * STEP;
    g.add(P(eye, K.cream, Math.sin(a) * (dApo - 0.01), TOP, Math.cos(a) * (dApo - 0.01), { r: [0, a, 0] }));
    g.add(box(0.003, 0.044, 0.003, K.white, Math.sin(a) * (dApo - 0.006), TOP + 0.048, Math.cos(a) * (dApo - 0.006), FLAT));
  }
  g.add(P(turned([[0.16, 0], [0.178, 0], [0.178, 0.012], [0.16, 0.018]], 12), K.shade, 0, TOP - 0.002, 0, { r: [0, STEP / 2, 0] }));
  const EAVES = TOP + DRUM;
  g.add(P(turned([[0, 0], [0.17, 0], [0.184, 0.008], [0.19, 0.016], [0.19, 0.024], [0, 0.024]], 20), K.shade, 0, EAVES - 0.004, 0));

  // The dome: low, copper gone green, ribbed, and a lantern on its crown.
  const DOME = EAVES + 0.02;
  const DOME_R = 0.176;
  const DOME_H = 0.125;
  g.add(P(turned([...domeProfile(DOME_R, DOME_H, 5, 0.86), [0, mm(Math.sin(RIGHT * 0.86) * DOME_H)]], 24), K.copper, 0, DOME, 0));
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) * STEP;
    const rib = [0, 0.3, 0.6, 0.86].map((k) => {
      const e = k * RIGHT;
      return [mm(Math.sin(a) * Math.cos(e) * (DOME_R + 0.002)), mm(Math.sin(e) * (DOME_H + 0.002)), mm(Math.cos(a) * Math.cos(e) * (DOME_R + 0.002))];
    });
    g.add(P(bar(rib, 0.005, { sides: 3, seg: 6 }), K.copperDark, 0, DOME, 0, FLAT));
  }
  const LAN = DOME + mm(Math.sin(RIGHT * 0.86) * DOME_H) - 0.004;
  g.add(P(turned([[0, 0], [0.046, 0], [0.046, 0.008], [0.034, 0.012], [0.034, 0.05], [0.044, 0.054], [0.044, 0.06], [0, 0.06]], 8), K.cream, 0, LAN, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (TAU / 8);
    g.add(box(0.012, 0.028, 0.004, dark, Math.sin(a) * 0.0325, LAN + 0.03, Math.cos(a) * 0.0325, { r: [0, a, 0], noCast: true }));
  }
  g.add(P(turned([...domeProfile(0.04, 0.034, 3), [0, 0.034]], 8), K.copper, 0, LAN + 0.06, 0));
  g.add(P(turned([[0, 0], [0.006, 0], [0.004, 0.012], [0.011, 0.022], [0.011, 0.03], [0.003, 0.04], [0.002, 0.075], [0, 0.08]], 6), gold(), 0, LAN + 0.092, 0));

  // Somebody strolling round the walk, somebody on the steps, pigeons on the cornice.
  g.add(folk(K.red, 0.092, FLOOR + 0.004, 0.158, { head: SKIN[1], turn: 0.5 }));
  g.add(folk(K.blue, -0.183, 0.02, 0.208, { s: 0.45, head: SKIN[0], hat: K.yellow, turn: -0.7 }));
  g.add(pigeon(0.08, TOP + 0.001, 0.245, 0.3), pigeon(0.104, TOP + 0.001, 0.236, 2.2), pigeon(-0.2, TOP + 0.001, 0.16, -1));

  const flock = flight({ key: 'rotunda', n: 4, spread: 0.07, size: 0.7 });
  g.add(flock);
  g.userData.tick = (env, ph = 0) => {
    const a = env.t * 0.7 + ph;
    flock.position.set(Math.sin(a) * 0.17, 1.02 + Math.sin(env.t * 0.9 + ph) * 0.03, Math.cos(a) * 0.17);
    flock.rotation.set(0, a + RIGHT, 0.3);
    flock.userData.flap(env.t);
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the chalet

const puff = () => mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false });

/** A window box: a green trough at x, y, z (its front toward +z) with blooms in it. */
function flowerBox(x, y, z, tints, wide = 0.05) {
  const parts = [box(wide, 0.011, 0.014, K.iron, x, y, z, FLAT)];
  tints.forEach((tint, i) => {
    parts.push(P(G.ico(0.0075, 0), tint, x + (i - (tints.length - 1) / 2) * (wide / tints.length), y + 0.011, z + (i % 2 ? 0.002 : -0.002), FLAT));
  });
  return parts;
}

/**
 * The Swiss chalet on the island of the Bois de Boulogne: a stone ground floor, a timber floor
 * over it with a carved balcony and geraniums along the rail, a broad shallow roof with fretted
 * barge boards and stones to hold the shingles down, a smoking chimney, and a jetty out in front.
 */
export function chalet() {
  const g = group();
  const W = 0.235;
  const D = 0.185;
  const H1 = 0.085;
  const W2 = 0.25;
  const D2 = 0.2;
  const H2 = 0.1;
  const T = 0.01;
  const F1 = D / 2;
  const F2 = D2 / 2;
  const PITCH = 0.49;
  const RISE = mm((W2 / 2) * Math.tan(PITCH));
  const EAVES = H1 + H2;
  const RIDGE = EAVES + RISE;
  const dark = K.night;

  // The stone floor: a plinth, an arched door and a window through the front wall.
  g.add(box(W + 0.014, 0.012, D + 0.014, K.dark, 0, 0.006, 0));
  g.add(box(W, H1, mm(D - T - 0.003), K.shade, 0, H1 / 2, mm(-(T + 0.003) / 2)));
  g.add(P(pierced(W, H1, T, [[-0.052, 0, 0.04, 0.044, 1], [0.056, 0.03, 0.042, 0.032, 0]]), K.shade, 0, 0, F1 - T));
  g.add(box(0.19, 0.07, 0.003, dark, 0, 0.037, F1 - T - 0.0015, FLAT));
  g.add(box(0.036, 0.06, 0.004, K.woodDark, -0.052, 0.03, F1 - 0.007, FLAT));
  g.add(P(G.sph(0.004, 5, 4), gold(), -0.041, 0.032, F1 - 0.004, FLAT));
  for (const [x, y, w] of [[-0.1, 0.03, 0.022], [0.006, 0.05, 0.026], [0.1, 0.018, 0.02], [-0.004, 0.02, 0.018], [0.098, 0.072, 0.024], [-0.094, 0.07, 0.02]]) {
    g.add(box(w, 0.012, 0.003, K.dark, x, y, F1 + 0.001, FLAT));
  }
  g.add(box(0.05, 0.005, 0.012, K.cream, 0.056, 0.028, F1 + 0.005, FLAT));
  for (const sx of [-1, 1]) g.add(box(0.012, 0.034, 0.004, K.iron, 0.056 + sx * 0.028, 0.046, F1 + 0.002, FLAT));
  g.add(...flowerBox(0.056, 0.022, F1 + 0.012, [K.red, K.pink, K.red], 0.046));
  // a lantern by the door
  g.add(box(0.004, 0.004, 0.016, K.ink, -0.086, 0.066, F1 + 0.008, FLAT));
  g.add(box(0.011, 0.014, 0.011, lampGlow(), -0.086, 0.057, F1 + 0.014, FLAT));

  // The timber floor: four walls with their windows cut through, gables front and back.
  g.add(box(mm(W2 - T * 2 - 0.002), H2 - 0.004, mm(D2 - T * 2 - 0.002), dark, 0, H1 + H2 / 2, 0));
  g.add(P(ridgeRoof(mm(W2 - 0.012), mm(D2 - T * 2 - 0.002), mm(RISE - 0.004)), dark, 0, EAVES, 0));
  const side = [0.03, 0.028, 0.034, 0.042, 0];
  const front = pierced(W2, H2, T, [[-0.08, 0.028, 0.034, 0.042, 0], [0.08, 0.028, 0.034, 0.042, 0], [0, 0.008, 0.036, 0.06, 0], [0, mm(H2 + 0.014), 0.026, 0, 2]], [[0, mm(H2 + RISE)]]);
  const back = pierced(W2, H2, T, [[-0.06, 0.028, 0.034, 0.042, 0], [0.06, 0.028, 0.034, 0.042, 0], [0, mm(H2 + 0.014), 0.026, 0, 2]], [[0, mm(H2 + RISE)]]);
  g.add(P(front, K.wood, 0, H1, F2 - T));
  g.add(P(back, K.wood, 0, H1, -(F2 - T), { r: [0, Math.PI, 0] }));
  for (const sx of [-1, 1]) {
    g.add(P(pierced(mm(D2 - T * 2), H2, T, [side]), K.wood, sx * (W2 / 2 - T), H1, 0, { r: [0, sx * RIGHT, 0] }));
    // shutters and a sill on the side window (the panel's own x runs back along the wall)
    const wz = -sx * side[0];
    for (const dz of [-1, 1]) g.add(box(0.004, 0.044, 0.012, K.iron, sx * (W2 / 2 + 0.002), H1 + 0.049, wz + dz * 0.024, FLAT));
    g.add(box(0.008, 0.004, 0.044, K.white, sx * (W2 / 2 + 0.003), H1 + 0.026, wz, FLAT));
    // the lines of the logs, over and under the window
    for (const y of [0.012, 0.086]) g.add(box(0.003, 0.004, D2 - 0.012, K.woodDark, sx * (W2 / 2 + 0.001), H1 + y, 0, FLAT));
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(box(0.016, H2, 0.016, K.woodDark, sx * (W2 / 2 - 0.004), H1 + H2 / 2, sz * (F2 - 0.004)));
  }
  for (const sz of [-1, 1]) {
    g.add(box(W2 + 0.004, 0.006, 0.004, K.woodDark, 0, EAVES - 0.008, sz * (F2 + 0.001), FLAT));
    g.add(box(0.012, 0.012, 0.004, K.white, 0, EAVES + 0.058, sz * (F2 + 0.002), { r: [0, 0, RIGHT / 2], noCast: true }));
  }
  g.add(box(W2 + 0.006, 0.008, D2 + 0.006, K.woodDark, 0, H1, 0, FLAT));
  // front windows: shutters either side, white glazing bars; the door to the balcony stands open
  for (const x of [-0.08, 0.08]) {
    for (const sx of [-1, 1]) g.add(box(0.012, 0.044, 0.004, K.iron, x + sx * 0.024, H1 + 0.049, F2 + 0.002, FLAT));
    g.add(box(0.004, 0.042, 0.003, K.white, x, H1 + 0.049, F2 - T + 0.002, FLAT));
    g.add(box(0.034, 0.004, 0.003, K.white, x, H1 + 0.052, F2 - T + 0.002, FLAT));
  }
  for (const x of [-0.06, 0.06]) {
    for (const sx of [-1, 1]) g.add(box(0.012, 0.044, 0.004, K.iron, x + sx * 0.024, H1 + 0.049, -(F2 + 0.002), FLAT));
  }
  g.add(box(0.004, 0.058, 0.03, K.woodDark, -0.02, H1 + 0.038, F2 + 0.013, FLAT));

  // The balcony: boards on brackets, a rail of flat carved balusters, geraniums along it.
  const BY = H1 + 0.006;
  const BZ = F2 + 0.052;
  const BW = 0.31;
  g.add(box(BW, 0.008, 0.056, K.woodDark, 0, BY - 0.004, F2 + 0.026));
  for (const x of [-0.105, -0.035, 0.035, 0.105]) g.add(box(0.008, 0.06, 0.008, K.woodDark, x, H1 - 0.024, F1 + 0.027, { r: [0.98, 0, 0] }));
  const RAIL = 0.036;
  g.add(box(BW, 0.006, 0.008, K.wood, 0, BY + RAIL, BZ));
  g.add(box(BW, 0.004, 0.005, K.wood, 0, BY + 0.005, BZ));
  for (let i = 0; i < 15; i++) g.add(box(0.011, RAIL - 0.008, 0.004, i % 2 ? K.wood : K.cream, mm((i - 7) * 0.02), BY + RAIL / 2, BZ, FLAT));
  for (const sx of [-1, 1]) {
    g.add(box(0.008, 0.006, 0.05, K.wood, sx * (BW / 2 - 0.004), BY + RAIL, F2 + 0.026));
    for (let i = 0; i < 3; i++) g.add(box(0.004, RAIL - 0.008, 0.009, i % 2 ? K.cream : K.wood, sx * (BW / 2 - 0.004), BY + RAIL / 2, F2 + 0.01 + i * 0.015, FLAT));
    g.add(box(0.011, RAIL + 0.012, 0.011, K.woodDark, sx * (BW / 2 - 0.004), BY + RAIL / 2 + 0.004, BZ));
    g.add(P(G.sph(0.007, 5, 4), K.cream, sx * (BW / 2 - 0.004), BY + RAIL + 0.014, BZ, FLAT));
  }
  [[-0.094, [K.red, K.pink, K.red]], [0, [K.pink, K.red, K.yellow]], [0.094, [K.red, K.red, K.pink]]].forEach(([x, tints]) => {
    g.add(...flowerBox(x, BY + RAIL - 0.012, BZ + 0.011, tints, 0.064));
  });
  g.add(folk('#3a6fd4', 0.05, BY, F2 + 0.03, { s: 0.42, head: SKIN[1], hat: K.red, turn: 0.2 }));

  // The roof: two broad slabs that reach far out over the walls, and what is carved on their edge.
  const OUT = 0.168;
  const LEN = mm(OUT / Math.cos(PITCH));
  const ROOF_D = 0.31;
  const ROOF_Z = 0.014;
  const nx = Math.sin(PITCH);
  const ny = Math.cos(PITCH);
  const drop = Math.tan(PITCH);
  for (const sx of [-1, 1]) {
    const mx = OUT / 2;
    const my = RIDGE - (OUT / 2) * drop;
    g.add(box(LEN, 0.016, ROOF_D, K.red, sx * (mx + nx * 0.008), my + ny * 0.008, ROOF_Z, { r: [0, 0, -sx * PITCH] }));
    // courses of shingles, and the stones that keep them on in the wind
    for (const k of [0.3, 0.62, 0.94]) {
      g.add(box(0.008, 0.005, ROOF_D + 0.002, K.redDark, sx * (OUT * k + nx * 0.018), RIDGE - OUT * k * drop + ny * 0.018, ROOF_Z, { r: [0, 0, -sx * PITCH], noCast: true }));
    }
    [[0.42, -0.08], [0.5, 0.06], [0.78, -0.02], [0.8, 0.11]].forEach(([k, z], i) => {
      if (sx < 0 && i === 0) return;
      g.add(P(G.ico(0.011, 0), i % 2 ? '#cdc8d8' : '#aaa4ba', sx * (OUT * k + nx * 0.021), RIDGE - OUT * k * drop + ny * 0.021, ROOF_Z + z, { r: [i, i * 2, -sx * PITCH], s: [1, 0.6, 1] }));
    });
    // barge boards front and back, with a row of fretted drops under each
    for (const sz of [-1, 1]) {
      const z = ROOF_Z + sz * (ROOF_D / 2 + 0.002);
      g.add(box(LEN + 0.004, 0.018, 0.005, K.white, sx * (mx + nx * 0.003), my + ny * 0.003, z, { r: [0, 0, -sx * PITCH], noCast: true }));
      for (let i = 0; i < 6; i++) {
        const k = 0.12 + i * 0.158;
        g.add(box(0.009, 0.009, 0.004, K.white, sx * (OUT * k - nx * 0.008), RIDGE - OUT * k * drop - ny * 0.008, z, { r: [0, 0, RIGHT / 2 - sx * PITCH], noCast: true }));
      }
    }
  }
  g.add(box(0.03, 0.012, ROOF_D + 0.006, K.redDark, 0, RIDGE + 0.016, ROOF_Z));
  for (const sz of [-1, 1]) {
    const z = ROOF_Z + sz * (ROOF_D / 2 + 0.003);
    g.add(box(0.009, 0.062, 0.007, K.white, 0, RIDGE + 0.012, z, FLAT));
    g.add(P(G.cone(0.007, 0.022, 4), K.white, 0, RIDGE + 0.054, z, FLAT));
    g.add(box(0.074, 0.006, 0.005, K.white, 0, RIDGE - 0.024, z, FLAT));
  }

  // The chimney and its smoke.
  const CX = -0.066;
  const CZ = -0.05;
  const CTOP = RIDGE + 0.05;
  g.add(box(0.038, 0.09, 0.038, K.shade, CX, CTOP - 0.045, CZ));
  g.add(box(0.048, 0.008, 0.048, K.dark, CX, CTOP + 0.004, CZ));
  g.add(cyl(0.008, 0.01, 0.02, 5, '#e8956a', CX, CTOP + 0.018, CZ));
  const smoke = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(1, 1), puff(), CX, CTOP + 0.04, CZ, FLAT)));
    m.receiveShadow = false;
    g.add(m);
    return m;
  });

  // Logs stacked under the eaves.
  [[0, 0], [1, 0], [2, 0], [3, 0], [0.5, 1], [1.5, 1], [2.5, 1], [1.5, 2]].forEach(([i, row], n) => {
    g.add(cyl(0.0085, 0.0085, 0.03, 5, n % 3 ? K.wood : '#e3b98a', -(W / 2 + 0.017), 0.0205 + row * 0.0148, -0.06 + i * 0.0172, { r: [0, 0, RIGHT] }));
  });
  // a small window in the stone on the other side
  g.add(box(0.004, 0.03, 0.034, dark, W / 2 + 0.001, 0.05, -0.02, FLAT));
  g.add(box(0.008, 0.005, 0.044, K.cream, W / 2 + 0.003, 0.033, -0.02, FLAT));
  for (const dz of [-1, 1]) g.add(box(0.004, 0.032, 0.011, K.iron, W / 2 + 0.003, 0.05, -0.02 + dz * 0.023, FLAT));

  // The jetty: boards on posts, the two outer posts for mooring, a rope slung between them.
  const JZ = F1 + 0.058;
  g.add(box(0.15, 0.008, 0.116, K.wood, 0.01, 0.016, JZ));
  for (let i = 0; i < 5; i++) g.add(box(0.152, 0.003, 0.003, K.woodDark, 0.01, 0.0195, F1 + 0.012 + i * 0.023, FLAT));
  for (const sx of [-1, 1]) {
    g.add(cyl(0.007, 0.007, 0.08, 5, K.timber, 0.01 + sx * 0.068, -0.02, F1 + 0.03));
    g.add(cyl(0.008, 0.008, 0.12, 5, K.timber, 0.01 + sx * 0.068, 0, F1 + 0.108));
    g.add(cyl(0.0095, 0.0095, 0.012, 5, K.white, 0.01 + sx * 0.068, 0.064, F1 + 0.108, FLAT));
  }
  g.add(P(bar([[-0.058, 0.05, F1 + 0.108], [0.01, 0.03, F1 + 0.112], [0.078, 0.05, F1 + 0.108]], 0.0028, { sides: 3 }), '#e9d6b0', 0, 0, 0, FLAT));
  // a bucket, and a duck that has come up out of the lake
  g.add(cyl(0.011, 0.009, 0.018, 6, K.zinc, -0.036, 0.029, F1 + 0.036));
  const duck = group(0.052, 0.02, F1 + 0.084);
  duck.scale.setScalar(0.8);
  duck.rotation.y = -0.9;
  duck.add(P(G.sph(1, 7, 5), K.white, 0, 0.016, 0, { s: [0.024, 0.016, 0.017] }));
  duck.add(P(G.sph(0.0115, 6, 5), K.white, 0.017, 0.034, 0));
  duck.add(box(0.012, 0.005, 0.009, '#ff9a3c', 0.031, 0.032, 0, FLAT));
  duck.add(box(0.012, 0.009, 0.012, K.white, -0.025, 0.022, 0, { r: [0, 0, 0.6], noCast: true }));
  g.add(duck);

  g.userData.tick = (env, ph = 0) => {
    smoke.forEach((m, i) => {
      const u = (((env.t * 0.2 + i / 3 + ph * 0.16) % 1) + 1) % 1;
      m.position.set(CX + u * 0.05 + Math.sin(u * 7 + i * 2) * 0.008, CTOP + 0.034 + u * 0.15, CZ + Math.cos(u * 5 + i) * 0.006);
      m.scale.setScalar(Math.max(0.001, (0.011 + u * 0.02) * Math.min(1, (1 - u) * 3.5)));
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- glass and what grows under it

/**
 * Glass you can see the plants through. Everything glazed in a house is fused into one skin that
 * casts no shadow, so that what grows inside stands in the light.
 */
const glassPane = () => mat('#c4eef4', { transparent: true, opacity: 0.4, emissive: '#7fd4e8', emissiveIntensity: 0.3, depthWrite: false, side: THREE.DoubleSide });

/** A polygon in XY (points [x, y]) extruded `depth` along Z about z = 0, with round holes [cx, cy, r]. */
function plate(points, depth, holes = []) {
  return geo(`plate|${JSON.stringify(points)}|${depth}|${JSON.stringify(holes)}`, () => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const [cx, cy, r] of holes) {
      const p = new THREE.Path();
      p.absarc(cx, cy, r, 0, TAU, true);
      s.holes.push(p);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 5 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/** One skin without thickness: the line through `points` [x, y] swept along Z, `len` long about z = 0. */
function sheet(points, len) {
  return geo(`sheet|${JSON.stringify(points)}|${len}`, () => {
    const at = [];
    const z = len / 2;
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      at.push(x0, y0, z, x1, y1, z, x1, y1, -z, x0, y0, z, x1, y1, -z, x0, y0, -z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** Points [x, y] on an arc of an ellipse about cx, cy from angle a0 to a1, in n steps. */
const arcPoints = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [mm(cx + Math.cos(a) * rx), mm(cy + Math.sin(a) * ry)];
});

/** A palm: a trunk from x, y, z up `h`, and `n` fronds that rise and then hang, reaching `reach`. */
function palmParts(x, y, z, h, reach, n = 6, { trunk = K.trunk, lean = 0, turn = 0, thick = 1 } = {}) {
  const parts = [];
  const top = y + h;
  const tx = x + lean * h;
  parts.push(P(G.cyl(0.011 * thick, 0.016 * thick, h, 6), trunk, (x + tx) / 2, y + h / 2, z, { r: [0, 0, -lean] }));
  parts.push(P(G.sph(0.017 * thick, 6, 4), K.leafDark, tx, top, z, FLAT));
  const a1 = reach * 0.55;
  const a2 = reach * 0.6;
  const wide = mm(reach * 0.26);
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const up = 0.5 + (i % 2) * 0.22;
    const down = -0.75 + (i % 3) * 0.12;
    const ex = Math.cos(up) * a1;
    const ey = Math.sin(up) * a1;
    parts.push(P(G.box(mm(a1), 0.006, wide), i % 2 ? K.leaf : K.leafDark, tx + c * ex * 0.5, top + ey * 0.5, z + s * ex * 0.5, { r: [0, -a, up], noCast: true }));
    // the hanging end of the frond tapers to a point
    parts.push(P(G.cone(mm(wide * 0.56), mm(a2), 4), i % 2 ? K.leafLight : K.leaf, tx + c * (ex + Math.cos(down) * a2 * 0.5), top + ey + Math.sin(down) * a2 * 0.5, z + s * (ex + Math.cos(down) * a2 * 0.5), { r: [0, -a, down - RIGHT], s: [0.22, 1, 1], noCast: true }));
  }
  return parts;
}

/** A bed of low plants: bushes, ferns and flowers set out along Z from z0 to z1 at x. */
function bedParts(x, y, z0, z1, seed = 0) {
  const parts = [];
  const tints = [K.red, K.pink, K.yellow, '#b594ff', K.white];
  const n = Math.max(2, Math.round((z1 - z0) / 0.045));
  for (let i = 0; i < n; i++) {
    const z = z0 + ((i + 0.5) / n) * (z1 - z0);
    const k = (i + seed) % 4;
    if (k === 0) {
      parts.push(P(G.cone(0.022, 0.06, 5), K.leafDark, x, y + 0.03, z, FLAT), P(G.cone(0.014, 0.04, 5), K.leaf, x + 0.004, y + 0.058, z, FLAT));
    } else if (k === 1) {
      parts.push(P(G.ico(0.02, 0), K.leaf, x, y + 0.016, z, FLAT));
      parts.push(P(G.ico(0.008, 0), tints[(i + seed) % tints.length], x - 0.008, y + 0.034, z + 0.006, FLAT), P(G.ico(0.007, 0), tints[(i + seed + 2) % tints.length], x + 0.009, y + 0.03, z - 0.008, FLAT));
    } else if (k === 2) {
      // broad leaves standing up out of the bed
      for (let j = 0; j < 4; j++) {
        const a = j * 1.57 + i;
        parts.push(P(G.box(0.046, 0.004, 0.018), j % 2 ? K.leafLight : K.leaf, x + Math.cos(a) * 0.012, y + 0.03, z + Math.sin(a) * 0.012, { r: [0, -a, 1.05], noCast: true }));
      }
    } else {
      parts.push(P(G.ico(0.024, 0), K.leafDark, x, y + 0.02, z, { s: [1, 1.2, 1], noCast: true }), P(G.ico(0.015, 0), K.leafLight, x + 0.006, y + 0.044, z + 0.004, FLAT));
    }
  }
  return parts;
}

/** An orange tree in its white box, as they stand outside an orangery in summer. */
function orangeTree(x, z, s = 1) {
  const t = group(x, 0, z);
  t.add(box(0.036, 0.03, 0.036, K.white, 0, 0.015, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.add(box(0.007, 0.038, 0.007, K.ironDark, sx * 0.018, 0.019, sz * 0.018, FLAT));
  t.add(cyl(0.004, 0.005, 0.05, 5, K.trunk, 0, 0.055, 0, FLAT));
  t.add(P(G.ico(0.03, 1), K.leafDark, 0, 0.1, 0));
  for (const [dx, dy, dz] of [[0.022, 0.006, 0.016], [-0.02, 0.014, 0.018], [0.004, -0.012, 0.028], [-0.012, 0.02, -0.02], [0.024, 0.012, -0.014]]) {
    t.add(P(G.ico(0.006, 0), '#ff9a3c', dx, 0.1 + dy, dz, FLAT));
  }
  t.scale.setScalar(s);
  return t;
}

// ---------------------------------------------------------------- the long greenhouse

/**
 * The great greenhouse of the Serres d'Auteuil, along local Z: low aisles under curved glass,
 * a raised nave under a round vault between them, an apse at the far end, all on blue-green
 * iron. A lantern rides the ridge with a wind vane on it; palms stand in the nave, beds of
 * plants along the aisles, and the gardener is at the door with the orange trees.
 */
export function greenhouse() {
  const g = group();
  const iron = '#2fa39a';
  const ironDark = '#22807a';
  const BASE = 0.03;
  const AISLE = 0.16;
  const NAVE = 0.09;
  const SPRING = 0.275;
  const TOP = SPRING + NAVE;
  const FRONT = 0.32;
  const APSE = -0.16;
  const LEN = FRONT - APSE;
  const MID = (FRONT + APSE) / 2;

  // The section, foot to ridge: an aisle wall, its curved roof, the nave's wall, the nave's vault.
  const half = [
    [AISLE, BASE],
    ...arcPoints(NAVE, 0.13, AISLE - NAVE, 0.07, 0, RIGHT, 3),
    ...arcPoints(0, SPRING, NAVE, NAVE, 0, RIGHT, 4),
  ];
  const whole = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])];

  // Stone under it all, and the floor inside: a path down the middle between two beds.
  g.add(box(AISLE * 2 + 0.024, BASE, LEN + 0.012, K.shade, 0, BASE / 2, MID + 0.006));
  g.add(P(G.cyl(AISLE + 0.012, AISLE + 0.012, BASE, 10, Math.PI), K.shade, 0, BASE / 2, APSE, { r: [0, RIGHT, 0] }));
  g.add(box(AISLE * 2 + 0.03, 0.008, LEN + 0.018, K.dark, 0, 0.004, MID + 0.006));
  g.add(P(G.cyl(AISLE + 0.015, AISLE + 0.015, 0.008, 10, Math.PI), K.dark, 0, 0.004, APSE, { r: [0, RIGHT, 0] }));
  g.add(box(0.11, 0.004, LEN - 0.02, K.cream, 0, BASE + 0.002, MID, FLAT));
  for (const sx of [-1, 1]) {
    g.add(box(0.072, 0.014, LEN - 0.04, '#8a5a3c', sx * 0.108, BASE + 0.007, MID, FLAT));
    g.add(...bedParts(sx * 0.108, BASE + 0.014, APSE + 0.03, FRONT - 0.04, sx > 0 ? 0 : 2));
  }
  g.add(cyl(0.1, 0.1, 0.014, 10, '#8a5a3c', 0, BASE + 0.007, APSE - 0.03, FLAT));

  // The glass: one skin over the hall, a half-turned one over the apse, a flat one across the front.
  g.add(fuse('greenhouse-glass', () => [
    P(sheet(whole, LEN), glassPane(), 0, 0, MID, FLAT),
    P(turned(half, 8, Math.PI, RIGHT), glassPane(), 0, 0, APSE, FLAT),
    P(plate(whole, 0.003), glassPane(), 0, 0, FRONT, FLAT),
    cyl(0.038, 0.038, 0.04, 8, glassPane(), 0, TOP + 0.028, 0.08, FLAT),
  ]));

  // The iron: a rib at every bay, rails along the eaves and the ridge, ribs fanning round the apse.
  const rib = bar(half.map(([x, y]) => [x, y, 0]), 0.0048, { sides: 3, seg: 11 });
  const bays = [FRONT, 0.224, 0.128, 0.032, -0.064, APSE];
  for (const z of bays) {
    g.add(P(rib, iron, 0, 0, z, FLAT), P(rib, iron, 0, 0, z, { r: [0, Math.PI, 0], noCast: true }));
  }
  for (const a of [0.25, 0.5, 0.75]) g.add(P(rib, iron, 0, 0, APSE, { r: [0, a * Math.PI, 0], noCast: true }));
  for (const [x, y, t] of [[AISLE, 0.13, 0.008], [NAVE, 0.2, 0.01], [NAVE, SPRING, 0.008]]) {
    for (const sx of [-1, 1]) g.add(box(t, t, LEN, iron, sx * x, y, MID, FLAT));
    g.add(P(G.tor(x, t / 2, 3, 8, Math.PI), iron, 0, y, APSE, { r: [-RIGHT, 0, 0], noCast: true }));
  }
  for (const sx of [-1, 1]) g.add(box(0.01, 0.012, LEN, ironDark, sx * AISLE, BASE + 0.006, MID, FLAT));
  g.add(P(G.tor(AISLE, 0.006, 3, 8, Math.PI), ironDark, 0, BASE + 0.006, APSE, { r: [-RIGHT, 0, 0], noCast: true }));
  g.add(box(0.012, 0.01, LEN, ironDark, 0, TOP + 0.003, MID));
  // a crest of little spikes along the ridge
  for (let i = 0; i < 12; i++) {
    const z = APSE + 0.02 + i * 0.0425;
    if (Math.abs(z - 0.08) < 0.05) continue;
    g.add(P(G.cone(0.006, 0.02, 4), iron, 0, TOP + 0.018, z, FLAT));
  }
  for (const z of [FRONT, APSE]) {
    g.add(P(turned([[0.005, 0], [0.008, 0.012], [0.003, 0.02], [0.002, 0.05], [0, 0.056]], 5), gold(), 0, TOP + 0.006, z, FLAT));
  }

  // The front: mullions, a door with its leaves, and a sunburst in the arch over it.
  const FZ = FRONT + 0.003;
  g.add(box(0.19, 0.008, 0.006, iron, 0, SPRING, FZ, FLAT));
  g.add(box(0.33, 0.008, 0.006, iron, 0, BASE + 0.004, FZ, FLAT));
  for (const sx of [-1, 1]) {
    g.add(box(0.008, 0.2 - BASE, 0.006, iron, sx * NAVE, (0.2 + BASE) / 2, FZ, FLAT));
    g.add(box(0.007, SPRING - BASE, 0.006, iron, sx * 0.042, (SPRING + BASE) / 2, FZ, FLAT));
    g.add(box(0.006, 0.12 - BASE, 0.005, iron, sx * 0.128, (0.12 + BASE) / 2 + 0.01, FZ, FLAT));
    g.add(box(0.07, 0.006, 0.005, iron, sx * 0.125, 0.128, FZ, FLAT));
    g.add(box(0.036, 0.098, 0.004, ironDark, sx * 0.02, BASE + 0.05, FZ + 0.001, FLAT));
    g.add(box(0.022, 0.04, 0.003, '#bfe9f0', sx * 0.02, BASE + 0.07, FZ + 0.003, FLAT));
    g.add(P(G.sph(0.0035, 5, 4), gold(), sx * 0.006, BASE + 0.046, FZ + 0.005, FLAT));
  }
  g.add(box(0.09, 0.008, 0.006, iron, 0, BASE + 0.104, FZ, FLAT));
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    g.add(box(0.084, 0.005, 0.005, iron, Math.cos(a) * 0.044, SPRING + Math.sin(a) * 0.044, FZ, { r: [0, 0, a], noCast: true }));
  }
  g.add(P(G.cyl(0.02, 0.02, 0.008, 8, Math.PI), gold(), 0, SPRING + 0.002, FZ, { r: [RIGHT, RIGHT, 0], noCast: true }));
  g.add(box(0.1, 0.012, 0.03, K.cream, 0, 0.006, FRONT + 0.02));
  g.add(box(0.08, 0.012, 0.018, K.cream, 0, 0.018, FRONT + 0.014));

  // The lantern on the ridge, and the vane that turns on it.
  const LZ = 0.08;
  g.add(P(turned([[0, 0], [0.05, 0], [0.05, 0.008], [0.042, 0.012], [0, 0.012]], 8), iron, 0, TOP - 0.004, LZ));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(box(0.005, 0.04, 0.005, iron, Math.sin(a) * 0.038, TOP + 0.028, LZ + Math.cos(a) * 0.038, FLAT));
  }
  g.add(P(turned([[0.05, 0], [0.05, 0.006], [0.036, 0.016], [0.02, 0.022], [0.01, 0.034], [0.006, 0.05], [0, 0.052]], 8), iron, 0, TOP + 0.048, LZ));
  g.add(cyl(0.002, 0.002, 0.05, 4, ironDark, 0, TOP + 0.122, LZ, FLAT));
  g.add(P(G.sph(0.007, 6, 4), gold(), 0, TOP + 0.104, LZ, FLAT));
  const vane = live(group(0, TOP + 0.138, LZ));
  vane.add(box(0.05, 0.004, 0.004, ironDark, 0, 0, 0, FLAT));
  vane.add(P(G.cone(0.008, 0.02, 4), gold(), 0.03, 0, 0, { r: [0, 0, -RIGHT], noCast: true }));
  vane.add(box(0.016, 0.016, 0.003, gold(), -0.026, 0, 0, FLAT));
  g.add(vane);

  // What grows in the nave: palms in tubs, the tallest in the apse.
  for (const [z, h, reach, turn] of [[0.2, 0.19, 0.075, 0.2], [-0.01, 0.21, 0.08, 1.1], [-0.18, 0.215, 0.072, 0.6]]) {
    g.add(cyl(0.022, 0.018, 0.022, 7, '#c9785a', 0, BASE + 0.011, z, FLAT));
    g.add(...palmParts(0, BASE + 0.02, z, h, reach, 6, { turn, thick: 0.8 }));
  }
  g.add(...bedParts(-0.07, BASE + 0.014, APSE - 0.09, APSE - 0.02, 1), ...bedParts(0.07, BASE + 0.014, APSE - 0.09, APSE - 0.02, 3));

  // Outside the door: orange trees in their boxes, and the gardener with his can.
  g.add(orangeTree(-0.108, FRONT + 0.03), orangeTree(0.108, FRONT + 0.03));
  g.add(folk('#3f8f5a', 0.062, 0, FRONT + 0.05, { s: 0.55, hat: '#f1e3c2', turn: 0.9 }));
  g.add(cyl(0.008, 0.007, 0.014, 6, K.zinc, 0.084, 0.03, FRONT + 0.046, FLAT));
  g.add(box(0.016, 0.003, 0.003, K.zinc, 0.097, 0.034, FRONT + 0.046, { r: [0, 0, 0.5], noCast: true }));

  g.userData.tick = (env, ph = 0) => {
    vane.rotation.y = Math.sin(env.t * 0.5 + ph) * 0.9 + Math.sin(env.t * 1.7 + ph * 2) * 0.12;
  };
  return g;
}

// ---------------------------------------------------------------- the palm house

/**
 * A palm house of the Jardin des Plantes, along local Z: a tall square pavilion of white iron,
 * tall arched bays in its sides and a curved glass roof on it, and a low vaulted wing either
 * end; the door is in the south wing (+z). The plants show through the glass: beds in the
 * wings, a palm in the pavilion. With `plant: 'palm'` that palm has grown out through the roof:
 * its crown stands at (0, 0.67, 0), where the giraffe of the Jardin comes to eat it, and the
 * keeper runs out at the door (z 0.34) and along the east side (x 0.26). A parrot that got out
 * sits on a corner of the roof.
 */
export function glasshouse({ plant = '' } = {}) {
  const g = group();
  const white = K.snow;
  const BASE = 0.04;
  const WX = 0.13;
  const EAVE = 0.15;
  const CROWN = 0.235;
  const PX = 0.165;
  const PZ = 0.11;
  const PH = 0.36;
  const END = 0.31;
  const WING = END - PZ;
  const WZ = (END + PZ) / 2;
  const palm = plant === 'palm';

  // Stone under it, and the floor: a path through, soil either side and under the palm.
  g.add(box(0.3, BASE, 0.64, K.cream, 0, BASE / 2, 0));
  g.add(box(PX * 2 + 0.024, BASE, PZ * 2 + 0.024, K.cream, 0, BASE / 2, 0));
  g.add(box(0.31, 0.01, 0.65, K.dark, 0, 0.005, 0), box(PX * 2 + 0.034, 0.01, PZ * 2 + 0.034, K.dark, 0, 0.005, 0));
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      g.add(box(0.07, 0.012, WING - 0.03, '#8a5a3c', sx * 0.085, BASE + 0.006, sz * WZ, FLAT));
      g.add(...bedParts(sx * 0.085, BASE + 0.012, sz * WZ - (WING - 0.04) / 2, sz * WZ + (WING - 0.04) / 2, (sx + 1) + (sz + 1) / 2));
    }
  }
  g.add(cyl(0.085, 0.09, 0.016, 10, '#8a5a3c', 0, BASE + 0.008, 0, FLAT));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.4;
    g.add(P(G.cone(0.02, 0.05 + (i % 2) * 0.02, 5), i % 2 ? K.leaf : K.leafDark, Math.sin(a) * 0.06, BASE + 0.04 + (i % 2) * 0.01, Math.cos(a) * 0.06, FLAT));
    if (i % 2) g.add(P(G.ico(0.008, 0), i % 4 === 1 ? K.red : K.yellow, Math.sin(a + 0.5) * 0.07, BASE + 0.03, Math.cos(a + 0.5) * 0.07, FLAT));
  }

  // The glass: a vaulted skin over each wing, the pavilion's four walls, its curved roof.
  const half = [[WX, BASE], ...arcPoints(0, EAVE, WX, CROWN - EAVE, 0, RIGHT, 4)];
  const whole = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  const roof = [[1, 0], [0.97, 0.036], [0.86, 0.076], [0.66, 0.108], [0.42, 0.128], [0.3, 0.136]];
  const ROOF = 0.136;
  g.add(fuse(`glasshouse-glass|${palm}`, () => [
    P(sheet(whole, WING), glassPane(), 0, 0, WZ, FLAT),
    P(sheet(whole, WING), glassPane(), 0, 0, -WZ, FLAT),
    P(plate(whole, 0.003), glassPane(), 0, 0, END, FLAT),
    P(plate(whole, 0.003), glassPane(), 0, 0, -END, FLAT),
    box(PX * 2 - 0.006, PH - BASE, PZ * 2 - 0.006, glassPane(), 0, (PH + BASE) / 2, 0, FLAT),
    P(squareDome(PX * 2, PZ * 2, [...roof, [0, ROOF]]), glassPane(), 0, PH + 0.008, 0, FLAT),
    ...(palm ? [] : [box(0.07, 0.04, 0.05, glassPane(), 0, PH + ROOF + 0.036, 0, FLAT)]),
  ]));

  // The wings' iron: a rib at each bay, rails at the eaves and along the ridge, a fan in each end.
  const rib = bar(half.map(([x, y]) => [x, y, 0]), 0.0048, { sides: 3, seg: 8 });
  for (const sz of [-1, 1]) {
    for (const z of [END, END - WING / 3, END - (WING * 2) / 3]) {
      g.add(P(rib, white, 0, 0, sz * z, FLAT), P(rib, white, 0, 0, sz * z, { r: [0, Math.PI, 0], noCast: true }));
    }
    for (const sx of [-1, 1]) {
      g.add(box(0.009, 0.009, WING, white, sx * WX, EAVE, sz * WZ, FLAT));
      g.add(box(0.01, 0.012, WING, white, sx * WX, BASE + 0.006, sz * WZ, FLAT));
      g.add(box(0.006, 0.006, WING, white, sx * 0.092, EAVE + 0.06, sz * WZ, FLAT));
    }
    g.add(box(0.012, 0.01, WING, white, 0, CROWN + 0.003, sz * WZ));
    const ez = sz * (END + 0.003);
    g.add(box(WX * 2, 0.008, 0.006, white, 0, EAVE, ez, FLAT), box(WX * 2, 0.01, 0.006, white, 0, BASE + 0.005, ez, FLAT));
    for (const x of [-0.04, 0.04]) g.add(box(0.007, EAVE - BASE, 0.006, white, x, (EAVE + BASE) / 2, ez, FLAT));
    for (const x of [-0.088, 0.088]) g.add(box(0.005, EAVE - BASE, 0.005, white, x, (EAVE + BASE) / 2, ez, FLAT));
    for (let i = 1; i < 5; i++) {
      const a = (i / 5) * Math.PI;
      const dx = Math.cos(a) * WX;
      const dy = Math.sin(a) * (CROWN - EAVE);
      g.add(box(mm(Math.hypot(dx, dy) * 0.86), 0.005, 0.005, white, dx * 0.55, EAVE + dy * 0.55, ez, { r: [0, 0, Math.atan2(dy, dx)], noCast: true }));
    }
    g.add(P(G.cyl(0.018, 0.018, 0.007, 8, Math.PI), white, 0, EAVE + 0.002, ez, { r: [RIGHT, RIGHT, 0], noCast: true }));
    g.add(P(turned([[0.005, 0], [0.008, 0.01], [0.003, 0.018], [0.002, 0.04], [0, 0.046]], 5), gold(), 0, CROWN + 0.006, sz * END, FLAT));
  }
  // the door, in the south end
  g.add(box(0.07, 0.1, 0.004, '#4d618c', 0, BASE + 0.05, END + 0.004, FLAT));
  g.add(box(0.004, 0.1, 0.005, white, 0, BASE + 0.05, END + 0.005, FLAT));
  for (const sx of [-1, 1]) {
    g.add(box(0.022, 0.04, 0.003, '#bfe9f0', sx * 0.018, BASE + 0.07, END + 0.006, FLAT));
    g.add(P(G.sph(0.0035, 5, 4), gold(), sx * 0.007, BASE + 0.046, END + 0.007, FLAT));
  }

  // The pavilion's iron: three tall arched bays in each side, the wing's arch and round lights in each end.
  const sideBays = pierced(mm(PZ * 2), PH - BASE, 0.007, [[-0.068, 0.02, 0.05, 0.215, 1], [0, 0.02, 0.05, 0.215, 1], [0.068, 0.02, 0.05, 0.215, 1]]);
  const endBays = pierced(mm(PX * 2), PH - BASE, 0.007, [[0, 0, 0.25, 0.066, 1], [-0.145, 0.02, 0.022, 0.24, 1], [0.145, 0.02, 0.022, 0.24, 1], [0, 0.21, 0.056, 0.062, 1], [-0.074, 0.19, 0.056, 0.082, 1], [0.074, 0.19, 0.056, 0.082, 1]]);
  for (const s of [-1, 1]) {
    g.add(P(sideBays, white, s * (PX - 0.003), BASE, 0, { r: [0, s * RIGHT, 0] }));
    g.add(P(endBays, white, 0, BASE, s * (PZ - 0.003), { r: [0, s > 0 ? 0 : Math.PI, 0] }));
    // a band at the springing of the arches, and the cornice
    g.add(box(0.012, 0.008, PZ * 2 + 0.016, white, s * (PX + 0.006), BASE + 0.235, 0, FLAT));
    g.add(box(0.016, 0.016, PZ * 2 + 0.03, white, s * (PX + 0.004), PH + 0.002, 0));
    g.add(box(PX * 2 + 0.03, 0.016, 0.016, white, 0, PH + 0.002, s * (PZ + 0.004)));
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(box(0.016, PH - BASE, 0.016, white, sx * PX, (PH + BASE) / 2, sz * PZ));
      g.add(P(turned([[0.008, 0], [0.01, 0.01], [0.004, 0.018], [0.003, 0.034], [0, 0.04]], 5), white, sx * (PX + 0.004), PH + 0.01, sz * (PZ + 0.004), FLAT));
      // a rib up each hip of the roof
      g.add(P(bar(roof.map(([k, y]) => [mm(sx * PX * k), y, mm(sz * PZ * k)]), 0.005, { sides: 3, seg: 6 }), white, 0, PH + 0.01, 0, FLAT));
    }
  }
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    g.add(P(bar(roof.map(([k, y]) => [mm(ax * PX * k), y, mm(az * PZ * k)]), 0.004, { sides: 3, seg: 6 }), white, 0, PH + 0.01, 0, FLAT));
  }
  const RT = PH + 0.008 + ROOF;
  g.add(box(mm(PX * 0.62), 0.008, 0.008, white, 0, RT, PZ * 0.3), box(mm(PX * 0.62), 0.008, 0.008, white, 0, RT, -PZ * 0.3));
  g.add(box(0.008, 0.008, mm(PZ * 0.62), white, PX * 0.3, RT, 0), box(0.008, 0.008, mm(PZ * 0.62), white, -PX * 0.3, RT, 0));

  if (palm) {
    // The palm that would not stop: up through the top of the roof, its crown in the open air.
    g.add(...palmParts(0, BASE + 0.012, 0, 0.67 - BASE - 0.012, 0.16, 8, { thick: 1.35, turn: 0.2 }));
    for (const [dx, dz] of [[0.014, 0.012], [-0.016, 0.006], [0.002, -0.018]]) g.add(P(G.sph(0.012, 6, 4), '#ffcb47', dx, 0.655, dz, FLAT));
    // panes it has pushed out of their frames
    g.add(box(0.03, 0.003, 0.022, '#bfe9f0', 0.05, RT + 0.012, 0.02, { r: [0.5, 0.3, 0.9], noCast: true }));
    g.add(box(0.026, 0.003, 0.02, '#bfe9f0', -0.046, RT + 0.008, -0.022, { r: [-0.4, 0.8, -0.8], noCast: true }));
  } else {
    // The palm still fits, and the roof keeps its lantern.
    g.add(...palmParts(0, BASE + 0.012, 0, 0.24, 0.095, 7, { thick: 1.1, turn: 0.2 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.006, 0.044, 0.006, white, sx * 0.035, RT + 0.024, sz * 0.025, FLAT));
    g.add(P(frustum(0.084, 0.064, 0.012, 0.01, 0.034), white, 0, RT + 0.044, 0));
    g.add(P(turned([[0.004, 0], [0.01, 0.012], [0.01, 0.02], [0.003, 0.028], [0.002, 0.06], [0, 0.066]], 6), gold(), 0, RT + 0.076, 0, FLAT));
  }

  // The parrot on the corner of the roof.
  const parrot = fuse('parrot', () => [
    P(G.sph(1, 6, 5), '#e4483c', 0, 0.026, 0, { s: [0.012, 0.02, 0.013] }),
    P(G.sph(0.011, 6, 4), '#e4483c', 0, 0.05, 0.004),
    box(0.006, 0.008, 0.01, '#ffcb47', 0, 0.048, 0.016, FLAT),
    box(0.006, 0.026, 0.012, '#3a6fd4', -0.011, 0.024, -0.002, { r: [0.25, 0, 0.12], noCast: true }),
    box(0.006, 0.026, 0.012, '#3a6fd4', 0.011, 0.024, -0.002, { r: [0.25, 0, -0.12], noCast: true }),
    box(0.008, 0.04, 0.005, '#ffcb47', 0, 0.0, -0.014, { r: [0.5, 0, 0], noCast: true }),
  ]);
  parrot.position.set(-(PX + 0.004), PH + 0.046, PZ + 0.004);
  g.add(ghost(parrot));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    // it looks about, and bobs when it has something to say
    parrot.rotation.y = 0.5 + Math.sin(t * 0.7) * 0.7 + Math.sin(t * 2.9) * 0.1;
    parrot.rotation.x = Math.max(0, Math.sin(t * 1.3)) * Math.abs(Math.sin(t * 9)) * 0.18;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the crag and its temple

/**
 * One band of a rock: the skin between two rings of [x, y, z] points (both counted the same way
 * round), closed above or below when asked. Each band is a solid of its own, so that the strata
 * of a crag can take different colours.
 */
function rockBand(key, lower, upper, { top = false, bottom = false } = {}) {
  return geo(`rock|${key}`, () => {
    const at = [];
    const n = lower.length;
    const tri = (a, b, c) => at.push(...a, ...b, ...c);
    const middle = (ring) => ring.reduce((sum, p) => [sum[0] + p[0] / n, sum[1] + p[1] / n, sum[2] + p[2] / n], [0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (i % 2) {
        tri(lower[i], lower[j], upper[j]);
        tri(lower[i], upper[j], upper[i]);
      } else {
        tri(lower[i], lower[j], upper[i]);
        tri(lower[j], upper[j], upper[i]);
      }
    }
    if (top) {
      const c = middle(upper);
      for (let i = 0; i < n; i++) tri(c, upper[i], upper[(i + 1) % n]);
    }
    if (bottom) {
      const c = middle(lower);
      for (let i = 0; i < n; i++) tri(c, lower[(i + 1) % n], lower[i]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** A small conifer for a ledge: `lean` tips it over the drop, towards the bearing `out`. */
function ledgePine(x, y, z, s = 1, lean = 0, out = 0) {
  const t = group(x, y, z);
  t.add(cyl(0.008, 0.012, 0.07, 5, '#8a6a4f', 0, 0.03, 0));
  t.add(P(G.cone(0.058, 0.11, 6), K.leafDark, 0, 0.1, 0));
  t.add(P(G.cone(0.042, 0.1, 6), '#27ab63', 0, 0.165, 0));
  t.add(P(G.cone(0.026, 0.08, 6), K.leaf, 0, 0.225, 0));
  t.scale.setScalar(s);
  t.rotation.set(0, out + RIGHT, lean);
  return t;
}

/**
 * The crag of the Buttes-Chaumont with the temple of the Sibyl on its top: tilted beds of rock,
 * sheer on the west, broken ledges with grass and pines that lean over the drop, a grotto with
 * a spring on the terrace half-way up, steps cut up to the summit, and the hanging bridge across
 * to the shore (+x), with somebody walking over it.
 *
 * Measured for the waterfall of `cascade`: the south face is one flat facet from z 0.435 at the
 * foot (y 0) back to z 0.2 at the lip of the terrace (y 0.5), as wide as the water; nothing
 * stands in front of it, and nothing of the model is further south than z 0.45.
 */
export function cliffTemple() {
  const g = group();
  const N = 10;
  const COS = Math.cos(Math.PI / N);
  const CX = 0.012;
  const faceZ = (y) => 0.435 - 0.47 * y;
  const bearing = (i) => ((i + 0.5) / N) * TAU;
  // The lower crag, ring by ring from the foot: the height, and the radius on the four kinds of
  // side (beside the south face, east and west, and two round the back). The two points that
  // span the south face are put on its plane whatever their height.
  const lowY = [0, 0.06, 0.2, 0.205, 0.36, 0.365, 0.5];
  const lowR = [
    [0.43, 0.425, 0.405, 0.4],
    [0.4, 0.398, 0.382, 0.376],
    [0.345, 0.365, 0.362, 0.352],
    [0.325, 0.345, 0.34, 0.332],
    [0.29, 0.325, 0.333, 0.322],
    [0.272, 0.3, 0.31, 0.3],
    [0.235, 0.24, 0.245, 0.245],
  ];
  const DIP = [0, 0.01, 0.028, 0.028, 0.034, 0.034, 0];
  const SHEER = [0.9, 0.92, 0.97, 0.97, 1.03, 1.03, 1.08];
  const LEDGE = { 2: [1, 2, 3, 7], 4: [3, 4, 6, 8] };
  const low = lowY.map((y0, k) => Array.from({ length: N }, (_, i) => {
    const a = bearing(i);
    const kind = Math.min(i, N - 1 - i);
    const bed = k >> 1;
    const y = mm(y0 + DIP[k] * Math.sin(a) + (k > 0 && k < 6 ? (dice(i * 3.1 + bed * 5.3) - 0.5) * 0.022 : 0));
    let r = faceZ(y) / COS;
    if (kind > 0) {
      r = lowR[k][kind - 1] * (1 + (dice(i * 7.3 + bed * 13.1 + 2) - 0.5) * 0.12);
      if (LEDGE[k]) r += LEDGE[k].includes(i) ? 0.022 : -0.017;
      if (i >= 6 && i <= 8) r *= SHEER[k];
    }
    return [mm(CX + Math.sin(a) * r), y, mm(Math.cos(a) * r)];
  }));
  // The upper rock, drawn in at the waist, with a flat place on the south for the grotto.
  const TX = 0.03;
  const TZ = -0.03;
  const upY = [0.505, 0.62, 0.625, 0.76, 0.81];
  const upR = [0.176, 0.146, 0.166, 0.176, 0.162];
  const upSouth = [0.14, 0.108, 0.126, 0.138, 0.124];
  const up = upY.map((y, k) => Array.from({ length: N }, (_, i) => {
    const a = bearing(i);
    const r = Math.min(i, N - 1 - i) === 0 ? (upSouth[k] - TZ) / COS : upR[k] * (1 + (dice(i * 5.9 + k * 3.7 + 40) - 0.5) * 0.1);
    return [mm(TX + Math.sin(a) * r), y, mm(TZ + Math.cos(a) * r)];
  }));
  const rings = [...low, ...up];
  const moss = '#49b84f';
  const tints = [K.rockDark, K.rock, moss, K.rockLight, moss, K.rock, moss, K.rockLight, K.rockDark, K.rock, K.rockLight];
  tints.forEach((tint, k) => {
    g.add(P(rockBand(`crag|${k}`, rings[k], rings[k + 1], { top: k === tints.length - 1, bottom: k === 0 }), tint));
  });
  const TOP = 0.81;

  // Loose rock round the foot (none of it in front of the south face).
  for (const [x, y, z, r, tint, turn] of [[-0.31, 0.06, 0.24, 0.1, K.rock, 0.4], [0.3, 0.05, -0.25, 0.09, K.rockLight, 1.3], [-0.37, 0.03, -0.1, 0.06, K.rockLight, 2.2],
    [0.24, 0.025, 0.36, 0.05, K.rockDark, 0.9], [-0.2, 0.02, 0.4, 0.04, K.rock, 1.7], [0.1, 0.03, -0.33, 0.05, K.rock, 0.2]]) {
    g.add(P(G.dod(r), tint, x, y, z, { r: [turn, turn * 2, turn * 0.7], s: [1, 0.8, 1] }));
  }

  // The grotto in the south side of the upper rock, and the spring that runs from it to the lip.
  g.add(P(plate(arcPoints(0, 0, 0.042, 0.082, 0, Math.PI, 6), 0.008), K.ink, 0.02, 0.506, 0.128, { r: [-0.27, 0, 0], noCast: true }));
  g.add(P(plate(arcPoints(0, 0, 0.052, 0.094, 0, Math.PI, 6), 0.006), K.rockDark, 0.02, 0.505, 0.124, { r: [-0.27, 0, 0], noCast: true }));
  g.add(box(0.044, 0.005, 0.072, water(), 0.02, 0.5045, 0.164, FLAT));
  g.add(P(G.dod(0.016), K.rockLight, -0.022, 0.512, 0.175, FLAT), P(G.dod(0.013), K.rock, 0.06, 0.51, 0.18, FLAT));

  // Pines on the terrace and on the ledges, bushes, creepers down the sheer side.
  const shelf = (k, i) => [(low[k][i][0] + low[k + 1][i][0]) / 2, low[k + 1][i][1], (low[k][i][2] + low[k + 1][i][2]) / 2];
  g.add(ledgePine(-0.185, 0.505, -0.02, 0.95, 0.12, bearing(7)), ledgePine(0.1, 0.505, -0.21, 0.8, 0.06, bearing(4)));
  g.add(ledgePine(...shelf(4, 6), 0.78, 0.3, bearing(6)), ledgePine(...shelf(4, 4), 0.62, 0.2, bearing(4)), ledgePine(...shelf(2, 3), 0.72, 0.26, bearing(3)), ledgePine(...shelf(2, 7), 0.66, 0.34, bearing(7)));
  g.add(P(G.ico(0.045, 1), K.leaf, -0.14, 0.53, 0.14), P(G.ico(0.03, 0), K.leafLight, -0.19, 0.52, 0.1));
  const [bx, by, bz] = shelf(2, 2);
  const [cx, cy, cz] = shelf(4, 8);
  g.add(P(G.ico(0.04, 1), K.leafDark, bx, by + 0.02, bz), P(G.ico(0.028, 0), K.leaf, bx - 0.02, by + 0.014, bz + 0.05));
  g.add(P(G.ico(0.034, 1), K.leaf, cx, cy + 0.018, cz), P(G.ico(0.03, 0), K.leafLight, ...shelf(2, 1)));
  for (const [i, f, len] of [[6, 0.5, 0.7], [7, 0, 0.9], [7, 0.5, 0.55], [8, 0, 0.7]]) {
    const j = (i + 1) % N;
    const at = (k) => [0, 1, 2].map((c) => low[k][i][c] + (low[k][j][c] - low[k][i][c]) * f);
    const a = at(6);
    const b = at(5);
    const out = [Math.sin(bearing(i) + f * 0.6) * 0.005, 0, Math.cos(bearing(i) + f * 0.6) * 0.005];
    g.add(P(bar([[a[0] + out[0], a[1] + 0.004, a[2] + out[2]], [a[0] + (b[0] - a[0]) * len + out[0], a[1] + (b[1] - a[1]) * len, a[2] + (b[2] - a[2]) * len + out[2]]], 0.007, { sides: 3 }), moss, 0, 0, 0, FLAT));
  }

  // Steps cut in the rock, from where the bridge lands round to the summit.
  for (let i = 0; i < 9; i++) {
    const a = 1.75 - i * 0.15;
    const y = 0.53 + i * 0.033;
    const r = (y > 0.63 ? 0.178 : 0.166) + 0.012;
    g.add(box(0.04, 0.012, 0.034, K.cream, TX + Math.sin(a) * r, y, TZ + Math.cos(a) * r, { r: [0, a + RIGHT, 0] }));
  }

  // The temple: eight columns on a round base, a low zinc dome.
  const tz = -0.02;
  g.add(P(turned([[0, 0], [0.152, 0], [0.152, 0.014], [0.136, 0.014], [0.136, 0.028], [0, 0.028]], 12), K.shade, TX, TOP, tz));
  const FLOOR = TOP + 0.028;
  const COL = 0.19;
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (TAU / 8);
    g.add(column(COL, 0.0125, K.white, { x: mm(TX + Math.sin(a) * 0.106), y: FLOOR, z: mm(tz + Math.cos(a) * 0.106), seg: 6 }));
  }
  g.add(P(turned([[0, 0], [0.12, 0], [0.12, 0.012], [0.116, 0.014], [0.116, 0.03], [0.132, 0.036], [0.138, 0.046], [0, 0.046]], 12), K.cream, TX, FLOOR + COL, tz));
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.5) * (TAU / 12);
    g.add(box(0.014, 0.012, 0.005, K.dark, TX + Math.sin(a) * 0.117, FLOOR + COL + 0.022, tz + Math.cos(a) * 0.117, { r: [0, a, 0], noCast: true }));
  }
  const DOME = FLOOR + COL + 0.046;
  g.add(P(turned([...domeProfile(0.122, 0.085, 4, 0.9), [0, mm(Math.sin(RIGHT * 0.9) * 0.085)]], 12), K.zinc, TX, DOME, tz));
  g.add(P(turned([[0, 0], [0.02, 0], [0.02, 0.008], [0.008, 0.014], [0.012, 0.024], [0.004, 0.034], [0.002, 0.058], [0, 0.062]], 6), gold(), TX, DOME + 0.08, tz));
  g.add(P(turned([[0, 0], [0.018, 0], [0.014, 0.03], [0.02, 0.036], [0, 0.04]], 6), K.cream, TX, FLOOR, tz));
  g.add(folk(K.red, TX + 0.036, FLOOR, tz + 0.06, { s: 0.5, head: SKIN[1], turn: 0.5 }), folk(K.yellow, TX - 0.05, FLOOR, tz + 0.045, { s: 0.42, head: SKIN[0], turn: -0.6 }));

  // The hanging bridge: a stone tower on the shore, two posts on the rock, cables between.
  const DECK = 0.52;
  const X0 = 0.2;
  const X1 = 0.86;
  g.add(box(X1 - X0 + 0.03, 0.012, 0.062, K.shade, (X0 + X1) / 2, DECK - 0.006, 0));
  for (let i = 0; i < 9; i++) g.add(box(0.004, 0.003, 0.064, K.dark, X0 + 0.05 + i * 0.07, DECK + 0.001, 0, FLAT));
  g.add(box(0.11, 0.05, 0.2, K.dark, X1, 0.025, 0));
  g.add(box(0.084, 0.02, 0.176, K.shade, X1, 0.06, 0, FLAT));
  g.add(P(archWall(0.15, 0.4, 0.508, 0.034, [[0, 0.04, 0.418]]), K.shade, X1, 0, 0, { r: [0, RIGHT, 0] }));
  g.add(P(archWall(0.15, 0.62, 0.7, 0.03, [[0, 0.036, 0.63]]), K.cream, X1, 0, 0, { r: [0, RIGHT, 0] }));
  g.add(box(0.05, 0.012, 0.166, K.shade, X1, 0.706, 0, FLAT));
  for (const sz of [-1, 1]) {
    g.add(P(frustum(0.06, 0.048, 0.036, 0.03, 0.64), K.cream, X1, 0.06, sz * 0.056));
    g.add(P(G.cone(0.022, 0.03, 4), K.zinc, X1, 0.727, sz * 0.056, { r: [0, RIGHT / 2, 0], noCast: true }));
    g.add(box(0.022, 0.15, 0.022, K.cream, X0, 0.575, sz * 0.05));
    g.add(P(G.cone(0.018, 0.02, 4), K.shade, X0, 0.66, sz * 0.05, { r: [0, RIGHT / 2, 0], noCast: true }));
    // the cable, its hangers, and a rail at the hand
    const sag = (x) => 0.578 + (((x - 0.53) / 0.33) ** 2) * 0.09;
    g.add(P(bar([X1, 0.76, 0.64, 0.53, 0.42, 0.3, X0].map((x) => [x, mm(sag(x) + (x === X1 ? 0.02 : 0)), sz * 0.045]), 0.0042, { sides: 3, seg: 12 }), K.iron, 0, 0, 0, FLAT));
    for (const x of [0.31, 0.42, 0.53, 0.64, 0.75]) g.add(box(0.004, mm(sag(x) - DECK), 0.004, K.iron, x, mm((sag(x) + DECK) / 2), sz * 0.045, FLAT));
    g.add(box(X1 - X0 - 0.04, 0.005, 0.005, K.iron, (X0 + X1) / 2, DECK + 0.034, sz * 0.03, FLAT));
  }
  const walker = ghost(fuse('bridge-walker', () => personParts(K.blue, { head: SKIN[0], hat: K.red })));
  walker.scale.setScalar(0.5);
  g.add(walker);

  g.userData.tick = (env, ph = 0) => {
    // over to the rock and back to the shore, a look at the view at either end
    const u = (((env.t * 0.045 + ph * 0.16) % 1) + 1) % 1;
    const there = u < 0.5;
    const k = Math.min(1, Math.max(0, ((there ? u : u - 0.5) - 0.04) / 0.38));
    const x = there ? X1 - 0.07 - k * (X1 - X0 - 0.14) : X0 + 0.07 + k * (X1 - X0 - 0.14);
    walker.position.set(x, DECK + (k > 0 && k < 1 ? Math.abs(Math.sin(env.t * 9)) * 0.004 : 0), 0);
    walker.rotation.y = there ? -RIGHT : RIGHT;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the footbridge over the canal

/** A sitting cat, facing +z. Its tail is `userData.tail`, left free to move. */
function cat(x, y, z, turn = 0, coat = K.night) {
  const c = group(x, y, z);
  c.rotation.y = turn;
  c.add(P(G.sph(1, 6, 5), coat, 0, 0.016, 0, { s: [0.012, 0.017, 0.014], noCast: true }));
  c.add(P(G.sph(0.0095, 6, 4), coat, 0, 0.037, 0.006, FLAT));
  for (const sx of [-1, 1]) c.add(P(G.cone(0.004, 0.008, 4), coat, sx * 0.005, 0.048, 0.006, FLAT));
  c.add(box(0.005, 0.003, 0.002, K.pink, 0, 0.036, 0.0155, FLAT));
  const tail = live(group(0, 0.005, -0.011));
  tail.add(box(0.004, 0.004, 0.03, coat, 0, 0, -0.015, FLAT));
  c.add(tail);
  c.userData.tail = tail;
  return c;
}

/**
 * An iron footbridge of the Canal Saint-Martin, along X: stone steps between cheek walls on
 * either quay, a slim arched girder pierced with rings, a planked deck with cleats, a light
 * handrail, four lamps, and a cat that has the west side to itself.
 *
 * Measured for `bigCatch`: the walking line (z 0) runs through [x, y] (0.66, 0), (0.46, 0.1155),
 * (0.3, 0.246), (0.15, 0.3465) and the crown (0, 0.385), the same on both sides; the handrail
 * stands 0.058 above the deck at z +-0.07.
 */
export function footbridge() {
  const g = group();
  const WAY = [[0.66, 0], [0.46, 0.1155], [0.3, 0.246], [0.15, 0.3465], [0, 0.385]];
  const deckY = (x) => {
    const u = Math.abs(x);
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = WAY[i];
      const [x1, y1] = WAY[i + 1];
      if (u <= x0 && u >= x1) return mm(y0 + ((y1 - y0) * (x0 - u)) / (x0 - x1));
    }
    return 0;
  };
  const under = (x) => mm(0.335 - 1.3 * x * x);
  const RAIL = 0.07;
  const span = [-0.46, -0.3, -0.15, 0, 0.15, 0.3, 0.46];

  // The stone ends: steps, cheek walls, the block the girder springs from, a pier for the lamp.
  for (const sx of [-1, 1]) {
    const e = group();
    e.rotation.y = sx > 0 ? 0 : Math.PI;
    for (let i = 0; i < 4; i++) {
      const h = mm(0.0144 + i * 0.0289);
      e.add(box(0.05, h, 0.126, i % 2 ? K.cream : K.shade, 0.635 - i * 0.05, h / 2, 0));
    }
    e.add(box(0.075, 0.104, 0.172, K.shade, 0.4475, 0.052, 0));
    for (const sz of [-1, 1]) {
      e.add(P(plate([[0.685, 0], [0.685, 0.034], [0.485, 0.15], [0.485, 0]], 0.022), K.cream, 0, 0, sz * 0.075));
      e.add(box(0.21, 0.007, 0.028, K.shade, 0.585, 0.096, sz * 0.075, { r: [0, 0, -0.526], noCast: true }));
      e.add(box(0.04, 0.178, 0.034, K.cream, 0.465, 0.089, sz * 0.078));
      e.add(box(0.048, 0.008, 0.042, K.shade, 0.465, 0.182, sz * 0.078, FLAT));
      e.add(cyl(0.0035, 0.005, 0.15, 5, K.ironDark, 0.465, 0.261, sz * 0.078, FLAT));
      e.add(box(0.017, 0.022, 0.017, lampGlow(), 0.465, 0.347, sz * 0.078, FLAT));
      e.add(P(G.cone(0.016, 0.014, 4), K.ironDark, 0.465, 0.365, sz * 0.078, { r: [0, RIGHT / 2, 0], noCast: true }));
    }
    g.add(e);
  }

  // The iron: two girders, their lower flanges, the deck and its cleats, the handrails.
  const holes = [[0, 0.36, 0.014], ...[[0.1, 0.341, 0.011], [0.215, 0.288, 0.008], [0.325, 0.213, 0.008], [0.405, 0.142, 0.01]].flatMap(([x, y, r]) => [[x, y, r], [-x, y, r]])];
  const outline = [...span.map((x) => [x, deckY(x) + 0.006]), ...Array.from({ length: 13 }, (_, i) => [mm(0.46 - (i * 0.92) / 12), under(0.46 - (i * 0.92) / 12)])];
  for (const sz of [-1, 1]) {
    g.add(P(plate(outline, 0.006, holes), K.iron, 0, 0, sz * RAIL));
    g.add(P(bar(Array.from({ length: 9 }, (_, i) => [mm(-0.46 + i * 0.115), under(-0.46 + i * 0.115), sz * RAIL]), 0.0052, { sides: 4, seg: 12 }), K.ironDark, 0, 0, 0, FLAT));
    g.add(P(bar(span.map((x) => [x, deckY(x) + 0.058, sz * RAIL]), 0.004, { sides: 4, seg: 12 }), K.ironDark, 0, 0, 0, FLAT));
    g.add(P(bar(span.map((x) => [x, deckY(x) + 0.03, sz * RAIL]), 0.0022, { sides: 3, seg: 12 }), K.iron, 0, 0, 0, FLAT));
    g.add(P(G.sph(1, 8, 4), gold(), 0, 0.36, sz * RAIL, { s: [0.015, 0.015, 0.007], noCast: true }));
    for (let i = 0; i <= 22; i++) {
      const x = mm(-0.44 + i * 0.04);
      g.add(box(0.003, 0.056, 0.003, K.iron, x, deckY(x) + 0.03, sz * RAIL, FLAT));
    }
  }
  for (let i = 0; i < 6; i++) {
    const [x0, x1] = [span[i], span[i + 1]];
    const [y0, y1] = [deckY(x0), deckY(x1)];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const tilt = Math.atan2(y1 - y0, x1 - x0);
    g.add(box(mm(len + 0.006), 0.008, 0.136, K.wood, (x0 + x1) / 2 + Math.sin(tilt) * 0.004, (y0 + y1) / 2 - Math.cos(tilt) * 0.004, 0, { r: [0, 0, tilt] }));
    const n = Math.round(len / 0.036);
    for (let j = 1; j < n; j++) {
      const x = x0 + ((x1 - x0) * j) / n;
      g.add(box(0.005, 0.004, 0.13, K.woodDark, x, deckY(x) + 0.001, 0, { r: [0, 0, tilt], noCast: true }));
    }
  }

  const puss = cat(-0.1, deckY(-0.1), -0.034, 1.9, '#f0a04c');
  g.add(puss, pigeon(-0.465, 0.372, 0.078, 1.2));
  g.userData.tick = (env, ph = 0) => {
    puss.userData.tail.rotation.y = Math.sin(env.t * 2.3 + ph) * 0.7;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the lock gates

/**
 * A pair of mitred lock gates across a canal `width` wide, their point toward +z: planked
 * leaves with rails, a brace and a paddle rack with its wheel, heel posts carrying the balance
 * beams (white at the end, as far as 0.085 beyond the heel), the stone of the lock wall on
 * either side with its coping, a depth gauge, bollards and a life ring. A heron keeps watch
 * from one beam.
 */
export function lockGate({ width = 0.4 } = {}) {
  const g = group();
  const h = width / 2;
  const M = 0.25;
  const HEEL = -0.025;
  const L = mm(h / Math.cos(M) + 0.004);
  const BEAM = 0.085;
  for (const sx of [-1, 1]) {
    const bx = sx * (h + 0.03);
    g.add(box(0.07, 0.175, 0.3, C.lime, bx, 0.0075, 0));
    g.add(box(0.078, 0.012, 0.3, C.limeShade, bx - sx * 0.004, 0.101, 0));
    g.add(box(0.003, 0.026, 0.3, C.limeDark, sx * (h - 0.0055), -0.067, 0, FLAT));
    for (const z of [-0.075, 0, 0.075]) g.add(box(0.072, 0.004, 0.003, C.limeDark, bx, 0.106, z + 0.0375, FLAT));
    for (const z of [-0.115, 0.115]) {
      g.add(cyl(0.007, 0.009, 0.022, 6, K.night, bx + sx * 0.014, 0.118, z));
      g.add(cyl(0.0105, 0.0105, 0.005, 6, K.night, bx + sx * 0.014, 0.1315, z, FLAT));
    }
    // the depth gauge on the wall below the gates
    g.add(box(0.002, 0.1, 0.014, K.snow, sx * (h - 0.006), 0.035, 0.1, FLAT));
    for (let i = 0; i < 4; i++) g.add(box(0.003, 0.006, 0.015, i % 2 ? K.red : K.ink, sx * (h - 0.0062), -0.005 + i * 0.026, 0.1, FLAT));

    const leaf = group(sx * h, 0, HEEL);
    leaf.rotation.y = sx > 0 ? Math.PI + M : -M;
    const f = sx > 0 ? -1 : 1;
    leaf.add(box(L, 0.156, 0.012, '#7d6149', L / 2, 0, 0));
    for (let i = 1; i < 7; i++) leaf.add(box(0.003, 0.15, 0.0135, '#5f4937', (L * i) / 7, 0, 0, FLAT));
    leaf.add(box(L, 0.012, 0.02, K.night, L / 2, 0.074, 0, FLAT), box(L, 0.008, 0.018, K.night, L / 2, 0.022, 0, FLAT));
    leaf.add(box(0.02, 0.2, 0.022, K.night, 0.004, 0.02, 0), box(0.016, 0.172, 0.02, K.night, L - 0.008, 0.006, 0));
    leaf.add(box(mm(Math.hypot(L - 0.03, 0.044)), 0.007, 0.004, K.night, L / 2, 0.048, f * 0.008, { r: [0, 0, -Math.atan2(0.044, L - 0.03)], noCast: true }));
    for (const x of [0.012, L - 0.012]) leaf.add(box(0.012, 0.006, 0.024, K.ironDark, x, 0.05, 0, FLAT));
    // the balance beam, on the heel post and a strut
    leaf.add(box(mm(L * 0.5 + BEAM), 0.02, 0.022, K.night, mm((L * 0.5 - BEAM) / 2), 0.13, 0));
    leaf.add(box(0.03, 0.0215, 0.0235, K.snow, -BEAM + 0.015, 0.13, 0, FLAT));
    leaf.add(box(0.01, 0.042, 0.012, K.night, L * 0.45, 0.1, 0, FLAT));
    // the paddle gear
    const px = L * 0.72;
    leaf.add(box(0.006, 0.15, 0.006, K.ironDark, px, 0.085, f * 0.012, FLAT));
    leaf.add(P(G.tor(0.015, 0.003, 4, 10), K.red, px, 0.15, f * 0.017, FLAT));
    leaf.add(box(0.028, 0.003, 0.003, K.red, px, 0.15, f * 0.017, FLAT), box(0.003, 0.028, 0.003, K.red, px, 0.15, f * 0.017, FLAT));
    g.add(leaf);
  }
  // a life ring on its post
  const rx = -(h + 0.03);
  g.add(box(0.008, 0.07, 0.008, K.snow, rx, 0.142, 0.045, FLAT));
  g.add(P(G.tor(0.015, 0.0055, 5, 8), K.red, rx + 0.007, 0.16, 0.045, { r: [0, RIGHT, 0], noCast: true }));
  g.add(box(0.005, 0.012, 0.012, K.snow, rx + 0.007, 0.175, 0.045, FLAT), box(0.005, 0.012, 0.012, K.snow, rx + 0.007, 0.145, 0.045, FLAT));

  // the heron, on the end of the east beam
  const hx = h + Math.cos(M) * 0.058;
  const hz = HEEL - Math.sin(M) * 0.058;
  const bird = group(hx, 0.14, hz);
  bird.rotation.y = -0.5;
  for (const sx of [-1, 1]) bird.add(box(0.0025, 0.03, 0.0025, '#e0a23c', sx * 0.004, 0.015, 0, FLAT));
  bird.add(P(G.sph(1, 6, 5), '#a9b2c6', 0, 0.04, -0.004, { s: [0.011, 0.012, 0.022], r: [-0.35, 0, 0], noCast: true }));
  bird.add(box(0.012, 0.004, 0.018, '#6f7a94', 0, 0.036, -0.02, { r: [-0.5, 0, 0], noCast: true }));
  const neck = fuse('lock-heron-neck', () => [
    box(0.005, 0.034, 0.005, '#c9d0de', 0, 0.015, 0.003, { r: [0.2, 0, 0], noCast: true }),
    P(G.sph(0.0075, 6, 4), '#c9d0de', 0, 0.034, 0.008, FLAT),
    box(0.004, 0.003, 0.012, K.ink, 0, 0.038, 0.003, FLAT),
    P(G.cone(0.003, 0.02, 4), '#e0a23c', 0, 0.033, 0.024, { r: [RIGHT, 0, 0], noCast: true }),
  ]);
  neck.position.set(0, 0.046, 0.012);
  bird.add(neck);
  g.add(bird);

  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3;
    // looks up the canal, down it, then peers into the water
    const peer = Math.max(0, Math.sin(t * 0.45)) ** 6;
    neck.rotation.set(peer * 0.9, Math.sin(t * 0.33) * 0.7 * (1 - peer), 0);
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the boat pond

/** A toy sailing boat, bow toward +x: a white hull, sails of one colour. */
function toyBoat(key, tint) {
  return ghost(fuse(`pond-boat|${key}`, () => [
    box(0.044, 0.011, 0.018, K.snow, -0.002, 0.004, 0, FLAT),
    P(G.cyl(0.0104, 0.0104, 0.011, 3), K.snow, 0.0252, 0.004, 0, { r: [0, RIGHT, 0], noCast: true }),
    box(0.0028, 0.074, 0.0028, K.snow, 0.004, 0.046, 0, FLAT),
    P(plate([[0, 0], [-0.034, 0], [0, 0.06]], 0.002), tint, 0.001, 0.016, 0),
    P(plate([[0, 0], [0.026, 0], [0, 0.046]], 0.002), tint, 0.008, 0.014, 0),
    box(0.012, 0.006, 0.0015, tint, -0.003, 0.084, 0, FLAT),
  ]));
}

/**
 * The octagonal basin where children sail toy boats: a moulded stone rim with panelled sides,
 * a fountain in the middle, three boats that drift and heel, a child with a stick at the north
 * side and another sitting on the rim.
 *
 * Measured for `pondChase`: the rim is 0.43 at the foot and no higher than 0.064, the water is
 * 0.35 across at y 0.056, the fountain stays within 0.045 of the middle at the water. The pond
 * is set down turned an eighth of a half-turn, so the boats and the children are turned back by
 * as much: in the level they keep to the north half, which the chase leaves alone.
 */
export function boatPond() {
  const g = group();
  g.add(P(turned([[0.34, 0], [0.43, 0], [0.43, 0.014], [0.418, 0.02], [0.412, 0.044], [0.34, 0.044]], 8), K.shade));
  g.add(P(turned([[0.35, 0.044], [0.423, 0.044], [0.423, 0.057], [0.411, 0.064], [0.362, 0.064], [0.354, 0.057], [0.35, 0.044]], 8), K.cream));
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (TAU / 8);
    g.add(box(0.22, 0.014, 0.004, K.dark, Math.sin(a) * 0.3835, 0.031, Math.cos(a) * 0.3835, { r: [0, a, 0], noCast: true }));
    const b = i * (TAU / 8);
    g.add(box(0.03, 0.064, 0.03, K.cream, Math.sin(b) * 0.418, 0.032, Math.cos(b) * 0.418, { r: [0, b, 0] }));
  }
  g.add(cyl(0.357, 0.357, 0.012, 8, water(), 0, 0.05, 0, FLAT));

  // The fountain.
  g.add(P(turned([[0, 0.04], [0.044, 0.04], [0.044, 0.064], [0.03, 0.07], [0.014, 0.08], [0.012, 0.11], [0.02, 0.118], [0.058, 0.134], [0.063, 0.142], [0, 0.142]], 8), K.cream));
  g.add(cyl(0.055, 0.055, 0.004, 8, water(), 0, 0.143, 0, FLAT));
  g.add(P(turned([[0, 0.142], [0.012, 0.142], [0.008, 0.166], [0.015, 0.171], [0, 0.174]], 6), K.cream));
  const spray = glow('#eefaff', '#bfe9fb', 0.6);
  g.add(P(G.cone(0.011, 0.05, 6), spray, 0, 0.199, 0, FLAT));
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * RIGHT;
    g.add(P(bar([[Math.sin(a) * 0.058, 0.142, Math.cos(a) * 0.058], [Math.sin(a) * 0.072, 0.128, Math.cos(a) * 0.072], [Math.sin(a) * 0.078, 0.058, Math.cos(a) * 0.078]], 0.0034, { sides: 3, seg: 5 }), spray, 0, 0, 0, FLAT));
  }
  g.add(cyl(0.105, 0.105, 0.001, 16, '#7fd6f4', 0, 0.0566, 0, FLAT));
  g.add(cyl(0.06, 0.06, 0.001, 12, '#b5e9fa', 0, 0.0572, 0, FLAT));

  // What the level sees square on: boats and children, all in the north half.
  const c = group();
  c.rotation.y = -Math.PI / 8;
  g.add(c);
  const fleet = [[-0.15, -0.12, 0.5, K.red], [0.03, -0.195, -0.3, K.yellow], [0.17, -0.09, 2.6, K.blue]].map(([x, z, heading, tint], i) => {
    const b = toyBoat(i, tint);
    b.scale.setScalar(1.3);
    c.add(b);
    return { b, x, z, heading };
  });
  c.add(folk(K.red, -0.1, 0, -0.468, { s: 0.72, head: SKIN[0], turn: 0.1 }));
  c.add(P(bar([[-0.074, 0.066, -0.452], [-0.058, 0.088, -0.31]], 0.0026, { sides: 3 }), K.woodDark, 0, 0, 0, FLAT));
  c.add(folk(K.leaf, 0.1, 0.046, -0.39, { s: 0.64, head: SKIN[1], hat: K.yellow, turn: -0.2 }));
  c.add(folk(K.blue, 0.21, 0, -0.455, { s: 0.88, head: SKIN[2], turn: -0.35 }));

  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 2;
    fleet.forEach(({ b, x, z, heading }, i) => {
      const yaw = heading + Math.sin(t * 0.37 + i * 2.1) * 0.3;
      const go = Math.sin(t * 0.23 + i * 1.7) * 0.022;
      b.position.set(x + Math.cos(heading) * go, 0.057 + Math.sin(t * 1.6 + i) * 0.0015, z - Math.sin(heading) * go);
      b.rotation.set(0.14 + Math.sin(t * 0.9 + i * 1.3) * 0.08, yaw, 0);
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the stone bridge

/**
 * A stone bridge along X, `length` long, for a road or a railway: as many round arches as the
 * length asks for (always an odd number, so that one stands in the middle), dressed arch rings
 * with keystones, pointed cutwaters with their caps on every pier, a string course on dentils,
 * balustrades between pedestals, lamps over the piers, a stone soldier on one cutwater who
 * measures the floods, and the pigeon on his head.
 *
 * Kept from the plain one: the walls stand at z +-0.1 from y -0.125 to 0.024, the roadway is
 * flat at y 0.029 and 0.168 wide between the parapets, the arches spring at the water.
 */
export function stoneBridge({ length = 0.62 } = {}) {
  const g = group();
  const n = Math.max(1, 2 * Math.round((length / 0.19 - 1) / 2) + 1);
  const pitch = length / n;
  const r = mm(Math.min(0.078, pitch * 0.38));
  const SPRING = -0.08;
  const xs = Array.from({ length: n }, (_, i) => mm((i - (n - 1) / 2) * pitch));
  const piers = xs.slice(1).map((x) => mm(x - pitch / 2));
  g.add(P(archWall(length, -0.125, 0.024, 0.2, xs.map((x) => [x, r, SPRING])), C.lime));
  g.add(box(length, 0.006, 0.168, C.road, 0, 0.026, 0, FLAT));
  const ring = [...arcPoints(0, 0, r + 0.013, r + 0.013, 0, Math.PI, 8), ...arcPoints(0, 0, r, r, Math.PI, 0, 8)];
  const stops = [mm(-length / 2 + 0.016), ...piers, mm(length / 2 - 0.016)];
  for (const sz of [-1, 1]) {
    const turn = sz > 0 ? 0 : Math.PI;
    g.add(box(length, 0.008, 0.014, C.limeShade, 0, 0.02, sz * 0.1, FLAT));
    g.add(...dentils(length - 0.03, 0.012, sz * 0.1025, C.limeShade, { size: 0.008, pitch: 0.04 }));
    for (const x of xs) {
      g.add(P(plate(ring, 0.005), K.white, x, SPRING, sz * 0.1, FLAT));
      const big = x === 0 ? 1.5 : 1;
      g.add(box(0.014 * big, 0.024 * big, 0.01, C.limeShade, x, SPRING + r + 0.007, sz * 0.101, FLAT));
    }
    for (const x of piers) {
      g.add(P(G.cyl(0.03, 0.03, 0.09, 3), C.limeShade, x, -0.08, sz * 0.113, { r: [0, turn, 0] }));
      g.add(P(G.cone(0.03, 0.036, 3), C.lime, x, -0.017, sz * 0.113, { r: [0, turn, 0], noCast: true }));
    }
    for (const x of [-1, 1]) g.add(box(0.032, 0.149, 0.012, C.limeShade, x * (length / 2 - 0.016), -0.0505, sz * 0.102));
    // the parapet: pedestals over the piers and at the ends, balusters between
    stops.forEach((x, i) => {
      g.add(box(0.032, 0.04, 0.022, C.limeShade, x, 0.044, sz * 0.094));
      g.add(box(0.038, 0.005, 0.027, C.lime, x, 0.0665, sz * 0.094, FLAT));
      if (i > 0) {
        const from = stops[i - 1] + 0.016;
        g.add(...railing(mm(x - 0.016 - from), 0.034, C.lime, { pitch: 0.024, bar: 0.006, x: mm((from + x - 0.016) / 2), y: 0.024, z: sz * 0.094 }));
      }
      const lit = i > 0 && i < stops.length - 1 && (n <= 3 || i % 2 === 1);
      if (lit) {
        g.add(cyl(0.0035, 0.005, 0.075, 5, C.iron, x, 0.1065, sz * 0.094, FLAT));
        g.add(P(G.sph(0.012, 6, 4), lampGlow(), x, 0.153, sz * 0.094, FLAT));
        g.add(P(G.cone(0.01, 0.01, 5), C.iron, x, 0.169, sz * 0.094, FLAT));
      }
    });
  }

  // The stone soldier on the cutwater east of the middle, and his pigeon.
  const sx = piers.length ? piers[Math.floor(piers.length / 2)] : 0;
  if (piers.length) {
    g.add(box(0.03, 0.012, 0.026, C.limeShade, sx, 0.0, 0.118, FLAT));
    g.add(folk(C.limeDark, sx, 0.006, 0.121, { s: 0.52, head: C.limeShade, hat: C.limeDark }));
  }
  const bird = live(pigeon(sx, piers.length ? 0.094 : 0.069, piers.length ? 0.121 : 0.094, 0.4));
  g.add(bird);
  if (stops.length > 2) g.add(pigeon(stops[1], 0.069, -0.094, 2.6), pigeon(stops[0] + 0.004, 0.069, 0.094, -0.7, '#b8a48c'));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 2;
    bird.rotation.y = 0.4 + Math.round(Math.sin(t * 0.6) * 2) * 0.5;
    bird.rotation.x = Math.max(0, Math.sin(t * 1.9)) ** 8 * 0.5;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}
