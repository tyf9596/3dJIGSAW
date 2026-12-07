// London: kensington2. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// Kensington & Chelsea's other half: B Notting Hill (the pastel crescent, the market, the blue
// door, the Electric cinema, the carnival), F Chelsea (the Royal Hospital and its pensioners, the
// Flower Show, the Albert Bridge, the houseboats) and D Battersea (the power station, its cranes,
// the park with the pagoda and the boating lake, the dogs' home). Every kind starts with `kx`; the
// faces are laid out in tools/city/london_faces/kx.py.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, squareDome, bar, ridgeRoof, polySlab, archWall, openings, cornice, column, railing } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, along, span,
  flight, burst, burstPose, lerp, cycle, dogParts, trot, runAlong, heartGeo,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
/** A box by its centre. */
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 7, h = 5) => P(G.sph(mm(r), w, h), c, x, y, z, o);

const K = {
  // Battersea: brick, white concrete, iron
  brick: '#bf5d3f', brickShade: '#a44d35', brickDark: '#833a2a', brickLight: '#d6744f',
  chimney: '#f7f2e6', chimneyShade: '#e1d9c6', coping: '#f0e3c5', roof: '#5f5059',
  // Chelsea: red brick and Portland dressings, scarlet coats, the bridge's pink and green
  hosp: '#c9573d', hospShade: '#a9452f', dress: '#f4e9d2', dressShade: '#dccbab',
  scarlet: '#e0262f', scarletDark: '#a8182a', pinkIron: '#f39ab3', pinkDeep: '#d9708f', greenIron: '#3f9a73', greenDark: '#2b7357',
  // Notting Hill pastels
  pastel: ['#ffb3c7', '#9fe0d0', '#ffe08a', '#b8c8ff', '#c9f0a0', '#ffc59a', '#e3b8ff', '#a6e1ff'],
  stucco: '#fffaf0', stuccoShade: '#ece3d2',
  // everyone's
  slate: '#5b6f94', slateDark: '#445778', glass: '#9fe3f2', window: '#3d5b8a', night: '#3b3246',
  iron: '#33313d', white: '#fffaf0', gold: '#ffcb47', cream: '#fff1d6', red: '#e4483c', blue: '#2f6fd0',
  wood: '#b9773f', woodDark: '#8a5530', lawn: '#6fcf5c', leaf: '#3dbb5a', leafDark: '#24934a', leafLight: '#86d65a',
  stone: '#efe4cf', stoneShade: '#d9cbb0',
};
const AVENUE_JS = '#b9b1c9';
const gilt = () => glow(K.gold, '#ffab00', 0.45);
const pane = () => glow('#c9f0fa', '#7fd8f0', 0.25);
const lamp = () => glow('#fff1c2', '#ffc24a', 0.7);
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.78, depthWrite: false });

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

/** A round rod `r` thick from a to b. */
function rod(a, b, r, color, seg = 5, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(r, r, mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A wall skin with real openings and a dark plate behind them; the frame's +z looks out of the wall. */
function skin(w, h, holes, color, { t = 0.01, dark = K.window, crown = null, x = 0, y = 0 } = {}) {
  return [
    P(pierced(mm(w), mm(h), t, holes, crown), color, x, y, -t),
    box(w - 0.008, h - 0.008, 0.004, dark, x, y + h / 2, -t - 0.003, FLAT),
  ];
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out from the centre. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/** Holes for `n` bays `pitch` apart about x = 0: `make(x, i)` gives the holes of one bay. */
const bays = (n, pitch, make) => Array.from({ length: n }, (_, i) => make(mm((i - (n - 1) / 2) * pitch), i)).flat();

function rng(seed) {
  let a = (Math.imul((seed | 0) + 67, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

/** A little tree: a trunk and two or three lumps of leaf, by seed. */
function treeParts(x, z, seed, k = 1, tints = [K.leaf, K.leafDark, K.leafLight]) {
  const Q = rng(seed);
  const out = [cyl(0.006 * k, 0.009 * k, 0.06 * k, 5, K.woodDark, x, 0, z)];
  const n = 2 + Math.floor(Q() * 2);
  for (let i = 0; i < n; i++) {
    const r = mm((0.03 + Q() * 0.016) * k);
    out.push(P(G.ico(r, 0), pick(Q, tints), x + (Q() - 0.5) * 0.03 * k, (0.075 + i * 0.022) * k, z + (Q() - 0.5) * 0.03 * k));
  }
  return out;
}

// ================================================================ D: Battersea

const PS = { W: 0.84, D: 0.46, HALL: 0.27, TOWER: 0.44, BOILER: 0.36, CH: 0.6, tw: 0.13 };
/** Where the chimney tops are, in the power station's own frame (the scene sends the balloon there). */
export const PS_CHIMNEYS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => [
  mm(sx * (PS.W / 2 - PS.tw / 2)), PS.TOWER + 0.03 + PS.CH, mm(sz * (PS.D / 2 - PS.tw / 2)),
]);

/** The chimney the scene's balloon comes to sit on, and when it stops smoking (seconds after the face is done). */
const PS_CORKED = 3;
const PS_CORK_AT = 6.6;

/** One white chimney on its collar, open at the top, about 0.63 tall. */
function chimneyParts(x, y, z) {
  const prof = [
    [0, 0], [0.056, 0], [0.056, 0.012], [0.05, 0.016], [0.05, 0.03], [0.045, 0.034],
    [0.043, 0.08], [0.036, 0.54], [0.04, 0.548], [0.04, 0.566], [0.036, 0.572], [0.038, 0.594],
    [0.038, 0.6], [0.029, 0.6], [0.029, 0.575], [0, 0.575],
  ];
  return [
    P(turned(prof, 14), K.chimney, x, y, z),
    // the two dark rings of the old flue bands, just proud of the shaft
    P(G.cyl(0.0372, 0.0372, 0.006, 14), K.chimneyShade, x, y + 0.5, z, FLAT),
    P(G.cyl(0.0412, 0.0412, 0.006, 14), '#cfc6b2', x, y + 0.557, z, FLAT),
    P(G.cyl(0.027, 0.027, 0.002, 10), '#2f2a30', x, y + 0.577, z, FLAT),
  ];
}

/** A corner tower: brick, stepped back three times in the manner of the thirties, fins up its two outer faces. */
function towerParts(x, z, sx, sz) {
  const { tw, TOWER } = PS;
  const out = [
    blk(tw, TOWER - 0.06, tw, K.brick, x, 0, z),
    blk(tw - 0.018, 0.035, tw - 0.018, K.brick, x, TOWER - 0.06, z),
    blk(tw - 0.036, 0.025, tw - 0.036, K.brickLight, x, TOWER - 0.025, z),
  ];
  // white coping on each step
  for (const [w, y] of [[tw + 0.006, TOWER - 0.06], [tw - 0.012, TOWER - 0.025], [tw - 0.03, TOWER]]) {
    out.push(box(w, 0.006, w, K.coping, x, y, z));
  }
  // fluted fins on the two outer faces, and a tall slot window between each pair
  for (let i = 0; i < 5; i++) {
    const u = mm((i - 2) * 0.024);
    const h = mm(TOWER - 0.09 - Math.abs(i - 2) * 0.03);
    out.push(blk(0.008, h, 0.008, K.brickShade, x + u, 0.02, z + sz * (tw / 2 + 0.003)));
    out.push(blk(0.008, h, 0.008, K.brickShade, x + sx * (tw / 2 + 0.003), 0.02, z + u));
  }
  for (const u of [-0.036, -0.012, 0.012, 0.036]) {
    const h = mm(0.2 - Math.abs(u) * 1.6);
    out.push(blk(0.012, h, 0.003, K.window, x + u, 0.12, z + sz * (tw / 2 + 0.0015), FLAT));
    out.push(blk(0.003, h, 0.012, K.window, x + sx * (tw / 2 + 0.0015), 0.12, z + u, FLAT));
  }
  return out;
}

/**
 * Battersea Power Station: the brick cathedral of the river, a long hall with its higher boiler
 * house between four stepped corner towers, a white fluted chimney on each (smoke from three);
 * tall slot windows in fluted brick, white coping, a glass way in, a garden on the roof, and,
 * now and then, the glass lift that rides up out of the north-west chimney with its sightseers.
 */
export function kxPowerStation() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { W, D, HALL, TOWER, BOILER, CH, tw } = PS;
  // plinth and the hall's core
  add(blk(W + 0.03, 0.016, D + 0.03, K.stoneShade, 0, 0, 0));
  add(blk(W - 0.03, HALL, D - 0.03, K.brickShade, 0, 0.016, 0));
  // the long walls: tall slot windows between fins; the end walls the same, fewer
  const longW = W - tw * 2 + 0.004;
  const pitch = longW / 9.2;
  const longHoles = bays(9, pitch, (x) => [[x, 0.04, 0.028, 0.18, 0]]);
  for (const k of [0, 2]) {
    const s = sideOf(0, 0, D / 2 - 0.006, k, 0.016);
    s.add(...skin(longW, HALL - 0.02, longHoles, K.brick, { dark: '#4f6e9e' }));
    // fluted piers between the windows, a sill course, and the stepped frontispiece in the middle
    for (let i = 0; i <= 9; i++) s.add(blk(0.012, HALL - 0.03, 0.01, K.brickShade, mm((i - 4.5) * pitch), 0.004, 0.004));
    s.add(box(longW, 0.008, 0.012, K.coping, 0, 0.036, 0.004));
    s.add(box(longW, 0.012, 0.014, K.coping, 0, HALL - 0.014, 0));
    for (const [w, h, d] of [[0.13, HALL + 0.03, 0.02], [0.09, HALL + 0.055, 0.03], [0.05, HALL + 0.075, 0.038]]) {
      s.add(blk(w, h - 0.02, d, K.brick, 0, 0, d / 2));
      s.add(box(w + 0.006, 0.006, d + 0.004, K.coping, 0, h - 0.02, d / 2));
    }
    for (const x of [-0.015, 0, 0.015]) s.add(blk(0.009, 0.22, 0.003, '#4f6e9e', x, 0.03, 0.0395, FLAT));
    for (const x of [-0.035, 0.035]) s.add(blk(0.01, 0.18, 0.003, '#4f6e9e', x, 0.03, 0.0315, FLAT));
    g.add(s);
  }
  const endW = D - tw * 2 + 0.004;
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, W / 2 - 0.006, k, 0.016);
    s.add(...skin(endW, HALL - 0.02, bays(4, endW / 4.4, (x) => [[x, 0.05, 0.018, 0.17, 0]]), K.brick));
    s.add(box(endW, 0.012, 0.014, K.coping, 0, HALL - 0.014, 0));
    g.add(s);
  }
  // the boiler house rising between the towers, its own windows and a stepped parapet
  const bw = W - tw * 2 - 0.03;
  const bd = D - tw * 2 + 0.02;
  add(blk(bw, BOILER - HALL, bd, K.brick, 0, HALL, 0));
  for (const k of [0, 2]) {
    const s = sideOf(0, 0, bd / 2, k, HALL);
    s.add(...skin(bw, BOILER - HALL - 0.012, bays(7, bw / 7.4, (x) => [[x, 0.018, 0.014, 0.05, 0]]), K.brick));
    g.add(s);
  }
  // its roof: dark, a white coping round it, and the long glass lantern down the middle
  add(blk(bw - 0.004, 0.006, bd - 0.004, K.roof, 0, BOILER - 0.004, 0, FLAT));
  for (const sz of [-1, 1]) add(box(bw + 0.012, 0.012, 0.012, K.coping, 0, BOILER + 0.002, sz * (bd / 2)));
  for (const sx of [-1, 1]) add(box(0.012, 0.012, bd + 0.012, K.coping, sx * (bw / 2), BOILER + 0.002, 0));
  const lantern = P(ridgeRoof(0.07, bw - 0.08, 0.04), pane(), 0, BOILER + 0.002, 0);
  lantern.rotation.y = RIGHT;
  add(lantern);
  for (let i = 0; i <= 8; i++) add(beam([mm(-(bw - 0.08) / 2 + i * (bw - 0.08) / 8), BOILER + 0.004, -0.036], [mm(-(bw - 0.08) / 2 + i * (bw - 0.08) / 8), BOILER + 0.043, 0], 0.003, K.iron, FLAT), beam([mm(-(bw - 0.08) / 2 + i * (bw - 0.08) / 8), BOILER + 0.004, 0.036], [mm(-(bw - 0.08) / 2 + i * (bw - 0.08) / 8), BOILER + 0.043, 0], 0.003, K.iron, FLAT));
  add(box(bw - 0.07, 0.005, 0.005, K.iron, 0, BOILER + 0.044, 0, FLAT));
  // the roof garden on the hall either side of the boiler house: beds, a lawn, little trees
  for (const sz of [-1, 1]) {
    const z = sz * (bd / 2 + (D - bd) / 4 - 0.006);
    const depth = mm((D - bd) / 2 - 0.03);
    add(blk(bw, 0.004, depth, K.roof, 0, HALL + 0.016, z, FLAT));
    add(blk(bw - 0.04, 0.008, depth - 0.02, K.lawn, 0, HALL + 0.016, z, FLAT));
    for (let i = 0; i < 4; i++) add(...treeParts(mm(-bw / 2 + 0.05 + i * (bw - 0.1) / 3), z + (i % 2 ? 0.008 : -0.008), 30 + i + sz * 7, 0.55));
  }
  // four corner towers, each with its chimney
  PS_CHIMNEYS.forEach(([x, y, z]) => {
    add(...towerParts(x, z, Math.sign(x), Math.sign(z)));
    add(...chimneyParts(x, TOWER + 0.03, z));
    add(blk(tw - 0.05, 0.03, tw - 0.05, K.chimneyShade, x, TOWER, z));
  });
  // the way in on the south front: a glass porch under a white canopy, steps, a few visitors
  add(blk(0.16, 0.07, 0.036, pane(), 0, 0.016, D / 2 + 0.052));
  add(box(0.2, 0.008, 0.07, K.chimney, 0, 0.09, D / 2 + 0.06));
  for (const x of [-0.09, 0.09]) add(blk(0.008, 0.074, 0.008, K.chimney, x, 0.016, D / 2 + 0.09, FLAT));
  add(blk(0.22, 0.008, 0.05, K.stoneShade, 0, 0.008, D / 2 + 0.07, FLAT));
  const visitors = [['#e4483c', -0.13, 0.05], ['#3a6fd4', -0.1, 0.075], ['#ffcb47', -0.3, 0.03], ['#2fb8a8', -0.27, 0.05]];
  for (const [c, x, dz] of visitors) {
    const m = group(x, 0.016, D / 2 + dz + 0.04, ...personParts(c, { head: SKIN[Math.floor(Math.abs(x) * 30) % 3] }));
    m.scale.setScalar(0.5);
    g.add(m);
  }

  // the smoke: a string of puffs from three chimneys, leaning east on the wind
  const puffs = [];
  PS_CHIMNEYS.forEach(([x, y, z], c) => {
    if (c === 0) return;
    for (let i = 0; i < 4; i++) {
      const m = ghost(live(P(G.ico(1, 1), puff(), x, y, z, FLAT)));
      add(m);
      puffs.push({ m, x, y, z, i, c });
    }
  });
  // Lift 109: a glass drum that rises out of the north-west chimney and sinks back into it
  const [lx, ly, lz] = PS_CHIMNEYS[0];
  const lift = live(group(lx, ly, lz));
  lift.add(cyl(0.025, 0.025, 0.034, 10, pane(), 0, -0.03, 0), cyl(0.027, 0.027, 0.005, 10, K.chimney, 0, 0.004, 0), cyl(0.026, 0.026, 0.004, 10, K.iron, 0, -0.034, 0));
  for (const [c, a] of [['#e4483c', 0], ['#ffcb47', 2.1], ['#3a6fd4', 4.2]]) {
    const p = group(Math.sin(a) * 0.012, -0.03, Math.cos(a) * 0.012, ...personParts(c, { head: SKIN[1] }));
    p.scale.setScalar(0.17);
    lift.add(p);
  }
  add(lift);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    for (const { m, x, y, z, i, c } of puffs) {
      const u = (env.t * 0.22 + i / 4 + c * 0.17) % 1;
      // the south-east chimney stops smoking once the scene's balloon is on its way to cork it
      if (c === PS_CORKED && s >= 0 && s - u / 0.22 > PS_CORK_AT) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(x + u * 0.16 + Math.sin(u * 5 + c) * 0.012, y + 0.02 + u * 0.3, z - u * 0.04);
      m.scale.setScalar(mm(0.022 + u * 0.05) * Math.min(1, u * 6) * (1 - smooth((u - 0.8) / 0.2)) + 0.0001);
    }
    // up for six seconds, a pause on top, down, and gone for a while
    const k = (env.t % 24) / 24;
    const rise = smooth((k - 0.1) / 0.12) * (1 - smooth((k - 0.45) / 0.12));
    lift.visible = rise > 0.01;
    lift.position.y = ly - 0.04 + rise * 0.085;
  };
  return g;
}

/**
 * A tower crane: a lattice mast, a jib that turns slowly, its counterweight, a hook load. By seed;
 * `h` the mast, `jib` its reach, and it swings `swing` either way of the heading `aim` (radians,
 * 0 toward +x, counter-clockwise from above), so that it can be kept clear of what stands near.
 */
export function kxCrane({ seed = 1, h = 0, jib = 0, aim = null, swing = 1.1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed);
  const tint = pick(Q, ['#ffc23a', '#ff8a3c', '#f2d04a']);
  const H = mm(h || 0.62 + Q() * 0.22);
  const L1 = mm(jib || 0.34 + Q() * 0.12);
  const L2 = 0.12;
  const m = 0.03;
  add(blk(0.08, 0.02, 0.08, '#a9a2b5', 0, 0, 0));
  // the mast: four legs and their zigzag
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(blk(0.004, H, 0.004, tint, sx * m / 2, 0.02, sz * m / 2, FLAT));
  const steps = Math.round(H / 0.04);
  for (let i = 0; i < steps; i++) {
    const y0 = 0.02 + (i * (H - 0.01)) / steps;
    const y1 = 0.02 + ((i + 1) * (H - 0.01)) / steps;
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      const [p, q] = i % 2 ? [b, a] : [a, b];
      add(beam([p[0] * m / 2, y0, p[1] * m / 2], [q[0] * m / 2, y1, q[1] * m / 2], 0.0025, tint, FLAT));
    }
  }
  // the turning top: cab, jib, counter-jib, the A-frame and its ties, the trolley and the hook
  const top = live(group(0, 0.02 + H, 0));
  const arm = [];
  arm.push(box(0.036, 0.012, 0.036, tint, 0, 0.006, 0));
  arm.push(box(0.024, 0.022, 0.022, '#e8eef5', 0.012, -0.01, 0.026));
  arm.push(box(0.018, 0.014, 0.003, pane(), 0.012, -0.008, 0.038, FLAT));
  arm.push(box(L1, 0.014, 0.014, tint, L1 / 2, 0.02, 0));
  for (let i = 0; i < 8; i++) arm.push(beam([i * L1 / 8, 0.013, 0], [(i + 0.5) * L1 / 8, 0.027, 0], 0.002, tint, FLAT));
  arm.push(box(L2, 0.01, 0.022, tint, -L2 / 2, 0.018, 0));
  arm.push(box(0.04, 0.03, 0.026, '#8a8597', -L2 + 0.024, 0.03, 0));
  arm.push(beam([-0.006, 0.025, 0], [0, 0.085, 0], 0.005, tint));
  arm.push(beam([0, 0.085, 0], [L1 * 0.75, 0.027, 0], 0.0018, K.iron, FLAT), beam([0, 0.085, 0], [-L2 + 0.01, 0.025, 0], 0.0018, K.iron, FLAT));
  arm.push(box(0.008, 0.006, 0.004, K.red, L1, 0.03, 0, FLAT));
  top.add(...arm);
  const trolley = live(group(L1 * 0.6, 0.012, 0));
  trolley.add(box(0.014, 0.006, 0.016, '#8a8597', 0, 0, 0));
  const cable = box(0.0015, 1, 0.0015, K.iron, 0, -0.5, 0, FLAT);
  trolley.add(cable);
  const load = live(group(0, -0.2, 0));
  const cargo = pick(Q, ['beam', 'crate', 'bucket']);
  load.add(box(0.008, 0.008, 0.008, '#ffcb47', 0, 0.006, 0));
  if (cargo === 'beam') load.add(box(0.1, 0.01, 0.012, '#d9534a', 0, -0.012, 0), beam([0, 0.006, 0], [-0.04, -0.008, 0], 0.0012, K.iron, FLAT), beam([0, 0.006, 0], [0.04, -0.008, 0], 0.0012, K.iron, FLAT));
  else if (cargo === 'crate') load.add(box(0.034, 0.03, 0.034, K.wood, 0, -0.02, 0), box(0.036, 0.004, 0.036, K.woodDark, 0, -0.02, 0, FLAT));
  else load.add(cyl(0.016, 0.012, 0.028, 8, '#6f7f95', 0, -0.034, 0));
  trolley.add(load);
  top.add(trolley);
  add(top);
  const base = aim == null ? Q() * TAU : aim;
  const turn = Q() * TAU;
  const speed = 0.08 + Q() * 0.05;
  const drop = mm(0.12 + Q() * 0.12);
  g.userData.tick = (env) => {
    const t = env.t * speed + turn;
    top.rotation.y = Math.sin(t) * swing + base;
    trolley.position.x = L1 * (0.45 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.7)));
    const hang = mm(drop + 0.07 * Math.sin(t * 2.3));
    load.position.y = -hang;
    cable.scale.y = hang;
    cable.position.y = -hang / 2;
  };
  return g;
}

// ---------------------------------------------------------------- dogs of every shape

const BREEDS = ['dachshund', 'poodle', 'greyhound', 'bulldog', 'corgi', 'dalmatian', 'scottie', 'sheepdog'];

/**
 * A dog of a breed, nose toward +x, feet on y = 0: each one told by its outline. Returns the
 * parts and the hind heel (`pivot`) about which it sits up to beg.
 */
function breedParts(kind) {
  const p = [];
  const bx = (w, h, d, c, x, y, z, o) => p.push(box(w, h, d, c, x, y, z, o));
  const legs = (xs, zs, h, t, c) => { for (const x of xs) for (const z of zs) bx(t, h, t, c, x, h / 2, z); };
  const nose = (x, y) => p.push(ball(0.007, '#1d1a26', x, y, 0, FLAT, 5, 4));
  const eyes = (x, y, s = 0.012) => { for (const z of [-s, s]) p.push(ball(0.004, '#1d1a26', x, y, z, FLAT, 4, 3)); };
  const blob = (c, x, y, z, sx, sy, sz) => {
    const m = ball(1, c, x, y, z, null, 7, 5);
    m.scale.set(sx, sy, sz);
    p.push(m);
  };
  let pivot = -0.045;
  if (kind === 'dachshund') {
    const c = '#a5532b';
    const e = '#6e3319';
    bx(0.13, 0.034, 0.034, c, 0, 0.042, 0);
    legs([-0.048, 0.048], [-0.012, 0.012], 0.026, 0.012, c);
    bx(0.04, 0.034, 0.032, c, 0.078, 0.062, 0);
    bx(0.034, 0.018, 0.022, c, 0.108, 0.054, 0);
    nose(0.126, 0.058);
    eyes(0.088, 0.072, 0.011);
    for (const z of [-0.019, 0.019]) bx(0.022, 0.03, 0.006, e, 0.072, 0.052, z);
    p.push(beam([-0.064, 0.05, 0], [-0.1, 0.07, 0], 0.007, c));
    pivot = -0.055;
  } else if (kind === 'poodle') {
    const c = '#f6eef6';
    legs([-0.028, 0.028], [-0.012, 0.012], 0.06, 0.008, c);
    for (const x of [-0.028, 0.028]) for (const z of [-0.012, 0.012]) p.push(ball(0.011, c, x, 0.012, z, FLAT, 6, 4));
    blob(c, 0.012, 0.075, 0, 0.038, 0.026, 0.024);
    bx(0.06, 0.014, 0.02, c, -0.012, 0.07, 0);
    p.push(ball(0.024, c, 0.05, 0.106, 0, null, 7, 5), ball(0.018, c, 0.05, 0.13, 0, null, 6, 5));
    bx(0.024, 0.014, 0.014, c, 0.074, 0.1, 0);
    nose(0.088, 0.102);
    eyes(0.066, 0.112, 0.01);
    for (const z of [-0.022, 0.022]) p.push(ball(0.012, c, 0.046, 0.094, z, null, 6, 4));
    p.push(beam([-0.04, 0.074, 0], [-0.05, 0.1, 0], 0.004, c), ball(0.012, c, -0.052, 0.108, 0, null, 6, 4));
    bx(0.006, 0.006, 0.05, '#ff6f9a', 0.048, 0.086, 0, FLAT);
    pivot = -0.034;
  } else if (kind === 'greyhound') {
    const c = '#a7a2b6';
    const d = '#8a849c';
    legs([-0.032, 0.032], [-0.01, 0.01], 0.07, 0.007, c);
    p.push(beam([-0.04, 0.085, 0], [0.032, 0.09, 0], 0.03, c));
    bx(0.03, 0.04, 0.026, c, 0.028, 0.082, 0);
    p.push(beam([0.04, 0.092, 0], [0.062, 0.128, 0], 0.016, c));
    p.push(beam([0.06, 0.132, 0], [0.104, 0.122, 0], 0.016, c));
    nose(0.11, 0.122);
    eyes(0.07, 0.136, 0.008);
    for (const z of [-0.008, 0.008]) bx(0.014, 0.006, 0.008, d, 0.056, 0.142, z, { r: [0, 0, -0.4] });
    p.push(beam([-0.044, 0.082, 0], [-0.066, 0.05, 0], 0.005, c), beam([-0.066, 0.05, 0], [-0.06, 0.022, 0], 0.005, c));
    bx(0.03, 0.026, 0.032, '#e4483c', 0.014, 0.09, 0, FLAT);
    pivot = -0.036;
  } else if (kind === 'bulldog') {
    const c = '#e0b98c';
    const w = '#fff3e0';
    legs([-0.026, 0.026], [-0.02, 0.02], 0.03, 0.014, c);
    bx(0.07, 0.042, 0.056, c, 0, 0.05, 0);
    bx(0.04, 0.03, 0.05, w, 0.02, 0.044, 0);
    bx(0.044, 0.044, 0.056, c, 0.05, 0.068, 0);
    bx(0.014, 0.024, 0.05, w, 0.074, 0.056, 0);
    bx(0.006, 0.006, 0.04, w, 0.082, 0.048, 0, FLAT);
    nose(0.081, 0.072);
    eyes(0.073, 0.08, 0.016);
    for (const z of [-0.024, 0.024]) bx(0.014, 0.012, 0.012, '#9c7650', 0.04, 0.094, z, { r: [0.5 * Math.sign(z), 0, 0] });
    bx(0.01, 0.01, 0.01, c, -0.04, 0.06, 0);
    bx(0.02, 0.008, 0.062, '#e4483c', 0.036, 0.074, 0, FLAT);
    pivot = -0.033;
  } else if (kind === 'corgi') {
    const c = '#ec8d3a';
    const w = '#fff3e0';
    legs([-0.032, 0.032], [-0.014, 0.014], 0.024, 0.012, c);
    bx(0.09, 0.036, 0.04, c, 0, 0.042, 0);
    bx(0.05, 0.016, 0.034, w, 0.012, 0.03, 0);
    p.push(ball(0.024, w, -0.046, 0.05, 0, null, 6, 4));
    bx(0.042, 0.036, 0.036, c, 0.054, 0.068, 0);
    bx(0.026, 0.016, 0.022, w, 0.08, 0.058, 0);
    nose(0.094, 0.064);
    eyes(0.074, 0.076, 0.011);
    for (const z of [-0.012, 0.012]) p.push(P(G.cone(0.011, 0.03, 4), c, 0.05, 0.1, z));
    pivot = -0.04;
  } else if (kind === 'dalmatian') {
    const c = '#fffaf0';
    const s = '#2b2733';
    legs([-0.034, 0.034], [-0.012, 0.012], 0.052, 0.01, c);
    bx(0.1, 0.04, 0.036, c, 0, 0.07, 0);
    bx(0.044, 0.04, 0.034, c, 0.064, 0.098, 0);
    bx(0.026, 0.02, 0.024, c, 0.094, 0.09, 0);
    nose(0.108, 0.094);
    eyes(0.078, 0.108, 0.011);
    for (const z of [-0.02, 0.02]) bx(0.016, 0.03, 0.006, s, 0.056, 0.098, z);
    for (const [x, y, z] of [[-0.03, 0.09, 0.012], [0.01, 0.084, -0.016], [0.03, 0.09, 0.008], [-0.012, 0.074, 0.019], [0.02, 0.07, -0.019], [-0.04, 0.072, -0.019], [0.07, 0.118, 0.006]]) {
      p.push(ball(0.0065, s, x, y, z, FLAT, 5, 3));
    }
    p.push(beam([-0.05, 0.08, 0], [-0.075, 0.1, 0], 0.006, c));
    pivot = -0.04;
  } else if (kind === 'scottie') {
    const c = '#2f2b38';
    legs([-0.028, 0.028], [-0.014, 0.014], 0.024, 0.014, c);
    bx(0.08, 0.04, 0.036, c, 0, 0.044, 0);
    bx(0.07, 0.012, 0.04, c, 0.004, 0.026, 0);
    bx(0.04, 0.036, 0.032, c, 0.052, 0.066, 0);
    bx(0.024, 0.022, 0.026, c, 0.078, 0.056, 0);
    bx(0.02, 0.014, 0.022, '#57525f', 0.08, 0.044, 0);
    p.push(ball(0.007, '#111111', 0.091, 0.064, 0, FLAT, 5, 4));
    eyes(0.07, 0.074, 0.01);
    for (const z of [-0.01, 0.01]) p.push(P(G.cone(0.008, 0.024, 4), c, 0.044, 0.094, z));
    p.push(P(G.cone(0.007, 0.032, 4), c, -0.044, 0.07, 0, { r: [0, 0, 0.3] }));
    bx(0.008, 0.012, 0.042, '#e4483c', 0.036, 0.058, 0, FLAT);
    pivot = -0.035;
  } else {
    const c = '#e9e6ee';
    const d = '#7d7a8c';
    legs([-0.03, 0.03], [-0.015, 0.015], 0.03, 0.016, c);
    blob(d, -0.018, 0.064, 0, 0.04, 0.036, 0.034);
    blob(c, 0.02, 0.064, 0, 0.038, 0.038, 0.035);
    p.push(ball(0.03, c, 0.06, 0.09, 0, null, 7, 5));
    bx(0.03, 0.012, 0.05, c, 0.078, 0.1, 0);
    nose(0.092, 0.082);
    pivot = -0.05;
  }
  return { parts: p, pivot };
}

/** A dog as one figure that can stand, run and sit up: `userData.sit(k, t)` tips it nose-up (0..1) and wags it. */
function breedFigure(kind) {
  const holder = live(group());
  const { parts, pivot } = breedParts(kind);
  const tilt = live(group(pivot, 0, 0));
  const body = fuse(`kxDog|${kind}`, () => parts.map((m) => {
    m.position.x -= pivot;
    return m;
  }));
  tilt.add(body);
  holder.add(tilt);
  holder.userData.sit = (k, t = 0) => {
    tilt.rotation.z = 0.62 * k;
    tilt.rotation.x = k > 0 ? Math.sin(t * 9) * 0.06 * k : 0;
  };
  return ghost(holder);
}

// ---------------------------------------------------------------- the dogs' home

/** Where its door and gate are, in its own frame; the gate opens `open` seconds after the face is done. */
const DH = { door: [0, -0.05], gate: [0, 0.2], open: 1.4 };

/**
 * The dogs' home in Battersea: a Victorian brick lodge with a gable, a dog for its weathervane and
 * a round window like a porthole; its fenced yard with three painted kennels (a nose out of one),
 * dogs about the yard (a corgi with its ball, a dachshund at a bone, a sheepdog asleep), bowls,
 * and the gate under an iron arch with a bone on top. The gate swings open as the face is
 * finished: that is how the dogs of the little scene get out.
 */
export function kxDogsHome() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the lodge
  const LW = 0.32;
  const LD = 0.12;
  const LH = 0.13;
  const LZ = -0.11;
  add(blk(LW - 0.02, LH, LD - 0.02, K.brickShade, 0, 0, LZ));
  const holes = [[-0.11, 0.03, 0.03, 0.05, 1], [-0.06, 0.03, 0.03, 0.05, 1], [0.06, 0.03, 0.03, 0.05, 1], [0.11, 0.03, 0.03, 0.05, 1], [0, 0, 0.05, 0.06, 1]];
  const front = sideOf(0, LZ, LD / 2, 0);
  front.add(...skin(LW, LH, holes, K.brick, { dark: K.night }));
  // the gable over the door with its round window
  front.add(P(pierced(0.12, 0.004, 0.01, [], [[0.06, 0.004], [0, 0.07], [-0.06, 0.004]]), K.brick, 0, LH - 0.004, -0.01));
  front.add(P(G.cyl(0.017, 0.017, 0.006, 12), K.night, 0, LH + 0.03, 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  front.add(P(G.tor(0.017, 0.003, 4, 12), K.stone, 0, LH + 0.03, 0.004, FLAT));
  for (const sx of [-1, 1]) for (let q = 0; q < 6; q++) front.add(box(0.012, 0.012, 0.004, K.stone, sx * (LW / 2 - 0.006), 0.01 + q * 0.022, 0.002, FLAT));
  // a stone hood and step at the door, a lamp over it, sills under the windows
  front.add(box(0.07, 0.008, 0.016, K.stone, 0, 0.1, 0.006), blk(0.08, 0.008, 0.024, K.stoneShade, 0, 0, 0.012));
  front.add(P(G.sph(0.008, 6, 4), lamp(), 0, 0.112, 0.012, FLAT));
  for (const x of [-0.11, -0.06, 0.06, 0.11]) front.add(box(0.036, 0.006, 0.01, K.stone, x, 0.028, 0.004, FLAT));
  g.add(front);
  for (const k of [1, 2, 3]) {
    const s = sideOf(0, LZ, k === 2 ? LD / 2 : LW / 2, k);
    s.add(...skin(k === 2 ? LW : LD, LH, k === 2 ? holes.slice(0, 4) : [[0, 0.03, 0.03, 0.05, 1]], K.brick, { dark: K.night }));
    g.add(s);
  }
  add(box(LW + 0.012, 0.01, LD + 0.012, K.stone, 0, LH, LZ));
  const roof = P(ridgeRoof(LD + 0.02, LW + 0.02, 0.07), K.slate, 0, LH + 0.005, LZ);
  roof.rotation.y = RIGHT;
  add(roof);
  for (const x of [-0.12, 0.12]) add(blk(0.024, 0.07, 0.03, K.brickDark, x, LH + 0.02, LZ), blk(0.03, 0.008, 0.036, K.stone, x, LH + 0.09, LZ));
  // the weathervane: a little iron dachshund running on the ridge
  add(blk(0.003, 0.05, 0.003, K.iron, 0, LH + 0.07, LZ, FLAT));
  const vane = group(0, LH + 0.118, LZ, ...breedParts('dachshund').parts.map((m) => {
    m.material = mat(K.iron);
    return m;
  }));
  vane.scale.setScalar(0.4);
  add(vane);
  // the yard: gravel, two lawns, the railings with gilt tips, three kennels, bowls, the residents
  add(blk(0.44, 0.004, 0.25, '#e3d3b0', 0, 0, 0.075, FLAT));
  add(blk(0.15, 0.006, 0.2, K.lawn, -0.135, 0, 0.08, FLAT), blk(0.14, 0.006, 0.18, '#7ed65a', 0.14, 0, 0.09, FLAT));
  const fence = (len, x, z, rot) => {
    const f = group(x, 0, z);
    f.rotation.y = rot;
    f.add(box(len, 0.004, 0.004, K.greenDark, 0, 0.05, 0, FLAT), box(len, 0.004, 0.004, K.greenDark, 0, 0.012, 0, FLAT));
    const n = Math.round(len / 0.014);
    for (let i = 0; i <= n; i++) {
      f.add(blk(0.003, 0.054, 0.003, K.greenDark, mm(-len / 2 + (i * len) / n), 0, 0, FLAT));
      f.add(P(G.cone(0.004, 0.008, 4), K.gold, mm(-len / 2 + (i * len) / n), 0.058, 0, FLAT));
    }
    g.add(f);
  };
  fence(0.25, -0.22, 0.075, RIGHT);
  fence(0.25, 0.22, 0.075, RIGHT);
  fence(0.15, -0.145, 0.2, 0);
  fence(0.15, 0.145, 0.2, 0);
  // the gate: brick piers with stone caps and balls, an iron arch and a bone riding on it
  for (const sx of [-1, 1]) {
    add(blk(0.026, 0.1, 0.026, K.brick, sx * 0.058, 0, 0.2), blk(0.032, 0.008, 0.032, K.stone, sx * 0.058, 0.1, 0.2), ball(0.01, K.stone, sx * 0.058, 0.116, 0.2));
  }
  add(P(G.tor(0.058, 0.0035, 4, 12, Math.PI), K.iron, 0, 0.1, 0.2, FLAT));
  add(box(0.034, 0.01, 0.008, K.cream, 0, 0.168, 0.2));
  for (const s of [-1, 1]) add(ball(0.008, K.cream, s * 0.018, 0.173, 0.2), ball(0.008, K.cream, s * 0.018, 0.163, 0.2));
  const leaves = [-1, 1].map((sx) => {
    const hinge = live(group(sx * 0.045, 0, 0.2));
    hinge.add(box(0.042, 0.004, 0.004, K.greenDark, -sx * 0.021, 0.07, 0, FLAT), box(0.042, 0.004, 0.004, K.greenDark, -sx * 0.021, 0.014, 0, FLAT));
    for (let i = 0; i < 5; i++) hinge.add(blk(0.003, 0.074, 0.003, K.greenDark, -sx * (0.004 + i * 0.009), 0.004, 0, FLAT));
    hinge.add(P(G.sph(0.006, 5, 4), K.gold, -sx * 0.024, 0.042, 0, FLAT));
    add(hinge);
    return { hinge, sx };
  });
  // three kennels, each its own colour, with a spotted nose out of the blue one
  const kennel = (x, z, rot, c, roofC) => {
    const k = group(x, 0, z);
    k.rotation.y = rot;
    k.add(blk(0.05, 0.036, 0.05, c, 0, 0.004, 0), box(0.022, 0.026, 0.004, K.night, 0, 0.017, 0.0255, FLAT));
    k.add(P(ridgeRoof(0.06, 0.058, 0.026), roofC, 0, 0.04, 0));
    g.add(k);
    return k;
  };
  kennel(-0.17, 0.0, RIGHT, '#ff8fb0', '#c8475f');
  const k2 = kennel(0.17, 0.02, -RIGHT, '#a6e1ff', '#2f6fd0');
  const peek = group(0, 0.006, 0.01, ...breedParts('dalmatian').parts.filter((m) => m.position.x > 0.04));
  peek.scale.setScalar(0.7);
  peek.rotation.y = -RIGHT;
  peek.position.z = -0.01;
  k2.add(peek);
  kennel(-0.17, 0.13, RIGHT, '#ffe08a', '#d98a2b');
  for (const [x, z, c] of [[0.1, -0.02, K.red], [0.124, -0.012, K.blue]]) add(cyl(0.012, 0.009, 0.008, 8, c, x, 0.004, z), cyl(0.009, 0.009, 0.002, 8, '#9fe3f2', x, 0.011, z, FLAT));
  const corgi = group(0.13, 0.004, 0.15, ...breedParts('corgi').parts);
  corgi.rotation.y = 2.4;
  add(corgi, ball(0.01, '#d7f046', 0.094, 0.014, 0.175));
  const sausage = group(-0.13, 0.004, 0.085, ...breedParts('dachshund').parts);
  sausage.rotation.y = RIGHT;
  add(sausage);
  for (const s of [-1, 1]) add(ball(0.005, K.white, -0.1 + s * 0.012, 0.009, 0.02, FLAT));
  add(box(0.022, 0.005, 0.006, K.white, -0.1, 0.009, 0.02, FLAT));
  const sleeper = group(0.13, 0.004, 0.065, ...breedParts('sheepdog').parts);
  sleeper.scale.set(1, 0.7, 1);
  sleeper.rotation.y = -1.9;
  add(sleeper);
  // a keeper by the door with a bundle of leads
  const keeper = group(0.065, 0, -0.025, ...personParts('#2fb85a', { head: SKIN[1] }));
  keeper.scale.setScalar(0.8);
  add(keeper);
  const leads = P(bar([[0.085, 0.07, -0.015], [0.09, 0.045, -0.008], [0.086, 0.025, -0.004]], 0.002), K.red, 0, 0, 0, FLAT);
  add(leads);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const k = s < 0 ? 0 : smooth((s - DH.open) / 0.6);
    for (const { hinge, sx } of leaves) hinge.rotation.y = -sx * k * 1.75;
  };
  return g;
}

// ---------------------------------------------------------------- the park

/**
 * The Peace Pagoda by the river: a white stupa on a stepped terrace with stairs on four sides,
 * a golden Buddha in a niche on each face of the first storey, two flared roofs with gilt edges
 * and bells at the corners, the dome, and a gilt spire of rings with its jewel on top.
 */
export function kxPagoda() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = K.white;
  const sh = '#ece4d6';
  const roofC = '#3f6f78';
  add(blk(0.32, 0.014, 0.32, K.stoneShade, 0, 0, 0), blk(0.28, 0.014, 0.28, K.stone, 0, 0.014, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.16, k);
    for (let i = 0; i < 3; i++) s.add(blk(0.06, 0.009 * (i + 1), 0.012, K.stone, 0, 0, mm(0.03 - i * 0.012)));
    for (const sx of [-1, 1]) s.add(blk(0.012, 0.03, 0.04, sh, sx * 0.036, 0, 0.02), ball(0.008, gilt(), sx * 0.036, 0.036, 0.03, FLAT));
    g.add(s);
  }
  // the lower drum with its rail, the niches and the four golden Buddhas
  add(blk(0.2, 0.1, 0.2, W, 0, 0.028, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.1, k, 0.028);
    s.add(P(pierced(0.2, 0.1, 0.008, [[0, 0.016, 0.07, 0.05, 1]]), W, 0, 0, -0.004));
    s.add(box(0.07, 0.085, 0.004, '#b5442f', 0, 0.055, -0.008, FLAT));
    const buddha = group(0, 0.016, -0.002);
    buddha.add(P(G.cyl(0.02, 0.026, 0.012, 8), gilt(), 0, 0.006, 0), P(G.cyl(0.011, 0.018, 0.034, 8), gilt(), 0, 0.028, 0), ball(0.011, gilt(), 0, 0.054, 0, FLAT), P(G.cone(0.005, 0.01, 6), gilt(), 0, 0.068, 0, FLAT));
    buddha.add(P(G.tor(0.024, 0.0025, 3, 12, Math.PI), gilt(), 0, 0.03, -0.003, FLAT));
    s.add(buddha);
    for (const sx of [-1, 1]) s.add(blk(0.014, 0.1, 0.006, sh, sx * 0.08, 0, 0.002));
    g.add(s);
  }
  // roof one: wide and flared, gilt line along its eaves, bells at the corners
  const roof = (w, y, h, top) => {
    add(P(frustum(w, w, w - 0.02, w - 0.02, 0.008), W, 0, y, 0));
    add(P(squareDome(w, w, [[1, 0], [0.82, h * 0.35], [0.6, h * 0.75], [top, h]]), roofC, 0, y + 0.008, 0));
    add(box(w + 0.004, 0.004, w + 0.004, gilt(), 0, y + 0.006, 0, FLAT));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      add(P(G.cone(0.006, 0.012, 6), gilt(), sx * w * 0.48, y - 0.004, sz * w * 0.48, FLAT));
    }
  };
  roof(0.27, 0.128, 0.04, 0.45);
  // the second storey, smaller, its own roof
  add(blk(0.13, 0.05, 0.13, W, 0, 0.17, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.065, k, 0.17);
    for (const x of [-0.035, 0, 0.035]) s.add(blk(0.01, 0.05, 0.004, sh, x, 0, 0.001));
    s.add(box(0.06, 0.02, 0.003, '#b5442f', 0, 0.028, 0.001, FLAT));
    g.add(s);
  }
  roof(0.2, 0.22, 0.03, 0.4);
  // the dome and the spire: a square base, the white bowl, the ringed gilt spire and its jewel
  add(blk(0.07, 0.016, 0.07, W, 0, 0.255, 0));
  add(P(turned([[0, 0], [0.05, 0], [0.056, 0.016], [0.05, 0.034], [0.032, 0.048], [0, 0.052]], 12), W, 0, 0.27, 0));
  add(blk(0.026, 0.012, 0.026, gilt(), 0, 0.318, 0));
  const rings = [];
  for (let i = 0; i < 7; i++) rings.push([mm(0.014 - i * 0.0014), mm(0.33 + i * 0.012)]);
  for (const [r, y] of rings) add(P(G.cyl(r, r + 0.002, 0.008, 8), gilt(), 0, y + 0.004, 0, FLAT));
  add(P(G.cone(0.006, 0.05, 8), gilt(), 0, 0.44, 0, FLAT));
  add(ball(0.008, glow('#ffe9a8', '#ffc24a', 0.8), 0, 0.47, 0, FLAT));
  return g;
}

/**
 * A boat on the boating lake, by seed: a rowing boat with a man pulling and his girl under a
 * parasol, a swan pedalo with two pedalling, or a blue pedalo with a child and a dog. Given `rx`
 * and `rz` it goes round an oval of those radii (counter-clockwise), else it rides where it is.
 */
export function kxParkBoat({ seed = 1, rx = 0, rz = 0, speed = 0.05 } = {}) {
  const g = group();
  const kind = seed % 3;
  const boat = live(group());
  if (kind === 0) {
    boat.add(...[
      P(turned([[0, 0], [0.02, 0.002], [0.026, 0.014], [0.024, 0.02]], 8), K.wood, 0, -0.004, 0, { s: [2.4, 1, 1] }),
      box(0.1, 0.003, 0.036, K.woodDark, 0, 0.016, 0, FLAT),
      box(0.006, 0.006, 0.042, K.woodDark, -0.008, 0.016, 0, FLAT),
    ]);
    const man = group(-0.012, 0.01, 0, ...personParts('#fffaf0', { head: SKIN[0], hat: '#e8c66a' }));
    man.scale.setScalar(0.42);
    const her = group(0.03, 0.01, 0, ...personParts('#ff8fb0', { head: SKIN[1] }));
    her.scale.setScalar(0.4);
    boat.add(man, her, P(G.cone(0.03, 0.014, 8), '#ffe08a', 0.034, 0.085, 0, FLAT), blk(0.002, 0.04, 0.002, K.woodDark, 0.034, 0.04, 0, FLAT));
    const oars = live(group(-0.012, 0.03, 0));
    for (const sz of [-1, 1]) oars.add(beam([0, 0, sz * 0.01], [-0.012, -0.03, sz * 0.07], 0.003, K.woodDark, FLAT));
    boat.add(oars);
    boat.userData.row = (t) => {
      oars.rotation.z = Math.sin(t * 4) * 0.4;
      oars.rotation.y = Math.cos(t * 4) * 0.2;
    };
  } else if (kind === 1) {
    boat.add(box(0.07, 0.022, 0.05, K.white, 0, 0.01, 0), P(G.sph(1, 8, 5), K.white, -0.024, 0.02, 0, { s: [0.03, 0.018, 0.028] }));
    boat.add(beam([0.03, 0.016, 0], [0.042, 0.06, 0], 0.012, K.white), beam([0.042, 0.06, 0], [0.056, 0.072, 0], 0.01, K.white), box(0.012, 0.006, 0.006, '#ff9a3c', 0.064, 0.07, 0, FLAT));
    for (const z of [-0.004, 0.004]) boat.add(ball(0.0025, '#1d1a26', 0.05, 0.075, z * 1.6, FLAT, 4, 3));
    for (const sz of [-1, 1]) boat.add(P(G.sph(1, 6, 4), '#ece4d6', -0.006, 0.028, sz * 0.026, { s: [0.03, 0.012, 0.008] }));
    for (const [c, z] of [['#3a6fd4', -0.012], ['#ffcb47', 0.012]]) {
      const p = group(-0.006, 0.014, z, ...personParts(c, { head: SKIN[0] }));
      p.scale.setScalar(0.4);
      boat.add(p);
    }
  } else {
    boat.add(box(0.08, 0.012, 0.054, '#2f6fd0', 0, 0.006, 0));
    for (const sz of [-1, 1]) boat.add(P(G.cyl(0.012, 0.012, 0.08, 8), '#2f6fd0', 0, 0.006, sz * 0.024, { r: [0, 0, RIGHT] }));
    boat.add(box(0.03, 0.02, 0.04, K.white, -0.01, 0.022, 0), P(G.cyl(0.016, 0.016, 0.006, 8), '#ffcb47', 0.024, 0.016, 0.0, { r: [RIGHT, 0, 0], noCast: true }));
    const child = group(-0.004, 0.012, 0.008, ...personParts('#e4483c', { head: SKIN[2], hat: '#ffcb47' }));
    child.scale.setScalar(0.34);
    const pup = group(0.022, 0.012, -0.01, ...breedParts('scottie').parts);
    pup.scale.setScalar(0.5);
    boat.add(child, pup);
  }
  g.add(boat);
  const phase = dice(seed) * TAU;
  g.userData.tick = (env) => {
    const t = env.t;
    if (rx > 0 && rz > 0) {
      const a = t * speed + phase;
      boat.position.set(Math.cos(a) * rx, 0, -Math.sin(a) * rz);
      boat.rotation.y = a + RIGHT;
    }
    boat.position.y = Math.sin(t * 1.6 + phase) * 0.003;
    boat.rotation.z = Math.sin(t * 1.3 + phase) * 0.04;
    if (boat.userData.row) boat.userData.row(t);
  };
  return g;
}
kxParkBoat.level = 'water';

// ---------------------------------------------------------------- D: the little scene

/** Where D's things stand (panel coordinates): keep in step with tools/city/london_faces/kx.py. */
const D_PS = { x: 0.5, z: -0.12 };
const D_HOME = { x: 0.5, z: 0.66 };
/** The dogs come out of the lodge door, through the gate, and run east along the forecourt. */
const D_DOOR = [D_HOME.x, D_HOME.z + 0.01];
const D_GATE = [D_HOME.x, D_HOME.z - 0.2];
const D_TURN = [D_HOME.x, 0.33];
const D_DOGS = ['corgi', 'dalmatian', 'poodle', 'dachshund', 'greyhound', 'bulldog'];
const D_OUT = 1.7;
const D_GAP = 0.5;
const D_RUN = 0.32;

/** A round pink pig of a balloon, about 0.12 long, nose toward +x, with a short tether. */
function pigParts() {
  const pink = '#ff8fb0';
  const deep = '#f06a96';
  const p = [];
  const body = ball(1, pink, 0, 0, 0, null, 10, 7);
  body.scale.set(0.066, 0.052, 0.052);
  p.push(body);
  p.push(P(G.cyl(0.02, 0.022, 0.018, 10), deep, 0.068, 0.004, 0, { r: [0, 0, -RIGHT] }));
  for (const z of [-0.007, 0.007]) p.push(ball(0.004, '#b8406a', 0.078, 0.005, z, FLAT, 4, 3));
  for (const z of [-0.022, 0.022]) {
    p.push(ball(0.006, '#1d1a26', 0.052, 0.022, z, FLAT, 5, 4));
    p.push(P(G.cone(0.014, 0.024, 4), deep, 0.034, 0.05, z * 1.3, { r: [z > 0 ? 0.5 : -0.5, 0, -0.4] }));
  }
  for (const [x, z] of [[-0.03, -0.024], [-0.03, 0.024], [0.03, -0.024], [0.03, 0.024]]) p.push(P(G.cyl(0.011, 0.012, 0.024, 7), pink, x, -0.048, z));
  p.push(P(G.tor(0.009, 0.0025, 4, 10, Math.PI * 1.6), deep, -0.07, 0.012, 0, { r: [0, RIGHT, 0] }));
  p.push(box(0.008, 0.004, 0.06, '#e8d9e0', 0, 0.051, 0, FLAT));
  return p;
}

/** The balloon's way: [since, x, y, z] keys. It drifts in over the park, low over the dogs, then up to the chimney. */
const PIG_KEYS = [
  [0, -1.15, 0.5, 0.3], [3.0, 0.4, 0.44, 0.3], [4.6, 0.72, 0.5, 0.3], [6.2, 0.74, 1.16, 0.24],
  [7.4, 0.74, 1.26, 0.07], [8.4, D_PS.x + PS_CHIMNEYS[PS_CORKED][0], PS_CHIMNEYS[PS_CORKED][1] + 0.061, D_PS.z + PS_CHIMNEYS[PS_CORKED][2]],
];
const PIG_LAND = 8.4;

function pigAt(s, out) {
  if (s >= PIG_LAND) {
    const k = PIG_KEYS[PIG_KEYS.length - 1];
    out.set(k[1], k[2], k[3]);
    return out;
  }
  let i = 0;
  while (i < PIG_KEYS.length - 2 && s > PIG_KEYS[i + 1][0]) i++;
  const a = PIG_KEYS[i];
  const b = PIG_KEYS[i + 1];
  const k = smooth((s - a[0]) / (b[0] - a[0]));
  out.set(lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k));
  return out;
}

/**
 * Battersea's little scene. When the face is finished, a pink pig of a balloon comes drifting in
 * over the park. The dogs' home gate swings open and the dogs come out one by one, a corgi, a
 * dalmatian, a poodle, a dachshund, a greyhound and a bulldog, and race along the forecourt under
 * it, jumping. A gust takes the pig up past the front of the power station; it hangs about the
 * south-east chimney and settles on top of it like a cork, and the smoke stops. The dogs sit in a
 * row and look up, begging, tails going; every so often one of them hops.
 */
export function kxBatterseaScene() {
  const g = group();
  const pig = ghost(live(group()));
  const body = fuse('kxPig', pigParts);
  pig.add(body);
  const tether = live(box(0.0018, 0.1, 0.0018, '#fffaf0', 0, -0.1, 0, FLAT));
  pig.add(tether);
  pig.visible = false;
  g.add(pig);
  const dogs = D_DOGS.map((kind, i) => {
    const d = breedFigure(kind);
    d.scale.setScalar(0.75);
    d.visible = false;
    g.add(d);
    const spot = [mm(0.92 - i * 0.065), mm(0.32 + (i % 2) * 0.035)];
    const path = [D_DOOR, D_GATE, D_TURN, spot];
    let len = 0;
    for (let j = 1; j < path.length; j++) len += Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]);
    const face = Math.atan2(-(D_PS.z + PS_CHIMNEYS[PS_CORKED][2] - spot[1]), D_PS.x + PS_CHIMNEYS[PS_CORKED][0] - spot[0]);
    return { d, path, len, start: D_OUT + i * D_GAP, face };
  });
  span(g, [[-1, 1.35, -1], [1, 0, 1]]);
  const at = new THREE.Vector3();
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // the balloon
    pig.visible = s >= 0;
    if (pig.visible) {
      pigAt(s, at);
      const sat = smooth((s - PIG_LAND) / 0.4);
      const bob = (1 - sat) * Math.sin(t * 2.2) * 0.012;
      pig.position.set(at.x, at.y + bob, at.z);
      const w = Math.min(s, PIG_LAND - 0.25);
      pigAt(w, fromAt);
      pigAt(w + 0.2, aimAt);
      const head = Math.atan2(-(aimAt.z - fromAt.z), aimAt.x - fromAt.x);
      pig.rotation.set(Math.sin(t * 1.7) * 0.12 * (1 - sat) + sat * Math.sin(t * 3) * 0.04, head, Math.sin(t * 1.3) * 0.1 * (1 - sat));
      tether.visible = s < PIG_LAND - 0.3;
      tether.rotation.z = 0.5 + Math.sin(t * 2) * 0.15;
      tether.position.x = Math.sin(tether.rotation.z) * 0.05;
      tether.position.y = -0.045 - Math.cos(tether.rotation.z) * 0.05;
    }
    // the dogs
    for (let i = 0; i < dogs.length; i++) {
      const { d, path, len, start, face } = dogs[i];
      const u = s - start;
      d.visible = s >= 0 && u >= 0;
      if (!d.visible) continue;
      const run = u * D_RUN;
      if (run < len) {
        trot(d, path, run, 0.024);
        // a leap now and then while the pig is low over them
        if (s > 2.6 && s < 5.2) d.position.y += Math.max(0, Math.sin(u * 7 + i)) * 0.03;
        d.userData.sit(0);
      } else {
        const end = path[path.length - 1];
        const k = smooth((u - len / D_RUN) / 0.5);
        d.position.set(end[0], 0, end[1]);
        // a hop, one dog at a time, once they are all sat
        d.position.y = s > 11 ? hump((s - 11 + i * 1.6) % 10, 0, 0.45) * 0.035 : 0;
        d.rotation.set(0, lerp(0, face, k), 0);
        d.userData.sit(k, t + i);
      }
    }
  };
  return g;
}
const aimAt = new THREE.Vector3();
const fromAt = new THREE.Vector3();

/**
 * The railway on its brick arches into Victoria, along its X: every arch let to somebody (a cafe
 * with its tables out, a garage with a car half in, a florist's buckets, a brewer's barrels, a
 * bike mender), stone coping, a riveted green girder span over the road at `road` with its
 * clearance, and a train that runs across from one edge to the other now and then.
 */
export function kxViaduct({ length = 2, road = 0, gap = 0.24, seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Y = 0.15;
  const DW = 0.11;
  const L = length;
  const segs = [[-L / 2, road - gap / 2], [road + gap / 2, L / 2]].filter(([a, b]) => b - a > 0.05);
  const tenants = ['cafe', 'garage', 'flowers', 'barrels', 'bikes', 'cafe2', 'blank'];
  let n = seed;
  for (const [a, b] of segs) {
    const len = mm(b - a);
    const cx = (a + b) / 2;
    const count = Math.max(1, Math.round(len / 0.13));
    const pitch = len / count;
    const arches = [];
    for (let i = 0; i < count; i++) arches.push([mm(-len / 2 + (i + 0.5) * pitch), mm(pitch * 0.36), 0.075]);
    add(P(archWall(len, 0, Y, DW, arches), K.brick, cx, 0, 0));
    // pilasters between the arches, an impost band, the coping, a string course
    for (let i = 0; i <= count; i++) {
      const x = mm(cx - len / 2 + i * pitch);
      if (i > 0 && i < count) for (const sz of [-1, 1]) add(blk(0.018, Y, 0.008, K.brickShade, x, 0, sz * (DW / 2 + 0.003)));
    }
    for (const sz of [-1, 1]) add(box(len, 0.008, 0.01, K.coping, cx, 0.12, sz * (DW / 2 + 0.004), FLAT));
    // what lives in each arch, seen from the south
    arches.forEach(([ax, r], i) => {
      const x = cx + ax;
      const kind = tenants[(n++ * 3 + i) % tenants.length];
      const back = box(r * 2 - 0.004, 0.11, 0.006, kind === 'garage' ? '#3a6fd4' : kind === 'blank' ? K.brickDark : K.night, x, 0.055, 0.004, FLAT);
      add(back);
      if (kind === 'cafe' || kind === 'cafe2') {
        add(box(r * 1.6, 0.05, 0.004, pane(), x, 0.045, 0.012, FLAT));
        add(P(G.cyl(r * 0.9, r * 0.9, 0.004, 8, Math.PI), kind === 'cafe' ? '#e4483c' : '#2fb8a8', x, 0.08, 0.03, { r: [RIGHT, 0, 0] }));
        for (const dx of [-0.02, 0.02]) {
          add(cyl(0.012, 0.012, 0.003, 8, K.white, x + dx, 0.034, DW / 2 + 0.035), blk(0.003, 0.033, 0.003, K.iron, x + dx, 0, DW / 2 + 0.035, FLAT));
        }
        const sip = group(x + 0.034, 0, DW / 2 + 0.04, ...personParts(kind === 'cafe' ? '#ffcb47' : '#b594ff', { head: SKIN[(i + n) % 3] }));
        sip.scale.setScalar(0.6);
        add(sip);
      } else if (kind === 'garage') {
        for (let k = 0; k < 6; k++) add(box(r * 2 - 0.01, 0.002, 0.003, '#2a58ad', x, 0.06 + k * 0.012, 0.009, FLAT));
        add(box(0.07, 0.024, 0.04, '#ffcb47', x, 0.018, DW / 2 + 0.01), box(0.04, 0.018, 0.036, '#ffcb47', x - 0.006, 0.038, DW / 2 + 0.01));
        for (const dx of [-0.024, 0.024]) for (const dz of [-0.02, 0.02]) add(P(G.cyl(0.01, 0.01, 0.006, 8), '#2b2733', x + dx, 0.01, DW / 2 + 0.01 + dz, { r: [RIGHT, 0, 0], noCast: true }));
        add(box(0.034, 0.012, 0.003, pane(), x - 0.006, 0.04, DW / 2 + 0.029, FLAT));
      } else if (kind === 'flowers') {
        add(box(r * 1.6, 0.05, 0.004, '#4fb98a', x, 0.045, 0.012, FLAT));
        for (let k = 0; k < 4; k++) {
          const bx = x - 0.03 + k * 0.02;
          add(cyl(0.007, 0.006, 0.016, 6, '#8f9bb0', bx, 0, DW / 2 + 0.02), ball(0.009, ['#ff6f9a', '#ffcb47', '#e4483c', '#b594ff'][k], bx, 0.022, DW / 2 + 0.02, FLAT, 6, 4));
        }
      } else if (kind === 'barrels') {
        for (const [dx, dy] of [[-0.016, 0], [0.016, 0], [0, 0.026]]) add(P(G.cyl(0.013, 0.013, 0.026, 8), K.wood, x + dx, 0.013 + dy, DW / 2 + 0.016, { r: [RIGHT, 0, 0] }));
        add(P(G.tor(0.04, 0.003, 4, 10, Math.PI), K.gold, x, 0.07, 0.012, FLAT));
      } else if (kind === 'bikes') {
        for (const dx of [-0.02, 0.016]) {
          for (const wx of [-0.012, 0.012]) add(P(G.tor(0.01, 0.0018, 3, 10), K.iron, x + dx + wx, 0.011, DW / 2 + 0.014, FLAT));
          add(box(0.024, 0.003, 0.003, dx < 0 ? K.red : K.blue, x + dx, 0.02, DW / 2 + 0.014, FLAT));
        }
      }
    });
  }
  // the deck, its parapets and the four rails
  add(box(L, 0.02, DW + 0.016, K.brickShade, 0, Y + 0.01, 0));
  for (const sz of [-1, 1]) {
    add(blk(L, 0.022, 0.012, K.brick, 0, Y + 0.02, sz * (DW / 2 + 0.002)));
    add(box(L, 0.006, 0.018, K.coping, 0, Y + 0.044, sz * (DW / 2 + 0.002)));
  }
  add(box(L, 0.004, DW - 0.02, '#8e7f74', 0, Y + 0.022, 0, FLAT));
  for (const z of [-0.032, -0.016, 0.016, 0.032]) add(box(L, 0.004, 0.003, '#c9c1d3', 0, Y + 0.026, z, FLAT));
  // the girder span over the road: riveted side girders, cross girders under, piers either side
  if (segs.length === 2) {
    for (const sz of [-1, 1]) {
      add(box(gap + 0.03, 0.05, 0.012, K.greenIron, road, Y + 0.025, sz * (DW / 2 + 0.006)));
      add(box(gap + 0.034, 0.006, 0.018, K.greenDark, road, Y + 0.052, sz * (DW / 2 + 0.006)));
      for (let i = 0; i < 9; i++) add(box(0.004, 0.044, 0.004, K.greenDark, mm(road - gap / 2 + 0.01 + i * (gap - 0.02) / 8), Y + 0.025, sz * (DW / 2 + 0.013), FLAT));
    }
    add(box(gap + 0.02, 0.02, DW, K.greenDark, road, Y - 0.002, 0));
    for (const sx of [-1, 1]) add(blk(0.03, Y, DW + 0.02, K.brickShade, road + sx * (gap / 2 + 0.012), 0, 0));
  }
  // the train: three cars, green with a yellow face, windows down its side; it crosses every 14 s
  const train = live(group(0, Y + 0.028, 0));
  const car = (x, front) => {
    const parts = [box(0.19, 0.05, 0.05, '#2fa36b', x, 0.028, 0), box(0.18, 0.012, 0.052, '#e8eef5', x, 0.042, 0, FLAT), box(0.19, 0.008, 0.046, '#9aa3b5', x, 0.057, 0)];
    for (let k = 0; k < 5; k++) parts.push(box(0.02, 0.012, 0.053, pane(), x - 0.07 + k * 0.035, 0.042, 0, FLAT));
    for (const dx of [-0.07, 0.07]) parts.push(box(0.03, 0.012, 0.044, '#33313d', x + dx, 0.006, 0, FLAT));
    if (front) parts.push(box(0.012, 0.04, 0.048, '#ffcb47', x + front * 0.098, 0.026, 0), box(0.006, 0.014, 0.04, pane(), x + front * 0.105, 0.042, 0, FLAT));
    return parts;
  };
  train.add(...car(0.2, 1), ...car(0, 0), ...car(-0.2, -1));
  add(train);
  const phase = dice(seed + 3) * 14;
  g.userData.tick = (env) => {
    const u = ((env.t + phase) % 14) / 6;
    train.visible = u < 1;
    train.position.x = lerp(-L / 2 - 0.35, L / 2 + 0.35, u);
  };
  return g;
}

// ================================================================ F: Chelsea

/** A Chelsea pensioner at x, z: scarlet coat to the knee, black tricorn, a row of medals, a stick. */
function pensionerParts(x, z, { k = 1, seed = 0, stick = true } = {}) {
  const head = SKIN[seed % 2];
  const p = [
    P(G.cyl(0.016 * k, 0.031 * k, 0.1 * k, 7), K.scarlet, x, 0.05 * k, z),
    P(G.cyl(0.012 * k, 0.012 * k, 0.012 * k, 6), '#2b2733', x, 0.006 * k, z),
    ball(0.028 * k, head, x, 0.124 * k, z),
    P(G.cyl(0.044 * k, 0.044 * k, 0.008 * k, 3), '#22202a', x, 0.152 * k, z, { r: [0, seed, 0] }),
    P(G.cyl(0.022 * k, 0.026 * k, 0.016 * k, 7), '#22202a', x, 0.16 * k, z),
    box(0.022 * k, 0.004 * k, 0.003 * k, K.gold, x, 0.082 * k, z + 0.022 * k, FLAT),
    ball(0.018 * k, '#f2f0ec', x, 0.108 * k, z + 0.012 * k, FLAT, 6, 4),
  ];
  if (stick) p.push(P(G.cyl(0.0025 * k, 0.0025 * k, 0.1 * k, 4), K.woodDark, x + 0.03 * k, 0.05 * k, z + 0.012 * k, { r: [0, 0, 0.12], noCast: true }));
  return p;
}

/** Holes for a Wren range: `cols` bays, a row of tall windows and a row of short ones over them. */
function wrenHoles(w, cols, { door = false, rows = 3 } = {}) {
  const holes = openings(w, cols, rows, { y: 0.026, pitch: 0.056, wide: 0.022, tall: 0.036, kinds: [0, 0], margin: 0.026 });
  if (!door) return holes;
  return [...holes.filter(([x, y]) => Math.abs(x) > 0.03 || y > 0.05), [0, 0, 0.034, 0.05, 1]];
}

/**
 * The Royal Hospital at Chelsea, Wren's: a long range of red brick with Portland stone at its
 * corners and doors, its middle a portico of four columns under a pediment and a lead lantern on
 * top; two long wings coming forward round Figure Court, hipped slate roofs with dormers and tall
 * chimneys; along the front between the wings, the stone colonnade where the pensioners sit;
 * in the court, Charles II in gilt on his plinth, and pensioners in scarlet about the lawns.
 */
export function kxRoyalHospital() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.8;
  const CD = 0.11;
  const CZ = -0.14;
  const H = 0.2;
  const WW = 0.11;
  const WL = 0.34;
  const WH = 0.185;
  // the centre range
  add(blk(W - 0.02, H, CD - 0.02, K.hospShade, 0, 0, CZ));
  for (const k of [0, 2]) {
    const s = sideOf(0, CZ, CD / 2, k);
    s.add(...skin(W - 2 * WW + 0.004, H, wrenHoles(W - 2 * WW, 11, { door: k === 0 }), K.hosp));
    g.add(s);
  }
  add(...cornice(W, CD, H, K.dress, { steps: 2, out: 0.006, h: 0.006 }));
  add(P(frustum(W, CD + 0.01, W - 0.06, 0.02, 0.06), K.slate, 0, H + 0.012, CZ));
  for (const x of [-0.26, -0.14, 0.14, 0.26]) {
    add(...dormer(0.022, 0.024, x, H + 0.014, CZ + CD / 2 - 0.004));
    add(...dormer(0.022, 0.024, x, H + 0.014, CZ - CD / 2 + 0.004, Math.PI));
  }
  for (const x of [-0.2, 0.2]) add(blk(0.024, 0.08, 0.04, K.hosp, x, H + 0.02, CZ), blk(0.03, 0.008, 0.046, K.dress, x, H + 0.1, CZ));
  // the portico: steps, four columns, the entablature and pediment, the lantern over it
  const PZ = CZ + CD / 2;
  add(blk(0.16, 0.008, 0.07, K.dressShade, 0, 0, PZ + 0.03), blk(0.15, 0.008, 0.06, K.dress, 0, 0.008, PZ + 0.03));
  for (const x of [-0.054, -0.018, 0.018, 0.054]) add(column(0.17, 0.009, K.dress, { x, y: 0.016, z: PZ + 0.042 }));
  add(box(0.15, 0.016, 0.06, K.dress, 0, 0.194, PZ + 0.03));
  add(P(pierced(0.156, 0.006, 0.06, [], [[0.078, 0.006], [0, 0.05], [-0.078, 0.006]]), K.dress, 0, 0.202, PZ));
  add(P(pierced(0.12, 0.004, 0.004, [], [[0.06, 0.004], [0, 0.032], [-0.06, 0.004]]), K.dressShade, 0, 0.208, PZ + 0.061, FLAT));
  add(blk(0.06, 0.05, 0.06, K.hosp, 0, H + 0.02, CZ));
  add(box(0.07, 0.008, 0.07, K.dress, 0, H + 0.074, CZ));
  const lant = [[0, 0], [0.026, 0], [0.026, 0.05], [0.03, 0.052], [0.03, 0.058], [0.022, 0.062], [0.016, 0.084], [0.007, 0.1], [0.004, 0.13], [0, 0.14]];
  add(P(turned(lant, 8), '#8c98ad', 0, H + 0.078, CZ));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    add(box(0.008, 0.032, 0.004, K.night, Math.sin(a) * 0.0262, H + 0.1, CZ + Math.cos(a) * 0.0262, { r: [0, a, 0], noCast: true }));
  }
  add(ball(0.006, gilt(), 0, H + 0.222, CZ, FLAT));
  // the two wings, forward round the court
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - WW / 2);
    const zc = CZ - CD / 2 + WL / 2;
    add(blk(WW - 0.02, WH, WL - 0.02, K.hospShade, x, 0, zc));
    for (const k of [1, 3]) {
      const s = sideOf(x, zc, WW / 2, k);
      s.add(...skin(WL, WH, wrenHoles(WL, 6), K.hosp));
      g.add(s);
    }
    const end = sideOf(x, zc, WL / 2, 0);
    end.add(...skin(WW, WH, wrenHoles(WW, 2), K.hosp));
    end.add(P(pierced(WW + 0.004, 0.006, 0.012, [], [[WW / 2 + 0.002, 0.006], [0, 0.04], [-WW / 2 - 0.002, 0.006]]), K.dress, 0, WH, -0.006));
    end.add(P(G.cyl(0.01, 0.01, 0.004, 10), K.dressShade, 0, WH + 0.018, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
    for (const ex of [-1, 1]) for (let q = 0; q < 6; q++) end.add(box(0.012, 0.012, 0.004, K.dress, ex * (WW / 2 - 0.006), 0.012 + q * 0.024, 0.002, FLAT));
    g.add(end);
    add(...cornice(WW, WL, WH, K.dress, { steps: 1, out: 0.006, h: 0.006, x, z: zc }));
    const r = P(ridgeRoof(WW + 0.006, WL + 0.006, 0.05, 0.03), K.slate, x, WH + 0.006, zc);
    add(r);
    for (const dz of [-0.1, 0, 0.1]) add(...dormer(0.02, 0.022, x - sx * (WW / 2 - 0.016), WH + 0.008, zc + dz, -sx * RIGHT));
    for (const dz of [-0.06, 0.06]) add(blk(0.02, 0.07, 0.036, K.hosp, x, WH + 0.02, zc + dz), blk(0.026, 0.006, 0.042, K.dress, x, WH + 0.09, zc + dz));
  }
  // the colonnade along the front of the centre range, either side of the portico
  for (const sx of [-1, 1]) {
    const x0 = sx * 0.1;
    const x1 = sx * (W / 2 - WW - 0.004);
    const len = Math.abs(x1 - x0);
    const cx = (x0 + x1) / 2;
    add(blk(len, 0.006, 0.05, K.dressShade, cx, 0, PZ + 0.025));
    const n = 7;
    for (let i = 0; i < n; i++) add(column(0.074, 0.006, K.dress, { x: mm(cx - len / 2 + 0.01 + (i * (len - 0.02)) / (n - 1)), y: 0.006, z: PZ + 0.044 }));
    add(box(len, 0.012, 0.054, K.dress, cx, 0.086, PZ + 0.025));
    add(box(len, 0.004, 0.05, K.slate, cx, 0.094, PZ + 0.025, FLAT));
    // pensioners at ease on the benches in the shade
    for (let i = 0; i < 2; i++) {
      const bx = mm(cx + (i - 0.5) * len * 0.5);
      add(blk(0.05, 0.012, 0.016, K.woodDark, bx, 0.006, PZ + 0.016, FLAT));
      add(...pensionerParts(bx + 0.012, PZ + 0.02, { k: 0.5, seed: i + (sx > 0 ? 2 : 0), stick: false }).map((m) => {
        m.position.y += 0.012;
        return m;
      }));
    }
  }
  // Figure Court: lawns, the gravel cross, Charles II in gilt on his plinth, pensioners about
  const courtZ = mm(CZ + CD / 2 + (WL - CD) / 2);
  const cw = W - 2 * WW - 0.02;
  const cd = WL - CD - 0.02;
  add(blk(cw, 0.004, cd, '#eadcbf', 0, 0, courtZ, FLAT));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(blk(cw / 2 - 0.03, 0.006, cd / 2 - 0.03, K.lawn, sx * cw / 4, 0, courtZ + sz * cd / 4, FLAT));
  add(blk(0.05, 0.012, 0.05, K.dressShade, 0, 0, courtZ), blk(0.03, 0.05, 0.03, K.dress, 0, 0.012, courtZ), blk(0.038, 0.008, 0.038, K.dressShade, 0, 0.062, courtZ));
  const king = group(0, 0.07, courtZ);
  king.add(P(G.cyl(0.012, 0.016, 0.05, 7), gilt(), 0, 0.025, 0), ball(0.011, gilt(), 0, 0.062, 0), P(G.cyl(0.013, 0.012, 0.008, 7), gilt(), 0, 0.074, 0, FLAT));
  king.add(beam([0.008, 0.04, 0], [0.03, 0.06, 0.012], 0.006, gilt(), FLAT), P(G.cone(0.016, 0.02, 6), gilt(), 0, 0.012, 0));
  add(king);
  for (const [x, dz, seed] of [[-0.16, -0.04, 0], [0.12, 0.05, 1], [0.2, -0.05, 2]]) add(...pensionerParts(x, courtZ + dz, { k: 0.55, seed }));
  return g;
}

/** A dormer: a little gabled window in a roof, facing +z turned by `rot`. */
function dormer(w, h, x, y, z, rot = 0) {
  const d = group(x, y, z);
  d.rotation.y = rot;
  d.add(blk(w, h * 0.7, w, K.dress, 0, 0, 0), box(w * 0.55, h * 0.45, 0.003, K.window, 0, h * 0.35, w / 2 + 0.001, FLAT));
  const r = P(ridgeRoof(w + 0.006, w + 0.004, h * 0.45), K.slateDark, 0, h * 0.7, 0);
  d.add(r);
  return [d];
}

/**
 * The Albert Bridge over the Thames, along its X: a road on low iron spans between pink-and-green
 * cast-iron towers, two pairs, each with its ribbed shaft, its crown and finial and the portal
 * that ties it to its twin across the road; from every tower a fan of straight stays down to the
 * deck and a chain sagging between them, the lattice parapets, lamps, and a string of little
 * lights along each chain. Stands on the river bed; its deck is at bank level.
 */
export function kxAlbertBridge({ length = 0.56 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = length;
  const ZW = 0.11;
  const TX = mm(L * 0.3);
  const TH = 0.3;
  const pink = K.pinkIron;
  const deep = K.pinkDeep;
  const green = K.greenIron;
  // deck, road and pavements, a pink fascia girder each side, lattice parapets
  add(box(L, 0.012, 0.2, K.stoneShade, 0, -0.004, 0));
  add(box(L, 0.003, 0.13, AVENUE_JS, 0, 0.0035, 0, FLAT));
  for (const s of [-1, 1]) add(box(L, 0.005, 0.03, '#f6ecd9', 0, 0.0045, s * 0.083, FLAT));
  for (const s of [-1, 1]) {
    add(box(L, 0.022, 0.008, deep, 0, -0.018, s * 0.103));
    add(box(L, 0.004, 0.006, green, 0, 0.034, s * 0.1, FLAT), box(L, 0.004, 0.006, green, 0, 0.006, s * 0.1, FLAT));
    const n = Math.round(L / 0.02);
    for (let i = 0; i < n; i++) {
      const x = mm(-L / 2 + (i + 0.5) * (L / n));
      add(beam([x - 0.01, 0.006, s * 0.1], [x + 0.01, 0.034, s * 0.1], 0.0025, green, FLAT), beam([x + 0.01, 0.006, s * 0.1], [x - 0.01, 0.034, s * 0.1], 0.0025, green, FLAT));
    }
  }
  // the piers: under each pair of towers, and the prop in the middle added later
  for (const x of [-TX, TX, 0]) {
    const w = x ? 0.05 : 0.03;
    add(box(w, 0.1, 0.2, x ? K.stone : '#c9c1d3', x, -0.06, 0));
    for (const s of [-1, 1]) add(P(G.cyl(w / 2, w / 2, 0.1, 6), x ? K.stone : '#c9c1d3', x, -0.06, s * 0.1));
    if (x) add(box(w + 0.008, 0.008, 0.21, K.stoneShade, x, -0.012, 0));
  }
  // the towers: shaft of four ribbed pink columns, a green band, a crown, the portal across
  const towers = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * TX;
      const z = sz * ZW;
      towers.push([x, z]);
      add(blk(0.034, 0.012, 0.034, green, x, 0, z));
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(P(G.cyl(0.006, 0.007, TH - 0.06, 6), pink, x + dx * 0.009, 0.012 + (TH - 0.06) / 2, z + dz * 0.009));
      add(blk(0.016, TH - 0.06, 0.016, deep, x, 0.012, z));
      for (const y of [0.07, 0.14, 0.2]) add(box(0.03, 0.008, 0.03, green, x, y, z));
      add(box(0.036, 0.01, 0.036, green, x, TH - 0.044, z));
      add(P(turned([[0, 0], [0.018, 0], [0.018, 0.012], [0.012, 0.016], [0.014, 0.03], [0.006, 0.05], [0.002, 0.07], [0, 0.072]], 8), pink, x, TH - 0.04, z));
      add(ball(0.006, gilt(), x, TH + 0.034, z, FLAT));
      add(P(G.sph(0.007, 6, 4), lamp(), x, TH - 0.02, z + sz * 0.02, FLAT));
    }
    // the portal: an arched pink girder across the road at the towers' heads
    const x = sx * TX;
    add(box(0.012, 0.016, ZW * 2, green, x, TH - 0.07, 0));
    add(P(G.tor(ZW - 0.008, 0.005, 4, 12, Math.PI), pink, x, TH - 0.115, 0, { r: [0, RIGHT, 0] }));
  }
  // the stays and the chains, each side of the road
  const anchor = L / 2 - 0.01;
  for (const sz of [-1, 1]) {
    const z = sz * ZW;
    for (const sx of [-1, 1]) {
      const tx = sx * TX;
      const top = [tx, TH - 0.06, z];
      for (let i = 1; i <= 4; i++) {
        add(beam(top, [tx - sx * i * (TX / 4.5), 0.03, z], 0.002, deep, FLAT));
        add(beam(top, [tx + sx * Math.min(i * ((anchor - TX) / 4), anchor - TX), 0.03, z], 0.002, deep, FLAT));
      }
    }
    // the chain: back span, the main span sagging between the towers, back span
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const x = -TX + (2 * TX * i) / 12;
      const u = x / TX;
      pts.push([mm(x), mm(0.06 + (TH - 0.12) * u * u), z]);
    }
    add(P(bar(pts, 0.003, { sides: 4 }), green, 0, 0, 0, FLAT));
    for (const sx of [-1, 1]) add(P(bar([[sx * TX, TH - 0.06, z], [sx * (TX + 0.06), 0.13, z], [sx * anchor, 0.04, z]], 0.003, { sides: 4 }), green, 0, 0, 0, FLAT));
    // its lights: a string of warm beads along the main span
    for (let i = 1; i < 12; i += 1) {
      const [x, y] = pts[i];
      add(P(G.sph(0.0035, 4, 3), lamp(), x, y - 0.006, z, FLAT));
    }
    // lamps on the parapet
    for (const x of [-0.24, 0, 0.24]) add(blk(0.003, 0.05, 0.003, green, x, 0.034, z - sz * 0.01, FLAT), P(G.sph(0.008, 6, 4), lamp(), x, 0.09, z - sz * 0.01, FLAT));
  }
  return g;
}

/**
 * The Great Pavilion of the Flower Show, along its X: a long white marquee with three peaks on
 * their poles and pennants, a scalloped valance in green and white, its front open on banks of
 * flowers, a fern arch over the way in, and visitors in sunhats going in and out.
 */
export function kxMarquee({ length = 0.46 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = length;
  const D = 0.22;
  const H = 0.1;
  const canvas = '#fbf8f2';
  const shade = '#e9e4da';
  // the walls: closed at the back and ends, open bays in front
  add(blk(L, H, 0.006, shade, 0, 0, -D / 2 + 0.003));
  for (const sx of [-1, 1]) add(blk(0.006, H, D, shade, sx * (L / 2 - 0.003), 0, 0));
  const bays = 5;
  for (let i = 0; i <= bays; i++) add(blk(0.006, H, 0.006, canvas, mm(-L / 2 + (i * L) / bays), 0, D / 2 - 0.003));
  add(blk(L - 0.02, 0.004, D - 0.02, '#7fd36a', 0, 0, 0, FLAT));
  // inside: banks of flowers, seen through the bays
  const tints = ['#ff6f9a', '#ffcb47', '#b594ff', '#e4483c', '#ff9a3c', '#ffffff', '#6fb6ff'];
  for (let i = 0; i < 9; i++) {
    const x = mm(-L / 2 + 0.03 + (i * (L - 0.06)) / 8);
    add(P(G.dome(0.03, 7, 3), tints[i % tints.length], x, 0.004, -0.04 + (i % 2) * 0.03, { s: [1, 0.9, 1] }));
    add(P(G.dome(0.022, 6, 3), tints[(i + 3) % tints.length], x + 0.02, 0.004, 0.03 + (i % 3) * 0.01));
  }
  // the roof: a long ridge with three peaks, the valance hanging all round
  const roof = P(ridgeRoof(D + 0.02, L + 0.02, 0.05, 0.02), canvas, 0, H, 0);
  roof.rotation.y = RIGHT;
  add(roof);
  for (const x of [-L / 3, 0, L / 3]) {
    add(P(G.cone(0.07, 0.09, 8), canvas, mm(x), H + 0.07, 0));
    add(blk(0.004, 0.04, 0.004, K.woodDark, mm(x), H + 0.1, 0, FLAT));
    add(box(0.03, 0.014, 0.002, x === 0 ? K.red : x < 0 ? K.blue : '#ffcb47', mm(x + 0.016), H + 0.13, 0, FLAT));
  }
  const n = Math.round(L / 0.02);
  for (const sz of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const x = mm(-L / 2 + (i + 0.5) * (L / n));
      add(P(G.cyl(0.01, 0.01, 0.004, 8, Math.PI), i % 2 ? K.greenIron : canvas, x, H - 0.004, sz * (D / 2 + 0.008), { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  // the way in: a fern arch, and people in sunhats
  add(P(G.tor(0.04, 0.008, 4, 10, Math.PI), K.leafDark, 0, 0, D / 2 + 0.01, FLAT));
  for (let i = 0; i < 5; i++) add(ball(0.009, ['#ff6f9a', '#ffffff', '#ffcb47'][i % 3], Math.cos((i / 4) * Math.PI) * 0.04, Math.sin((i / 4) * Math.PI) * 0.04, D / 2 + 0.016, FLAT, 5, 4));
  const hats = [['#ff8fb0', '#fff1d6', -0.14, 0.04], ['#6fb6ff', '#ffe08a', -0.11, 0.06], ['#b594ff', '#fff1d6', 0.12, 0.05], ['#ffcb47', '#ff6f9a', 0.16, 0.03]];
  hats.forEach(([body, hat, x, dz], i) => {
    const p = group(x, 0, D / 2 + dz, ...personParts(body, { head: SKIN[i % 3] }), P(G.cyl(0.03, 0.03, 0.005, 8), hat, 0, 0.152, 0, FLAT), P(G.cyl(0.016, 0.018, 0.016, 8), hat, 0, 0.16, 0, FLAT));
    p.scale.setScalar(0.62);
    add(p);
  });
  return g;
}

/**
 * A show garden, 0.26 by 0.2, each `kind` its own style behind a low rope:
 * 'japanese' raked gravel round a pool with a red bridge, a maple and a stone lantern;
 * 'cottage' a picket fence round a riot of flowers, a potting shed, a wheelbarrow and a hive;
 * 'modern' a long rill, slabs and cubes, a bronze sphere and spiky grasses;
 * 'south' terracotta pots, an olive tree, rows of lavender and a wall with a blue door.
 */
export function kxShowGarden({ kind = 'cottage', seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.26;
  const D = 0.2;
  const Q = rng(seed + 11);
  add(blk(W + 0.012, 0.008, D + 0.012, '#d8cbb0', 0, 0, 0));
  // the rope barrier at the front, on brass posts
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) add(blk(0.004, 0.03, 0.004, K.gold, mm(x), 0.008, D / 2 + 0.008, FLAT));
  add(P(bar([[-W / 2, 0.032, D / 2 + 0.008], [-W / 3, 0.026, D / 2 + 0.008], [-W / 6, 0.032, D / 2 + 0.008], [0, 0.026, D / 2 + 0.008], [W / 6, 0.032, D / 2 + 0.008], [W / 3, 0.026, D / 2 + 0.008], [W / 2, 0.032, D / 2 + 0.008]], 0.0018), '#8a2235', 0, 0, 0, FLAT));
  const top = 0.008;
  if (kind === 'japanese') {
    add(blk(W, 0.004, D, '#ece6da', 0, top, 0, FLAT));
    for (let i = 0; i < 6; i++) add(box(W - 0.02, 0.002, 0.002, '#d6cfc0', 0, top + 0.005, mm(-D / 2 + 0.02 + i * 0.012), FLAT));
    add(P(polySlab([[-0.02, -0.02], [0.08, -0.04], [0.11, 0.03], [0.04, 0.07], [-0.03, 0.04]], top, 0.005, true), '#3fb6e0', 0, 0.0, 0));
    for (const [x, z, r] of [[-0.08, -0.05, 0.016], [-0.1, 0.04, 0.012], [0.02, -0.07, 0.01]]) add(P(G.dod(r), '#a9a3b8', x, top + r * 0.5, z));
    // the red bridge over the pool
    add(P(G.tor(0.04, 0.004, 3, 10, Math.PI), '#e4483c', 0.045, top - 0.022, 0.015, { r: [0, -0.5, 0] }));
    add(box(0.07, 0.003, 0.018, '#c8364a', 0.045, top + 0.02, 0.015, { r: [0, -0.5, 0], noCast: true }));
    // a maple with its red crown, the stone lantern
    add(cyl(0.004, 0.006, 0.05, 5, K.woodDark, -0.06, top, 0.0));
    for (const [dx, dy, dz, r] of [[0, 0.06, 0, 0.03], [0.02, 0.07, 0.01, 0.022], [-0.02, 0.066, -0.01, 0.02]]) add(P(G.ico(r, 0), '#e8503c', -0.06 + dx, top + dy, dz));
    add(blk(0.012, 0.03, 0.012, '#c9c1d3', 0.1, top, -0.06), blk(0.024, 0.012, 0.024, '#c9c1d3', 0.1, top + 0.03, -0.06), P(G.cone(0.02, 0.014, 4), '#a9a3b8', 0.1, top + 0.05, -0.06, { r: [0, Math.PI / 4, 0] }));
    add(box(0.008, 0.006, 0.006, lamp(), 0.1, top + 0.036, -0.048, FLAT));
    for (const [x, z] of [[0.09, 0.07], [-0.1, -0.08]]) add(P(G.ico(0.016, 0), '#2a9a4c', x, top + 0.012, z, { s: [1, 0.7, 1] }));
  } else if (kind === 'cottage') {
    add(blk(W, 0.006, D, '#6cc45a', 0, top, 0, FLAT));
    add(strip0(0.03, D, '#e8d9b8', 0, top + 0.002));
    for (let i = 0; i < 8; i++) {
      const x = mm((i % 4 - 1.5) * 0.06 + (i % 4 < 2 ? -0.01 : 0.01));
      const z = mm(i < 4 ? -0.04 : 0.045);
      add(P(G.dome(mm(0.026 + (i % 3) * 0.004), 7, 3), i % 2 ? '#3f9a4a' : '#57b04f', x, top + 0.004, z, { s: [1, 0.8, 1] }));
    }
    const flowers = ['#ff6f9a', '#ffcb47', '#b594ff', '#ffffff', '#e4483c', '#ff9a3c', '#6fb6ff'];
    for (let i = 0; i < 26; i++) {
      const x = mm((Q() - 0.5) * (W - 0.03));
      if (Math.abs(x) < 0.022) continue;
      const z = mm((Q() - 0.5) * (D - 0.03));
      const h = mm(0.025 + Q() * 0.03);
      add(cyl(0.0025, 0.0025, h, 4, '#3f9a4a', x, top, z, FLAT));
      add(ball(mm(0.01 + Q() * 0.007), pick(Q, flowers), x, top + h, z, FLAT, 5, 4));
    }
    for (let i = 0; i < 4; i++) add(P(G.cone(0.006, 0.05, 5), ['#b594ff', '#ff6f9a', '#ffffff', '#ff6f9a'][i], -0.1 + i * 0.012, top + 0.03, -0.08, FLAT));
    // the picket fence round three sides
    for (const [len, x, z, rot] of [[W, 0, -D / 2, 0], [D, -W / 2, 0, RIGHT], [D, W / 2, 0, RIGHT]]) {
      const f = group(x, top, z);
      f.rotation.y = rot;
      const n = Math.round(len / 0.012);
      for (let i = 0; i <= n; i++) f.add(blk(0.004, 0.024, 0.002, K.white, mm(-len / 2 + (i * len) / n), 0, 0, FLAT));
      f.add(box(len, 0.003, 0.003, K.white, 0, 0.016, 0, FLAT));
      g.add(f);
    }
    // the potting shed, a wheelbarrow, a hive
    add(blk(0.05, 0.04, 0.04, '#8fc7b4', 0.09, top, -0.06), P(ridgeRoof(0.05, 0.046, 0.02), '#c8475f', 0.09, top + 0.04, -0.06), box(0.016, 0.028, 0.003, '#5b6f94', 0.09, top + 0.016, -0.039, FLAT));
    add(box(0.03, 0.012, 0.02, '#e4483c', -0.08, top + 0.012, 0.06), P(G.cyl(0.006, 0.006, 0.003, 8), K.iron, -0.064, top + 0.006, 0.06, { r: [RIGHT, 0, 0] }));
    for (const s of [-1, 1]) add(beam([-0.094, top + 0.014, 0.06 + s * 0.008], [-0.11, top + 0.004, 0.06 + s * 0.008], 0.002, K.woodDark, FLAT));
    add(cyl(0.012, 0.014, 0.01, 8, '#ffe08a', 0.1, top, 0.06), cyl(0.011, 0.013, 0.01, 8, '#f5c234', 0.1, top + 0.01, 0.06), P(G.cone(0.013, 0.01, 8), '#ffe08a', 0.1, top + 0.025, 0.06));
  } else if (kind === 'modern') {
    add(blk(W, 0.004, D, '#d9d3c8', 0, top, 0, FLAT));
    add(blk(0.2, 0.006, 0.02, '#3fb6e0', 0, top, 0.0));
    add(box(0.21, 0.004, 0.028, '#8f8a99', 0, top + 0.004, 0.0, FLAT));
    for (const [x, z, s] of [[-0.08, -0.06, 0.04], [-0.04, -0.06, 0.028], [0.07, 0.06, 0.036]]) add(blk(s, s, s, '#efebe3', x, top, z));
    add(ball(0.022, '#8a5a3c', 0.08, top + 0.022, -0.05), ball(0.023, '#b98a5c', 0.08, top + 0.022, -0.05, FLAT, 4, 3));
    for (let i = 0; i < 12; i++) {
      const x = mm(-0.11 + (i % 6) * 0.02 + (i > 5 ? 0.13 : 0));
      const z = mm(i > 5 ? -0.07 : 0.06);
      for (const a of [-0.3, 0, 0.3]) add(P(G.cone(0.004, 0.05, 3), i % 3 ? '#c9d96a' : '#e0c47a', x + a * 0.01, top + 0.025, z, { r: [a, 0, a], noCast: true }));
    }
  } else {
    add(blk(W, 0.004, D, '#ead7b0', 0, top, 0, FLAT));
    add(blk(W, 0.06, 0.02, '#f3e3c5', 0, top, -D / 2 + 0.01), box(0.03, 0.044, 0.003, '#2f6fd0', 0.06, top + 0.022, -D / 2 + 0.021, FLAT));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) add(P(G.ico(0.01, 0), '#9f86d9', mm(-0.1 + i * 0.022), top + 0.008, mm(0.0 + r * 0.03), { s: [1, 0.8, 1] }));
    add(cyl(0.005, 0.008, 0.05, 5, '#8a7a6a', -0.08, top, -0.05));
    for (const [dx, dy, dz] of [[0, 0.06, 0], [0.02, 0.055, 0.01], [-0.02, 0.058, -0.008]]) add(P(G.ico(0.022, 0), '#9cb38a', -0.08 + dx, top + dy, -0.05 + dz));
    for (const [x, z, r] of [[0.1, 0.07, 0.016], [0.07, 0.08, 0.012], [-0.11, 0.08, 0.014]]) {
      add(P(turned([[0, 0], [r * 0.7, 0], [r, r * 1.2], [r * 1.1, r * 1.6], [r * 0.9, r * 1.7]], 7), '#d9774a', x, top, z));
      add(P(G.ico(r * 0.8, 0), r > 0.014 ? '#e4483c' : '#2fa84a', x, top + r * 1.9, z));
    }
  }
  return g;
}

/** A flat band across a garden (a path), `w` wide and `d` long, along Z. */
function strip0(w, d, c, x, y) {
  return blk(w, 0.002, d, c, x, y, 0, FLAT);
}

/**
 * A houseboat moored off Cheyne Walk, by seed: a Dutch barge with a wheelhouse, pots and a bike
 * on the roof; a long green boat with roses painted on its side and a stove pipe smoking; a
 * converted orange lifeboat with a round window; a two-storey floating shed with washing out and
 * a cat on the roof. Nose toward +x; it rides the swell.
 */
export function kxHouseboat({ seed = 1 } = {}) {
  const g = group();
  const kind = seed % 4;
  const boat = live(group());
  const Q = rng(seed + 5);
  const hull = (len, w, c, deck) => {
    boat.add(box(len, 0.03, w, c, 0, -0.01, 0), P(G.cyl(w / 2, w / 2, 0.03, 3), c, len / 2, -0.01, 0, { r: [0, Math.PI, 0], s: [1.4, 1, 1] }));
    boat.add(box(len + 0.004, 0.006, w + 0.004, deck, 0, 0.008, 0, FLAT));
  };
  if (kind === 0) {
    hull(0.2, 0.06, '#26313f', '#8a2235');
    boat.add(blk(0.11, 0.035, 0.05, '#2f7d5b', -0.02, 0.011, 0), box(0.115, 0.006, 0.054, '#fff1d6', -0.02, 0.048, 0));
    for (let i = 0; i < 4; i++) boat.add(box(0.012, 0.014, 0.052, pane(), -0.06 + i * 0.026, 0.03, 0, FLAT));
    boat.add(blk(0.03, 0.03, 0.04, '#2f7d5b', -0.085, 0.05, 0), box(0.026, 0.012, 0.042, pane(), -0.085, 0.066, 0, FLAT));
    for (const x of [0.0, 0.03]) for (const c of ['#e4483c', '#ffcb47']) boat.add(cyl(0.006, 0.005, 0.01, 6, '#d9774a', x, 0.051, c === '#e4483c' ? 0.015 : -0.015), ball(0.007, c, x, 0.066, c === '#e4483c' ? 0.015 : -0.015, FLAT, 5, 4));
    for (const x of [-0.04, -0.015]) boat.add(P(G.tor(0.008, 0.0015, 3, 8), K.iron, x, 0.062, 0, FLAT));
    boat.add(box(0.03, 0.002, 0.002, '#2f6fd0', -0.028, 0.068, 0, FLAT));
  } else if (kind === 1) {
    hull(0.24, 0.045, '#2b7357', '#1d1a26');
    boat.add(blk(0.17, 0.032, 0.04, '#2f8f65', -0.01, 0.011, 0), box(0.175, 0.005, 0.044, '#8a2235', -0.01, 0.045, 0));
    for (let i = 0; i < 5; i++) boat.add(P(G.cyl(0.006, 0.006, 0.042, 8), pane(), -0.08 + i * 0.035, 0.028, 0, { r: [RIGHT, 0, 0], noCast: true }));
    for (const sz of [-1, 1]) for (const x of [-0.06, 0.04]) {
      boat.add(ball(0.006, '#ff6f9a', x, 0.0, sz * 0.024, FLAT, 5, 4), ball(0.005, '#ffcb47', x + 0.01, 0.002, sz * 0.024, FLAT, 5, 4), ball(0.004, '#2fa84a', x - 0.008, -0.002, sz * 0.024, FLAT, 4, 3));
    }
    boat.add(cyl(0.004, 0.004, 0.03, 6, K.iron, 0.04, 0.05, 0.01));
    boat.add(box(0.02, 0.008, 0.012, '#c9925e', -0.05, 0.052, 0, FLAT), box(0.02, 0.008, 0.012, '#c9925e', -0.03, 0.052, 0, FLAT));
  } else if (kind === 2) {
    hull(0.15, 0.06, '#ff8a3c', '#fff1d6');
    boat.add(blk(0.09, 0.04, 0.05, K.white, -0.01, 0.011, 0), P(G.cyl(0.025, 0.025, 0.09, 10, Math.PI), '#2f6fd0', -0.01, 0.051, 0, { r: [0, 0, RIGHT] }));
    for (const sz of [-1, 1]) boat.add(P(G.tor(0.009, 0.002, 3, 10), K.iron, 0.01, 0.03, sz * 0.026, FLAT), P(G.cyl(0.008, 0.008, 0.002, 8), pane(), 0.01, 0.03, sz * 0.026, { r: [RIGHT, 0, 0], noCast: true }));
    boat.add(P(G.tor(0.012, 0.004, 4, 10), K.red, 0.06, 0.024, 0, { r: [0, RIGHT, 0] }));
  } else {
    hull(0.16, 0.07, '#5b6f94', '#e8d9b8');
    boat.add(blk(0.12, 0.05, 0.06, '#ffe08a', -0.01, 0.011, 0), blk(0.07, 0.035, 0.05, '#ff9fb0', -0.02, 0.061, 0));
    boat.add(P(ridgeRoof(0.058, 0.078, 0.025), '#3f6f78', -0.02, 0.096, 0, { r: [0, RIGHT, 0] }));
    for (const x of [-0.04, 0.0, 0.03]) boat.add(box(0.016, 0.018, 0.062, pane(), x, 0.038, 0, FLAT));
    boat.add(box(0.014, 0.014, 0.052, pane(), -0.02, 0.08, 0, FLAT));
    boat.add(beam([0.03, 0.08, 0.02], [0.06, 0.05, 0.02], 0.0015, K.iron, FLAT));
    for (let i = 0; i < 3; i++) boat.add(box(0.008, 0.012, 0.002, ['#e4483c', '#6fb6ff', '#ffffff'][i], 0.037 + i * 0.009, 0.066 - i * 0.008, 0.02, FLAT));
    const cat = group(-0.03, 0.105, 0.01, ball(0.008, '#2b2733', 0, 0.006, 0), ball(0.006, '#2b2733', 0.008, 0.014, 0), P(G.cone(0.0025, 0.006, 3), '#2b2733', 0.006, 0.021, 0.003, FLAT), P(G.cone(0.0025, 0.006, 3), '#2b2733', 0.006, 0.021, -0.003, FLAT));
    boat.add(cat);
  }
  // a gangplank to the bank (toward -z), tubs on deck
  boat.add(box(0.016, 0.003, 0.06, K.wood, 0.01, 0.006, -0.05, { r: [-0.15, 0, 0], noCast: true }));
  g.add(boat);
  const ph = Q() * TAU;
  g.userData.tick = (env) => {
    boat.position.y = Math.sin(env.t * 1.2 + ph) * 0.003;
    boat.rotation.x = Math.sin(env.t * 0.9 + ph) * 0.03;
    boat.rotation.y = Math.sin(env.t * 0.3 + ph) * 0.03;
  };
  return g;
}
kxHouseboat.level = 'water';

// ---------------------------------------------------------------- F: the little scene

/** Where F's scene plays (panel coordinates): keep in step with tools/city/london_faces/kx.py. */
const F_GARDEN = { x: 0.26, z: 0.02 };
const F_TABLE = { x: 0.62, z: 0.27 };
const F_JUDGE = [[0.5, 0.14], [0.44, 0.06]];
const F_JUDGE2 = [[0.44, 0.06], [0.62, 0.2]];
const F_MEDAL = { x: 0.405, z: 0.06 };
const F_OLD = { x: 0.712, z: 0.44 };

/** A show judge: a navy suit, a bowler, a clipboard; nose toward +z. */
function judgeParts() {
  return [
    ...personParts('#2b3a5a', { head: SKIN[0] }),
    P(G.cyl(0.036, 0.036, 0.004, 9), '#1d1a26', 0, 0.152, 0, FLAT),
    P(G.dome(0.024, 8, 4), '#1d1a26', 0, 0.152, 0),
    box(0.03, 0.04, 0.004, K.white, -0.026, 0.07, 0.02, { r: [0, 0.6, 0] }),
    box(0.012, 0.004, 0.006, '#e4483c', 0, 0.11, 0.028, FLAT),
  ];
}

function beeParts() {
  return [
    ball(1, '#ffcb47', 0, 0, 0, FLAT, 6, 4),
    box(0.004, 0.011, 0.011, '#2b2733', 0, 0, 0, FLAT),
    box(0.008, 0.002, 0.01, '#eaf6ff', 0, 0.007, 0.006, { r: [0.5, 0, 0], noCast: true }),
    box(0.008, 0.002, 0.01, '#eaf6ff', 0, 0.007, -0.006, { r: [-0.5, 0, 0], noCast: true }),
  ].map((m, i) => {
    if (!i) m.scale.set(0.009, 0.006, 0.006);
    return m;
  });
}

/**
 * The Flower Show's little scene, stood at the face centre. When the face is finished a judge in
 * a bowler comes out of the Great Pavilion, bends and plants a gold medal at the cottage garden,
 * which glints; he goes on to the vegetable table and taps the prize marrow, which rolls off,
 * thumps down and trundles off toward the Embankment, where an old soldier in scarlet puts down
 * his stick and stops it dead. The judge claps; the pensioner salutes now and then; bees go on
 * drawing figures of eight over the medal garden.
 */
export function kxFlowerShowScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the vegetable table: cloth, legs, a pumpkin, a leek, the prize marrow
  const T = F_TABLE;
  add(blk(0.13, 0.006, 0.06, K.white, T.x, 0.044, T.z), box(0.132, 0.02, 0.062, K.white, T.x, 0.04, T.z, FLAT));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(blk(0.004, 0.044, 0.004, K.woodDark, T.x + sx * 0.058, 0, T.z + sz * 0.024, FLAT));
  add(P(G.sph(0.018, 8, 6), '#ff9a3c', T.x - 0.045, 0.066, T.z - 0.01, { s: [1, 0.75, 1] }), blk(0.004, 0.008, 0.004, '#5fae58', T.x - 0.045, 0.078, T.z - 0.01, FLAT));
  add(beam([T.x + 0.036, 0.052, T.z - 0.018], [T.x + 0.06, 0.054, T.z + 0.012], 0.008, '#f2f0d8', FLAT), beam([T.x + 0.06, 0.054, T.z + 0.012], [T.x + 0.075, 0.07, T.z + 0.02], 0.006, '#4fb06a', FLAT));
  const marrow = live(group(T.x, 0.05 + 0.022, T.z));
  const skinM = fuse('kxMarrow', () => {
    const parts = [ball(1, '#3f9a4a', 0, 0, 0, null, 10, 7)];
    parts[0].scale.set(0.05, 0.022, 0.022);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const m = ball(1, '#a8d880', 0, Math.sin(a) * 0.017, Math.cos(a) * 0.017, FLAT, 6, 4);
      m.scale.set(0.044, 0.006, 0.006);
      parts.push(m);
    }
    parts.push(box(0.012, 0.008, 0.008, '#6b8a3a', 0.052, 0, 0, FLAT));
    return parts;
  });
  marrow.add(skinM);
  add(marrow);
  // a winner's card for it, propped on the table
  add(box(0.02, 0.014, 0.002, '#fff1d6', T.x + 0.045, 0.058, T.z + 0.026, { r: [-0.3, 0, 0], noCast: true }));
  // the judge, his tapping arm, the medal he carries and plants
  const judge = live(group());
  const jb = fuse('kxJudge', judgeParts);
  judge.add(jb);
  const arm = live(group(0.024, 0.09, 0));
  arm.add(box(0.008, 0.044, 0.008, '#2b3a5a', 0, -0.02, 0, FLAT));
  judge.add(arm);
  judge.scale.setScalar(0.8);
  judge.rotation.order = 'YXZ';
  add(judge);
  const medal = live(group());
  medal.add(blk(0.003, 0.05, 0.003, K.woodDark, 0, 0, 0, FLAT), P(G.cyl(0.012, 0.012, 0.004, 10), gilt(), 0, 0.058, 0.002, { r: [RIGHT, 0, 0], noCast: true }));
  medal.add(box(0.008, 0.016, 0.002, '#e4483c', -0.005, 0.044, 0.002, { r: [0, 0, 0.3], noCast: true }), box(0.008, 0.016, 0.002, '#3a6fd4', 0.005, 0.044, 0.002, { r: [0, 0, -0.3], noCast: true }));
  add(medal);
  const glints = burst('kxGlint', ['#ffe9a8', '#ffcb47', '#fffaf0', '#ffe9a8', '#ffcb47', '#fffaf0'], 0.12);
  add(glints);
  // the pensioner by the Embankment, with a stick he can put down
  const old = group(F_OLD.x, 0, F_OLD.z, ...pensionerParts(0, 0, { k: 0.8, seed: 1, stick: false }));
  add(old);
  const stick = live(group(F_OLD.x - 0.022, 0.065, F_OLD.z));
  stick.add(P(G.cyl(0.0025, 0.0025, 0.07, 5), K.woodDark, 0, -0.035, 0), box(0.012, 0.004, 0.004, K.woodDark, 0.004, 0, 0, FLAT));
  add(stick);
  // the bees
  const bees = [0, 1, 2].map(() => {
    const b = ghost(fuse('kxBee', beeParts));
    add(b);
    return b;
  });
  span(g, [[0.2, 0.2, -0.1], [0.75, 0, 0.5]]);
  const spot = { x: 0, z: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // bees: a figure of eight over the medal garden, all the time
    bees.forEach((b, i) => {
      const a = t * 1.6 + i * 2.1;
      const x = F_GARDEN.x + Math.sin(a) * 0.08;
      const z = F_GARDEN.z + Math.sin(a * 2) * 0.035;
      b.position.set(x, 0.12 + Math.sin(t * 9 + i) * 0.006, z);
      b.rotation.y = Math.atan2(-(Math.cos(a * 2) * 0.07), Math.cos(a) * 0.08);
    });
    const on = s >= 0;
    judge.visible = on;
    medal.visible = on;
    // the judge: out, plant, on to the table, tap, clap
    if (on) {
      let lean = 0;
      if (s < 0.3) {
        along(F_JUDGE, 0, spot);
        judge.position.set(spot.x, 0, spot.z);
        judge.rotation.set(0, Math.atan2(F_JUDGE[1][0] - F_JUDGE[0][0], F_JUDGE[1][1] - F_JUDGE[0][1]), 0);
      } else if (s < 1.4) {
        runAlong(judge, F_JUDGE, (s - 0.3) * 0.11, 0.008, 0.1);
      } else if (s < 2.8) {
        along(F_JUDGE, 1, spot);
        judge.position.set(F_JUDGE[1][0], 0, F_JUDGE[1][1]);
        lean = hump(s, 1.6, 2.7) * 0.35;
        judge.rotation.set(lean, -RIGHT, 0);
      } else if (s < 4.3) {
        runAlong(judge, F_JUDGE2, (s - 2.8) * 0.16, 0.008, 0.1);
      } else {
        judge.position.set(F_JUDGE2[1][0], 0, F_JUDGE2[1][1]);
        judge.rotation.set(hump(s, 4.3, 4.7) * 0.2, 0, 0);
      }
      // the tap, then a clap when the marrow is safe
      arm.rotation.x = -hump(s, 4.2, 4.6) * 1.2 - (s > 6.2 && s < 7.4 ? 0.8 + Math.sin(t * 22) * 0.4 : 0);
      // the medal: in his hand, then planted
      if (s < 2.3) {
        medal.position.set(judge.position.x + 0.03 * Math.cos(judge.rotation.y), 0.03, judge.position.z - 0.03 * Math.sin(judge.rotation.y));
        medal.rotation.set(0, judge.rotation.y, 0);
      } else {
        const k = smooth((s - 2.3) / 0.25);
        medal.position.set(lerp(F_MEDAL.x - 0.004, F_MEDAL.x, k), lerp(0.03, 0, k), F_MEDAL.z);
        medal.rotation.set(0, 0, 0);
      }
    }
    burstPose(glints, on ? (s - 2.6) / 0.8 : 0, F_MEDAL.x, 0.06, F_MEDAL.z, { size: 0.05, height: 0.04 });
    // the marrow: on the table, rolls off the front, drops, trundles south and is stopped
    let mz = T.z;
    let my = 0.072;
    if (on && s > 4.5) {
      const u = s - 4.5;
      if (u < 0.5) {
        mz = T.z + smooth(u / 0.5) * 0.04;
      } else if (u < 0.75) {
        const k = (u - 0.5) / 0.25;
        mz = T.z + 0.04 + k * 0.025;
        my = 0.072 - k * k * 0.05;
      } else {
        const k = easeOut((u - 0.75) / 0.8);
        mz = T.z + 0.065 + k * 0.07;
        my = 0.022 + hump(u, 0.75, 0.95) * 0.008;
      }
    }
    marrow.position.set(T.x, my, mz);
    marrow.rotation.x = (mz - T.z) / 0.022;
    // the stick goes down just in time, and up again in a salute now and then
    const down = on ? smooth((s - 5.0) / 0.35) * (1 - smooth((s - 7.0) / 0.5)) : 0;
    const salute = on && s > 9 ? hump((s - 9) % 7, 0, 1.2) : 0;
    stick.rotation.z = -down * 0.8 + salute * 2.2;
  };
  return g;
}

// ================================================================ B: Notting Hill

const NH_PASTELS = ['#ffb3c7', '#9fe0d0', '#ffe08a', '#b8c8ff', '#c9f0a0', '#ffc59a', '#e3b8ff', '#a6e1ff', '#ff9fb0', '#fff0a0'];
const NH_DOORS = ['#2f6fd0', '#e4483c', '#2b2733', '#2fa36b', '#ffcb47', '#8f6fd0'];
const NH_FLOWERS = ['#ff6f9a', '#e4483c', '#ffcb47', '#ffffff', '#b594ff', '#ff9a3c'];

/**
 * One Notting Hill house, front toward +z, its footprint centred on the origin: an ice-cream
 * coloured front with white sashes in real openings, a ruled stucco ground floor, a cornice and
 * parapet, a chimney stack. `ground` 'porch' gives steps, a columned porch with a balcony on top
 * and area railings; 'shop' a shopfront with a fascia, a striped awning and its goods (`shop`:
 * 'antiques', 'records', 'cafe', 'fruit', 'books'); 'door' a plain front door, `door` its colour.
 */
function pastelHouse({ w = 0.13, h = 0.32, d = 0.17, color = '#ffb3c7', seed = 1, ground = 'porch', shop = 'antiques', door = null } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 7 + 3);
  const GF = 0.08;
  const storeys = h > 0.3 ? 3 : 2;
  const pitch = mm((h - GF - 0.03) / storeys);
  const cols = w > 0.13 ? 3 : 2;
  add(blk(w - 0.012, h, d - 0.012, tone(color, -0.06), 0, 0, 0));
  add(blk(w - 0.014, 0.008, d - 0.03, '#7c8aa6', 0, h, -0.006, FLAT));
  // the front: upper storeys in colour with their windows, the ground floor stucco below
  const holes = openings(w, cols, storeys, { y: GF + 0.012, pitch, wide: 0.022, tall: mm(pitch * 0.58), margin: 0.022 });
  const up = group(0, GF, d / 2);
  up.add(...skin(w, h - GF, holes.map(([x, y, a, b, k]) => [x, mm(y - GF), a, b, k]), color, { dark: '#4a5a86' }));
  g.add(up);
  // white sash bars, a sill under every window, the first-floor windows taller with their boxes
  for (const [x, y, a, b] of holes) {
    add(box(a + 0.006, 0.004, 0.008, K.white, x, y - 0.002, d / 2 + 0.003, FLAT));
    add(box(a, 0.0025, 0.003, K.white, x, y + b * 0.5, d / 2 - 0.004, FLAT));
    if (y < GF + 0.02 && ground !== 'shop') {
      add(box(a + 0.006, 0.008, 0.012, '#5b4a3a', x, y - 0.004, d / 2 + 0.008));
      add(ball(0.009, pick(Q, NH_FLOWERS), x, y + 0.005, d / 2 + 0.009, FLAT, 5, 3));
    }
  }
  add(box(w, 0.006, 0.01, K.white, 0, GF, d / 2 + 0.002));
  // the back: plainer windows, one sash each
  for (const [x, y, a, b] of holes) add(box(a, b, 0.004, '#4a5a86', x, y + b / 2, -d / 2 + 0.005, FLAT));
  // cornice and parapet, the chimney stack on the party wall with its pots
  add(box(w + 0.004, 0.008, 0.016, K.white, 0, h - 0.016, d / 2 + 0.004));
  add(blk(w, 0.02, 0.008, color, 0, h, d / 2 - 0.004), box(w + 0.004, 0.004, 0.012, K.white, 0, h + 0.022, d / 2 - 0.004));
  add(blk(0.026, 0.05, 0.05, tone(color, -0.12), -w / 2 + 0.006, h, -0.02), blk(0.03, 0.006, 0.054, K.white, -w / 2 + 0.006, h + 0.05, -0.02));
  for (let i = 0; i < 3; i++) add(cyl(0.004, 0.005, 0.016, 5, '#d9774a', -w / 2 + 0.006, h + 0.056, -0.036 + i * 0.016, FLAT));
  // the ground floor
  const gf = group(0, 0, d / 2);
  if (ground === 'shop') {
    const fascia = pick(Q, ['#2f7d5b', '#2b2733', '#8a2235', '#1f3f7a', '#d98a2b']);
    gf.add(blk(w, GF, 0.006, fascia, 0, 0, 0.003));
    gf.add(box(w - 0.02, 0.046, 0.004, pane(), 0, 0.03, 0.008, FLAT));
    gf.add(box(w - 0.016, 0.004, 0.006, K.white, 0, 0.006, 0.008, FLAT));
    gf.add(box(w, 0.014, 0.012, fascia, 0, GF - 0.01, 0.008));
    // a striped awning
    const stripes = 6;
    const awn = pick(Q, [['#e4483c', K.white], ['#2f7d5b', K.white], ['#2f6fd0', '#ffe08a'], ['#ff8fb0', K.white]]);
    for (let i = 0; i < stripes; i++) {
      gf.add(box(mm(w / stripes), 0.004, 0.05, awn[i % 2], mm(-w / 2 + (i + 0.5) * (w / stripes)), GF - 0.022, 0.035, { r: [0.45, 0, 0], noCast: true }));
    }
    // what it sells, out on the pavement
    if (shop === 'antiques') {
      gf.add(box(0.03, 0.036, 0.004, gilt(), -0.03, 0.024, 0.03, { r: [-0.2, 0, 0] }), box(0.022, 0.026, 0.002, '#4fa3c7', -0.03, 0.024, 0.032, { r: [-0.2, 0, 0], noCast: true }));
      gf.add(P(G.cone(0.012, 0.03, 8), gilt(), 0.03, 0.034, 0.03, { r: [-1.2, 0, 0] }), blk(0.018, 0.016, 0.018, K.woodDark, 0.03, 0, 0.03));
      gf.add(ball(0.012, '#4fa3c7', 0.0, 0.024, 0.04), blk(0.003, 0.012, 0.003, gilt(), 0, 0, 0.04, FLAT));
    } else if (shop === 'records') {
      for (const x of [-0.03, 0.03]) {
        gf.add(blk(0.034, 0.02, 0.026, K.wood, x, 0, 0.03));
        for (let i = 0; i < 4; i++) gf.add(box(0.03, 0.026, 0.002, pick(Q, ['#2b2733', '#e4483c', '#ffcb47', '#2f6fd0', '#ff8fb0']), x, 0.03, 0.022 + i * 0.006, { r: [-0.3, 0, 0], noCast: true }));
      }
    } else if (shop === 'cafe') {
      for (const x of [-0.03, 0.03]) gf.add(cyl(0.012, 0.012, 0.003, 8, K.white, x, 0.03, 0.04), blk(0.003, 0.03, 0.003, K.iron, x, 0, 0.04, FLAT));
      const sip = group(0.0, 0, 0.05, ...personParts(pick(Q, ['#ffcb47', '#2fb8a8', '#ff6f9a']), { head: SKIN[seed % 3] }));
      sip.scale.setScalar(0.55);
      gf.add(sip);
    } else if (shop === 'fruit') {
      gf.add(blk(0.09, 0.024, 0.03, K.wood, 0, 0, 0.03));
      for (let i = 0; i < 9; i++) gf.add(ball(0.007, ['#e4483c', '#ff9a3c', '#ffcb47', '#7ed65a', '#8f6fd0'][i % 5], -0.036 + i * 0.009, 0.03, 0.03 + (i % 2) * 0.006, FLAT, 5, 4));
    } else {
      gf.add(blk(0.07, 0.02, 0.026, K.wood, 0, 0, 0.03));
      for (let i = 0; i < 7; i++) gf.add(box(0.008, 0.004 + (i % 3) * 0.002, 0.02, pick(Q, ['#2f6fd0', '#e4483c', '#2fa36b', '#ffcb47', '#8a2235']), -0.03 + i * 0.01, 0.024, 0.03, FLAT));
    }
  } else {
    gf.add(blk(w, GF, 0.006, '#fffaf0', 0, 0, 0.003));
    for (let i = 1; i < 5; i++) gf.add(box(w, 0.002, 0.008, '#e9e1d2', 0, i * 0.016, 0.003, FLAT));
    const dx = mm(-w / 2 + 0.03);
    gf.add(box(0.024, 0.046, 0.004, door || pick(Q, NH_DOORS), dx, 0.035, 0.007));
    gf.add(P(G.cyl(0.012, 0.012, 0.004, 8, Math.PI), pane(), dx, 0.058, 0.007, { r: [RIGHT, 0, 0], noCast: true }));
    gf.add(box(0.004, 0.004, 0.004, gilt(), dx + 0.007, 0.034, 0.01, FLAT));
    gf.add(box(0.034, 0.032, 0.004, '#4a5a86', mm(w / 2 - 0.03), 0.03, 0.007), box(0.036, 0.003, 0.003, K.white, mm(w / 2 - 0.03), 0.03, 0.01, FLAT));
    // the steps up to it, and the porch on two columns with a balcony on top
    for (let i = 0; i < 3; i++) gf.add(blk(0.032, 0.006 * (i + 1), 0.012, '#f1ece2', dx, 0, mm(0.042 - i * 0.012)));
    if (ground === 'porch') {
      for (const sx of [-1, 1]) gf.add(column(0.06, 0.004, K.white, { x: dx + sx * 0.018, y: 0.018, z: 0.034 }));
      gf.add(box(0.044, 0.008, 0.036, K.white, dx, 0.082, 0.02));
      gf.add(...railing(0.044, 0.016, K.iron, { x: dx, y: 0.086, z: 0.037, pitch: 0.022 }));
      // area railings beside the steps, a bin and a bike by some
      gf.add(...railing(mm(w / 2 - 0.004), 0.024, K.iron, { x: mm(w / 4 + 0.012), z: 0.05, pitch: 0.026 }));
    }
  }
  g.add(gf);
  return g;
}

/** A lightened or darkened colour. */
function tone(hex, lightness) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, lightness);
  return `#${c.getHexString()}`;
}

/**
 * A crescent of Notting Hill houses in ice-cream colours on an arc of radius `R` about a point
 * `R` behind the origin (their communal garden is behind them, inside the curve): no two alike
 * in colour, height or door; porches, balconies, window boxes; a cat on one of the balconies,
 * a bike against the railings, washing on a back line, a girl at a window watering her flowers.
 */
export function kxCrescent({ n = 7, R = 0.55, arc = 2.2, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed + 31);
  const colours = [...NH_PASTELS].sort(() => Q() - 0.5);
  const D = 0.17;
  const step = arc / (n - 1);
  // the fronts are on the inside of the curve, so a house is as wide as its front can be
  const w = mm(2 * (R - D / 2) * Math.sin(step / 2) + 0.004);
  const hs = [];
  const catAt = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * arc;
    const h = mm(0.29 + Q() * 0.08);
    hs.push(h);
    const house = pastelHouse({ w, h, d: D, color: colours[i % colours.length], seed: seed * 10 + i, ground: 'porch' });
    const holder = group(Math.sin(a) * R, 0, R - Math.cos(a) * R);
    holder.rotation.y = -a;
    holder.add(house);
    g.add(holder);
    if (i === catAt) {
      // a cat on this one's balcony, a bike at its railings
      const dx = -w / 2 + 0.03;
      const mid = group(dx + 0.04, 0, 0);
      mid.add(...[ball(0.012, '#2b2733', -0.04, 0.098, 0.11), ball(0.009, '#2b2733', -0.034, 0.113, 0.115), P(G.cone(0.003, 0.008, 3), '#2b2733', -0.03, 0.124, 0.115, FLAT), P(G.cone(0.003, 0.008, 3), '#2b2733', -0.038, 0.124, 0.115, FLAT), box(0.02, 0.003, 0.003, '#2b2733', -0.054, 0.094, 0.11, { r: [0, 0, 0.4], noCast: true })]);
      for (const wx of [0.03, 0.054]) mid.add(P(G.tor(0.01, 0.0018, 3, 10), K.iron, wx, 0.011, 0.15, FLAT));
      mid.add(box(0.026, 0.003, 0.003, '#e4483c', 0.042, 0.02, 0.15, FLAT), box(0.003, 0.012, 0.003, '#e4483c', 0.036, 0.024, 0.15, FLAT));
      holder.add(mid);
    }
  }
  // the wedges between the backs, closed by the back additions with their own little roofs
  for (let i = 0; i < n - 1; i++) {
    const a = (i + 0.5) / (n - 1) * arc - arc / 2;
    const rr = R + 0.03;
    const top = Math.min(hs[i], hs[i + 1]) - 0.06;
    const fill = group(Math.sin(a) * rr, 0, R - Math.cos(a) * rr);
    fill.rotation.y = -a;
    fill.add(blk(0.07, top, 0.11, '#efe6d6', 0, 0, 0), blk(0.076, 0.006, 0.114, '#6f7f95', 0, top, 0));
    g.add(fill);
  }
  return g;
}

/**
 * A row on Portobello Road along its X, fronts to +z: pastel houses with shops below (antiques,
 * records, a cafe, fruit, books), and in the middle a house with a bright blue front door.
 */
export function kxPortobelloRow({ length = 0.9, n = 6, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed + 41);
  const w = mm(length / n);
  const shops = ['antiques', 'records', 'cafe', 'fruit', 'books', 'antiques', 'records'];
  const colours = [...NH_PASTELS].sort(() => Q() - 0.5);
  const blue = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const x = mm(-length / 2 + (i + 0.5) * w);
    const isBlue = i === blue;
    const house = pastelHouse({
      w: mm(w + 0.002), h: mm(0.28 + Q() * 0.08), color: isBlue ? '#fffaf0' : colours[i % colours.length], seed: seed * 13 + i,
      ground: isBlue ? 'door' : 'shop', shop: shops[(i + seed) % shops.length], door: isBlue ? '#1f5fd6' : null,
    });
    house.position.x = x;
    g.add(house);
  }
  return g;
}

/**
 * The Electric, one of the oldest cinemas in the country: a cream Edwardian front with terracotta
 * bands, a great arched window under a scrolled gable, a little green dome with a gilt finial; a
 * red canopy with a border of bulbs over the doors, a lit poster case each side (a heart, a
 * star), and a queue with popcorn.
 */
export function kxElectric() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.3;
  const H = 0.27;
  const D = 0.2;
  const cream = '#f8ecd2';
  const terra = '#d9774a';
  add(blk(W - 0.012, H, D - 0.012, '#e9dcc0', 0, 0, 0));
  const crown = [[W / 2, H], [0.08, H], [0.075, H + 0.03], [0.05, H + 0.05], [0.02, H + 0.075], [0, H + 0.08], [-0.02, H + 0.075], [-0.05, H + 0.05], [-0.075, H + 0.03], [-0.08, H]];
  const holes = [[0, 0.11, 0.09, 0.08, 1], [-0.11, 0.11, 0.03, 0.06, 1], [0.11, 0.11, 0.03, 0.06, 1], [-0.11, 0.2, 0.03, 0.03, 0], [0.11, 0.2, 0.03, 0.03, 0], [0, H + 0.02, 0.03, 0, 2]];
  const front = group(0, 0, D / 2);
  front.add(P(pierced(W, H, 0.012, holes, crown), cream, 0, 0, -0.012), box(W - 0.01, H - 0.01, 0.004, '#4a5a86', 0, H / 2, -0.015, FLAT));
  front.add(P(pierced(0.15, 0.003, 0.008, [], [[0.075, 0.003], [0, 0.07], [-0.075, 0.003]]), cream, 0, H - 0.004, -0.016));
  // glazing bars in the great window, terracotta bands, pilasters with balls on top
  for (const x of [-0.022, 0, 0.022]) front.add(box(0.003, 0.11, 0.003, K.white, x, 0.165, -0.004, FLAT));
  front.add(box(0.09, 0.003, 0.003, K.white, 0, 0.15, -0.004, FLAT));
  for (const y of [0.1, H - 0.01]) front.add(box(W + 0.006, 0.01, 0.01, terra, 0, y, 0.002));
  for (const sx of [-1, 1]) {
    front.add(blk(0.024, H + 0.02, 0.014, cream, sx * (W / 2 - 0.012), 0, 0.004));
    front.add(blk(0.03, 0.01, 0.02, terra, sx * (W / 2 - 0.012), H + 0.02, 0.004), ball(0.012, cream, sx * (W / 2 - 0.012), H + 0.042, 0.004));
    front.add(blk(0.016, H - 0.02, 0.01, cream, sx * 0.06, 0.1, 0.002));
  }
  g.add(front);
  // the back and sides: the projection box on the roof with its vent, exit doors, high windows
  add(blk(0.1, 0.05, 0.05, '#e9dcc0', 0, H, -D / 2 + 0.04), box(0.104, 0.006, 0.054, terra, 0, H + 0.05, -D / 2 + 0.04), cyl(0.008, 0.008, 0.03, 6, '#9a9aa6', 0.03, H + 0.05, -D / 2 + 0.03, FLAT));
  for (const x of [-0.08, 0.08]) add(box(0.034, 0.05, 0.004, '#2f7d5b', x, 0.025, -D / 2 + 0.005), box(0.04, 0.006, 0.012, terra, x, 0.054, -D / 2 + 0.004, FLAT));
  for (const x of [-0.1, -0.034, 0.034, 0.1]) add(box(0.03, 0.05, 0.004, '#4a5a86', x, 0.18, -D / 2 + 0.005, FLAT), box(0.034, 0.004, 0.006, cream, x, 0.154, -D / 2 + 0.004, FLAT));
  for (const sx of [-1, 1]) for (const z of [-0.05, 0.02]) add(box(0.004, 0.07, 0.03, '#4a5a86', sx * (W / 2 - 0.005), 0.17, z, FLAT), box(0.006, 0.004, 0.034, cream, sx * (W / 2 - 0.004), 0.134, z, FLAT));
  for (const sx of [-1, 1]) add(box(0.006, 0.01, D - 0.03, terra, sx * (W / 2 - 0.004), 0.1, -0.01, FLAT));
  // the dome behind the gable
  add(blk(0.07, 0.03, 0.07, cream, 0, H, -0.02), P(G.cyl(0.03, 0.03, 0.03, 10), '#3f9a73', 0, H + 0.045, -0.02), P(G.dome(0.032, 10, 5), '#2b7357', 0, H + 0.06, -0.02));
  add(blk(0.003, 0.03, 0.003, gilt(), 0, H + 0.09, -0.02, FLAT), ball(0.007, gilt(), 0, H + 0.124, -0.02, FLAT));
  // the doors, the canopy and its bulbs, the poster cases
  add(box(0.15, 0.07, 0.004, pane(), 0, 0.036, D / 2 + 0.002, FLAT));
  for (const x of [-0.05, 0, 0.05]) add(box(0.004, 0.07, 0.006, '#8a2235', x, 0.036, D / 2 + 0.003, FLAT));
  add(box(0.2, 0.014, 0.07, '#c8263a', 0, 0.086, D / 2 + 0.035), box(0.204, 0.004, 0.074, gilt(), 0, 0.095, D / 2 + 0.035, FLAT));
  for (let i = 0; i < 11; i++) add(ball(0.004, lamp(), mm(-0.1 + i * 0.02), 0.078, D / 2 + 0.071, FLAT, 4, 3));
  for (const sx of [-1, 1]) add(...[ball(0.004, lamp(), sx * 0.1, 0.078, D / 2 + 0.05, FLAT, 4, 3), ball(0.004, lamp(), sx * 0.1, 0.078, D / 2 + 0.025, FLAT, 4, 3)]);
  for (const [sx, bg] of [[-1, '#ff8fb0'], [1, '#6fb6ff']]) {
    add(box(0.044, 0.06, 0.008, gilt(), sx * 0.12, 0.045, D / 2 + 0.004), box(0.036, 0.052, 0.004, glow(bg, bg, 0.25), sx * 0.12, 0.045, D / 2 + 0.009, FLAT));
    if (sx < 0) add(P(heartGeo(), '#e4483c', sx * 0.12, 0.046, D / 2 + 0.012, { s: [0.026, 0.026, 0.01], noCast: true }));
    else add(P(G.cyl(0.014, 0.014, 0.004, 5), '#ffcb47', sx * 0.12, 0.046, D / 2 + 0.012, { r: [RIGHT, 0, 0], noCast: true }));
  }
  // the queue, with popcorn
  const queue = [['#e4483c', 0.13, 0.1], ['#2fb8a8', 0.16, 0.13], ['#ffcb47', 0.12, 0.16], ['#8f6fd0', 0.15, 0.19]];
  queue.forEach(([c, x, dz], i) => {
    const p = group(x, 0, D / 2 + dz, ...personParts(c, { head: SKIN[i % 3] }));
    p.scale.setScalar(0.62);
    add(p);
    add(cyl(0.006, 0.005, 0.01, 6, K.white, x + 0.014, 0.05, D / 2 + dz + 0.006, FLAT), ball(0.006, '#fff1c2', x + 0.014, 0.058, D / 2 + dz + 0.006, FLAT, 5, 3));
  });
  return g;
}

/**
 * A Portobello market stall, 0.14 by 0.08, front +z, by `kind`: 'fruit' (crates in pyramids),
 * 'antiques' (a gramophone with its horn, a globe, frames, candlesticks), 'records' (crates and
 * a turntable that spins), 'flowers' (buckets of every colour), 'vintage' (a rail of coats and a
 * stand of hats). A striped awning on four poles, the trader behind, now and then a customer.
 */
export function kxMarketStall({ kind = 'fruit', seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 61);
  const W = 0.14;
  const D = 0.08;
  const T = 0.045;
  add(blk(W, 0.006, D, K.wood, 0, T - 0.006, 0), box(W + 0.002, 0.026, D + 0.002, pick(Q, ['#2f7d5b', '#8a2235', '#1f3f7a', '#fff1d6']), 0, T - 0.016, 0, FLAT));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(blk(0.004, 0.12, 0.004, K.woodDark, sx * (W / 2 - 0.002), 0, sz * (D / 2 - 0.002), FLAT));
  const awn = pick(Q, [['#e4483c', K.white], ['#2fa36b', K.white], ['#2f6fd0', K.white], ['#ffcb47', '#e4483c'], ['#ff8fb0', K.white]]);
  for (let i = 0; i < 7; i++) add(box(mm(W / 7), 0.004, D + 0.02, awn[i % 2], mm(-W / 2 + (i + 0.5) * (W / 7)), 0.124, 0.004, { r: [0.12, 0, 0], noCast: true }));
  const trader = group(0, 0, -D / 2 - 0.02, ...personParts(pick(Q, ['#3a6fd4', '#2fb85a', '#e4483c', '#8f6fd0']), { head: SKIN[seed % 3], hat: pick(Q, [null, '#2b2733', '#ffcb47']) }));
  trader.scale.setScalar(0.62);
  add(trader);
  if (kind === 'fruit') {
    const fr = ['#e4483c', '#ff9a3c', '#ffcb47', '#7ed65a', '#8f6fd0', '#ff6f9a'];
    for (let c = 0; c < 4; c++) {
      const cx = mm(-0.05 + c * 0.033);
      add(blk(0.03, 0.01, 0.05, '#c9925e', cx, T, 0));
      const tint = fr[(c + seed) % fr.length];
      for (let i = 0; i < 6; i++) add(ball(0.0075, tint, cx + ((i % 2) - 0.5) * 0.014, T + 0.016, -0.016 + Math.floor(i / 2) * 0.016, FLAT, 5, 4));
      add(ball(0.0075, tint, cx, T + 0.028, 0, FLAT, 5, 4));
    }
    add(blk(0.024, 0.012, 0.016, K.white, 0.05, T, 0.032, FLAT));
  } else if (kind === 'antiques') {
    add(blk(0.024, 0.012, 0.024, K.woodDark, -0.04, T, 0), P(G.cone(0.016, 0.04, 8), gilt(), -0.04, T + 0.04, 0.012, { r: [-1.0, 0, 0] }));
    add(ball(0.014, '#4fa3c7', 0.0, T + 0.024, 0), P(G.tor(0.016, 0.0018, 3, 12), gilt(), 0, T + 0.024, 0, { r: [0, RIGHT, 0], noCast: true }), blk(0.004, 0.01, 0.004, gilt(), 0, T, 0, FLAT));
    add(box(0.03, 0.036, 0.004, gilt(), 0.042, T + 0.02, -0.02, { r: [-0.25, 0, 0] }), box(0.022, 0.028, 0.002, '#e8a36a', 0.042, T + 0.02, -0.017, { r: [-0.25, 0, 0], noCast: true }));
    for (const x of [0.028, 0.05]) add(cyl(0.002, 0.004, 0.026, 5, K.gold, x, T, 0.022, FLAT), ball(0.003, lamp(), x, T + 0.03, 0.022, FLAT, 4, 3));
    add(P(turned([[0, 0], [0.008, 0], [0.012, 0.014], [0.008, 0.024], [0.004, 0.026]], 8), '#e9e4f0', -0.012, T, 0.024));
  } else if (kind === 'records') {
    for (const x of [-0.04, 0.0]) {
      add(blk(0.034, 0.02, 0.05, K.wood, x, T, 0));
      for (let i = 0; i < 5; i++) add(box(0.03, 0.028, 0.0025, pick(Q, ['#2b2733', '#e4483c', '#ffcb47', '#2f6fd0', '#ff8fb0', '#2fa36b']), x, T + 0.03, -0.018 + i * 0.009, { r: [-0.35, 0, 0], noCast: true }));
    }
    add(blk(0.034, 0.012, 0.03, '#2b2733', 0.045, T, 0));
    const disc = live(group(0.045, T + 0.013, 0));
    disc.add(P(G.cyl(0.012, 0.012, 0.002, 12), '#1d1a26', 0, 0, 0, FLAT), P(G.cyl(0.004, 0.004, 0.0025, 8), '#e4483c', 0, 0, 0, FLAT), box(0.004, 0.003, 0.003, K.white, 0.008, 0.002, 0, FLAT));
    add(disc);
    g.userData.tick = (env) => {
      disc.rotation.y = -env.t * 3.5;
    };
  } else if (kind === 'flowers') {
    for (let i = 0; i < 6; i++) {
      const x = mm(-0.055 + i * 0.022);
      add(cyl(0.008, 0.006, 0.018, 7, '#8f9bb0', x, T, (i % 2) * 0.014 - 0.007));
      const c = NH_FLOWERS[(i + seed) % NH_FLOWERS.length];
      for (let k = 0; k < 3; k++) add(ball(0.0065, c, x + (k - 1) * 0.005, T + 0.022 + (k % 2) * 0.004, (i % 2) * 0.014 - 0.007, FLAT, 5, 3));
    }
  } else {
    add(blk(0.004, 0.08, 0.004, K.iron, -0.05, T, 0, FLAT), blk(0.004, 0.08, 0.004, K.iron, 0.03, T, 0, FLAT), box(0.084, 0.003, 0.003, K.iron, -0.01, T + 0.08, 0, FLAT));
    for (let i = 0; i < 5; i++) add(box(0.012, 0.05, 0.03, pick(Q, ['#e4483c', '#ffcb47', '#2f6fd0', '#8a2235', '#2fa36b', '#ff8fb0']), mm(-0.042 + i * 0.016), T + 0.052, 0, { r: [0, 0, (i - 2) * 0.05] }));
    add(blk(0.003, 0.05, 0.003, K.woodDark, 0.055, T, 0.01, FLAT));
    for (const [c, y] of [['#2b2733', 0.05], ['#e4483c', 0.036]]) add(P(G.cyl(0.012, 0.012, 0.002, 8), c, 0.055, T + y, 0.01, FLAT), cyl(0.006, 0.007, 0.01, 7, c, 0.055, T + y, 0.01, FLAT));
  }
  if (Q() > 0.4) {
    const buyer = group(mm((Q() - 0.5) * 0.06), 0, D / 2 + 0.03, ...personParts(pick(Q, ['#ff6f9a', '#ffcb47', '#2fb8a8', '#b594ff', '#ff9a3c']), { head: SKIN[(seed + 1) % 3] }));
    buyer.scale.setScalar(0.62);
    add(buyer);
  }
  return g;
}

// ---------------------------------------------------------------- B: the carnival

/** The parade's way (panel coordinates): in along the cross street, round the corner, down Portobello Road. */
const B_ROUTE = [[-1.15, -0.1], [0.22, -0.1], [0.36, -0.04], [0.42, 0.08], [0.42, 1.1]];
const B_STOP = 1.92;
const B_SPEED = 0.3;
const B_SOUND = { x: 0.75, z: -0.05 };
const B_CAT = { x: 0.684, z: 0.651 };

/** A carnival dancer in a huge feathered costume: a fan of plumes behind, a headdress, wings at the arms. */
function dancerParts(tint, tint2, seed) {
  const p = [...personParts(tint, { head: SKIN[seed % 3] })];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = ((i / (n - 1)) - 0.5) * 2.6;
    const c = i % 2 ? tint : tint2;
    p.push(P(G.cone(0.016, 0.13, 4), c, Math.sin(a) * 0.07, 0.09 + Math.cos(a) * 0.07, -0.03, { r: [0, 0, -a], noCast: true }));
    p.push(ball(0.007, K.white, Math.sin(a) * 0.135, 0.09 + Math.cos(a) * 0.135, -0.03, FLAT, 4, 3));
  }
  for (let i = 0; i < 5; i++) {
    const a = ((i / 4) - 0.5) * 1.6;
    p.push(P(G.cone(0.006, 0.05, 4), i % 2 ? tint2 : '#ffcb47', Math.sin(a) * 0.02, 0.17 + Math.cos(a) * 0.02, 0, { r: [0, 0, -a], noCast: true }));
  }
  for (const s of [-1, 1]) p.push(box(0.05, 0.004, 0.024, tint2, s * 0.044, 0.1, 0, { r: [0, 0, s * 0.5], noCast: true }));
  p.push(box(0.05, 0.012, 0.05, '#ffcb47', 0, 0.06, 0, FLAT));
  return p;
}

/** The steel-band float: a lorry with a decorated trailer, nose toward +x, about 0.34 long. */
function floatParts() {
  const p = [];
  // the lorry
  p.push(box(0.07, 0.06, 0.1, '#ffcb47', 0.14, 0.05, 0), box(0.02, 0.026, 0.09, pane(), 0.172, 0.06, 0, FLAT), box(0.072, 0.008, 0.102, '#2fa36b', 0.14, 0.082, 0));
  for (const x of [0.13, 0.0, -0.11]) for (const z of [-0.05, 0.05]) p.push(P(G.cyl(0.018, 0.018, 0.012, 10), '#2b2733', x, 0.018, z, { r: [RIGHT, 0, 0] }));
  // the trailer bed, skirted in green, gold and red
  p.push(box(0.24, 0.016, 0.11, K.wood, -0.05, 0.04, 0));
  for (const [c, dz] of [['#2fa36b', 0.056], ['#2fa36b', -0.056]]) p.push(box(0.24, 0.024, 0.004, c, -0.05, 0.022, dz, FLAT));
  for (let i = 0; i < 8; i++) for (const dz of [-0.058, 0.058]) p.push(box(0.014, 0.012, 0.004, i % 2 ? '#ffcb47' : '#e4483c', -0.16 + i * 0.031, 0.04, dz, FLAT));
  // the pans on their stands
  for (const [x, z] of [[-0.14, -0.03], [-0.1, 0.03], [-0.06, -0.03], [-0.02, 0.03], [0.02, -0.03]]) {
    p.push(P(G.cyl(0.016, 0.014, 0.022, 10), '#d9dde8', x, 0.072, z), P(G.cyl(0.015, 0.015, 0.002, 10), '#f4f6fb', x, 0.084, z, FLAT));
    p.push(box(0.003, 0.024, 0.003, K.iron, x, 0.056, z, FLAT));
  }
  // palms at the corners, flags, and a sun on a pole at the back
  for (const [x, z] of [[-0.165, -0.048], [-0.165, 0.048], [0.06, -0.048], [0.06, 0.048]]) {
    p.push(box(0.004, 0.07, 0.004, K.woodDark, x, 0.083, z, FLAT));
    for (let k = 0; k < 4; k++) p.push(box(0.03, 0.003, 0.008, '#3dbb5a', x + Math.cos(k * 1.6) * 0.012, 0.118, z + Math.sin(k * 1.6) * 0.012, { r: [0, -k * 1.6, -0.4], noCast: true }));
  }
  p.push(box(0.004, 0.12, 0.004, K.woodDark, -0.17, 0.11, 0, FLAT), ball(0.026, gilt(), -0.17, 0.18, 0));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    p.push(P(G.cone(0.006, 0.02, 4), gilt(), -0.17, 0.18 + Math.cos(a) * 0.036, Math.sin(a) * 0.036, { r: [a, 0, 0], noCast: true }));
  }
  return p;
}

/**
 * Notting Hill's little scene: the Carnival. When the face is finished the sound system on the
 * corner starts to thump; dancers in huge feathered costumes come along the street and round
 * the corner, the steel band's float behind them, confetti flies as it turns; it pulls up on
 * Portobello Road with a last shower of confetti, and the band plays on while the dancers sway.
 * A cat in a window box over the market watches it all go by, turning its head.
 */
export function kxCarnivalScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the sound system: a stack of speakers, the decks, a DJ in headphones
  const sound = group(B_SOUND.x, 0, B_SOUND.z);
  sound.rotation.y = -0.6;
  add(sound);
  const cones = [];
  for (const [x, y, s] of [[-0.035, 0, 0.06], [0.035, 0, 0.06], [-0.035, 0.06, 0.05], [0.035, 0.06, 0.05], [0, 0.11, 0.045]]) {
    const spk = live(group(x, y, 0));
    spk.add(blk(s, s, 0.05, '#1d1a26', 0, 0, 0), P(G.cyl(s * 0.36, s * 0.36, 0.004, 10), '#6f7f95', 0, s / 2, 0.026, { r: [RIGHT, 0, 0], noCast: true }), P(G.cyl(s * 0.14, s * 0.14, 0.005, 8), '#c9c1d3', 0, s / 2, 0.028, { r: [RIGHT, 0, 0], noCast: true }));
    sound.add(spk);
    cones.push(spk);
  }
  sound.add(blk(0.07, 0.04, 0.03, '#2b2733', 0.0, 0, 0.07), ...[-0.016, 0.016].map((x) => P(G.cyl(0.01, 0.01, 0.003, 10), '#6f7f95', x, 0.041, 0.07, FLAT)));
  const dj = group(0, 0, 0.11, ...personParts('#ffcb47', { head: SKIN[2], hat: '#e4483c' }));
  dj.scale.setScalar(0.7);
  dj.add(P(G.tor(0.033, 0.006, 4, 10, Math.PI), '#2b2733', 0, 0.12, 0, { r: [0, RIGHT, 0], noCast: true }));
  const djHold = live(group());
  djHold.add(dj);
  sound.add(djHold);
  // the dancers and the float
  const tints = [['#ff3d8b', '#ffcb47'], ['#2fb8a8', '#b594ff'], ['#ffcb47', '#e4483c'], ['#6fb6ff', '#ffffff'], ['#b594ff', '#ff6f9a']];
  const offsets = [0.52, 0.4, 0.28, -0.27, -0.4];
  const dancers = tints.map(([a, b], i) => {
    const d = ghost(live(group()));
    d.add(fuse(`kxDancer|${i}`, () => dancerParts(a, b, i)));
    d.scale.setScalar(0.72);
    d.visible = false;
    add(d);
    return d;
  });
  const lorry = ghost(live(group()));
  lorry.add(fuse('kxFloat', floatParts));
  lorry.visible = false;
  add(lorry);
  const band = [0, 1, 2].map((i) => {
    const m = live(group(-0.12 + i * 0.06, 0.048, i % 2 ? -0.004 : 0.004, ...personParts(['#e4483c', '#ffcb47', '#2fa36b'][i], { head: SKIN[(i + 2) % 3] })));
    m.scale.setScalar(0.42);
    lorry.add(m);
    return m;
  });
  // the confetti: one shower at the corner, one where it stops (that one stays on the road)
  const tints2 = ['#ff3d8b', '#ffcb47', '#2fb8a8', '#b594ff', '#e4483c', '#6fb6ff', '#7ed65a', '#ff9a3c', '#ffffff', '#ff3d8b', '#ffcb47', '#2fb8a8'];
  const pop1 = burst('kxConfettiA', tints2, 0.1);
  const pop2 = burst('kxConfettiB', tints2, 0.1);
  add(pop1, pop2);
  // the cat in its window box over the market, and the box
  const cat = group(B_CAT.x, 0.092, B_CAT.z);
  cat.add(box(0.014, 0.008, 0.04, '#5b4a3a', 0.004, -0.004, 0), ...[-0.012, 0.012].map((z) => ball(0.006, '#ff6f9a', 0.004, 0.003, z, FLAT, 5, 3)));
  cat.add(P(G.sph(1, 7, 5), '#f08a3c', 0, 0.012, 0, { s: [0.01, 0.012, 0.012] }), box(0.024, 0.003, 0.003, '#f08a3c', 0.004, 0.004, 0.014, { r: [0, 0.4, 0.3], noCast: true }));
  const head = live(group(-0.002, 0.03, 0));
  head.add(ball(0.009, '#f08a3c', 0, 0, 0), P(G.cone(0.0035, 0.008, 3), '#f08a3c', 0, 0.009, -0.004, FLAT), P(G.cone(0.0035, 0.008, 3), '#f08a3c', 0, 0.009, 0.004, FLAT));
  head.add(ball(0.002, '#2b2733', -0.008, 0.002, -0.003, FLAT, 4, 3), ball(0.002, '#2b2733', -0.008, 0.002, 0.003, FLAT, 4, 3));
  cat.add(head);
  add(cat);
  span(g, [[-1, 0.3, -0.3], [1, 0, 1]]);
  const at = { x: 0, z: 0, y: 0, heading: 0 };
  const fr = { x: 0, z: 0, y: 0, heading: 0 };
  const bk = { x: 0, z: 0, y: 0, heading: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    const on = s >= 0;
    // the beat
    const beat = on ? Math.abs(Math.sin(t * Math.PI * 2.2)) ** 6 : 0;
    cones.forEach((c, i) => c.scale.set(1 + beat * 0.08, 1 + beat * 0.08, 1 + beat * 0.12 * (i % 2 ? 1 : 0.6)));
    djHold.position.y = beat * 0.006;
    // where the float is: in, slowing to a stop on Portobello Road
    const raw = -0.3 + B_SPEED * Math.max(0, s);
    const d = raw < B_STOP - 0.3 ? raw : B_STOP - 0.3 * Math.exp(-(raw - (B_STOP - 0.3)) / 0.3);
    lorry.visible = on;
    if (on) {
      along(B_ROUTE, d + 0.12, fr);
      along(B_ROUTE, d - 0.12, bk);
      lorry.position.set((fr.x + bk.x) / 2, Math.abs(Math.sin(t * 5)) * 0.002, (fr.z + bk.z) / 2);
      lorry.rotation.y = Math.atan2(-(fr.z - bk.z), fr.x - bk.x);
      band.forEach((m, i) => {
        m.position.y = 0.048 + Math.abs(Math.sin(t * 8.8 + i * 1.3)) * 0.006;
        m.rotation.y = Math.sin(t * 3 + i) * 0.5;
      });
    }
    dancers.forEach((dn, i) => {
      dn.visible = on;
      if (!on) return;
      along(B_ROUTE, Math.min(2.58, d + offsets[i]), at);
      const sway = Math.sin(t * 4.4 + i * 1.7);
      dn.position.set(at.x + Math.cos(at.heading) * sway * 0.012, Math.abs(Math.sin(t * 4.4 + i)) * 0.012, at.z - Math.sin(at.heading) * sway * 0.012);
      dn.rotation.set(0, at.heading + sway * 0.6, sway * 0.12);
    });
    // confetti as it rounds the corner, and where it stops
    along(B_ROUTE, 1.45, at);
    burstPose(pop1, on ? (s - 5.2) / 1.2 : 0, at.x, 0.12, at.z, { size: 0.16, height: 0.2 });
    along(B_ROUTE, B_STOP + 0.34, at);
    burstPose(pop2, on ? (s - 7.6) / 1.4 : 0, at.x, 0.006, at.z, { size: 0.12, height: 0.26, stay: true });
    // the cat: follows the float with its head while it is near, then looks down at the band
    const look = on ? Math.atan2(-((lorry.position.z) - B_CAT.z), lorry.position.x - B_CAT.x) : Math.PI;
    head.rotation.y = Math.max(-1.2, Math.min(1.2, look - Math.PI * Math.sign(look || 1)));
    head.rotation.z = on && s > 9 ? -0.3 + Math.sin(t * 2) * 0.05 : 0;
  };
  return g;
}
