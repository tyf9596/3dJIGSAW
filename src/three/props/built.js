// Built props. Same contract as nature.js: stand on y = 0, face +z, optional userData.tick.
import * as THREE from 'three';
import { G, P, C, group, geo, mat, glow } from '../kit.js';

/** A gable: a triangle w wide and h tall, extruded d deep along z, centred. Caps first, slopes second. */
function prism(w, h, d) {
  return geo(`prism|${w}|${h}|${d}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  });
}

const smokeMat = () => mat('#ffffff', { transparent: true, opacity: 0.85 });

export function hut() {
  const g = group();
  g.add(P(G.box(0.47, 0.04, 0.41), C.stoneDark, 0, 0.02, 0));
  g.add(P(G.box(0.42, 0.24, 0.36), C.wall, 0, 0.16, 0));
  g.add(P(prism(0.62, 0.25, 0.5), [mat(C.wallShade), mat(C.roof)], 0, 0.275, 0));
  g.add(P(G.box(0.045, 0.045, 0.54), C.roofDark, 0, 0.515, 0, { r: [0, 0, Math.PI / 4] }));
  // door, window, gable light
  g.add(P(G.box(0.12, 0.17, 0.02), C.woodDark, -0.08, 0.125, 0.181));
  g.add(P(G.box(0.095, 0.15, 0.022), C.woodMid, -0.08, 0.118, 0.184));
  g.add(P(G.sph(0.011, 5, 4), C.gold, -0.05, 0.115, 0.198, { noCast: true }));
  g.add(P(G.box(0.11, 0.105, 0.02), C.woodDark, 0.1, 0.17, 0.181));
  g.add(P(G.box(0.08, 0.075, 0.024), glow(C.lamp, '#ffb84a', 0.55), 0.1, 0.17, 0.183, { noCast: true }));
  g.add(P(G.box(0.012, 0.075, 0.028), C.woodDark, 0.1, 0.17, 0.183, { noCast: true }));
  g.add(P(G.box(0.13, 0.022, 0.05), C.woodMid, 0.1, 0.108, 0.2));
  g.add(P(G.sph(0.022, 5, 4), C.petalPink, 0.07, 0.13, 0.205, { noCast: true }));
  g.add(P(G.sph(0.022, 5, 4), C.petalYellow, 0.105, 0.132, 0.208, { noCast: true }));
  g.add(P(G.sph(0.022, 5, 4), C.petalPink, 0.135, 0.13, 0.205, { noCast: true }));
  g.add(P(G.cyl(0.04, 0.04, 0.02, 8), glow(C.lamp, '#ffb84a', 0.55), 0, 0.37, 0.243, { r: [Math.PI / 2, 0, 0], noCast: true }));
  // chimney and smoke
  g.add(P(G.box(0.075, 0.2, 0.075), C.stone, 0.15, 0.44, -0.1));
  g.add(P(G.box(0.095, 0.028, 0.095), C.stoneDark, 0.15, 0.55, -0.1));
  const puffs = [0, 1, 2].map((i) => {
    const p = P(G.ico(0.04, 1), smokeMat(), 0.15, 0.6, -0.1, { noCast: true });
    p.userData.offset = i / 3;
    g.add(p);
    return p;
  });
  g.userData.tick = (env, ph) => {
    for (const p of puffs) {
      const k = (env.t * 0.28 + p.userData.offset + ph * 0.1) % 1;
      p.position.set(0.15 + Math.sin(k * 5 + ph) * 0.03, 0.58 + k * 0.3, -0.1);
      p.scale.setScalar(Math.sin(k * Math.PI) * 1.15 + 0.01);
    }
  };
  return g;
}

function post(x, h, color = C.wood) {
  const p = group(x, 0, 0);
  p.add(P(G.box(0.05, h + 0.02, 0.05), color, 0, h / 2 - 0.01, 0));
  p.add(P(G.cone(0.04, 0.045, 4), C.woodMid, 0, h + 0.022, 0, { r: [0, Math.PI / 4, 0] }));
  return p;
}

/** One tile long, running along local X. */
export function fence() {
  const g = group();
  for (const x of [-0.42, -0.14, 0.14, 0.42]) g.add(post(x, 0.18));
  g.add(P(G.box(0.94, 0.034, 0.022), C.woodMid, 0, 0.065, 0));
  g.add(P(G.box(0.94, 0.034, 0.022), C.woodMid, 0, 0.135, 0));
  return g;
}

/** Fence-sized: an arched garden door between two tall posts. */
export function gate() {
  const g = group();
  g.add(post(-0.42, 0.18));
  g.add(post(0.42, 0.18));
  for (const sx of [-1, 1]) {
    g.add(P(G.box(0.24, 0.034, 0.022), C.woodMid, sx * 0.31, 0.065, 0));
    g.add(P(G.box(0.24, 0.034, 0.022), C.woodMid, sx * 0.31, 0.135, 0));
    g.add(P(G.box(0.055, 0.3, 0.055), C.woodMid, sx * 0.19, 0.14, 0));
  }
  g.add(P(G.tor(0.19, 0.026, 5, 8, Math.PI), C.woodMid, 0, 0.28, 0));
  const door = group(0, 0, 0.012);
  for (let i = 0; i < 5; i++) {
    const x = -0.128 + i * 0.064;
    const h = 0.2 + Math.cos((i - 2) * 0.7) * 0.04;
    door.add(P(G.box(0.058, h, 0.02), i % 2 ? C.wood : '#e6b06c', x, h / 2 + 0.005, 0));
  }
  door.add(P(G.box(0.31, 0.026, 0.012), C.woodDark, 0, 0.06, 0.014));
  door.add(P(G.box(0.31, 0.026, 0.012), C.woodDark, 0, 0.16, 0.014));
  door.add(P(G.sph(0.014, 5, 4), C.gold, 0.1, 0.11, 0.026, { noCast: true }));
  g.add(door);
  g.add(P(G.box(0.05, 0.05, 0.03), glow(C.lamp, '#ffb84a', 0.5), 0, 0.47, 0, { r: [0, 0, Math.PI / 4], noCast: true }));
  return g;
}

export function well() {
  const g = group();
  g.add(P(G.cyl(0.16, 0.172, 0.15, 10), C.stone, 0, 0.075, 0));
  g.add(P(G.cyl(0.178, 0.178, 0.03, 10), C.stoneDark, 0, 0.158, 0));
  g.add(P(G.cyl(0.13, 0.13, 0.012, 10), mat('#3fa2de'), 0, 0.172, 0, { noCast: true }));
  for (const sx of [-1, 1]) g.add(P(G.box(0.032, 0.32, 0.032), C.woodMid, sx * 0.155, 0.31, 0));
  g.add(P(G.cyl(0.014, 0.014, 0.36, 6), C.woodDark, 0, 0.4, 0, { r: [0, 0, Math.PI / 2] }));
  g.add(P(prism(0.46, 0.14, 0.32), [mat(C.roofDark), mat(C.roof)], 0, 0.46, 0));
  const bucket = group(0, 0.4, 0);
  bucket.add(P(G.cyl(0.004, 0.004, 0.13, 4), C.woodDark, 0, -0.065, 0, { noCast: true }));
  bucket.add(P(G.cyl(0.036, 0.028, 0.05, 7), C.wood, 0, -0.15, 0));
  bucket.add(P(G.cyl(0.038, 0.038, 0.01, 7), C.iron, 0, -0.13, 0));
  g.add(bucket);
  g.userData.tick = (env, ph) => {
    bucket.rotation.z = Math.sin(env.t * 1.7 + ph) * 0.1;
  };
  return g;
}

export function lantern() {
  const g = group();
  g.add(P(G.cyl(0.03, 0.042, 0.03, 6), C.iron, 0, 0.015, 0));
  g.add(P(G.cyl(0.013, 0.018, 0.3, 5), C.iron, 0, 0.17, 0));
  const head = group(0, 0.32, 0);
  head.add(P(G.box(0.095, 0.016, 0.095), C.iron, 0, 0, 0));
  head.add(P(G.box(0.066, 0.085, 0.066), glow(C.lamp, '#ffae3d', 0.9), 0, 0.05, 0));
  head.add(P(G.cone(0.075, 0.055, 4), C.iron, 0, 0.12, 0, { r: [0, Math.PI / 4, 0] }));
  head.add(P(G.sph(0.012, 5, 4), C.gold, 0, 0.155, 0, { noCast: true }));
  g.add(head);
  return g;
}

export function signpost() {
  const g = group();
  const all = group();
  all.rotation.z = 0.05;
  all.add(P(G.box(0.036, 0.32, 0.036), C.woodMid, 0, 0.16, 0));
  const top = group(0.035, 0.27, 0.022);
  top.add(P(G.box(0.19, 0.075, 0.02), C.wood, 0, 0, 0));
  top.add(P(G.box(0.053, 0.053, 0.02), C.wood, 0.095, 0, 0, { r: [0, 0, Math.PI / 4] }));
  top.add(P(G.box(0.1, 0.012, 0.022), C.woodDark, -0.01, 0.012, 0.002, { noCast: true }));
  top.add(P(G.box(0.07, 0.012, 0.022), C.woodDark, -0.025, -0.014, 0.002, { noCast: true }));
  all.add(top);
  const low = group(-0.03, 0.165, 0.022);
  low.rotation.z = -0.08;
  low.add(P(G.box(0.15, 0.06, 0.02), '#e6b06c', 0, 0, 0));
  low.add(P(G.box(0.042, 0.042, 0.02), '#e6b06c', -0.075, 0, 0, { r: [0, 0, Math.PI / 4] }));
  all.add(low);
  g.add(all);
  return g;
}

export function chest() {
  const g = group();
  g.add(P(G.box(0.2, 0.09, 0.13), C.woodMid, 0, 0.045, 0));
  for (const x of [-0.07, 0.07]) g.add(P(G.box(0.026, 0.094, 0.136), C.gold, x, 0.045, 0));
  g.add(P(G.box(0.034, 0.042, 0.016), C.gold, 0, 0.075, 0.068));
  const lid = group(0, 0.09, -0.065);
  lid.add(P(G.cyl(0.065, 0.065, 0.2, 8, Math.PI), C.wood, 0, 0, 0.065, { r: [0, 0, Math.PI / 2] }));
  for (const x of [-0.07, 0.07]) {
    lid.add(P(G.cyl(0.069, 0.069, 0.026, 8, Math.PI), C.gold, x, 0, 0.065, { r: [0, 0, Math.PI / 2] }));
  }
  const shine = P(G.box(0.16, 0.012, 0.09), glow(C.gold, '#ffb300', 0.9), 0, 0.094, 0, { noCast: true });
  g.add(shine);
  g.add(lid);
  g.userData.tick = (env, ph) => {
    const k = Math.max(0, Math.sin(env.t * 1.6 + ph));
    lid.rotation.x = -(k ** 6) * 0.5 - (env.party || 0) * 0.5;
  };
  return g;
}

export function bench() {
  const g = group();
  g.add(P(G.box(0.3, 0.028, 0.11), C.wood, 0, 0.105, 0.005));
  for (const sx of [-1, 1]) {
    g.add(P(G.box(0.03, 0.1, 0.09), C.woodDark, sx * 0.11, 0.05, 0.005));
    g.add(P(G.box(0.026, 0.13, 0.022), C.woodDark, sx * 0.11, 0.165, -0.048));
  }
  g.add(P(G.box(0.3, 0.05, 0.02), C.wood, 0, 0.2, -0.05));
  g.add(P(G.box(0.3, 0.03, 0.02), '#e6b06c', 0, 0.152, -0.05));
  return g;
}

export function pathStone() {
  const g = group();
  const stones = [
    [0, 0, 0.078, C.sand], [0.15, 0.05, 0.055, C.sandDark], [-0.13, 0.08, 0.05, C.stone],
    [0.06, -0.14, 0.052, C.sandDark], [-0.11, -0.1, 0.06, C.sand], [0.19, -0.09, 0.034, C.stone],
  ];
  stones.forEach(([x, z, r, color], i) => {
    g.add(P(G.cyl(r * 0.86, r, 0.024, 7), color, x, 0.012, z, { r: [0, i * 0.7, 0], noCast: true }));
  });
  return g;
}

/** Spans the tile along local X; meant for a water tile. */
export function bridge() {
  const g = group();
  const arch = (x) => 0.035 + 0.075 * Math.cos((x / 0.5) * (Math.PI / 2));
  const slope = (x) => Math.atan(-0.075 * (Math.PI / 2 / 0.5) * Math.sin((x / 0.5) * (Math.PI / 2)));
  for (let i = 0; i < 9; i++) {
    const x = -0.44 + i * 0.11;
    g.add(P(G.box(0.104, 0.03, 0.38), i % 2 ? C.wood : '#e6b06c', x, arch(x), 0, { r: [0, 0, slope(x)] }));
  }
  for (const sx of [-1, 1]) g.add(P(G.box(0.07, 0.07, 0.44), C.stone, sx * 0.47, 0.012, 0));
  const xs = [-0.44, -0.22, 0, 0.22, 0.44];
  for (const sz of [-1, 1]) {
    const z = sz * 0.175;
    xs.forEach((x) => {
      g.add(P(G.box(0.036, 0.14, 0.036), C.woodMid, x, arch(x) + 0.07, z));
      g.add(P(G.sph(0.024, 6, 4), C.woodDark, x, arch(x) + 0.15, z));
    });
    for (let i = 0; i < xs.length - 1; i++) {
      const x0 = xs[i];
      const x1 = xs[i + 1];
      const y0 = arch(x0) + 0.115;
      const y1 = arch(x1) + 0.115;
      const len = Math.hypot(x1 - x0, y1 - y0);
      g.add(P(G.box(0.225, 0.026, 0.02), C.woodMid, (x0 + x1) / 2, (y0 + y1) / 2, z,
        { r: [0, 0, Math.atan2(y1 - y0, x1 - x0)], s: [len / 0.225, 1, 1] }));
    }
  }
  return g;
}

export function campfire() {
  const g = group();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.add(P(G.dod(0.036), i % 2 ? C.rock : C.rockDark, Math.cos(a) * 0.115, 0.022, Math.sin(a) * 0.115, { r: [a, a * 2, 0] }));
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    g.add(P(G.cyl(0.022, 0.022, 0.2, 5), i === 1 ? C.woodMid : C.woodDark, 0, 0.03 + i * 0.012, 0, { r: [Math.PI / 2, 0, a] }));
  }
  const fire = group(0, 0.045, 0);
  const outer = P(G.cone(0.062, 0.18, 5), glow(C.flame, '#ff5a1f', 0.9), 0, 0.09, 0, { noCast: true });
  const core = P(G.cone(0.036, 0.12, 5), glow(C.flameCore, '#ffc02e', 1), 0.012, 0.062, 0.036, { noCast: true });
  const side = P(G.cone(0.03, 0.1, 4), glow(C.flame, '#ff5a1f', 0.9), -0.04, 0.05, -0.02, { noCast: true });
  fire.add(outer, core, side);
  g.add(fire);
  g.userData.tick = (env, ph) => {
    const t = env.t;
    outer.scale.set(1 + Math.sin(t * 11 + ph) * 0.08, 1 + Math.sin(t * 9 + ph) * 0.14 + Math.sin(t * 15.3) * 0.07, 1);
    core.scale.y = 1 + Math.sin(t * 13 + ph * 2) * 0.18;
    side.scale.y = 1 + Math.sin(t * 10 + ph * 3) * 0.25;
    fire.rotation.y = Math.sin(t * 3 + ph) * 0.3;
  };
  return g;
}

export function pumpkin() {
  const g = group();
  g.add(P(G.sph(0.09, 8, 5), C.pumpkin, 0, 0.07, 0, { s: [1, 0.8, 1] }));
  g.add(P(G.sph(0.07, 8, 4), C.pumpkinDark, 0, 0.075, 0, { s: [1.1, 0.78, 1.1], r: [0, Math.PI / 8, 0] }));
  g.add(P(G.cyl(0.012, 0.02, 0.05, 5), C.stem, 0.005, 0.155, 0, { r: [0, 0, -0.25] }));
  g.add(P(G.cone(0.03, 0.065, 3), C.leafDark, 0.045, 0.14, 0.012, { r: [0.2, 0, -1.25], noCast: true }));
  return g;
}

export function barrel() {
  const g = group();
  g.add(P(G.cyl(0.09, 0.074, 0.1, 9), C.woodMid, 0, 0.05, 0));
  g.add(P(G.cyl(0.074, 0.09, 0.1, 9), C.woodMid, 0, 0.15, 0));
  g.add(P(G.cyl(0.093, 0.093, 0.018, 9), C.iron, 0, 0.1, 0));
  g.add(P(G.cyl(0.08, 0.08, 0.014, 9), C.iron, 0, 0.022, 0));
  g.add(P(G.cyl(0.08, 0.08, 0.014, 9), C.iron, 0, 0.178, 0));
  g.add(P(G.cyl(0.066, 0.066, 0.008, 9), C.woodDark, 0, 0.202, 0, { noCast: true }));
  return g;
}

export function crate() {
  const g = group();
  g.add(P(G.box(0.15, 0.15, 0.15), C.wood, 0, 0.08, 0));
  g.add(P(G.box(0.168, 0.024, 0.168), C.woodMid, 0, 0.017, 0));
  g.add(P(G.box(0.168, 0.024, 0.168), C.woodMid, 0, 0.143, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(P(G.box(0.024, 0.15, 0.024), C.woodMid, sx * 0.072, 0.08, sz * 0.072));
  }
  g.add(P(G.box(0.17, 0.02, 0.01), C.woodMid, 0, 0.08, 0.077, { r: [0, 0, 0.72] }));
  g.add(P(G.box(0.01, 0.02, 0.17), C.woodMid, 0.077, 0.08, 0, { r: [0.72, 0, 0] }));
  return g;
}
