// The Paris cube's landmarks, built from a handful of solids each: few faces, big flat colours,
// one strong silhouette. Every landmark stands on the centre of its face, so the two tile seams
// cut it into four quarters and each tile carries a piece that only fits one way.
// Same contract as the other prop files: stand on y = 0, front to +z, optional userData.tick.
import { G, P, group, mat, glow, geo, frustum, archWall, pierced, turned, bar, cornice, dentils, crafted, slab, roundedRect } from '../kit.js';
import { smooth, sinceOf, cycle, live, ghost, fuse, personParts, SKIN } from './act.js';

const RIGHT = Math.PI / 2;
const K = {
  cream: '#f8ead0', creamShade: '#e9d6b0', creamDark: '#cdb68c',
  slate: '#5b7fb5', slateDark: '#40608f',
  iron: '#b7583c', ironDark: '#7f3b2a',
  glass: '#8fe5f4', glassDeep: '#4fc3dd',
  red: '#e4483c', redDark: '#b3332d', white: '#fffaf0', window: '#3d5b8a',
  gold: '#ffcb47', stone: '#ece1cb', stoneShade: '#d5c7ab', blue: '#3a6fd4',
  carved: '#fff8ea',
};
const gold = () => glow(K.gold, '#ffab00', 0.45);

// ---------------------------------------------------------------- landmarks

/** Four splayed legs, two decks, a needle. Each tile of the face gets one leg. */
export function eiffelTower() {
  const g = group();
  const B = 0.42;
  const P1 = 0.2;
  const Y1 = 0.46;
  const P2 = 0.085;
  const Y2 = 0.9;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(P(G.box(0.27, 0.05, 0.27), K.creamShade, sx * B, 0.025, sz * B));
      g.add(P(frustum(0.2, 0.2, 0.13, 0.13, Y1 - 0.05, -sx * (B - P1), -sz * (B - P1)), K.iron, sx * B, 0.05, sz * B));
      g.add(P(frustum(0.11, 0.11, 0.07, 0.07, Y2 - Y1 - 0.07, -sx * (P1 - P2 - 0.02), -sz * (P1 - P2 - 0.02)), K.iron, sx * (P1 - 0.02), Y1 + 0.07, sz * (P1 - 0.02)));
    }
  }
  for (const [x, z, ry] of [[0, 0.36, 0], [0, -0.36, 0], [0.36, 0, RIGHT], [-0.36, 0, RIGHT]]) {
    g.add(P(G.tor(0.27, 0.032, 4, 8, Math.PI), K.ironDark, x, 0.17, z, { r: [0, ry, 0] }));
  }
  g.add(P(G.box(0.58, 0.07, 0.58), K.ironDark, 0, Y1 + 0.035, 0));
  g.add(P(G.box(0.64, 0.026, 0.64), K.iron, 0, Y1 + 0.083, 0));
  g.add(P(G.box(0.27, 0.06, 0.27), K.ironDark, 0, Y2 + 0.03, 0));
  g.add(P(G.box(0.31, 0.022, 0.31), K.iron, 0, Y2 + 0.071, 0));
  g.add(P(frustum(0.2, 0.2, 0.06, 0.06, 0.5), K.iron, 0, Y2 + 0.06, 0));
  g.add(P(G.box(0.11, 0.05, 0.11), K.ironDark, 0, Y2 + 0.585, 0));
  g.add(P(G.cone(0.036, 0.24, 4), gold(), 0, Y2 + 0.73, 0));
  return g;
}

/** A palace on three sides of a court, and the glass pyramid in the middle of it. */
export function louvrePalace() {
  const g = group();
  const wall = 0.24;
  const roof = (w, d, x, z, ridge) => g.add(P(frustum(w, d, ridge === 'x' ? w - 0.06 : 0.1, ridge === 'x' ? 0.1 : d - 0.06, 0.11), K.slate, x, wall, z));
  g.add(P(G.box(1.84, wall, 0.28), K.cream, 0, wall / 2, -0.8));
  roof(1.84, 0.28, 0, -0.8, 'x');
  for (const x of [-0.56, -0.38, 0.38, 0.56]) g.add(P(G.box(0.1, 0.12, 0.014), K.window, x, 0.11, -0.657, { noCast: true }));
  for (const sx of [-1, 1]) {
    g.add(P(G.box(0.28, wall, 0.86), K.cream, sx * 0.78, wall / 2, -0.3));
    roof(0.28, 0.86, sx * 0.78, -0.3, 'z');
    for (const z of [-0.5, -0.3, -0.1]) g.add(P(G.box(0.014, 0.12, 0.1), K.window, sx * 0.637, 0.11, z, { noCast: true }));
    for (const z of [-0.8, 0.18]) {
      g.add(P(G.box(0.37, 0.37, 0.37), K.cream, sx * 0.78, 0.185, z));
      g.add(P(frustum(0.4, 0.4, 0.15, 0.15, 0.17), K.slateDark, sx * 0.78, 0.37, z));
      g.add(P(G.box(0.15, 0.02, 0.15), K.creamShade, sx * 0.78, 0.55, z, { noCast: true }));
    }
    g.add(P(G.box(0.014, 0.16, 0.14), K.window, sx * 0.592, 0.12, 0.18, { noCast: true }));
  }
  // The clock pavilion in the middle of the back wing, and its flag.
  g.add(P(G.box(0.42, 0.44, 0.36), K.cream, 0, 0.22, -0.8));
  g.add(P(frustum(0.45, 0.39, 0.2, 0.15, 0.22), K.slateDark, 0, 0.44, -0.8));
  g.add(P(G.box(0.14, 0.24, 0.014), K.window, 0, 0.14, -0.617, { noCast: true }));
  g.add(P(G.cyl(0.045, 0.045, 0.014, 10), K.white, 0, 0.35, -0.617, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.cyl(0.006, 0.006, 0.2, 4), K.creamDark, 0, 0.76, -0.8, { noCast: true }));
  const flag = group(0, 0.82, -0.8);
  [K.blue, K.white, K.red].forEach((c, i) => flag.add(P(G.box(0.036, 0.06, 0.006), c, 0.022 + i * 0.036, 0, 0, { noCast: true })));
  flag.userData.live = true;
  g.add(flag);

  const glass = mat(K.glass, { emissive: K.glassDeep, emissiveIntensity: 0.4 });
  g.add(P(G.cone(0.36, 0.54, 4), glass, 0, 0.27, 0, { r: [0, Math.PI / 4, 0] }));
  for (const [x, z, ry] of [[0, 0.26, 0], [0, -0.26, 0], [0.26, 0, RIGHT], [-0.26, 0, RIGHT]]) {
    g.add(P(G.box(0.54, 0.018, 0.026), K.white, x, 0.009, z, { r: [0, ry, 0], noCast: true }));
  }
  for (const [x, z] of [[0.47, 0], [-0.47, 0], [0, -0.45]]) g.add(P(G.cone(0.085, 0.09, 4), glass, x, 0.045, z, { r: [0, Math.PI / 4, 0] }));
  g.userData.tick = (env, ph) => {
    flag.rotation.y = Math.sin(env.t * 3 + ph) * 0.35;
  };
  return g;
}

/** A cluster of carved figures on a pier, about 0.12 wide and 0.16 high, its back on z = 0. */
function carvedGroup(winged) {
  const g = group();
  const s = K.carved;
  g.add(P(G.box(0.118, 0.046, 0.044), K.creamShade, 0, 0.023, 0.022));
  g.add(P(G.box(0.128, 0.008, 0.052), K.cream, 0, 0.05, 0.024, { noCast: true }));
  // Three figures pressed together, the middle one a head taller, and what they hold up.
  for (const [x, h, lean] of [[-0.034, 0.062, 0.16], [0, 0.076, 0], [0.034, 0.06, -0.16]]) {
    g.add(P(G.cyl(0.011, 0.016, h, 5), s, x, 0.054 + h / 2, 0.022, { r: [0, 0, lean] }));
    g.add(P(G.sph(0.0115, 6, 4), s, x - lean * 0.07, 0.054 + h + 0.008, 0.022));
  }
  if (winged) {
    // The one above them all, flying forward with her wings spread.
    g.add(P(G.cyl(0.009, 0.014, 0.05, 5), s, 0.004, 0.158, 0.03, { r: [0.5, 0, -0.5] }));
    g.add(P(G.sph(0.01, 6, 4), s, 0.02, 0.182, 0.04));
    for (const sx of [-1, 1]) g.add(P(G.cone(0.02, 0.06, 3), s, 0.004 + sx * 0.03, 0.172, 0.014, { r: [0.2, 0, sx * -1.15], s: [1, 1, 0.35] }));
  } else {
    g.add(P(G.box(0.008, 0.07, 0.008), s, -0.012, 0.15, 0.022, { r: [0, 0, 0.3], noCast: true }));
    g.add(P(G.box(0.05, 0.03, 0.006), s, 0.014, 0.168, 0.022, { r: [0, 0, 0.3], noCast: true }));
  }
  return g;
}

/**
 * The arch as the stone it is: a great arch through its long sides and a smaller one through its
 * ends, the four groups of figures on the piers, the reliefs over them, a carved frieze under a
 * deep cornice, the attic with its row of shields, and people up on the roof.
 */
function triumphArchFine() {
  const g = group();
  const W = 0.66;
  const D = 0.36;
  const R = 0.155;
  const SPRING = 0.24;
  const BODY = 0.45;
  const PIER = (W - R * 2) / 2;
  const front = D / 2;

  // A rounded island, so that the cars circling it have their lane, and a step up to the arch.
  g.add(P(geo('arcIsle', () => slab(roundedRect(0.86, 0.62, 0.28), 0, 0.014)), K.creamDark));
  g.add(P(geo('arcStep', () => slab(roundedRect(0.71, 0.47, 0.05), 0.014, 0.016)), K.creamShade));

  // The two ends, each with its own arch through it, and the crown of the great arch between them.
  for (const sx of [-1, 1]) {
    g.add(P(archWall(D, 0.03, BODY, PIER, [[0, 0.062, 0.155]]), K.cream, sx * (W / 2 - PIER / 2), 0, 0, { r: [0, RIGHT, 0] }));
    g.add(P(G.box(PIER + 0.014, 0.014, D + 0.014), K.creamShade, sx * (W / 2 - PIER / 2), SPRING, 0));
    g.add(P(G.box(PIER + 0.02, 0.03, D + 0.02), K.creamShade, sx * (W / 2 - PIER / 2), 0.045, 0));
    // The ring of the small arch on the end, and the relief over it.
    g.add(P(G.tor(0.07, 0.01, 4, 8, Math.PI), K.creamShade, sx * (W / 2 + 0.002), 0.155, 0, { r: [0, RIGHT, 0], noCast: true }));
    g.add(P(pierced(0.2, 0.1, 0.01, [[0, 0.016, 0.168, 0.068, 0]]), K.creamShade, sx * (W / 2 - 0.004), 0.285, 0, { r: [0, sx * RIGHT, 0], noCast: true }));
    g.add(P(G.box(0.004, 0.068, 0.168), K.creamDark, sx * (W / 2 + 0.001), 0.335, 0, { noCast: true }));
    for (const dz of [-0.054, -0.018, 0.018, 0.054]) g.add(P(G.cyl(0.009, 0.012, 0.044, 5), K.carved, sx * (W / 2 + 0.004), 0.327, dz, { noCast: true }));
  }
  g.add(P(archWall(R * 2, SPRING, BODY, D, [[0, R, SPRING]]), K.cream));

  // The frieze: a darker band all the way round, crowded with small figures.
  g.add(P(G.box(W + 0.008, 0.034, D + 0.008), K.creamDark, 0, 0.424, 0));
  for (const sz of [-1, 1]) {
    // The moulding round the great arch and its keystone.
    g.add(P(G.tor(R + 0.012, 0.012, 4, 14, Math.PI), K.creamShade, 0, SPRING, sz * (front + 0.002), { noCast: true }));
    g.add(P(frustum(0.03, 0.03, 0.042, 0.03, 0.046), K.creamShade, 0, SPRING + R - 0.006, sz * front));
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - PIER / 2);
      const figures = carvedGroup(sx * sz > 0);
      figures.position.set(x, 0.03, sz * front);
      figures.rotation.y = sz > 0 ? 0 : Math.PI;
      g.add(figures);
      // The relief over each group: a sunk panel with its row of small figures.
      g.add(P(pierced(0.13, 0.11, 0.01, [[0, 0.014, 0.102, 0.082, 0]]), K.creamShade, x, SPRING + 0.04, sz * (front - 0.004), { r: [0, sz > 0 ? 0 : Math.PI, 0], noCast: true }));
      g.add(P(G.box(0.102, 0.082, 0.004), K.creamDark, x, SPRING + 0.095, sz * (front + 0.001), { noCast: true }));
      for (const dx of [-0.03, 0, 0.03]) g.add(P(G.cyl(0.009, 0.012, 0.05, 5), K.carved, x + dx, SPRING + 0.085, sz * (front + 0.004), { noCast: true }));
    }
    for (let i = 0; i < 17; i++) g.add(P(G.box(0.014, 0.018 + (i % 3) * 0.004, 0.008), K.carved, (i - 8) * 0.038, 0.42, sz * (front + 0.006), { noCast: true }));
    g.add(...dentils(W, BODY - 0.004, sz * (front + 0.008), K.cream, { pitch: 0.03 }));
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 9; i++) g.add(P(G.box(0.008, 0.018 + (i % 3) * 0.004, 0.014), K.carved, sx * (W / 2 + 0.006), 0.42, (i - 4) * 0.038, { noCast: true }));
    const side = group(sx * (W / 2 + 0.008), 0, 0, ...dentils(D, BODY - 0.004, 0, K.cream, { pitch: 0.03 }));
    side.rotation.y = RIGHT;
    g.add(side);
  }
  g.add(...cornice(W, D, BODY, K.creamShade, { steps: 3, out: 0.04, h: 0.012 }));

  // The attic: pilasters and shields all the way round, a second cornice, and the terrace.
  const ATTIC = BODY + 0.036;
  g.add(P(G.box(0.62, 0.108, 0.32), K.cream, 0, ATTIC + 0.054, 0));
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.076;
      g.add(P(G.cyl(0.02, 0.02, 0.008, 6), K.carved, x, ATTIC + 0.056, sz * 0.161, { r: [RIGHT, 0, 0], noCast: true }));
      if (i) g.add(P(G.box(0.01, 0.094, 0.008), K.creamShade, x - 0.038, ATTIC + 0.054, sz * 0.161, { noCast: true }));
    }
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 0.076;
      g.add(P(G.cyl(0.02, 0.02, 0.008, 6), K.carved, sx * 0.311, ATTIC + 0.056, z, { r: [0, 0, RIGHT], noCast: true }));
      if (i) g.add(P(G.box(0.008, 0.094, 0.01), K.creamShade, sx * 0.311, ATTIC + 0.054, z - 0.038, { noCast: true }));
    }
  }
  const TOP = ATTIC + 0.108;
  g.add(...cornice(0.62, 0.32, TOP, K.creamShade, { steps: 2, out: 0.026, h: 0.01 }));
  g.add(P(G.box(0.66, 0.006, 0.36), K.stoneShade, 0, TOP + 0.022, 0, { noCast: true }));
  for (const sz of [-1, 1]) g.add(P(G.box(0.672, 0.024, 0.012), K.cream, 0, TOP + 0.032, sz * 0.18));
  for (const sx of [-1, 1]) g.add(P(G.box(0.012, 0.024, 0.348), K.cream, sx * 0.33, TOP + 0.032, 0));
  // Sightseers at the parapet, one of them with a telescope on a stand.
  const roof = TOP + 0.025;
  for (const [x, z, body, head] of [[-0.2, 0.1, K.red, SKIN[0]], [-0.12, 0.11, K.blue, SKIN[2]], [0.21, -0.09, '#ffcb47', SKIN[1]], [0.05, 0.1, '#2fb85a', SKIN[0]]]) {
    const who = group(x, roof, z, ...personParts(body, { head }));
    who.scale.setScalar(0.5);
    g.add(who);
  }
  g.add(P(G.cyl(0.004, 0.004, 0.05, 4), K.window, 0.26, roof + 0.025, 0.1, { noCast: true }));
  g.add(P(G.cyl(0.009, 0.012, 0.05, 6), gold(), 0.26, roof + 0.056, 0.115, { r: [1.2, 0, 0], noCast: true }));

  // Posts and chains round the foot of it, and the flame under the arch.
  const post = turned([[0, 0], [0.011, 0], [0.008, 0.012], [0.007, 0.034], [0.011, 0.04], [0.006, 0.048], [0, 0.05]], 6);
  const IRON = '#4b3f52';
  // They follow the island's edge round each end; the way through the great arch stays open.
  const RING = [[0.217, 0.279], [0.332, 0.212], [0.399, 0.097], [0.399, -0.097], [0.332, -0.212], [0.217, -0.279]];
  for (const sx of [-1, 1]) {
    RING.forEach(([x, z], i) => {
      g.add(P(post, IRON, sx * x, 0.014, z, { noCast: true }));
      if (!i) return;
      const [px, pz] = RING[i - 1];
      g.add(P(bar([[sx * px, 0.056, pz], [sx * (px + x) / 2, 0.036, (pz + z) / 2], [sx * x, 0.056, z]], 0.003, { sides: 3 }), IRON, 0, 0, 0, { noCast: true }));
    });
  }
  g.add(P(G.cyl(0.05, 0.056, 0.008, 10), K.creamDark, 0, 0.034, 0, { noCast: true }));
  g.add(P(G.cyl(0.02, 0.026, 0.008, 8), '#8a5a3c', 0, 0.042, 0, { noCast: true }));
  const flame = live(P(G.cone(0.016, 0.05, 5), glow('#ffb347', '#ff7a1a', 1.2), 0, 0.07, 0, { noCast: true }));
  g.add(flame);

  const flag = live(group(0, SPRING + R - 0.012, 0));
  [[K.blue, -0.085], [K.white, 0], [K.red, 0.085]].forEach(([c, x]) => flag.add(P(G.box(0.085, 0.2, 0.012), c, x, -0.1, 0, { noCast: true })));
  g.add(flag);
  g.userData.tick = (env, ph) => {
    flag.rotation.x = Math.sin(env.t * 1.6 + ph) * 0.12;
    const lick = 0.85 + Math.abs(Math.sin(env.t * 9 + ph)) * 0.35;
    flame.scale.set(1, lick, 1);
    flame.position.y = 0.046 + 0.025 * lick;
  };
  return g;
}

/** One great arch with the tricolour hanging in it: blue to the west, red to the east. */
export function triumphArch() {
  if (crafted()) return triumphArchFine();
  const g = group();
  g.add(P(G.box(0.8, 0.03, 0.48), K.creamShade, 0, 0.015, 0));
  g.add(P(archWall(0.66, 0.03, 0.45, 0.36, [[0, 0.155, 0.24]]), K.cream));
  g.add(P(G.box(0.72, 0.04, 0.42), K.creamShade, 0, 0.47, 0));
  g.add(P(G.box(0.62, 0.12, 0.32), K.cream, 0, 0.55, 0));
  g.add(P(G.box(0.68, 0.03, 0.38), K.creamShade, 0, 0.625, 0));
  for (const sx of [-1, 1]) {
    g.add(P(G.box(0.016, 0.2, 0.12), K.creamDark, sx * 0.331, 0.13, 0, { noCast: true }));
    for (const sz of [-1, 1]) {
      g.add(P(G.box(0.14, 0.13, 0.018), K.creamDark, sx * 0.245, 0.2, sz * 0.182, { noCast: true }));
      g.add(P(G.box(0.12, 0.05, 0.018), K.creamDark, sx * 0.245, 0.37, sz * 0.182, { noCast: true }));
    }
  }
  const flag = group(0, 0.385, 0);
  [[K.blue, -0.085], [K.white, 0], [K.red, 0.085]].forEach(([c, x]) => flag.add(P(G.box(0.085, 0.22, 0.012), c, x, -0.11, 0, { noCast: true })));
  flag.userData.live = true;
  g.add(flag);
  g.userData.tick = (env, ph) => {
    flag.rotation.x = Math.sin(env.t * 1.6 + ph) * 0.12;
  };
  return g;
}

/**
 * A cathedral lying west to east: twin towers and a rose window at the west front, a long nave
 * crossed by a transept, a spire over the crossing, a round apse at the east end.
 */
export function cathedral() {
  const g = group();
  const rose = glow('#7fd0f0', '#ff7fb0', 0.5);
  for (const sz of [-1, 1]) {
    g.add(P(G.box(0.2, 0.86, 0.2), K.stone, -0.48, 0.43, sz * 0.17));
    g.add(P(G.box(0.23, 0.03, 0.23), K.stoneShade, -0.48, 0.875, sz * 0.17));
    g.add(P(G.box(0.014, 0.24, 0.07), K.window, -0.583, 0.66, sz * 0.17, { noCast: true }));
    g.add(P(G.box(0.014, 0.1, 0.07), K.window, -0.583, 0.06, sz * 0.17, { noCast: true }));
    for (const x of [-0.2, 0.3]) g.add(P(G.box(0.035, 0.24, 0.09), K.stoneShade, x, 0.12, sz * 0.2));
    g.add(P(G.cyl(0.05, 0.05, 0.014, 10), rose, 0.1, 0.24, sz * 0.287, { noCast: true, r: [RIGHT, 0, 0] }));
  }
  g.add(P(G.box(0.16, 0.42, 0.16), K.stone, -0.48, 0.21, 0));
  g.add(P(G.cyl(0.075, 0.075, 0.016, 12), rose, -0.563, 0.3, 0, { r: [0, 0, RIGHT], noCast: true }));
  g.add(P(G.box(0.014, 0.12, 0.08), K.window, -0.563, 0.07, 0, { noCast: true }));
  g.add(P(G.box(0.82, 0.34, 0.26), K.stone, 0.03, 0.17, 0));
  g.add(P(frustum(0.82, 0.28, 0.82, 0.02, 0.17), K.slate, 0.03, 0.34, 0));
  g.add(P(G.box(0.24, 0.34, 0.58), K.stone, 0.1, 0.17, 0));
  g.add(P(frustum(0.26, 0.58, 0.02, 0.58, 0.17), K.slate, 0.1, 0.34, 0));
  g.add(P(G.cyl(0.13, 0.13, 0.34, 8), K.stone, 0.44, 0.17, 0));
  g.add(P(G.cone(0.14, 0.17, 8), K.slate, 0.44, 0.425, 0));
  g.add(P(G.cone(0.045, 0.74, 6), K.slateDark, 0.1, 0.86, 0));
  g.add(P(G.box(0.07, 0.05, 0.07), K.slateDark, 0.1, 0.5, 0));
  return g;
}

/** A black cat sitting, front to +z, about 0.12 tall. */
const catParts = () => {
  const coat = '#2b2633';
  const eye = glow('#ffe27a', '#ffd000', 1);
  return [
    P(G.sph(1, 7, 5), coat, 0, 0.036, 0, { s: [0.03, 0.04, 0.034] }),
    P(G.sph(0.025, 7, 5), coat, 0, 0.09, 0.012),
    ...[-1, 1].flatMap((s) => [
      P(G.cone(0.011, 0.024, 4), coat, s * 0.015, 0.117, 0.012, { noCast: true }),
      P(G.sph(0.006, 5, 4), eye, s * 0.01, 0.094, 0.034, { noCast: true }),
    ]),
    P(G.box(0.009, 0.009, 0.07), coat, 0.024, 0.014, -0.046, { r: [0.5, 0.4, 0], noCast: true }),
  ];
};

/**
 * A red windmill whose sails turn across all four tiles. With `cat`, a black cat sits on the cap,
 * and when the face is finished it takes a ride on a sail, which goes round a good deal faster
 * than it had in mind; it does so again every `every` seconds.
 */
export function moulin({ cat = false, every = 14 } = {}) {
  const g = group();
  g.add(P(G.cyl(0.19, 0.22, 0.1, 8), K.cream, 0, 0.05, 0));
  g.add(P(G.cyl(0.11, 0.17, 0.36, 8), K.red, 0, 0.28, 0));
  g.add(P(G.cyl(0.128, 0.128, 0.03, 8), K.white, 0, 0.34, 0));
  g.add(P(G.cone(0.155, 0.15, 8), K.redDark, 0, 0.535, 0));
  g.add(P(G.box(0.07, 0.11, 0.02), K.ironDark, 0, 0.155, 0.168, { r: [-0.16, 0, 0], noCast: true }));
  g.add(P(G.box(0.05, 0.05, 0.02), K.white, 0, 0.26, 0.146, { r: [-0.16, 0, 0], noCast: true }));
  const sails = group(0, 0.47, 0.17);
  const blades = [];
  for (let i = 0; i < 4; i++) {
    const blade = group();
    blade.rotation.z = i * RIGHT;
    blade.add(P(G.box(0.026, 0.38, 0.016), K.ironDark, 0, 0.19, 0));
    blade.add(P(G.box(0.1, 0.26, 0.008), K.white, 0.06, 0.24, 0));
    for (const y of [0.15, 0.24, 0.33]) blade.add(P(G.box(0.1, 0.012, 0.012), K.red, 0.06, y, 0.002, { noCast: true }));
    sails.add(blade);
    blades.push(blade);
  }
  sails.add(P(G.sph(0.03, 6, 4), gold(), 0, 0, 0.012));
  sails.userData.live = true;
  g.add(sails);
  let sitting = null;
  let riding = null;
  if (cat) {
    sitting = ghost(fuse('cat', catParts));
    sitting.position.set(0, 0.585, 0.02);
    g.add(sitting);
    riding = ghost(fuse('cat', catParts));
    riding.position.set(0.06, 0.25, 0.012);
    riding.visible = false;
    blades[0].add(riding);
  }
  const RIDE = 6.5;
  g.userData.tick = (env, ph) => {
    const c = cat ? cycle(sinceOf(env), 0.3, every) : -1;
    // the ride: six turns more than the sails would have made, gathering speed and losing it again
    const k = c < 0 ? 0 : Math.min(1, c / RIDE);
    sails.rotation.z = env.t * (0.8 + env.party * 2.5) + ph + Math.PI * 12 * (k - Math.sin(Math.PI * 2 * k) / (Math.PI * 2));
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
  g.userData.tick({ t: 0, since: -1, party: 0 }, 0);
  return g;
}

/** A small white basilica: one tall dome between two little ones, a bell tower behind. */
export function basilica() {
  const g = group();
  g.add(P(G.box(0.28, 0.16, 0.2), K.white, 0, 0.08, 0));
  g.add(P(G.cyl(0.062, 0.062, 0.08, 8), K.white, 0, 0.2, 0));
  g.add(P(G.sph(0.068, 8, 6), K.white, 0, 0.27, 0, { s: [1, 1.5, 1] }));
  g.add(P(G.cone(0.014, 0.06, 4), gold(), 0, 0.4, 0));
  for (const sx of [-1, 1]) {
    g.add(P(G.sph(0.04, 7, 5), K.white, sx * 0.095, 0.18, 0.06, { s: [1, 1.4, 1] }));
    g.add(P(G.box(0.05, 0.09, 0.012), K.window, sx * 0.08, 0.05, 0.102, { noCast: true }));
  }
  g.add(P(G.box(0.05, 0.09, 0.012), K.window, 0, 0.05, 0.102, { noCast: true }));
  g.add(P(G.box(0.07, 0.34, 0.07), K.white, 0, 0.17, -0.13));
  g.add(P(G.cone(0.05, 0.1, 4), K.creamShade, 0, 0.39, -0.13, { r: [0, Math.PI / 4, 0] }));
  return g;
}

/** A golden dome on a drum on a square church. */
export function domeChurch() {
  const g = group();
  g.add(P(G.box(0.6, 0.26, 0.6), K.cream, 0, 0.13, 0));
  g.add(P(G.box(0.66, 0.035, 0.66), K.creamShade, 0, 0.275, 0));
  for (const [x, z, w, d] of [[0, 0.32, 0.26, 0.08], [0, -0.32, 0.26, 0.08], [0.32, 0, 0.08, 0.26], [-0.32, 0, 0.08, 0.26]]) {
    g.add(P(G.box(w, 0.3, d), K.cream, x, 0.15, z));
    g.add(P(G.box(w === 0.26 ? 0.1 : 0.014, 0.17, d === 0.26 ? 0.1 : 0.014), K.window, x * 1.13, 0.1, z * 1.13, { noCast: true }));
  }
  g.add(P(G.cyl(0.22, 0.23, 0.2, 12), K.cream, 0, 0.39, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(P(G.box(0.03, 0.13, 0.014), K.window, Math.sin(a) * 0.225, 0.39, Math.cos(a) * 0.225, { r: [0, a, 0], noCast: true }));
  }
  g.add(P(G.cyl(0.25, 0.25, 0.03, 12), K.slate, 0, 0.505, 0));
  g.add(P(G.dome(0.22, 12, 5), gold(), 0, 0.52, 0, { s: [1, 1.25, 1] }));
  g.add(P(G.cyl(0.05, 0.06, 0.09, 8), K.cream, 0, 0.83, 0));
  g.add(P(G.cone(0.035, 0.22, 6), gold(), 0, 0.985, 0));
  return g;
}

/** A long low wing with a slate roof and a gate in the middle, along local X. */
export function longHall({ length = 1.7 } = {}) {
  const g = group();
  g.add(P(G.box(length, 0.2, 0.22), K.cream, 0, 0.1, 0));
  g.add(P(frustum(length, 0.24, length - 0.06, 0.06, 0.1), K.slate, 0, 0.2, 0));
  const n = Math.max(2, Math.round(length / 0.2));
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + ((i + 0.5) * length) / n;
    if (Math.abs(x) < 0.2) continue;
    g.add(P(G.box(0.07, 0.09, 0.014), K.window, x, 0.1, 0.112, { noCast: true }));
    g.add(P(G.box(0.05, 0.05, 0.05), K.cream, x, 0.25, 0.07));
  }
  g.add(P(G.box(0.3, 0.3, 0.28), K.cream, 0, 0.15, 0));
  g.add(P(frustum(0.34, 0.3, 0.02, 0.3, 0.12), K.slateDark, 0, 0.3, 0));
  g.add(P(archWall(0.16, 0, 0.2, 0.3, [[0, 0.06, 0.1]]), K.creamDark, 0, 0, 0));
  return g;
}

// ---------------------------------------------------------------- smaller things

/** Steps going down toward +z from `steps * rise` to the ground. */
export function stairs({ steps = 8, width = 0.22, run = 0.075, rise = 0.024, color = K.cream } = {}) {
  const g = group();
  for (let i = 0; i < steps; i++) {
    const h = (steps - i) * rise;
    g.add(P(G.box(width, h, run), i % 2 ? color : K.creamShade, 0, h / 2, i * run + run / 2));
  }
  for (const sx of [-1, 1]) g.add(P(G.box(0.02, 0.02, steps * run), K.ironDark, sx * (width / 2 + 0.01), (steps * rise) / 2 + 0.04, (steps * run) / 2, { r: [Math.atan2(steps * rise, steps * run), 0, 0], noCast: true }));
  return g;
}

/** Little cars going round a roundabout of radius r. */
export function traffic({ r = 0.52, n = 5 } = {}) {
  const g = group();
  const ring = group();
  const colors = [K.red, '#ffd24d', K.white, '#3fb8a8', '#ff8f6e', K.blue];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.35;
    const car = group(Math.sin(a) * r, 0, Math.cos(a) * r);
    car.rotation.y = a; // nose along the direction of travel
    car.add(P(G.box(0.11, 0.04, 0.06), colors[i % colors.length], 0, 0.03, 0));
    car.add(P(G.box(0.055, 0.03, 0.052), '#cfeaf5', -0.008, 0.062, 0));
    ring.add(car);
  }
  ring.userData.live = true;
  g.add(ring);
  g.userData.tick = (env, ph) => {
    ring.rotation.y = env.t * 0.45 + ph;
  };
  return g;
}

/** Three rows of vines along local X. */
export function vines() {
  const g = group();
  for (let row = 0; row < 3; row++) {
    const z = (row - 1) * 0.09;
    g.add(P(G.box(0.36, 0.012, 0.05), '#c98f6b', 0, 0.006, z, { noCast: true }));
    for (let i = 0; i < 5; i++) g.add(P(G.ico(0.034, 0), i % 2 ? '#4fae5c' : '#74c765', -0.15 + i * 0.075, 0.04, z));
  }
  return g;
}

/** A battery of three bronze cannons pointing to +z. */
export function cannons() {
  const g = group();
  for (const x of [-0.14, 0, 0.14]) {
    g.add(P(G.cyl(0.018, 0.026, 0.14, 6), '#5f7a66', x, 0.05, 0.02, { r: [RIGHT - 0.25, 0, 0] }));
    for (const sx of [-1, 1]) g.add(P(G.cyl(0.03, 0.03, 0.014, 8), K.ironDark, x + sx * 0.034, 0.03, -0.02, { r: [0, 0, RIGHT] }));
  }
  return g;
}
