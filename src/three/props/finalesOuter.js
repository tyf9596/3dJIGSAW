// Little scenes for the West, the South and the North (see finales.js for what a little scene
// is). Each is a prop placed in the middle of its face, written in the face's own coordinates,
// and a plain function of `env.since`. Everything exported from here is a prop.
import { G, P, group, mat, glow } from '../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, dice, live, ghost, fuse, personParts, SKIN, STILL, along, pathLength, span,
  runAlong, flight, perched, burst, burstPose, lerp, cycle, WATER_DROPS,
} from './act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 8, h = 6) => P(G.sph(r, w, h), c, x, y, z, o);
const FLAT = { noCast: true };
/** Light and mist take no shadow. */
const soft = (m) => {
  m.traverse((n) => {
    n.receiveShadow = false;
  });
  return m;
};
const PUFF = () => mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false });
const gold = () => glow('#ffcb47', '#ffab00', 0.6);
/** Where the water lies under a prop that stands on the land. */
const WATER = -0.076;
const at = { x: 0, y: 0, z: 0, heading: 0 };

/** A peg person with both arms up. */
const armsUp = (body, options) => [
  ...personParts(body, options),
  box(0.012, 0.07, 0.012, body, -0.03, 0.125, 0, { r: [0, 0, 0.5], noCast: true }),
  box(0.012, 0.07, 0.012, body, 0.03, 0.125, 0, { r: [0, 0, -0.5], noCast: true }),
];

/** A fish, nose toward +X, about 0.25 long. */
function fishParts(body, fin) {
  return [
    P(G.sph(1, 9, 6), body, 0, 0, 0, { s: [0.11, 0.05, 0.034] }),
    box(0.06, 0.07, 0.012, fin, -0.125, 0.018, 0, { r: [0, 0, 0.6] }),
    box(0.06, 0.07, 0.012, fin, -0.125, -0.018, 0, { r: [0, 0, -0.6] }),
    box(0.06, 0.03, 0.01, fin, -0.005, 0.052, 0, { r: [0, 0, -0.2], noCast: true }),
    ...[-1, 1].flatMap((s) => [ball(0.011, '#ffffff', 0.07, 0.012, s * 0.026, FLAT, 6, 5), ball(0.006, '#1d1a26', 0.076, 0.012, s * 0.033, FLAT, 5, 4)]),
  ];
}

/** Leaps a fish from one spot on the water to another: k runs 0 to 1. */
function leap(fish, k, from, to, h) {
  fish.visible = k > 0 && k < 1;
  if (!fish.visible) return;
  fish.position.set(lerp(from[0], to[0], k), WATER - 0.03 + Math.sin(k * Math.PI) * h, lerp(from[1], to[1], k));
  fish.rotation.set(0, Math.atan2(to[0] - from[0], to[1] - from[1]) - RIGHT, Math.cos(k * Math.PI) * 1.1);
}

// ---------------------------------------------------------------- the West

/**
 * The Arc de Triomphe: three parachutes in blue, white and red come down onto the roof of the
 * arch (`top` up), one after the other; whoever lands folds the canopy and jumps about. They are
 * back in the sky every `every` seconds.
 */
export function paraDrop({ top = 0.815, every = 14 } = {}) {
  const g = group();
  const jumpers = ['#3a6fd4', '#fffaf0', '#e4483c'].map((tint, i) => {
    const j = group();
    const man = fuse(`jumper|${i}`, () => armsUp('#27376b', { head: SKIN[i] }));
    man.scale.setScalar(1.3);
    const chute = fuse(`chute|${tint}`, () => [
      P(G.dome(0.15, 10, 4), tint, 0, 0.4, 0, { s: [1, 0.7, 1] }),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => box(0.005, 0.22, 0.005, tint, sx * 0.065, 0.3, sz * 0.065, { r: [sz * 0.36, 0, -sx * 0.36], noCast: true })),
    ]);
    j.add(man, chute);
    j.visible = false;
    g.add(ghost(live(j)));
    return { j, chute, z: (i - 1) * 0.27 };
  });
  span(g, [[-0.3, 2.4, -0.5], [0.3, 2.4, 0.5]]);
  const FALL = 4.2;
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0.3, every);
    jumpers.forEach(({ j, chute, z }, i) => {
      const u = c - i * 0.8;
      const gone = smooth((c - (every - 1.6)) / 0.4);
      j.visible = c >= 0 && u > 0 && gone < 1;
      if (!j.visible) return;
      const fall = clamp01(u / FALL);
      const down = u >= FALL;
      const sway = (1 - fall) * Math.sin(u * 2.2 + i * 2);
      const hop = down ? Math.abs(Math.sin((u - FALL) * 7)) * 0.045 * (1 - smooth((u - FALL - 2) / 3)) : 0;
      j.position.set(sway * 0.16, top + (1 - fall) * 1.6 + hop, z + sway * 0.05 * (i - 1));
      j.rotation.z = sway * -0.25;
      j.scale.setScalar(1 - gone);
      const open = down ? 1 - smooth((u - FALL) / 0.7) : 1;
      chute.visible = open > 0.02;
      chute.scale.set(1 + (1 - open) * 0.5, open, 1 + (1 - open) * 0.5);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Isle of Swans: swans on the river at `water` ([x, z]). When the face is finished they take
 * off, wheel twice round the statue at `statue`, whose torch (at `torch`, [x, y, z]) blazes up
 * while they do, and come down on the water again. They go round again every `every` seconds.
 */
export function swanLake({ water = [-0.5, 0.84], statue = [-0.56, 0.4], torch = [-0.56, 1.25, 0.535], every = 16 } = {}) {
  const g = group();
  const white = '#fffaf0';
  const swan = (x, z, k) => [
    P(G.sph(1, 8, 5), white, x, 0.028 * k, z, { s: [0.06 * k, 0.034 * k, 0.04 * k] }),
    box(0.016 * k, 0.075 * k, 0.016 * k, white, x + 0.045 * k, 0.07 * k, z, { r: [0, 0, -0.25] }),
    ball(0.017 * k, white, x + 0.058 * k, 0.11 * k, z, null, 6, 5),
    box(0.022 * k, 0.008 * k, 0.012 * k, '#ff9a3c', x + 0.08 * k, 0.106 * k, z, FLAT),
    box(0.03 * k, 0.022 * k, 0.03 * k, white, x - 0.06 * k, 0.046 * k, z, { r: [0, 0, 0.6] }),
  ];
  const afloat = ghost(fuse('swans', () => [[0, 0], [-0.13, 0.05], [-0.13, -0.05], [-0.26, 0.1], [-0.26, -0.1]].flatMap(([x, z]) => swan(x, z, 1.35))));
  g.add(afloat);
  const flying = flight({ key: 'swans', n: 5, spread: 0.15, body: white, wing: '#ece5d3', size: 2.3 });
  flying.visible = false;
  g.add(flying);
  const flame = soft(ghost(live(ball(1, glow('#ffd24d', '#ff8a1f', 1.2), torch[0], torch[1], torch[2], FLAT))));
  flame.visible = false;
  g.add(flame);
  // two stars of rays, crossed, so that it blazes from whichever side it is seen
  const rays = soft(ghost(fuse('torch-rays', () => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(0.42, 0.012, 0.012, glow('#ffe27a', '#ffb300', 1), 0, 0, 0,
    { r: [0, i < 4 ? 0 : RIGHT, (i * Math.PI) / 4], noCast: true })))));
  rays.position.set(torch[0], torch[1], torch[2]);
  rays.visible = false;
  g.add(rays);
  span(g, [[statue[0] - 0.42, 1.4, statue[1] - 0.42], [statue[0] + 0.42, 1.4, 0.95]]);
  const R = 0.38;
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.6, every);
    const up = c >= 0 && c < 8.6;
    afloat.visible = !up;
    afloat.position.set(water[0] + Math.sin(env.t * 0.3 + ph) * 0.03, WATER + Math.sin(env.t * 2 + ph) * 0.003, water[1]);
    flying.visible = up;
    if (up) {
      const u = c / 8.6;
      const k = smooth(u / 0.22) * (1 - smooth((u - 0.78) / 0.22));
      const b = 0.9 + u * TAU * 2;
      flying.position.set(
        lerp(water[0], statue[0] + Math.sin(b) * R, k),
        lerp(WATER + 0.05, 1.12 + Math.sin(u * TAU * 2) * 0.1, k),
        lerp(water[1], statue[1] + Math.cos(b) * R, k),
      );
      flying.rotation.set(0, b + RIGHT, 0.3 * k);
      flying.userData.flap(env.t);
    }
    // The torch: alight once the face is done, and a blaze while the swans are round it.
    const blaze = s < 0 ? 0 : 0.35 + 0.65 * (up ? smooth(c / 1.5) * (1 - smooth((c - 7) / 1.6)) : 0);
    flame.visible = blaze > 0;
    rays.visible = blaze > 0.4;
    flame.scale.setScalar(Math.max(0.001, 0.035 + blaze * (0.05 + Math.sin(env.t * 17) * 0.012)));
    rays.rotation.z = env.t * 1.3;
    rays.scale.setScalar(blaze * (1 + Math.sin(env.t * 9) * 0.15));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A park full of children's balloons let go at once: three bunches rise from the lawn and are
 * gone over the roofs, when the face is finished and every `every` seconds after. They keep
 * clear of the middle (`hole` wide), where something bigger flies.
 */
export function balloonRelease({ r = 0.84, hole = 0.46, every = 12, top = 2.3 } = {}) {
  const g = group();
  const sets = ['#e4483c', '#ffcb47', '#3a6fd4'].map((tint, k) => {
    const set = soft(ghost(fuse(`toy-balloons|${k}|${r}|${hole}`, () => [0, 1, 2, 3, 4, 5].flatMap((i) => {
      const a = (-0.12 + 1.24 * dice(i * 3.7 + k * 11)) * Math.PI; // the near half, and round to the sides
      const d = hole + (r - hole) * dice(i * 5.3 + k * 7 + 1);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const y = dice(i + k * 3) * 0.3;
      return [
        ball(0.05, tint, x, y + 0.26, z, { s: [1, 1.2, 1] }),
        P(G.cone(0.012, 0.02, 4), tint, x, y + 0.195, z, FLAT),
        box(0.004, 0.18, 0.004, '#fffaf0', x, y + 0.1, z, FLAT),
      ];
    }))));
    set.visible = false;
    g.add(set);
    return set;
  });
  span(g, [[-r, top, -0.3], [r, top, r]]);
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0.3, every);
    sets.forEach((set, k) => {
      const u = (c - k * 0.7) / 6;
      set.visible = c >= 0 && u > 0 && u < 1;
      if (!set.visible) return;
      const grown = smooth(u / 0.08);
      set.scale.set(1, grown, 1);
      set.position.set(Math.sin(u * 5 + k * 2) * 0.05, u * u * top, Math.cos(u * 4 + k) * 0.03);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A fish as big as a rowing boat jumps clean over one: `over` is where it leaves the water and
 * where it goes in again (both [x, z]), `start` seconds after the face is finished and every
 * `every` after; every other time it comes back the other way.
 */
export function fishLeap({ over = [[-0.2, 0], [0.2, 0]], h = 0.42, start = 0.6, every = 9, size = 1.5, body = '#ff8a2a', fin = '#ffc24d' } = {}) {
  const g = group();
  const [from, to] = over;
  const fish = ghost(fuse(`fish|${body}|${fin}`, () => fishParts(body, fin)));
  fish.rotation.order = 'YXZ';
  fish.scale.setScalar(size);
  fish.visible = false;
  g.add(fish);
  const splashes = [0, 1].map(() => {
    const sp = burst('water', WATER_DROPS, 0.22);
    g.add(sp);
    return sp;
  });
  span(g, [[from[0], h, from[1]], [to[0], h, to[1]]]);
  const T = 1.25;
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, start, every);
    const back = c >= 0 && Math.floor((s - start) / every) % 2 === 1;
    const a = back ? to : from;
    const b = back ? from : to;
    leap(fish, c < 0 ? -1 : c / T, a, b, h);
    burstPose(splashes[0], c < 0 ? -1 : c / 0.5, a[0], WATER + 0.02, a[1], { size: 0.16, height: 0.14 });
    burstPose(splashes[1], c < 0 ? -1 : (c - T + 0.08) / 0.55, b[0], WATER + 0.02, b[1], { size: 0.2, height: 0.16 });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * La Défense at five o'clock: paper darts by the dozen out of the office windows. They loop round
 * the towers and, twice a lap, straight through the hollow of the great arch, which stands in the
 * middle of the face with its opening along X.
 */
export function paperPlanes({ wide = 0.8, side = 0.36, low = 0.5, high = 0.55 } = {}) {
  const g = group();
  const BIG = 1.7;
  const sets = ['#fffaf0', '#ffd24d', '#ff8fb0'].map((tint, k) => {
    const set = ghost(fuse(`darts|${k}`, () => [0, 1, 2, 3].flatMap((i) => {
      const x = (dice(i * 3.1 + k * 5) - 0.5) * 0.16;
      const y = (dice(i * 4.7 + k * 3) - 0.5) * 0.12;
      const z = (dice(i * 7.3 + k) - 0.5) * 0.24;
      return [
        P(G.cone(0.034, 0.1, 3), tint, x, y, z, { r: [RIGHT, 0, 0], s: [1, 1, 0.16], noCast: true }),
        box(0.006, 0.02, 0.08, tint, x, y - 0.01, z, FLAT),
      ];
    })));
    set.rotation.order = 'YXZ';
    set.visible = false;
    g.add(set);
    return set;
  });
  span(g, [[-wide - 0.1, low + high, -side - 0.1], [wide + 0.1, low + high, side + 0.1]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const out = smooth(s / 1.2);
    sets.forEach((set, k) => {
      set.visible = s >= 0;
      if (!set.visible) return;
      const a = s * 0.75 + (k * TAU) / 3;
      const s2 = Math.sin(2 * a);
      const dx = -wide * Math.sin(a);
      const dz = side * 6 * s2 * s2 * Math.cos(2 * a);
      const dy = -high * Math.sin(2 * a);
      set.position.set(wide * Math.cos(a), low + high * Math.cos(a) ** 2, side * s2 ** 3);
      set.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), Math.sin(a * 3 + k) * 0.25);
      set.scale.setScalar(Math.max(0.001, out * BIG));
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The fashion house on the night of the show. Four photographers stand round the gown; when the
 * face is finished their flashes go off like a storm, a ribbon comes off the spool and winds
 * round and round the dress (which stands at `gown`, [x, z]), and the perfume (its top at
 * `scent`) puffs.
 */
export function couture({ gown = [0, -0.04], scent = [0.64, 0.62, -0.62] } = {}) {
  const g = group();
  const PRESS = [[-0.9, 0.14], [0.9, 0], [0.2, 0.93], [-0.25, 0.93]];
  const BIG = 1.5; // the press are built small about the middle of the face and shown this much bigger
  const press = ghost(fuse('press', () => PRESS.flatMap(([px, pz], i) => {
    const x = px / BIG;
    const z = pz / BIG;
    const n = Math.hypot(gown[0] - px, gown[1] - pz);
    const fx = (gown[0] - px) / n;
    const fz = (gown[1] - pz) / n;
    return [
      ...personParts(['#3b3350', '#4d618c', '#5d4a3a', '#2f5d57'][i], { head: SKIN[i % 3], hat: i % 2 ? '#2b2633' : null, x, z }),
      box(0.04, 0.03, 0.04, '#1d1a26', x + fx * 0.035, 0.115, z + fz * 0.035, FLAT),
    ];
  })));
  press.scale.setScalar(BIG);
  g.add(press);
  const flashes = PRESS.map(([x, z]) => {
    const n = Math.hypot(gown[0] - x, gown[1] - z);
    const f = soft(ghost(fuse('flash', () => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(0.3, 0.02, 0.02, glow('#ffffff', '#ffffff', 1.4), 0, 0, 0,
      { r: [0, i < 4 ? 0 : RIGHT, (i * Math.PI) / 4], noCast: true })))));
    f.position.set(x + ((gown[0] - x) / n) * 0.1, 0.115 * BIG, z + ((gown[1] - z) / n) * 0.1);
    f.visible = false;
    g.add(f);
    return f;
  });
  // the ribbon: a spiral that narrows as it climbs, as the dress does
  const ribbon = ghost(fuse('ribbon', () => Array.from({ length: 24 }, (_, i) => {
    const a = i * 0.42;
    const r = 0.64 - i * 0.012;
    return box(0.03, 0.05, 0.2, '#3a6fd4', Math.cos(a) * r, 0.42 + i * 0.036, Math.sin(a) * r, { r: [0.1, -a, 0], noCast: true });
  })));
  ribbon.position.set(gown[0], 0, gown[1]);
  ribbon.visible = false;
  g.add(ribbon);
  const puffs = [0, 1].map(() => {
    const p = soft(ghost(live(ball(1, mat('#ffc7dc', { transparent: true, opacity: 0.6, depthWrite: false }), scent[0], scent[1], scent[2], FLAT))));
    p.visible = false;
    g.add(p);
    return p;
  });
  span(g, [[-0.9, 1.2, -0.9], [0.9, 1.2, 0.92]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    // The flashes: a storm for the first seconds, then one now and again.
    const rate = s < 7 ? 3.3 : 0.9;
    flashes.forEach((f, i) => {
      const u = (s * rate * (1 + i * 0.13) + i * 0.37) % 1;
      f.visible = s >= 0 && u < (s < 7 ? 0.22 : 0.07);
      if (f.visible) f.scale.setScalar(0.6 + dice(Math.floor(s * rate) + i) * 0.7);
    });
    ribbon.visible = s >= 0;
    if (ribbon.visible) {
      const out = smooth(s / 1.5);
      ribbon.rotation.y = -s * 2.4;
      ribbon.position.y = Math.sin(s * 1.3) * 0.06 - (1 - out) * 0.3;
      ribbon.scale.set(1.5 - 0.5 * out, Math.max(0.001, out), 1.5 - 0.5 * out);
    }
    puffs.forEach((p, i) => {
      const u = (s * 0.6 + i * 0.5) % 1;
      p.visible = s >= 0;
      if (!p.visible) return;
      p.position.set(lerp(scent[0], scent[0] * 0.45, u), scent[1] + u * 0.2, lerp(scent[2], scent[2] * 0.45, u));
      p.scale.setScalar(Math.max(0.001, Math.sin(u * Math.PI) * 0.11));
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the South

/**
 * The pastry shop has ants. When the face is finished they march across it along Z = `z`, west
 * to east, six of them, and three are carrying something off: a macaron, a strawberry, a lump of
 * sugar. They are back for more every `every` seconds.
 */
export function antParade({ z = 0.9, every = 13 } = {}) {
  const g = group();
  const dark = '#3a2a2a';
  const ant = (x) => [
    ball(0.024, dark, x - 0.04, 0.03, 0, { s: [1.2, 0.9, 0.9] }),
    ball(0.015, dark, x, 0.028, 0),
    ball(0.019, dark, x + 0.034, 0.034, 0),
    ...[-0.018, 0, 0.018].map((dx) => box(0.005, 0.022, 0.085, dark, x + dx, 0.012, 0, FLAT)),
    ...[-1, 1].map((s) => box(0.004, 0.03, 0.004, dark, x + 0.05, 0.06, s * 0.01, { r: [0, 0, -0.6], noCast: true })),
  ];
  const LOAD = [
    (x) => [cyl(0.045, 0.04, 0.02, 10, '#ff9fc4', x, 0.07, 0), cyl(0.042, 0.042, 0.012, 10, '#fff3e0', x, 0.086, 0, FLAT), cyl(0.04, 0.045, 0.02, 10, '#ff9fc4', x, 0.102, 0)],
    (x) => [P(G.cone(0.036, 0.07, 6), '#e4483c', x, 0.095, 0, { r: [Math.PI, 0, 0] }), box(0.03, 0.006, 0.03, '#2fb85a', x, 0.132, 0, FLAT)],
    (x) => [box(0.055, 0.055, 0.055, '#ffffff', x, 0.088, 0, { r: [0, 0.4, 0] })],
  ];
  const sets = [0, 1].map((k) => {
    const set = ghost(fuse(`ants|${k}`, () => [0, 1, 2].flatMap((i) => {
      const x = -(i * 2 + k) * 0.115;
      return k === 0 ? [...ant(x), ...LOAD[i](x)] : ant(x);
    })));
    set.scale.setScalar(1.7);
    set.visible = false;
    g.add(set);
    return set;
  });
  span(g, [[-1, 0.2, z], [1, 0.2, z]]);
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0.6, every);
    const x = -1.05 + c * 0.3;
    sets.forEach((set, k) => {
      set.visible = c >= 0 && x < 2.4;
      if (!set.visible) return;
      set.position.set(x, Math.abs(Math.sin(c * 11 + k * RIGHT)) * 0.012, z);
      set.rotation.z = Math.sin(c * 11 + k * RIGHT) * 0.04;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Pétanque. A boule comes over from the south, lands with a thud and rolls up beside the jack;
 * the team that threw it jumps about, the other player cannot look, and then one of them has to
 * go and fetch it: it is twice his size, and he staggers off with it over his head. The next
 * throw comes `every` seconds after the last.
 */
export function carreau({ rest = [-0.03, 0.3], every = 13 } = {}) {
  const g = group();
  const R = 0.2;
  const LAND = [rest[0], 0.56];
  const boule = ghost(fuse('boule|thrown', () => [
    ball(R, '#d99a4e', 0, 0, 0, null, 14, 10),
    P(G.tor(R + 0.001, 0.007, 3, 20), '#8a5a2a', 0, 0, 0, { r: [RIGHT + 0.3, 0.3, 0], noCast: true }),
    P(G.tor(R + 0.001, 0.007, 3, 20), '#8a5a2a', 0, 0, 0, { r: [0.3, RIGHT - 0.3, 0.3], noCast: true }),
  ]));
  boule.visible = false;
  g.add(boule);
  const dust = burst('dust', ['#e9d9b0', '#d8c690', '#f3e8c8', '#e9d9b0', '#d8c690', '#f3e8c8'], 0.22);
  g.add(dust);
  const mates = ghost(fuse('boules-mates', () => [
    ...armsUp('#3a6fd4', { head: SKIN[0], hat: '#27376b', x: -0.06 }),
    ...armsUp('#3a6fd4', { head: SKIN[2], hat: '#27376b', x: 0.06 }),
  ]));
  mates.scale.setScalar(1.5);
  mates.position.set(-0.68, 0, 0.9);
  g.add(mates);
  const rival = ghost(fuse('boules-rival', () => personParts('#e4483c', { head: SKIN[1], hat: '#f1e3c2' })));
  rival.scale.setScalar(1.5);
  rival.position.set(0.62, 0, 0.9);
  g.add(rival);
  const carrier = ghost(fuse('boules-carrier', () => armsUp('#3a6fd4', { head: SKIN[1], hat: '#27376b' })));
  carrier.scale.setScalar(1.6);
  carrier.rotation.order = 'YXZ';
  carrier.position.set(-0.36, 0, 0.9);
  g.add(carrier);
  const HOME = [-0.36, 0.9];
  const BY = [rest[0] - 0.02, rest[1] + R + 0.08];
  const fetch = [HOME, BY];
  const away = [BY, [-0.3, 0.95], [-0.3, 1.3]];
  const back = [[-0.3, 1.3], HOME];
  span(g, [[-0.8, 1.2, 0.2], [0.7, 1.2, 1]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.4, every);
    // the boule
    boule.visible = c >= 0 && c < 9.6;
    let held = 0;
    if (c >= 0 && c < 1.2) {
      const k = c / 1.2;
      boule.position.set(lerp(0.12, LAND[0], k), lerp(0.7, R, k * k) + Math.sin(k * Math.PI) * 0.75, lerp(1.35, LAND[1], k));
      boule.rotation.set(-c * 5, 0, 0);
    } else if (c >= 1.2 && c < 6.4) {
      const k = easeOut((c - 1.2) / 0.9);
      boule.position.set(rest[0], R, lerp(LAND[1], rest[1], k));
      boule.rotation.set(-6 - k * 1.3, 0, 0);
    } else if (c >= 6.4) {
      held = smooth((c - 6.4) / 0.7);
    }
    burstPose(dust, c < 0 ? -1 : (c - 1.2) / 0.6, LAND[0], 0.03, LAND[1] + 0.05, { size: 0.3, height: 0.06 });
    // the players
    const glad = c >= 1.3 && c < 5 ? 1 - smooth((c - 4) / 1) : 0;
    mates.position.y = glad * 0.07 * Math.abs(Math.sin(c * 9));
    rival.rotation.y = c >= 1.3 && c < 5 ? Math.sin(c * 7) * 0.5 : 0;
    rival.position.y = 0;
    rival.rotation.x = c >= 1.3 && c < 5.5 ? 0.3 * (1 - smooth((c - 4.5) / 1)) : 0;
    carrier.visible = c < 9.6 || c >= 10.2;
    if (c < 5) {
      carrier.position.set(HOME[0], glad * 0.07 * Math.abs(Math.sin(c * 9 + 1)), HOME[1]);
      carrier.rotation.set(0, Math.PI, 0);
    } else if (c < 6.4) {
      runAlong(carrier, fetch, ((c - 5) / 1.4) * pathLength(fetch), 0.02, 0.12);
    } else if (c < 7.1) {
      carrier.position.set(BY[0], 0, BY[1]);
      carrier.rotation.set(0, Math.PI, 0);
    } else if (c < 9.6) {
      const here = runAlong(carrier, away, ((c - 7.1) / 2.5) * pathLength(away), 0.008, 0);
      carrier.rotation.z = Math.sin(c * 6) * 0.14;
      carrier.position.x = here.x + Math.sin(c * 6) * 0.02;
    } else if (c >= 10.2) {
      runAlong(carrier, back, Math.min(1, (c - 10.2) / 1.2) * pathLength(back), 0.02, 0.12);
      if (c >= 11.4) carrier.rotation.set(0, Math.PI, 0);
    }
    if (held > 0) {
      // up over his head, and away with him
      boule.position.set(lerp(rest[0], carrier.position.x, held), lerp(R, 0.3 + R, held), lerp(rest[1], carrier.position.z, held));
      boule.rotation.z = carrier.rotation.z * 0.5;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The flea market's gramophone plays. Three couples stand waiting on the square in front of it;
 * when the face is finished the notes come out of the horn (its mouth at `horn`, blowing along
 * `blow`) and they waltz, round and round a ring `rx` by `rz` about `floor`.
 */
export function waltz({ horn = [0.114, 1.08, 0.094], blow = [0.575, 0.58, 0.575], floor = [0, 0.62], rx = 0.42, rz = 0.19 } = {}) {
  const g = group();
  const DRESS = ['#dc2f5a', '#3a6fd4', '#ffcb47'];
  const couples = DRESS.map((dress, k) => {
    const pair = ghost(fuse(`couple|${k}`, () => [
      ...personParts(dress, { head: SKIN[k], x: -0.03 }),
      cyl(0.03, 0.05, 0.045, 8, dress, -0.03, 0.0225, 0),
      ...personParts('#2b2633', { head: SKIN[(k + 1) % 3], hat: '#2b2633', x: 0.03 }),
    ]));
    pair.scale.setScalar(1.5);
    g.add(pair);
    return pair;
  });
  const notes = ['#ffcb47', '#dc2f5a', '#3a6fd4'].map((tint, k) => {
    const paint = glow(tint, tint, 0.5);
    const note = soft(ghost(fuse(`note|${k}`, () => [
      ball(0.03, paint, 0, 0, 0, { s: [1.2, 0.85, 1], r: [0, 0, 0.4], noCast: true }),
      box(0.009, 0.1, 0.009, paint, 0.03, 0.05, 0, FLAT),
      box(0.045, 0.02, 0.009, paint, 0.05, 0.095, 0, { r: [0, 0, -0.5], noCast: true }),
    ])));
    note.visible = false;
    g.add(note);
    return note;
  });
  span(g, [[horn[0], horn[1] + 0.9, horn[2]], [horn[0] + 0.8, horn[1], horn[2] + 0.8]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const dancing = Math.max(0, s);
    couples.forEach((pair, k) => {
      const a = (k * TAU) / 3 + 0.5 + dancing * 0.55;
      pair.position.set(floor[0] + Math.sin(a) * rx, s < 0 ? 0 : Math.abs(Math.sin(dancing * 4.5 + k)) * 0.014, floor[1] + Math.cos(a) * rz);
      pair.rotation.y = a + dancing * 3.2;
    });
    notes.forEach((note, k) => {
      const u = (dancing * 0.4 + k / 3) % 1;
      note.visible = s >= 0;
      if (!note.visible) return;
      const reach = u * 0.95;
      note.position.set(horn[0] + blow[0] * reach, horn[1] + blow[1] * reach + Math.sin(u * 9 + k) * 0.05, horn[2] + blow[2] * reach);
      note.rotation.z = Math.sin(dancing * 3 + k) * 0.3;
      note.scale.setScalar(Math.max(0.001, Math.sin(u * Math.PI) * 2.1));
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The cinema's popcorn. The bucket stands at `x`, `z`, `rim` across and `high` tall; when the
 * face is finished it goes off like a fountain, the square round it is covered in popcorn, and
 * the pigeons come down for it, until it goes off again `every` seconds later.
 */
export function popcornTime({ x = 0.56, z = 0.5, high = 0.44, every = 11 } = {}) {
  const g = group();
  const here = group(x, 0, z);
  g.add(here);
  const KERNELS = ['#fff3c4', '#ffd95a', '#fffaf0', '#fff3c4', '#ffd95a', '#fffaf0', '#fff3c4', '#ffd95a'];
  const jets = [0, 1].map(() => {
    const b = burst('popcorn', KERNELS, 0.24);
    here.add(b);
    return b;
  });
  const fallen = burst('popcorn', KERNELS, 0.24);
  here.add(fallen);
  // pigeons as big as the popcorn: built small about the bucket and shown this much bigger
  const PLUMP = 1.8;
  const SPOTS = [[-0.42, 0.03, 0.1], [-0.3, 0.03, 0.32], [-0.36, 0.03, -0.2], [-0.05, 0.03, -0.44]].map(([sx, sy, sz]) => [sx / PLUMP, sy / PLUMP, sz / PLUMP]);
  const pecking = perched('popcorn', SPOTS);
  pecking.scale.setScalar(PLUMP);
  pecking.visible = false;
  here.add(pecking);
  const flock = flight({ key: 'pigeons|popcorn', n: 4, spread: 0.12, size: 1.9 });
  flock.visible = false;
  here.add(flock);
  const SKY = [-1.2, 1.0, -0.2];
  const DOWN = [-0.36, 0.1, -0.18];
  span(g, [[x - 0.5, 1.1, z - 0.5], [x + 0.42, 1.1, z + 0.42], [x + SKY[0], 1, z + SKY[2]]]);
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0.2, every);
    jets.forEach((b, j) => {
      const u = c - j * 0.55;
      burstPose(b, c >= 0 && u > 0 && u < 3.3 ? (u / 1.1) % 1 : -1, 0, high, 0, { size: 0.34, height: 0.55 });
    });
    burstPose(fallen, c < 0 ? -1 : c / 1.3, 0, 0.03, 0, { size: 0.42, height: high + 0.4, stay: true });
    // the pigeons: down for it, at it, and off when it goes up again
    const coming = c >= 3 && c < 4.4;
    const going = c >= every - 1.4;
    pecking.visible = c >= 4.4 && !going;
    pecking.position.y = pecking.visible ? -Math.abs(Math.sin(c * 6)) * 0.012 : 0;
    flock.visible = coming || going;
    if (flock.visible) {
      const k = coming ? smooth((c - 3) / 1.4) : 1 - smooth((c - (every - 1.4)) / 1.4);
      flock.position.set(lerp(SKY[0], DOWN[0], k), lerp(SKY[1], DOWN[1], k), lerp(SKY[2], DOWN[2], k));
      flock.rotation.set(0, coming ? RIGHT : -RIGHT, 0.3);
      flock.userData.flap(env.t);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A rally on the clay. Stand it on the court, turned as the court is: two players at the
 * baselines (`half` out from the net), and once the face is finished a ball going over and back
 * between them, each running to wherever it comes down.
 */
export function rally({ half = 0.72, wide = 0.2, beat = 1.5 } = {}) {
  const g = group();
  const players = [['#3a6fd4', -1], ['#fffaf0', 1]].map(([shirt, side], i) => {
    const p = ghost(fuse(`tennis|${i}`, () => [
      ...personParts(shirt, { head: SKIN[i], hat: '#fffaf0' }),
      box(0.012, 0.07, 0.012, shirt, 0.034, 0.12, 0.01, { r: [0.4, 0, -0.7], noCast: true }),
      P(G.tor(0.03, 0.007, 4, 10), '#e4483c', 0.075, 0.185, 0.03, { r: [0, 0, 0], s: [0.8, 1, 1], noCast: true }),
    ]));
    p.scale.setScalar(1.5);
    p.position.set(side * half, 0, 0);
    p.rotation.y = -side * RIGHT;
    g.add(p);
    return p;
  });
  const shot = soft(ghost(live(ball(0.045, glow('#d8f032', '#b8e000', 0.6), 0, 0.2, 0, FLAT))));
  shot.visible = false;
  g.add(shot);
  span(g, [[-half, 0.7, -wide], [half, 0.7, wide]]);
  const spot = (n) => (dice(n * 1.7 + 3) - 0.5) * 2 * wide;
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    shot.visible = s >= 0;
    if (s < 0) {
      players.forEach((p, i) => p.position.set((i ? 1 : -1) * half, Math.abs(Math.sin(env.t * 3 + ph + i)) * 0.012, 0));
      return;
    }
    const n = Math.floor(s / beat);
    const k = (s / beat) % 1;
    const toRight = n % 2 === 0;
    shot.position.set((toRight ? 1 : -1) * lerp(-half + 0.06, half - 0.06, k), 0.17 + Math.sin(k * Math.PI) * 0.5, lerp(spot(n), spot(n + 1), k));
    players.forEach((p, i) => {
      const mine = (i === 1) === toRight; // the ball is coming to this one
      const z = mine ? lerp(spot(n - 1), spot(n + 1), smooth(k * 1.3)) : spot(n);
      const swing = mine ? 0 : Math.max(0, 1 - k * 5);
      p.position.set((i ? 1 : -1) * half, swing * 0.05 + (mine ? Math.abs(Math.sin(s * 14)) * 0.012 : 0), z);
      p.rotation.set(0, (i ? 1 : -1) * -RIGHT + swing * (i ? 1 : -1) * 1.2, 0);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Observatory shows what it has been looking at. When the face is finished a sun and four
 * planets rise out of the dome (at `x`, `z`, its top `dome` up) and go round over the roof for
 * good, and now and again a shooting star crosses above them.
 */
export function orrery({ x = 0, z = -0.144, dome = 0.74, up = 1.32 } = {}) {
  const g = group();
  const sun = soft(ghost(live(ball(0.1, glow('#ffd24d', '#ffab00', 1.1), x, dome, z, FLAT, 12, 9))));
  sun.visible = false;
  g.add(sun);
  const WORLDS = [[0.25, '#ff8a5c', 0.036, 1.7], [0.42, '#5a92f0', 0.052, 1.05], [0.6, '#e9c46a', 0.062, 0.62], [0.78, '#b594ff', 0.042, 0.4]];
  const worlds = WORLDS.map(([r, tint, size], i) => {
    const w = ghost(live(group()));
    w.add(ball(size, glow(tint, tint, 0.35), 0, 0, 0, null, 10, 8));
    if (i === 2) w.add(P(G.tor(size * 1.7, size * 0.16, 3, 18), '#fff1c9', 0, 0, 0, { r: [RIGHT - 0.4, 0, 0], noCast: true }));
    w.visible = false;
    g.add(w);
    return w;
  });
  const stars = [0, 1].map(() => {
    const st = soft(ghost(live(box(0.34, 0.014, 0.014, glow('#ffffff', '#fff3a8', 1.3), 0, 0, 0, FLAT))));
    st.visible = false;
    g.add(st);
    return st;
  });
  span(g, [[x - 0.8, 1.6, z - 0.8], [x + 0.8, 1.6, z + 0.8]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const out = smooth(s / 2.6);
    const y = lerp(dome, up, out);
    sun.visible = s >= 0;
    sun.position.y = y;
    sun.scale.setScalar(Math.max(0.001, out * (1 + Math.sin(env.t * 5) * 0.06)));
    worlds.forEach((w, i) => {
      w.visible = s >= 0;
      if (!w.visible) return;
      const [r, , , speed] = WORLDS[i];
      const a = Math.max(0, s) * speed + i * 1.9;
      w.position.set(x + Math.sin(a) * r * out, y + Math.sin(a + i) * 0.1 * out, z + Math.cos(a) * r * out);
      w.rotation.y = a * 2;
      w.scale.setScalar(Math.max(0.001, out));
    });
    stars.forEach((st, i) => {
      const u = (s * 0.42 + i * 0.5) % 2.4;
      st.visible = s >= 1.5 && u < 1;
      if (!st.visible) return;
      const side = i ? -1 : 1;
      st.position.set(side * lerp(-0.9, 0.8, u), 1.95 - u * 0.5, lerp(-0.7, 0.3, u) * (i ? -1 : 1) - 0.1);
      st.rotation.set(0, side * -0.5, side * -0.3);
      st.scale.set(Math.sin(u * Math.PI), 1, 1);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the North

/**
 * La Villette on a Saturday night: the mirror ball (its middle at `x`, `z`, `y` up, `r` across)
 * throws coloured beams round the park and glitters, once the face is finished.
 */
export function disco({ x = 0, z = -0.12, y = 0.33, r = 0.37 } = {}) {
  const g = group();
  const TINTS = ['#ff4fa3', '#ffd24d', '#4fd0ff', '#7dff6a'];
  const beams = TINTS.map((tint, k) => {
    const paint = mat(tint, { transparent: true, opacity: 0.62, depthWrite: false, emissive: tint, emissiveIntensity: 0.9 });
    // three beams a colour, each leaving the ball upward and outward
    const set = soft(ghost(fuse(`disco|${k}|${r}`, () => [0, 1, 2].map((i) => {
      const a = (i * TAU) / 3;
      const e = 0.2 + k * 0.13;
      const mid = r + 0.45;
      return box(0.9, 0.02, 0.05, paint, Math.cos(a) * Math.cos(e) * mid, Math.sin(e) * mid, Math.sin(a) * Math.cos(e) * mid, { r: [0, -a, e], noCast: true });
    }))));
    set.position.set(x, y, z);
    set.rotation.order = 'YXZ';
    set.visible = false;
    g.add(set);
    return set;
  });
  const glitter = soft(ghost(fuse('disco|glitter', () => Array.from({ length: 14 }, (_, i) => {
    const a = dice(i * 2.3) * TAU;
    const b = (dice(i * 5.1 + 1) - 0.3) * 1.3;
    const d = r + 0.012;
    return P(G.ico(0.03, 0), glow('#ffffff', '#ffffff', 1.3), Math.cos(a) * Math.cos(b) * d, Math.sin(b) * d, Math.sin(a) * Math.cos(b) * d, { s: [1, 1, 1], noCast: true });
  }))));
  glitter.position.set(x, y, z);
  glitter.visible = false;
  g.add(glitter);
  span(g, [[-0.98, 0.9, -0.98], [0.98, 0.9, 0.98]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const out = smooth(s / 1.2);
    beams.forEach((set, k) => {
      set.visible = s >= 0;
      if (!set.visible) return;
      set.rotation.set(0, s * (0.8 + k * 0.22) * (k % 2 ? 1 : -1) + k, 0);
      set.scale.setScalar(Math.max(0.001, out));
    });
    glitter.visible = s >= 0;
    glitter.rotation.y = s * 1.6;
    glitter.scale.setScalar(Math.max(0.001, out * (1 + Math.sin(env.t * 13) * 0.04)));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The canal: an angler on top of the footbridge (`crown` up), over a canal that runs along Z.
 * When the face is finished he has a bite: a fish as long as his boat jumps the canal, the line
 * goes tight and takes him with it, off the bridge and into the water. The fish jumps back the
 * other way, and he comes up the steps again, to try once more `every` seconds later.
 */
export function bigCatch({ crown = 0.385, near = 0.18, far = 0.58, every = 13 } = {}) {
  const g = group();
  const man = ghost(fuse('angler', () => [
    ...personParts('#2f8f5b', { head: SKIN[0], hat: '#e9c46a' }),
    box(0.008, 0.008, 0.26, '#8a5a3c', 0.03, 0.16, 0.12, { r: [-0.5, 0, 0], noCast: true }),
    box(0.003, 0.14, 0.003, '#fffaf0', 0.03, 0.15, 0.235, FLAT),
  ]));
  man.scale.setScalar(1.5);
  man.rotation.order = 'YXZ';
  man.position.set(0, crown, 0);
  g.add(man);
  const fish = ghost(fuse('fish|#ffb21a|#ff6a3c', () => fishParts('#ffb21a', '#ff6a3c')));
  fish.rotation.order = 'YXZ';
  fish.scale.setScalar(1.7);
  fish.visible = false;
  g.add(fish);
  const splashes = [0, 1, 2].map(() => {
    const sp = burst('water', WATER_DROPS, 0.22);
    g.add(sp);
    return sp;
  });
  // up the east steps and over the arch to its top
  const climb = [[0.66, 0, 0], [0.46, 0, crown * 0.3], [0.3, 0, crown * 0.64], [0.15, 0, crown * 0.9], [0, 0, crown]];
  const A = [0, near];
  const B = [0, far];
  span(g, [[-0.1, 0.8, -0.1], [0.68, 0.8, far]]);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.3, every);
    const second = c >= 3.6;
    leap(fish, c < 0 ? -1 : second ? (c - 3.6) / 1.2 : (c - 0.6) / 1.2, second ? B : A, second ? A : B, 0.42);
    const t0 = second ? 3.6 : 0.6;
    burstPose(splashes[0], c < 0 ? -1 : (c - t0) / 0.5, 0, WATER + 0.02, second ? far : near, { size: 0.15, height: 0.12 });
    burstPose(splashes[1], c < 0 ? -1 : (c - t0 - 1.12) / 0.5, 0, WATER + 0.02, second ? near : far, { size: 0.18, height: 0.14 });
    burstPose(splashes[2], c < 0 ? -1 : (c - 2.5) / 0.6, 0, WATER + 0.02, 0.26, { size: 0.22, height: 0.2 });
    man.visible = c < 2.55 || c >= 7;
    if (c < 0.9) {
      // fishing; then a bite, and he leans back on the rod
      const bite = c < 0 ? 0 : smooth(c / 0.5);
      man.position.set(0, crown, 0);
      man.rotation.set(-0.35 * bite + Math.sin(env.t * 1.3 + ph) * 0.04, 0, 0);
    } else if (c < 2.55) {
      const k = clamp01((c - 1.75) / 0.8);
      const strain = c < 1.75 ? Math.sin(c * 30) * 0.03 : 0;
      man.position.set(0, lerp(crown, WATER, k * k) + Math.sin(k * Math.PI) * 0.16, lerp(0, 0.26, k) + strain);
      man.rotation.set(c < 1.75 ? 0.5 : 0.5 + k * 5, 0, 0);
    } else if (c >= 7 && c < 10.2) {
      runAlong(man, climb, ((c - 7) / 3.2) * pathLength(climb), 0.012, 0.05);
    } else if (c >= 10.2) {
      man.position.set(0, crown, 0);
      man.rotation.set(Math.sin(env.t * 1.3 + ph) * 0.04, 0, 0);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Génie of the Bastille (the column is built `bare`, without its own): gilt and winged, on
 * top of the column at `top`. When the face is finished it flies: twice round the square, gold
 * dust behind it, and back to its perch. It flies again every `every` seconds.
 */
export function genie({ top = 1.52, every = 15, r = 0.64 } = {}) {
  const g = group();
  const paint = gold();
  const body = group(0, top, 0);
  body.rotation.order = 'YXZ';
  body.add(fuse('genie', () => [
    ball(0.06, paint, 0, 0, 0, null, 8, 6),
    P(G.cone(0.03, 0.16, 5), paint, 0, 0.12, 0),
    ball(0.02, paint, 0.05, 0.19, 0, FLAT, 6, 5),
    box(0.012, 0.08, 0.012, paint, 0.035, 0.15, 0, { r: [0, 0, -0.5], noCast: true }),
  ]));
  const wings = [-1, 1].map((sx) => {
    const wing = live(group(sx * 0.03, 0.03, 0));
    wing.add(P(G.cone(0.035, 0.17, 4), paint, sx * 0.065, 0.02, 0, { r: [0, 0, -sx * 1.15], s: [1, 1, 0.45] }));
    body.add(wing);
    return wing;
  });
  g.add(ghost(live(body)));
  const trail = [0, 1].map(() => {
    const b = soft(burst('gold-dust', ['#ffe27a', '#ffcb47', '#fff3c4', '#ffe27a', '#ffcb47', '#fff3c4'], 0.45));
    g.add(b);
    return b;
  });
  span(g, [[-r, top + 0.5, -r], [r, top + 0.5, r]]);
  const FLY = 7;
  const where = (c, out) => {
    const u = clamp01(c / FLY);
    const k = smooth(u / 0.22) * (1 - smooth((u - 0.78) / 0.22));
    const a = u * TAU * 2;
    out.x = Math.sin(a) * r * k;
    out.y = top + k * (0.22 + Math.sin(u * TAU * 3) * 0.07);
    out.z = Math.cos(a) * r * k;
    out.heading = a + RIGHT;
    return k;
  };
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0.4, every);
    const flying = c >= 0 && c < FLY;
    const k = flying ? where(c, at) : 0;
    if (flying) body.position.set(at.x, at.y, at.z);
    else body.position.set(0, top, 0);
    body.rotation.set(k * 1.1, flying ? at.heading * Math.min(1, k * 3) : 0, 0);
    body.scale.setScalar(1 + k * 0.7);
    wings.forEach((wing, i) => {
      wing.rotation.z = (i ? -1 : 1) * k * (0.2 + Math.sin(env.t * 16) * 0.55);
    });
    trail.forEach((b, j) => {
      const lag = c - 0.22 - j * 0.24;
      const on = flying && lag > 0 && where(lag, at) > 0.15;
      burstPose(b, on ? (c * 2.2 + j * 0.5) % 1 : -1, at.x, at.y, at.z, { size: 0.1, height: 0.02 });
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A goal. Stand it on the pitch, turned as the pitch is (`half` is from the middle to a goal
 * line). When the face is finished four in blue come up the wing with the ball, one of them puts
 * it in the east goal, paper in the three colours goes up, and the rooster (its beak at `beak`,
 * crowing along `call`) is heard from one end of the ground to the other. They trot back and do
 * it again `every` seconds later.
 */
export function goal({ half = 0.83, lane = -0.38, every = 14, beak = [0.315, 1.0, -0.4], call = 2.443 } = {}) {
  const g = group();
  const SPOTS = [[[0, 0], [-0.16, 0.08]], [[-0.08, -0.07], [-0.24, 0.02]]];
  const sets = SPOTS.map((spots, k) => {
    const set = ghost(fuse(`blues|${k}`, () => spots.flatMap(([x, z], i) => [
      ...personParts('#3a6fd4', { head: SKIN[(i + k) % 3], x, z }),
      cyl(0.027, 0.031, 0.02, 6, '#fffaf0', x, 0.012, z, FLAT),
    ])));
    set.scale.setScalar(1.4);
    set.rotation.order = 'YXZ';
    set.visible = false;
    g.add(set);
    return set;
  });
  const shot = ghost(live(ball(0.032, '#fffaf0', 0, 0.032, 0, null, 8, 6)));
  shot.visible = false;
  g.add(shot);
  const paper = burst('tricolore', ['#3a6fd4', '#fffaf0', '#e4483c', '#3a6fd4', '#fffaf0', '#e4483c', '#3a6fd4', '#fffaf0', '#e4483c'], 0.2);
  g.add(paper);
  const rings = [0, 1, 2].map(() => {
    const ring = soft(ghost(live(P(G.tor(0.1, 0.01, 4, 18), glow('#ffe27a', '#ffb300', 0.9), beak[0], beak[1], beak[2], { r: [0, call, 0], noCast: true }))));
    ring.visible = false;
    g.add(ring);
    return ring;
  });
  const SPOT = [half - 0.17, -0.12];
  const up = [[-1.35, lane], [half - 0.4, lane], SPOT];
  const total = pathLength(up);
  const RUN = 3.9;
  span(g, [[-1, 0.5, lane - 0.1], [half + 0.1, 0.5, 0.2], [beak[0], beak[1] + 0.3, beak[2]]]);
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0.5, every);
    const scored = c >= RUN + 0.3;
    const homeward = c >= 8.4;
    const d = c < RUN ? (c / RUN) * total : homeward ? total * (1 - (c - 8.4) / RUN) : total;
    sets.forEach((set, k) => {
      set.visible = c >= 0 && d > 0;
      if (!set.visible) return;
      const here = along(up, d, at);
      const hop = scored && !homeward ? Math.abs(Math.sin(c * 8 + k * RIGHT)) * 0.07 * (1 - smooth((c - 7.2) / 1.2)) : Math.abs(Math.sin(d * 30 + k * RIGHT)) * 0.02;
      set.position.set(here.x, hop, here.z);
      set.rotation.set(0, here.heading - RIGHT + (homeward ? Math.PI : 0), 0);
    });
    // the ball: at their feet, then into the net, where it stays until they have gone
    shot.visible = c >= 0 && c < 8.4;
    if (c >= 0 && c < RUN) {
      along(up, d + 0.09, at);
      shot.position.set(at.x, 0.032 + Math.abs(Math.sin(c * 9)) * 0.02, at.z);
    } else if (c >= RUN) {
      const k = clamp01((c - RUN) / 0.3);
      shot.position.set(lerp(SPOT[0] + 0.09, half + 0.05, k), 0.032 + Math.sin(k * Math.PI) * 0.05, lerp(SPOT[1], 0.02, k));
    }
    burstPose(paper, c < 0 ? -1 : (c - RUN - 0.3) / 1.4, half - 0.05, 0.12, 0, { size: 0.34, height: 0.55 });
    rings.forEach((ring, i) => {
      const u = ((c - RUN) * 1.1 + i / 3) % 1;
      ring.visible = scored && c < RUN + 3.4 && u < 0.9;
      if (!ring.visible) return;
      ring.position.set(beak[0] + Math.sin(call) * u * 0.5, beak[1] + u * 0.08, beak[2] + Math.cos(call) * u * 0.5);
      ring.scale.setScalar(0.5 + u * 2.6);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Buttes-Chaumont after rain. When the face is finished the waterfall comes down the south side
 * of the crag (from `head` to `foot`, both [y, z]) and a rainbow stands up in front of it,
 * `arch` across, at Z = `front`.
 */
export function cascade({ head = [0.56, 0.2], foot = [0, 0.5], arch = 0.8, front = 0.6 } = {}) {
  const g = group();
  const long = Math.hypot(head[0] - foot[0], foot[1] - head[1]);
  const fall = soft(ghost(live(group(0.02, head[0], head[1] + 0.03))));
  fall.rotation.x = -Math.atan2(foot[1] - head[1], head[0] - foot[0]);
  fall.add(box(0.15, long, 0.02, glow('#9fe3f7', '#4cc3ee', 0.45), 0, -long / 2, 0, FLAT));
  const foam = [0, 1, 2].map(() => {
    const f = box(0.12, 0.05, 0.03, '#ffffff', 0, 0, 0.004, FLAT);
    fall.add(f);
    return f;
  });
  fall.visible = false;
  g.add(fall);
  const mist = [0, 1].map((i) => {
    const m = soft(ghost(live(ball(1, PUFF(), 0.02 + (i ? 0.07 : -0.06), foot[0] + 0.04, foot[1] + 0.05, FLAT))));
    m.visible = false;
    g.add(m);
    return m;
  });
  const BANDS = ['#ff5a4f', '#ff9a3c', '#ffd24d', '#4fd07a', '#4f9bf0', '#9a6cf0'];
  const bow = soft(ghost(fuse(`rainbow|${arch}`, () => BANDS.map((tint, i) => P(G.tor(arch - i * 0.03, 0.017, 4, 28, Math.PI),
    mat(tint, { transparent: true, opacity: 0.82, depthWrite: false, emissive: tint, emissiveIntensity: 0.45 }), 0, 0, 0, FLAT)))));
  bow.position.set(0, -0.04, front);
  bow.visible = false;
  g.add(bow);
  span(g, [[-arch, arch, front], [arch, arch, front]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const flow = smooth(s / 1.2);
    fall.visible = s >= 0;
    fall.scale.y = Math.max(0.001, flow);
    foam.forEach((f, i) => {
      const u = (env.t * 0.9 + i / 3) % 1;
      f.position.y = -u * long;
      f.scale.x = 0.7 + Math.sin(u * 9 + i) * 0.25;
    });
    mist.forEach((m, i) => {
      m.visible = s >= 1;
      m.scale.setScalar(Math.max(0.001, flow * (0.07 + Math.sin(env.t * 3 + i * 2) * 0.025)));
    });
    const risen = smooth((s - 1.4) / 2.6);
    bow.visible = s >= 1.4;
    bow.scale.setScalar(Math.max(0.001, risen));
  };
  g.userData.tick(STILL, 0);
  return g;
}
