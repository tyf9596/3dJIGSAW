// Landmarks and scenery for the outer cubes of Paris (east, west, south, north).
// Same contract and the same aim as parisCube.js: a handful of solids each, one bold silhouette,
// heights pushed well past true scale so that every face reads from across the cube.
import * as THREE from 'three';
import { G, P, group, mat, glow, frustum, archWall, pierced, turned, bar, cornice, railing, crafted } from '../kit.js';
import { clamp01, smooth, sinceOf, ghost, fuse, crowdRows, personParts, SKIN, cycle } from './act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const K = {
  cream: '#f8ead0', shade: '#e9d6b0', dark: '#cdb68c', stone: '#e7dcc8', rock: '#bfa98c',
  slate: '#5b7fb5', slateDark: '#40608f', zinc: '#8fa3bd', white: '#fffaf0', snow: '#f6f6fb',
  glass: '#9fdff0', glassDeep: '#57bfd9', night: '#4b4038', iron: '#3d8f6a',
  red: '#e4483c', blue: '#3a6fd4', yellow: '#ffcb47', green: '#2fb85a', wood: '#c9925e', concrete: '#dcd8e4',
  leaf: '#2fc257', leafDark: '#1c9c48', leafLight: '#84e04f', pink: '#ffa3c4',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const FLAT = { noCast: true };
const pane = (c = K.glass) => mat(c, { emissive: K.glassDeep, emissiveIntensity: 0.28 });
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const live = (g) => {
  g.userData.live = true;
  return g;
};

// ---------------------------------------------------------------- scenery

/** A faceted hill. Things that stand on it take a `y` of their own in the scene. */
export function hill({ r = 0.5, h = 0.25, color = K.leaf } = {}) {
  const g = group();
  g.add(P(G.dome(1, 8, 3), color, 0, 0, 0, { s: [r, h, r] }));
  return g;
}

function tree(kind, s = 1) {
  const t = group();
  if (kind === 'poplar') {
    t.add(cyl(0.012, 0.018, 0.14, 5, '#9b7b5c', 0, 0.07, 0));
    t.add(P(G.cone(0.075, 0.56, 6), K.leafDark, 0, 0.4, 0));
    t.add(P(G.cone(0.05, 0.3, 5), K.leaf, 0.012, 0.56, 0.01));
  } else if (kind === 'pine') {
    t.add(cyl(0.014, 0.02, 0.1, 5, '#8a6a4f', 0, 0.05, 0));
    t.add(P(G.cone(0.13, 0.22, 6), K.leafDark, 0, 0.2, 0));
    t.add(P(G.cone(0.095, 0.2, 6), '#27ab63', 0, 0.33, 0));
    t.add(P(G.cone(0.06, 0.17, 6), K.leaf, 0, 0.45, 0));
  } else {
    const c = kind === 'blossom' ? [K.pink, '#ffc4d8', '#f58bb0'] : [K.leaf, K.leafLight, K.leafDark];
    t.add(cyl(0.018, 0.028, 0.2, 6, '#a98c6c', 0, 0.1, 0));
    t.add(P(G.ico(0.13, 1), c[0], 0, 0.3, 0));
    t.add(P(G.ico(0.09, 1), c[1], 0.08, 0.25, 0.04));
    t.add(P(G.ico(0.085, 1), c[2], -0.075, 0.26, -0.03));
    t.add(P(G.ico(0.075, 1), c[1], 0.01, 0.4, -0.01));
  }
  t.scale.setScalar(s);
  return t;
}

/** One tall narrow tree. */
export function poplar() {
  return tree('poplar');
}

/**
 * Many trees at once: points are map [x, z] with an optional third number, their size.
 * kind: 'round', 'poplar', 'pine' or 'blossom'.
 */
export function grove({ points = [[0, 0]], kind = 'round' } = {}) {
  const g = group();
  points.forEach(([x, z, s = 1], i) => {
    const t = tree(kind, s);
    t.position.set(x, 0, z);
    t.rotation.y = i * 1.7;
    g.add(t);
  });
  return g;
}

/** A short train along local X. */
export function train({ color = K.red, cars = 3 } = {}) {
  const g = group();
  for (let i = 0; i < cars; i++) {
    const x = (i - (cars - 1) / 2) * 0.24;
    g.add(box(0.22, 0.08, 0.09, color, x, 0.06, 0));
    g.add(box(0.2, 0.03, 0.092, '#cfeaf5', x, 0.082, 0, { noCast: true }));
    g.add(box(0.2, 0.02, 0.07, K.night, x, 0.012, 0, { noCast: true }));
  }
  g.add(P(frustum(0.09, 0.08, 0.02, 0.05, 0.1), color, ((cars - 1) / 2) * 0.24 + 0.11, 0.02, 0, { r: [0, 0, -RIGHT] }));
  return g;
}

/** A rowing boat. */
export function rowboat() {
  const g = group();
  const hull = group();
  hull.add(box(0.12, 0.03, 0.055, K.wood, 0, 0.015, 0));
  hull.add(P(G.cyl(0.032, 0.032, 0.03, 3), K.wood, 0.069, 0.015, 0, { r: [0, RIGHT, 0] }));
  hull.add(box(0.008, 0.008, 0.16, K.white, -0.01, 0.034, 0, { r: [0, 0.3, 0], noCast: true }));
  hull.add(P(G.sph(0.018, 6, 4), K.red, -0.01, 0.05, 0, { noCast: true }));
  g.add(hull);
  g.userData.tick = (env, ph) => {
    hull.position.y = Math.sin(env.t * 1.7 + ph) * 0.005;
    hull.rotation.z = Math.sin(env.t * 1.2 + ph) * 0.06;
  };
  return g;
}

// ---------------------------------------------------------------- the east

/**
 * Bastille: a tall bronze column on a round stepped base, a gilded figure on top. `bare` leaves
 * the figure off, for the little scene that has it fly (finalesOuter.js).
 */
export function julyColumn({ bare = false } = {}) {
  const g = group();
  g.add(cyl(0.36, 0.4, 0.06, 16, K.shade, 0, 0.03, 0));
  g.add(cyl(0.25, 0.29, 0.1, 16, K.cream, 0, 0.11, 0));
  g.add(box(0.24, 0.2, 0.24, K.white, 0, 0.26, 0));
  g.add(cyl(0.07, 0.095, 1.05, 10, '#3f9e86', 0, 0.885, 0));
  for (const y of [0.6, 0.95, 1.25]) g.add(cyl(0.1, 0.1, 0.03, 10, '#2f7f6c', 0, y, 0));
  g.add(box(0.22, 0.05, 0.22, '#2f7f6c', 0, 1.435, 0));
  if (bare) return g;
  g.add(P(G.sph(0.06, 8, 6), gold(), 0, 1.52, 0));
  g.add(P(G.cone(0.03, 0.16, 5), gold(), 0, 1.64, 0));
  for (const sx of [-1, 1]) g.add(P(G.cone(0.035, 0.16, 4), gold(), sx * 0.08, 1.56, 0, { r: [0, 0, -sx * 1.1] }));
  return g;
}

/** Centre Pompidou: a glass box wearing its pipes on the outside, each colour a different job. */
export function pompidou() {
  const g = group();
  g.add(box(1.3, 0.52, 0.56, pane('#dfeef2'), 0, 0.26, 0));
  for (let i = 0; i <= 6; i++) g.add(box(0.03, 0.56, 0.6, K.snow, -0.66 + i * 0.22, 0.28, 0));
  for (const y of [0.18, 0.36, 0.54]) g.add(box(1.36, 0.025, 0.6, K.snow, 0, y, 0));
  // the escalator: a red tube climbing the front in steps
  for (let i = 0; i < 5; i++) g.add(cyl(0.04, 0.04, 0.3, 8, K.red, -0.52 + i * 0.26, 0.1 + i * 0.1, 0.32, { r: [0, 0, RIGHT - 0.36] }));
  // the roof: ducts in blue, green and yellow
  [K.blue, K.green, K.blue, K.yellow, K.green].forEach((c, i) => g.add(cyl(0.045, 0.045, 1.2, 8, c, 0, 0.6, -0.2 + i * 0.1, { r: [0, 0, RIGHT] })));
  for (const x of [-0.5, -0.2, 0.2, 0.5]) g.add(cyl(0.05, 0.035, 0.2, 8, K.blue, x, 0.72, -0.2));
  // the white funnels of the square
  for (const x of [-0.42, -0.2]) {
    g.add(cyl(0.04, 0.04, 0.2, 8, K.snow, x, 0.1, 0.62));
    g.add(P(G.cyl(0.07, 0.04, 0.09, 8), K.snow, x, 0.22, 0.65, { r: [0.9, 0, 0] }));
  }
  return g;
}

/** Panthéon: a temple front, a cross of stone and a tall dome on a ring of columns. */
export function pantheon() {
  const g = group();
  g.add(box(0.96, 0.32, 0.36, K.stone, 0, 0.16, 0));
  g.add(box(0.36, 0.32, 0.96, K.stone, 0, 0.16, 0));
  g.add(box(1.0, 0.03, 0.4, K.shade, 0, 0.335, 0));
  g.add(box(0.4, 0.03, 1.0, K.shade, 0, 0.335, 0));
  for (let i = 0; i < 6; i++) g.add(cyl(0.022, 0.026, 0.28, 6, K.white, -0.15 + i * 0.06, 0.14, 0.53));
  g.add(P(frustum(0.4, 0.14, 0.02, 0.14, 0.11), K.shade, 0, 0.29, 0.52));
  g.add(cyl(0.22, 0.24, 0.3, 14, K.stone, 0, 0.5, 0));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    g.add(cyl(0.016, 0.016, 0.26, 5, K.white, Math.sin(a) * 0.25, 0.5, Math.cos(a) * 0.25));
  }
  g.add(cyl(0.28, 0.28, 0.03, 14, K.shade, 0, 0.655, 0));
  g.add(P(G.dome(0.22, 14, 5), K.zinc, 0, 0.67, 0, { s: [1, 1.35, 1] }));
  g.add(cyl(0.05, 0.06, 0.1, 8, K.stone, 0, 1.0, 0));
  g.add(P(G.cone(0.03, 0.14, 6), gold(), 0, 1.12, 0));
  return g;
}

/** Gare de Lyon: a train shed and a clock tower that tops everything around it. */
export function clockTower() {
  const g = group();
  g.add(box(1.3, 0.26, 0.44, K.cream, 0, 0.13, -0.32));
  g.add(P(G.cyl(0.22, 0.22, 1.3, 10, Math.PI), pane(), 0, 0.26, -0.32, { r: [0, 0, RIGHT] }));
  for (const x of [-0.5, -0.25, 0.25, 0.5]) g.add(P(archWall(0.16, 0, 0.2, 0.02, [[0, 0.055, 0.1]]), K.dark, x, 0.02, -0.095, { noCast: true }));
  g.add(box(0.26, 1.05, 0.26, K.cream, 0, 0.525, 0));
  g.add(box(0.3, 0.04, 0.3, K.shade, 0, 0.74, 0));
  for (const [x, z, ry] of [[0, 0.132, 0], [0, -0.132, 0], [0.132, 0, RIGHT], [-0.132, 0, RIGHT]]) {
    g.add(cyl(0.085, 0.085, 0.012, 14, K.white, x, 0.9, z, { r: [RIGHT, 0, ry === 0 ? 0 : RIGHT], noCast: true }));
    g.add(box(0.012, 0.07, 0.016, K.night, x, 0.92, z, { r: [0, ry, 0], noCast: true }));
  }
  g.add(box(0.3, 0.04, 0.3, K.shade, 0, 1.07, 0));
  g.add(P(frustum(0.28, 0.28, 0.08, 0.08, 0.26), K.zinc, 0, 1.09, 0));
  g.add(P(G.cone(0.025, 0.16, 5), gold(), 0, 1.43, 0));
  return g;
}

/** National Library: four glass towers like open books at the corners of a sunken wood. */
export function library() {
  const g = group();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(box(0.36, 1.15, 0.12, pane('#bfe6ee'), sx * 0.56, 0.655, sz * 0.68));
      g.add(box(0.12, 1.15, 0.36, pane('#bfe6ee'), sx * 0.68, 0.655, sz * 0.56));
      for (const y of [0.3, 0.55, 0.8, 1.05]) {
        g.add(box(0.37, 0.02, 0.125, K.wood, sx * 0.56, y, sz * 0.68, { noCast: true }));
        g.add(box(0.125, 0.02, 0.37, K.wood, sx * 0.68, y, sz * 0.56, { noCast: true }));
      }
    }
    g.add(box(0.2, 0.08, 1.56, K.wood, sx * 0.68, 0.04, 0));
    g.add(box(1.16, 0.08, 0.2, K.wood, 0, 0.04, sx * 0.68));
  }
  return g;
}

/** Château de Vincennes: a tall keep with four turrets inside a square wall. */
export function castleKeep() {
  const g = group();
  g.add(box(0.36, 1.0, 0.36, K.stone, 0, 0.5, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(cyl(0.095, 0.095, 1.1, 8, K.stone, sx * 0.18, 0.55, sz * 0.18));
      g.add(P(G.cone(0.11, 0.2, 8), K.slate, sx * 0.18, 1.2, sz * 0.18));
      g.add(cyl(0.075, 0.085, 0.32, 8, K.shade, sx * 0.62, 0.16, sz * 0.62));
      g.add(P(G.cone(0.09, 0.14, 8), K.slateDark, sx * 0.62, 0.39, sz * 0.62));
    }
    g.add(box(0.07, 0.22, 1.2, K.shade, sx * 0.62, 0.11, 0));
    g.add(box(1.2, 0.22, 0.07, K.shade, 0, 0.11, sx * 0.62));
  }
  for (let i = 0; i < 4; i++) g.add(box(0.07, 0.06, 0.07, K.shade, -0.13 + (i % 2) * 0.26, 1.03, -0.13 + Math.floor(i / 2) * 0.26));
  g.add(cyl(0.006, 0.006, 0.26, 4, K.night, 0, 1.13, 0, { noCast: true }));
  const flag = live(group(0, 1.22, 0));
  flag.add(box(0.12, 0.07, 0.006, K.blue, 0.06, 0, 0, { noCast: true }));
  g.add(flag);
  g.userData.tick = (env, ph) => {
    flag.rotation.y = Math.sin(env.t * 3 + ph) * 0.4;
  };
  return g;
}

// ---------------------------------------------------------------- the west

/** La Défense: a hollow white cube you could park a cathedral in. */
export function grandeArche() {
  const g = group();
  g.add(box(0.86, 0.06, 0.6, K.shade, 0, 0.03, 0));
  for (const sx of [-1, 1]) {
    g.add(box(0.16, 0.86, 0.52, K.snow, sx * 0.33, 0.49, 0));
    g.add(box(0.012, 0.8, 0.44, pane(), sx * 0.246, 0.49, 0, { noCast: true }));
  }
  g.add(box(0.82, 0.16, 0.52, K.snow, 0, 0.94, 0));
  g.add(P(G.sph(0.2, 8, 5), K.white, 0, 0.34, 0, { s: [1.1, 0.22, 0.9] }));
  for (const sz of [-1, 1]) g.add(cyl(0.006, 0.006, 0.54, 4, K.zinc, 0.12, 0.6, sz * 0.1, { noCast: true }));
  return g;
}

/** A glass tower. */
export function skyscraper({ w = 0.26, d = 0.26, h = 1.0, color = '#6fa8dc' } = {}) {
  const g = group();
  g.add(box(w, h, d, pane(color), 0, h / 2, 0));
  for (let y = 0.14; y < h - 0.05; y += 0.16) g.add(box(w + 0.012, 0.022, d + 0.012, K.snow, 0, y, 0, { noCast: true }));
  g.add(box(w * 0.6, 0.06, d * 0.6, K.zinc, 0, h + 0.03, 0));
  return g;
}

/** Longchamp: a sand track round a green, with horses going round it. */
export function racetrack({ rx = 0.86, rz = 0.62 } = {}) {
  const g = group();
  // rx and rz are the track's half-length and half-width: the default fills one panel, a longer
  // one runs across a double face.
  g.add(P(G.cyl(1, 1, 0.012, 32), '#ecc98a', 0, 0.006, 0, { s: [rx, 1, rz], noCast: true }));
  g.add(P(G.cyl(1, 1, 0.012, 32), K.leaf, 0, 0.012, 0, { s: [rx - 0.22, 1, rz - 0.22], noCast: true }));
  g.add(box(0.7, 0.2, 0.14, K.snow, 0, 0.1, -rz - 0.16));
  g.add(P(frustum(0.74, 0.2, 0.74, 0.02, 0.1, 0, -0.09), K.red, 0, 0.2, -rz - 0.16));
  const field = live(group());
  // Horses big enough to follow by eye, nose toward local +X: the coat is one mesh, the jockey in
  // his colours another (the second child, which the runaway's tick hides).
  const jockeyParts = (silk, y = 0) => [
    box(0.042, 0.06, 0.042, silk, -0.005, y + 0.03, 0),
    P(G.sph(0.024, 6, 5), silk, 0.004, y + 0.078, 0),
  ];
  const horses = [0, 1, 2, 3, 4].map((i) => {
    const coat = ['#8a5a3c', '#3d3d3d', '#c98d5a', '#6b4630', '#e7dccb'][i];
    const silk = [K.red, K.blue, K.yellow, K.green, K.pink][i];
    const h = fuse(`racehorse|${coat}|${silk}`, () => [
      box(0.15, 0.062, 0.056, coat, 0, 0.1, 0),
      box(0.04, 0.085, 0.042, coat, 0.075, 0.152, 0, { r: [0, 0, -0.55] }),
      box(0.075, 0.038, 0.038, coat, 0.118, 0.19, 0, { r: [0, 0, -0.2] }),
      box(0.014, 0.07, 0.014, coat, -0.082, 0.1, 0, { r: [0, 0, -0.5] }),
      ...[[-0.052, 0.02], [-0.052, -0.02], [0.052, 0.02], [0.052, -0.02]].map(([x, z]) => box(0.016, 0.072, 0.016, coat, x, 0.036, z)),
      ...jockeyParts(silk, 0.13),
    ]);
    h.scale.setScalar(1.15);
    field.add(h);
    return h;
  });
  g.add(field);
  // The last horse's jockey once he has parted company with it (see below).
  const thrown = fuse('jockey|thrown', () => jockeyParts(K.pink, -0.03));
  thrown.scale.setScalar(1.15);
  thrown.visible = false;
  field.add(thrown);
  ghost(field);
  // The crowd along the rail in front of the stand: more of it on a longer course.
  const fans = Math.round(9 * Math.max(1, (rx / 0.86) * 0.8));
  const crowd = crowdRows({ n: fans, w: 0.074 * fans, rows: 2 });
  crowd.group.position.set(0, 0, -rz - 0.012);
  g.add(crowd.group);

  const RX = rx - 0.11;
  const RZ = rz - 0.11;
  // Each horse keeps to the middle of the track and faces the way it runs.
  const onTrack = (h, a, t, i) => {
    const stride = t * 13 + i * 1.7;
    h.position.set(Math.sin(a) * RX, 0.012 + Math.abs(Math.sin(stride)) * 0.022, Math.cos(a) * RZ);
    h.rotation.set(0, Math.atan2(Math.sin(a) * RZ, Math.cos(a) * RX), Math.sin(stride * 2) * 0.09);
  };
  // The field keeps the same distance apart on any size of course.
  const APART = 0.25 / ((RX + RZ) / 2);
  // When the face is finished the field sprints for a few seconds: this is the ground gained.
  const SPRINT = 4;
  const gain = (s) => (s <= 0 ? 0 : s >= SPRINT ? 1.8 : 0.9 * (s - (s * s) / (2 * SPRINT)));
  // And the last horse bolts: off the track and round the infield in a tightening spiral, `u`
  // seconds after leaving it at the angle a0. It throws its jockey on the way and ends up grazing.
  const BOLT = 0.9;
  const THROW = 1.5;
  const STOP = 3.6;
  const spot = new THREE.Vector3();
  const stray = (u, a0, out) => {
    const v = Math.min(u, STOP);
    const r = 1 - 0.86 * smooth(v / STOP);
    const a = a0 + 1.3 * v + 0.33 * v * v;
    return out.set(Math.sin(a) * RX * r, 0.012, Math.cos(a) * RZ * r);
  };
  const landing = new THREE.Vector3(-0.24, 0.047, 0.14);
  const run = (t, s) => {
    const lead = t * 0.6 + gain(s);
    horses.forEach((h, i) => {
      if (i === 4 && s > BOLT) return;
      onTrack(h, lead - i * APART, t, i);
    });
    const jockey = horses[4].children[1];
    jockey.visible = s <= BOLT + THROW;
    thrown.visible = !jockey.visible;
    if (s <= BOLT) return;
    // Where it left the track is worked out afresh each time from when the face was finished.
    const u = s - BOLT;
    const a0 = (t - u) * 0.6 + gain(BOLT) - 4 * APART;
    const h = horses[4];
    stray(u, a0, h.position);
    stray(u + 0.03, a0, spot);
    if (u < STOP) {
      h.rotation.set(0, Math.atan2(h.position.z - spot.z, spot.x - h.position.x), Math.sin(u * 15) * 0.28);
      h.position.y += Math.abs(Math.sin(u * 15)) * 0.03;
    } else {
      // Grazing: nose down, a nod now and then.
      stray(STOP - 0.03, a0, spot);
      h.rotation.set(0, Math.atan2(spot.z - h.position.z, h.position.x - spot.x), -0.32 + Math.sin(t * 2.3) * 0.07);
    }
    if (!thrown.visible) return;
    const k = clamp01((u - THROW) / 0.9);
    stray(THROW, a0, spot);
    thrown.position.lerpVectors(spot, landing, k);
    thrown.position.y += 0.15 * (1 - k) + Math.sin(k * Math.PI) * 0.5;
    thrown.rotation.set(0, 0, k < 1 ? k * TAU * 2 : 0);
    // On his feet again and hopping mad, then just waving for his horse.
    if (k >= 1) thrown.position.y += Math.abs(Math.sin(t * (u < 9 ? 9 : 4))) * (u < 9 ? 0.045 : 0.02);
  };
  run(0.6, -1);
  g.userData.tick = (env, ph) => {
    run(env.t + ph / 0.6, sinceOf(env));
    crowd.tick(env, ph);
  };
  return g;
}

/** A cable-stayed bridge along local X: two A-frames and their fans of cable. */
export function cableBridge() {
  const g = group();
  g.add(box(1.9, 0.035, 0.24, K.concrete, 0, 0.03, 0));
  g.add(box(1.9, 0.006, 0.16, '#8f8aa0', 0, 0.05, 0, { noCast: true }));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(box(0.05, 0.86, 0.05, K.snow, sx * 0.42, 0.4, sz * 0.09, { r: [sz * 0.1, 0, 0] }));
    g.add(box(0.07, 0.07, 0.12, K.snow, sx * 0.42, 0.82, 0));
    for (let i = 1; i <= 4; i++) {
      for (const dir of [-1, 1]) {
        const reach = i * 0.1 * dir;
        const len = Math.hypot(reach, 0.76 - i * 0.02);
        g.add(box(0.008, len, 0.008, K.white, sx * 0.42 + reach / 2, 0.44, 0, { r: [0, 0, Math.atan2(reach, 0.76)], noCast: true }));
      }
    }
    g.add(cyl(0.07, 0.09, 0.2, 8, K.shade, sx * 0.42, -0.06, 0));
  }
  return g;
}

/** Parc Monceau: a round temple of columns under a green dome. */
export function rotunda() {
  const g = group();
  g.add(cyl(0.26, 0.29, 0.06, 14, K.shade, 0, 0.03, 0));
  g.add(cyl(0.14, 0.14, 0.4, 12, K.cream, 0, 0.26, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.add(cyl(0.022, 0.026, 0.4, 6, K.white, Math.sin(a) * 0.22, 0.26, Math.cos(a) * 0.22));
  }
  g.add(cyl(0.27, 0.27, 0.04, 14, K.shade, 0, 0.48, 0));
  g.add(P(G.dome(0.25, 14, 5), '#4fae8f', 0, 0.5, 0, { s: [1, 1.1, 1] }));
  g.add(P(G.cone(0.03, 0.12, 6), gold(), 0, 0.83, 0));
  return g;
}

/** A little red-roofed boathouse. */
export function chalet() {
  const g = group();
  g.add(box(0.26, 0.16, 0.2, K.wood, 0, 0.08, 0));
  g.add(P(frustum(0.32, 0.26, 0.32, 0.02, 0.14), K.red, 0, 0.16, 0));
  g.add(box(0.06, 0.1, 0.012, K.night, 0, 0.05, 0.102, { noCast: true }));
  g.add(box(0.2, 0.02, 0.1, K.wood, 0, 0.01, 0.15));
  return g;
}

/**
 * A stadium: two stepped rings of stands round a pitch. `halo` adds a roof ring floating over
 * them (Stade de France); without it the stands carry concrete fins (Parc des Princes).
 */
export function stadium({ seats = K.red, halo = false } = {}) {
  const g = group();
  g.add(P(G.cyl(1, 1, 0.014, 24), K.leaf, 0, 0.007, 0, { s: [0.5, 1, 0.34], noCast: true }));
  g.add(box(0.58, 0.004, 0.34, '#54c94a', 0, 0.016, 0, { noCast: true }));
  g.add(box(0.008, 0.005, 0.34, K.white, 0, 0.019, 0, { noCast: true }));
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    g.add(box(0.24, 0.14, 0.12, i % 2 ? seats : K.snow, c * 0.62, 0.07, s * 0.44, { r: [0, -a + RIGHT, 0] }));
    g.add(box(0.27, 0.34, 0.12, K.concrete, c * 0.76, 0.17, s * 0.55, { r: [0, -a + RIGHT, 0] }));
    if (!halo) g.add(box(0.03, 0.44, 0.2, K.snow, c * 0.82, 0.22, s * 0.6, { r: [0, -a + RIGHT, 0] }));
  }
  if (halo) {
    g.add(P(G.tor(0.8, 0.07, 4, 28), K.snow, 0, 0.56, 0, { r: [RIGHT, 0, 0], s: [1, 0.74, 0.6] }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      g.add(cyl(0.012, 0.012, 0.6, 5, K.zinc, Math.cos(a) * 0.9, 0.3, Math.sin(a) * 0.66));
    }
  }
  return g;
}

// ---------------------------------------------------------------- the south

/** Tour Montparnasse: one dark slab far taller than anything near it. */
export function montparnasse() {
  const g = group();
  g.add(box(0.9, 0.12, 0.62, K.concrete, 0, 0.06, 0));
  g.add(box(0.4, 1.9, 0.2, K.night, 0, 1.07, 0));
  g.add(box(0.2, 1.9, 0.26, '#5f5148', 0, 1.07, 0));
  for (let y = 0.3; y < 2; y += 0.2) g.add(box(0.41, 0.012, 0.265, '#8b7a6c', 0, y, 0, { noCast: true }));
  g.add(box(0.3, 0.07, 0.18, '#8b7a6c', 0, 2.055, 0));
  g.add(cyl(0.006, 0.006, 0.22, 4, K.red, 0.08, 2.2, 0, { noCast: true }));
  return g;
}

/** Luxembourg: an eight-sided pond where toy boats sail. */
export function boatPond() {
  const g = group();
  g.add(cyl(0.4, 0.43, 0.05, 8, K.cream, 0, 0.025, 0));
  g.add(cyl(0.35, 0.35, 0.012, 8, mat('#4cc3ee', { emissive: '#4cc3ee', emissiveIntensity: 0.3 }), 0, 0.05, 0, { noCast: true }));
  g.add(cyl(0.03, 0.04, 0.08, 8, K.shade, 0, 0.08, 0));
  const fleet = live(group(0, 0.056, 0));
  [[0.2, 0.05, K.red], [-0.14, 0.16, K.blue], [-0.08, -0.2, K.yellow], [0.18, -0.14, K.white]].forEach(([x, z, c], i) => {
    const b = group(x, 0, z);
    b.rotation.y = i * 1.4;
    b.add(box(0.07, 0.016, 0.03, K.wood, 0, 0.008, 0));
    b.add(P(G.cone(0.03, 0.09, 3), c, 0, 0.065, 0, { s: [1, 1, 0.2] }));
    fleet.add(b);
  });
  g.add(fleet);
  g.userData.tick = (env, ph) => {
    fleet.rotation.y = Math.sin(env.t * 0.35 + ph) * 0.5;
  };
  return g;
}

/** The small Statue of Liberty on its island, torch up. */
export function liberty() {
  const g = group();
  const copper = '#4fb89c';
  g.add(box(0.26, 0.1, 0.26, K.shade, 0, 0.05, 0));
  g.add(box(0.18, 0.36, 0.18, K.stone, 0, 0.28, 0));
  g.add(cyl(0.05, 0.1, 0.46, 7, copper, 0, 0.69, 0));
  g.add(P(G.sph(0.055, 7, 5), copper, 0, 0.96, 0));
  for (let i = 0; i < 7; i++) g.add(P(G.cone(0.012, 0.07, 3), copper, Math.sin(i - 3) * 0.05, 1.02, Math.cos(i - 3) * 0.02, { r: [0, 0, -(i - 3) * 0.3] }));
  g.add(box(0.035, 0.34, 0.035, copper, 0.09, 1.02, 0, { r: [0, 0, -0.25] }));
  g.add(P(G.cone(0.03, 0.09, 5), gold(), 0.135, 1.23, 0));
  g.add(box(0.07, 0.11, 0.02, copper, -0.07, 0.78, 0.05, { r: [0.2, 0, 0.3] }));
  return g;
}

/** A tall glasshouse. */
export function greenhouse() {
  const g = group();
  g.add(box(0.3, 0.46, 0.62, pane('#c9f0f4'), 0, 0.23, 0));
  for (const z of [-0.31, -0.1, 0.1, 0.31]) g.add(box(0.32, 0.48, 0.02, K.snow, 0, 0.24, z));
  g.add(box(0.34, 0.03, 0.66, K.snow, 0, 0.47, 0));
  g.add(P(G.ico(0.1, 1), K.leaf, 0, 0.16, 0.1, { noCast: true }));
  g.add(P(G.ico(0.08, 1), K.leafDark, 0, 0.14, -0.14, { noCast: true }));
  return g;
}

/**
 * The tethered balloon of Parc André-Citroën, riding high on its cable, and the man who minds the
 * cable. Once the face is finished the balloon goes up a good deal higher every so often, and he
 * does not let go.
 */
export function bigBalloon() {
  const g = group();
  g.add(cyl(0.16, 0.18, 0.03, 12, K.shade, 0, 0.015, 0));
  // he hangs from his hands, which are where the group is
  const HANDS = 0.27;
  const hang = live(group(0.04, HANDS, 0.02));
  const man = fuse('mooring-man', () => [
    ...personParts(K.red, { head: SKIN[0], hat: K.night }),
    box(0.012, 0.07, 0.012, K.red, -0.022, 0.127, 0, { r: [0, 0, 0.3], noCast: true }),
    box(0.012, 0.07, 0.012, K.red, 0.006, 0.127, 0, { r: [0, 0, 0.1], noCast: true }),
  ]);
  man.scale.setScalar(1.6);
  man.position.set(0, -HANDS, 0);
  hang.add(man);
  g.add(ghost(hang));
  const craft = live(group(0, 1.15, 0));
  for (let i = 0; i < 8; i++) craft.add(P(G.gore(0.32, i, 8), mat(i % 2 ? K.snow : '#ffe08a', { side: THREE.DoubleSide }), 0, 0, 0, { s: [1, 1.08, 1] }));
  craft.add(P(G.tor(0.31, 0.02, 4, 16), K.green, 0, -0.02, 0, { r: [RIGHT, 0, 0] }));
  craft.add(P(G.tor(0.09, 0.022, 4, 10), K.wood, 0, -0.44, 0, { r: [RIGHT, 0, 0] }));
  craft.add(cyl(0.004, 0.004, 1.5, 3, K.night, 0, -0.75, 0, { noCast: true }));
  g.add(craft);
  g.userData.tick = (env, ph) => {
    const c = cycle(sinceOf(env), 0.5, 14);
    const lift = c < 0 ? 0 : smooth(c / 3) * (1 - smooth((c - 6.5) / 3.5));
    craft.position.y = 1.15 + Math.sin(env.t * 0.7 + ph) * 0.05 + lift * 0.85;
    craft.rotation.y = env.t * 0.12;
    // the cable is taut in his hands: as far as the balloon goes up, so does he
    const up = lift * 0.85;
    hang.position.y = HANDS + up;
    hang.rotation.z = up > 0 ? Math.sin(env.t * 3.1) * 0.3 * Math.min(1, up * 8) : 0;
    hang.rotation.x = up > 0 ? Math.sin(env.t * 2.3 + 1) * 0.2 * Math.min(1, up * 8) : 0;
  };
  return g;
}

/** The profile of a hemisphere of radius r in n steps, for turned(). */
const hemi = (r, n = 5) => Array.from({ length: n + 1 }, (_, i) => {
  const e = (i / n) * RIGHT;
  return [Math.round(Math.cos(e) * r * 1000) / 1000, Math.round(Math.sin(e) * r * 1000) / 1000];
});

/**
 * The Observatory as a place where people look at the sky: tall arched windows sunk into the
 * stone, a pediment with its clock, a balustrade round the roof, the east dome open with the
 * telescope out through its slit, and an astronomer at a small one on the west tower.
 */
function observatoryFine() {
  const g = group();
  const W = 0.8;
  const H = 0.34;
  const D = 0.42;
  const F = D / 2;
  const SKIN = 0.016;
  const dark = K.slateDark;

  // The block: a core, and a stone skin with the windows cut through it front and back.
  g.add(box(W, H, D - SKIN * 2 - 0.012, K.cream, 0, H / 2, 0));
  g.add(P(pierced(0.54, H, SKIN, [
    [0, 0.03, 0.074, 0.088, 1],
    [-0.16, 0.058, 0.06, 0.07, 0], [0.16, 0.058, 0.06, 0.07, 0],
    [-0.16, 0.2, 0.058, 0.074, 1], [0, 0.2, 0.058, 0.074, 1], [0.16, 0.2, 0.058, 0.074, 1],
  ], [[0.13, H], [0, H + 0.094], [-0.13, H]]), K.cream, 0, 0, F - SKIN));
  g.add(box(0.5, 0.29, 0.004, dark, 0, 0.175, F - SKIN - 0.003, FLAT));
  g.add(box(0.07, 0.125, 0.004, K.wood, 0, 0.0925, F - SKIN + 0.001, FLAT));
  g.add(box(0.006, 0.12, 0.006, '#8a5a3c', 0, 0.09, F - SKIN + 0.003, FLAT));
  const bays = [-0.3, -0.15, 0, 0.15, 0.3];
  g.add(P(pierced(W, H, SKIN, [
    ...bays.map((x) => [x, 0.058, 0.06, 0.07, 0]),
    ...bays.map((x) => [x, 0.2, 0.058, 0.074, 1]),
  ]), K.cream, 0, 0, -(F - SKIN), { r: [0, Math.PI, 0] }));
  g.add(box(0.74, 0.29, 0.004, dark, 0, 0.175, -(F - SKIN - 0.003), FLAT));
  g.add(box(W + 0.02, 0.03, D + 0.02, K.shade, 0, 0.015, 0));
  g.add(box(W + 0.014, 0.012, D + 0.014, K.shade, 0, 0.172, 0));
  g.add(box(0.2, 0.01, 0.06, K.shade, 0, 0.005, F + 0.04));
  g.add(box(0.14, 0.01, 0.04, K.cream, 0, 0.015, F + 0.03));
  g.add(...cornice(W, D, H, K.shade, { steps: 2, out: 0.022, h: 0.011 }));

  // The roof: a balustrade round it, the little gable behind the pediment, the clock.
  const ROOF = H + 0.022;
  const rail = { pitch: 0.024, bar: 0.006 };
  for (const sx of [-1, 1]) g.add(...railing(0.13, 0.032, K.cream, { ...rail, x: sx * 0.2, y: ROOF, z: F + 0.012 }));
  g.add(...railing(W + 0.02, 0.032, K.cream, { ...rail, y: ROOF, z: -(F + 0.012) }));
  for (const sx of [-1, 1]) {
    const side = group(sx * (W / 2 + 0.012), 0, -0.14, ...railing(0.16, 0.032, K.cream, { ...rail, y: ROOF }));
    side.rotation.y = RIGHT;
    g.add(side);
  }
  g.add(P(frustum(0.24, 0.14, 0.004, 0.14, 0.08), K.slate, 0, ROOF, F - 0.07));
  g.add(cyl(0.024, 0.024, 0.006, 10, K.white, 0, H + 0.05, F + 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.004, 0.018, 0.004, K.night, 0, H + 0.057, F + 0.005, FLAT));
  g.add(box(0.012, 0.004, 0.004, K.night, 0.005, H + 0.05, F + 0.005, FLAT));
  g.add(cyl(0.004, 0.004, 0.11, 4, K.dark, 0, H + 0.15, F - 0.01, FLAT));
  const flag = live(group(0, H + 0.185, F - 0.01));
  [K.blue, K.white, K.red].forEach((c, i) => flag.add(box(0.026, 0.044, 0.005, c, 0.015 + i * 0.026, 0, 0, FLAT)));
  g.add(flag);

  // The two eight-sided towers, a flat of each to the front, a window in every side that shows.
  const TH = 0.46;
  const TURN = Math.PI / 8;
  const APO = 0.17 * Math.cos(TURN);
  const frame = pierced(0.072, 0.136, 0.008, [[0, 0.016, 0.042, 0.082, 1]]);
  for (const sx of [-1, 1]) {
    const tx = sx * 0.42;
    const tz = 0.1;
    g.add(cyl(0.17, 0.17, TH, 8, K.cream, tx, TH / 2, tz, { r: [0, TURN, 0] }));
    g.add(cyl(0.183, 0.183, 0.03, 8, K.shade, tx, 0.015, tz, { r: [0, TURN, 0] }));
    g.add(cyl(0.178, 0.178, 0.012, 8, K.shade, tx, 0.172, tz, { r: [0, TURN, 0] }));
    g.add(cyl(0.181, 0.181, 0.011, 8, K.shade, tx, TH + 0.0055, tz, { r: [0, TURN, 0] }));
    g.add(cyl(0.194, 0.194, 0.011, 8, K.shade, tx, TH + 0.0165, tz, { r: [0, TURN, 0] }));
    for (const turn of [0, sx * 0.25, sx * 0.5, sx * 0.75, -sx * 0.25]) {
      const a = turn * Math.PI;
      for (const y of [0.038, 0.196]) {
        g.add(P(frame, K.shade, tx + Math.sin(a) * APO, y, tz + Math.cos(a) * APO, { r: [0, a, 0], noCast: true }));
        g.add(P(G.box(0.044, 0.106, 0.003), dark, tx + Math.sin(a) * (APO + 0.001), y + 0.069, tz + Math.cos(a) * (APO + 0.001), { r: [0, a, 0], noCast: true }));
      }
    }
  }
  const TOP = TH + 0.022;

  // West tower: an open platform, an astronomer at a brass telescope.
  const wx = -0.42;
  g.add(P(turned([[0.138, 0], [0.168, 0], [0.168, 0.03], [0.138, 0.03], [0.138, 0]], 8), K.cream, wx, TOP, 0.1, { r: [0, TURN, 0] }));
  const who = group(wx + 0.04, TOP, 0.07, ...personParts('#3a4a7a', { head: SKIN[0], hat: '#27376b' }));
  who.scale.setScalar(0.55);
  g.add(who);
  for (const a of [0, 2.1, 4.2]) g.add(box(0.004, 0.07, 0.004, K.night, wx - 0.035 + Math.sin(a) * 0.016, TOP + 0.033, 0.11 + Math.cos(a) * 0.016, { r: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3], noCast: true }));
  g.add(cyl(0.011, 0.014, 0.11, 6, gold(), wx - 0.045, TOP + 0.085, 0.12, { r: [0.9, 0, 0.35] }));

  // East tower: the dome, its shutter drawn back and the great telescope looking out.
  const ex = 0.42;
  const SLIT = 0.66;
  g.add(cyl(0.156, 0.156, 0.03, 12, K.zinc, ex, TOP + 0.015, 0.1));
  const DOME = TOP + 0.03;
  g.add(P(turned(hemi(0.152, 5), 14, Math.PI * 2 - SLIT, SLIT / 2), K.snow, ex, DOME, 0.1));
  g.add(P(G.dome(0.146, 10, 4), K.night, ex, DOME, 0.1, { noCast: true }));
  for (const side of [-1, 1]) {
    const a = (side * SLIT) / 2;
    const edge = [0.02, 0.5, 1.0, 1.45].map((e) => [Math.sin(a) * Math.cos(e) * 0.156, Math.sin(e) * 0.156, Math.cos(a) * Math.cos(e) * 0.156]);
    g.add(P(bar(edge, 0.006, { sides: 4 }), K.zinc, ex, DOME, 0.1, { noCast: true }));
  }
  const UP = 0.7; // how far the telescope is tipped back from straight up
  g.add(cyl(0.022, 0.028, 0.21, 8, K.white, ex, DOME + Math.cos(UP) * 0.085, 0.1 + Math.sin(UP) * 0.085, { r: [UP, 0, 0] }));
  g.add(cyl(0.03, 0.03, 0.014, 8, gold(), ex, DOME + Math.cos(UP) * 0.19, 0.1 + Math.sin(UP) * 0.19, { r: [UP, 0, 0], noCast: true }));

  // The middle dome on its drum, ribbed, with a gilt ball on top.
  const cz = -0.04;
  g.add(P(turned([[0, 0], [0.152, 0], [0.152, 0.012], [0.14, 0.02], [0.14, 0.096], [0.156, 0.104], [0.156, 0.118], [0, 0.118]], 12), K.cream, 0, ROOF, cz));
  const BIG = ROOF + 0.118;
  g.add(P(turned(hemi(0.17, 5), 16), K.snow, 0, BIG, cz));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const rib = [0.0, 0.55, 1.05, 1.5].map((e) => [Math.sin(a) * Math.cos(e) * 0.172, Math.sin(e) * 0.172, Math.cos(a) * Math.cos(e) * 0.172]);
    g.add(P(bar(rib, 0.005, { sides: 3 }), K.zinc, 0, BIG, cz, { noCast: true }));
  }
  g.add(P(G.sph(0.016, 7, 5), gold(), 0, BIG + 0.176, cz));

  g.userData.tick = (env, ph) => {
    flag.rotation.y = Math.sin(env.t * 2.8 + ph) * 0.4;
  };
  return g;
}

/** Paris Observatory: a pale block between two eight-sided towers, white domes on top. */
export function observatory() {
  if (crafted()) return observatoryFine();
  const g = group();
  g.add(box(0.8, 0.34, 0.42, K.cream, 0, 0.17, 0));
  g.add(box(0.84, 0.03, 0.46, K.shade, 0, 0.355, 0));
  for (const sx of [-1, 1]) {
    g.add(cyl(0.17, 0.17, 0.46, 8, K.cream, sx * 0.42, 0.23, 0.1));
    g.add(cyl(0.19, 0.19, 0.03, 8, K.shade, sx * 0.42, 0.475, 0.1));
  }
  g.add(P(G.dome(0.15, 10, 4), K.snow, 0.42, 0.49, 0.1));
  g.add(box(0.03, 0.16, 0.16, K.night, 0.42, 0.56, 0.16, { r: [0.6, 0, 0], noCast: true }));
  g.add(cyl(0.14, 0.14, 0.12, 10, K.cream, 0, 0.43, -0.04));
  g.add(P(G.dome(0.17, 10, 4), K.snow, 0, 0.49, -0.04));
  for (const x of [-0.24, -0.12, 0.12, 0.24]) g.add(box(0.05, 0.16, 0.012, K.slateDark, x, 0.17, 0.212, { noCast: true }));
  return g;
}

/** A white weather mast with turning cups. */
export function weatherMast() {
  const g = group();
  g.add(box(0.14, 0.12, 0.14, K.snow, 0, 0.06, 0));
  g.add(cyl(0.012, 0.016, 0.5, 5, K.snow, 0, 0.37, 0));
  const cups = live(group(0, 0.62, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    cups.add(box(0.12, 0.008, 0.008, K.night, Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06, { r: [0, -a, 0], noCast: true }));
    cups.add(P(G.sph(0.022, 6, 4), K.red, Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12));
  }
  g.add(cups);
  g.userData.tick = (env) => {
    cups.rotation.y = env.t * 4;
  };
  return g;
}

// ---------------------------------------------------------------- the north

/** Gare du Nord: a stone front of great arches, a glass shed behind it. */
export function station() {
  const g = group();
  g.add(P(archWall(1.4, 0, 0.5, 0.2, [[-0.42, 0.11, 0.2], [0, 0.17, 0.24], [0.42, 0.11, 0.2]]), K.stone, 0, 0, 0.36));
  g.add(box(1.46, 0.05, 0.24, K.shade, 0, 0.525, 0.36));
  g.add(P(frustum(0.5, 0.2, 0.02, 0.2, 0.14), K.shade, 0, 0.55, 0.36));
  for (const x of [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6]) g.add(box(0.035, 0.1, 0.035, K.white, x, 0.6, 0.36));
  for (const x of [-0.42, 0, 0.42]) g.add(box(x ? 0.2 : 0.32, x ? 0.28 : 0.38, 0.014, pane(), x, x ? 0.15 : 0.2, 0.3, { noCast: true }));
  g.add(P(G.cyl(0.5, 0.5, 1.1, 12, Math.PI), pane('#b6e3ee'), 0, 0.06, -0.3, { r: [RIGHT, RIGHT, 0] }));
  g.add(box(1.04, 0.06, 1.1, K.concrete, 0, 0.03, -0.3));
  return g;
}

/** Canal Saint-Martin: an iron footbridge arched high over the water, stairs at both ends. */
export function footbridge() {
  const g = group();
  for (const sz of [-1, 1]) g.add(P(G.tor(0.36, 0.022, 4, 12, Math.PI), K.iron, 0, 0.02, sz * 0.07));
  g.add(P(G.tor(0.33, 0.05, 3, 12, Math.PI), '#d8cfc0', 0, 0.0, 0, { s: [1, 1, 2.2] }));
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI;
    for (const sz of [-1, 1]) g.add(box(0.012, 0.09, 0.012, K.iron, Math.cos(a) * 0.36, 0.06 + Math.sin(a) * 0.36, sz * 0.07, { noCast: true }));
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) g.add(box(0.07, 0.03 + i * 0.03, 0.18, K.shade, sx * (0.62 - i * 0.07), (0.03 + i * 0.03) / 2, 0));
  }
  return g;
}

/** Lock gates across a canal that runs along local Z. */
export function lockGate({ width = 0.4 } = {}) {
  const g = group();
  for (const sx of [-1, 1]) {
    g.add(box(width / 2, 0.16, 0.035, '#6b4a34', sx * (width / 4 - 0.01), 0.0, sx * 0.02, { r: [0, sx * 0.25, 0] }));
    g.add(box(0.07, 0.07, 0.3, K.shade, sx * (width / 2 + 0.03), 0.07, 0));
  }
  g.add(box(width * 0.9, 0.012, 0.03, K.iron, 0, 0.09, 0.0, { noCast: true }));
  return g;
}

/** La Villette: the Géode, a mirror ball the size of a building, standing in its pool. */
export function geode() {
  const g = group();
  g.add(cyl(0.52, 0.52, 0.012, 20, mat('#4cc3ee', { emissive: '#4cc3ee', emissiveIntensity: 0.3 }), 0, 0.006, 0, { noCast: true }));
  g.add(P(G.ico(0.4, 2), mat('#dfe9f2', { emissive: '#8fb7d8', emissiveIntensity: 0.35 }), 0, 0.36, 0));
  g.add(cyl(0.1, 0.14, 0.06, 10, K.zinc, 0, 0.03, 0));
  return g;
}

/** One of the park's red follies: a cube with something odd bolted on. */
export function folie({ kind = 0 } = {}) {
  const g = group();
  g.add(box(0.2, 0.2, 0.2, K.red, 0, 0.14, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.03, 0.04, 0.03, K.red, sx * 0.08, 0.02, sz * 0.08));
  if (kind % 3 === 0) g.add(cyl(0.05, 0.05, 0.2, 8, K.red, 0.06, 0.34, 0));
  else if (kind % 3 === 1) g.add(box(0.3, 0.03, 0.08, K.red, 0.1, 0.27, 0, { r: [0, 0, 0.5] }));
  else g.add(P(G.tor(0.09, 0.02, 4, 10), K.red, 0, 0.3, 0.06));
  return g;
}

/** Buttes-Chaumont: a crag out of the lake with a little temple on its top. */
export function cliffTemple() {
  const g = group();
  g.add(cyl(0.2, 0.42, 0.5, 7, K.rock, 0, 0.25, 0));
  g.add(cyl(0.15, 0.24, 0.42, 6, '#cdb89c', 0.03, 0.6, -0.02));
  g.add(P(G.dod(0.16), K.rock, -0.26, 0.12, 0.18));
  g.add(P(G.dod(0.12), '#cdb89c', 0.28, 0.1, -0.2));
  g.add(P(G.ico(0.1, 1), K.leaf, 0.2, 0.42, 0.14));
  g.add(P(G.ico(0.08, 1), K.leafDark, -0.2, 0.5, -0.1));
  const top = 0.81;
  g.add(cyl(0.13, 0.15, 0.03, 10, K.shade, 0.03, top + 0.015, -0.02));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(cyl(0.013, 0.015, 0.2, 5, K.white, 0.03 + Math.sin(a) * 0.1, top + 0.13, -0.02 + Math.cos(a) * 0.1));
  }
  g.add(P(G.dome(0.14, 10, 4), K.zinc, 0.03, top + 0.23, -0.02));
  // the footbridge from the crag to the shore
  g.add(box(0.7, 0.02, 0.06, K.shade, 0.52, 0.52, 0.0));
  for (const sz of [-1, 1]) g.add(box(0.72, 0.008, 0.008, K.iron, 0.52, 0.6, sz * 0.03, { noCast: true }));
  g.add(box(0.06, 0.56, 0.08, K.shade, 0.86, 0.26, 0));
  return g;
}

/** A flea market: rows of stalls under awnings of every colour, bunting between them. */
export function market() {
  const g = group();
  const awn = [K.red, K.yellow, K.blue, K.green, K.white, K.pink, '#ff9a3c', K.blue, K.red];
  for (let i = 0; i < 9; i++) {
    const x = (i % 3 - 1) * 0.42;
    const z = (Math.floor(i / 3) - 1) * 0.42;
    g.add(box(0.26, 0.13, 0.2, K.cream, x, 0.065, z));
    g.add(P(frustum(0.34, 0.3, 0.3, 0.1, 0.1), awn[i], x, 0.13, z));
    g.add(box(0.1, 0.05, 0.06, awn[(i + 3) % 9], x - 0.05, 0.025, z + 0.15, { noCast: true }));
    g.add(box(0.07, 0.07, 0.05, K.wood, x + 0.08, 0.035, z + 0.15, { noCast: true }));
  }
  for (const z of [-0.21, 0.21]) {
    g.add(box(1.3, 0.006, 0.006, K.night, 0, 0.36, z, { noCast: true }));
    for (let i = 0; i < 9; i++) g.add(P(G.cone(0.03, 0.06, 3), awn[i], -0.6 + i * 0.15, 0.33, z, { r: [Math.PI, 0, 0], s: [1, 1, 0.2], noCast: true }));
    for (const x of [-0.65, 0.65]) g.add(cyl(0.01, 0.01, 0.36, 4, K.night, x, 0.18, z));
  }
  return g;
}
