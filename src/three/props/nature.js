// Nature props. Each builder returns a Group standing on y = 0, facing +z (the camera).
// A builder may set userData.tick(env, phase) for its idle animation; env = { t, party }.
import { G, P, C, group, glow } from '../kit.js';

const SWAY = 0.052; // ±3°

export function roundTree() {
  const g = group();
  g.add(P(G.cyl(0.05, 0.078, 0.34, 7), C.trunk, 0, 0.17, 0));
  g.add(P(G.cyl(0.022, 0.03, 0.12, 5), C.trunkDark, 0.07, 0.25, 0.02, { r: [0, 0, -0.9] }));
  const crown = group(0, 0.3, 0);
  crown.add(P(G.ico(0.25, 1), C.leaf, 0, 0.2, 0));
  crown.add(P(G.ico(0.18, 1), C.leafDark, 0.17, 0.1, 0.05));
  crown.add(P(G.ico(0.165, 1), C.leafLight, -0.16, 0.13, 0.08));
  crown.add(P(G.ico(0.15, 1), C.leafLight, 0.03, 0.38, -0.02));
  crown.add(P(G.ico(0.13, 1), C.leafDark, -0.06, 0.12, -0.17));
  g.add(crown);
  g.userData.tick = (env, ph) => {
    crown.rotation.z = Math.sin(env.t * 1.3 + ph) * SWAY;
    crown.rotation.x = Math.sin(env.t * 0.9 + ph * 1.7) * SWAY * 0.6;
  };
  return g;
}

export function pineTree() {
  const g = group();
  g.add(P(G.cyl(0.04, 0.055, 0.18, 6), C.trunkDark, 0, 0.09, 0));
  const crown = group(0, 0.14, 0);
  crown.add(P(G.cone(0.23, 0.3, 7), C.pineDark, 0, 0.15, 0));
  crown.add(P(G.cone(0.18, 0.28, 7), C.pine, 0, 0.33, 0, { r: [0, 0.45, 0] }));
  crown.add(P(G.cone(0.125, 0.26, 7), C.pineLight, 0, 0.51, 0, { r: [0, 0.9, 0] }));
  g.add(crown);
  g.userData.tick = (env, ph) => {
    crown.rotation.z = Math.sin(env.t * 1.1 + ph) * SWAY;
  };
  return g;
}

export function bush() {
  const g = group();
  const body = group();
  body.add(P(G.ico(0.15, 1), C.leaf, 0, 0.11, 0, { s: [1, 0.85, 1] }));
  body.add(P(G.ico(0.11, 1), C.leafDark, 0.14, 0.085, 0.03));
  body.add(P(G.ico(0.1, 1), C.leafLight, -0.13, 0.08, 0.04));
  for (const [x, y, z] of [[0.05, 0.2, 0.09], [-0.07, 0.15, 0.11], [0.15, 0.13, 0.1], [-0.02, 0.24, -0.02]]) {
    body.add(P(G.sph(0.022, 6, 4), C.capRed, x, y, z, { noCast: true }));
  }
  g.add(body);
  g.userData.tick = (env, ph) => {
    body.rotation.z = Math.sin(env.t * 1.5 + ph) * SWAY * 0.6;
  };
  return g;
}

export function rock() {
  const g = group();
  g.add(P(G.dod(0.13), C.rock, 0, 0.075, 0, { s: [1.15, 0.72, 0.95], r: [0.3, 0.6, 0.1] }));
  g.add(P(G.dod(0.075), C.rockDark, 0.14, 0.045, 0.06, { s: [1, 0.75, 1], r: [0.8, 0.2, 0.4] }));
  g.add(P(G.dod(0.045), C.rock, -0.12, 0.028, 0.09, { r: [0.2, 1.1, 0.5] }));
  return g;
}

export function flowerPatch() {
  const g = group();
  const blooms = [
    [0, 0, C.petalPink, 0.12], [0.11, 0.05, C.petalYellow, 0.09], [-0.1, 0.06, C.petalWhite, 0.1],
    [0.05, -0.11, C.petalViolet, 0.085], [-0.07, -0.09, C.petalPink, 0.075], [0.13, -0.07, C.petalWhite, 0.07],
  ];
  const heads = [];
  for (const [x, z, color, h] of blooms) {
    const f = group(x, 0, z);
    f.add(P(G.cyl(0.007, 0.009, h, 4), C.stem, 0, h / 2, 0, { noCast: true }));
    const head = group(0, h, 0);
    head.add(P(G.cyl(0.036, 0.022, 0.018, 6), color, 0, 0.006, 0));
    head.add(P(G.sph(0.014, 5, 4), color === C.petalYellow ? C.petalWhite : C.petalYellow, 0, 0.02, 0, { noCast: true }));
    f.add(head);
    f.add(P(G.cone(0.02, 0.045, 3), C.leafDark, 0.018, 0.02, 0, { r: [0, 0, -0.9], noCast: true }));
    g.add(f);
    heads.push(f);
  }
  g.userData.tick = (env, ph) => {
    for (let i = 0; i < heads.length; i++) heads[i].rotation.z = Math.sin(env.t * 1.8 + ph + i * 1.3) * 0.09;
  };
  return g;
}

function shroom(scale, capColor) {
  const m = group();
  m.add(P(G.cyl(0.03, 0.042, 0.1, 6), C.cream, 0, 0.05, 0));
  m.add(P(G.dome(0.1, 8, 3), capColor, 0, 0.085, 0, { s: [1, 0.8, 1] }));
  m.add(P(G.cyl(0.085, 0.085, 0.012, 8), C.wallShade, 0, 0.084, 0, { noCast: true }));
  for (const [x, y, z] of [[0.05, 0.142, 0.045], [-0.055, 0.135, 0.03], [0, 0.163, -0.01], [0.02, 0.128, -0.07], [-0.03, 0.13, 0.075]]) {
    m.add(P(G.sph(0.015, 5, 3), C.white, x, y, z, { noCast: true }));
  }
  m.scale.setScalar(scale);
  return m;
}

export function mushroom() {
  const g = group();
  g.add(shroom(1, C.capRed));
  const small = shroom(0.6, C.capRed);
  small.position.set(0.12, 0, 0.06);
  small.rotation.z = -0.15;
  g.add(small);
  const tiny = shroom(0.42, '#ff9a5c');
  tiny.position.set(-0.1, 0, 0.08);
  g.add(tiny);
  return g;
}

export function reeds() {
  const g = group();
  const stalks = [
    [0, 0, 0.42, true], [0.06, 0.04, 0.33, false], [-0.06, 0.03, 0.36, true], [0.03, -0.06, 0.28, false],
    [-0.04, -0.05, 0.31, false], [0.1, -0.02, 0.24, false],
  ];
  const parts = [];
  for (const [x, z, h, tail] of stalks) {
    const s = group(x, 0, z);
    s.add(P(G.cyl(0.006, 0.011, h, 4), C.reed, 0, h / 2, 0));
    if (tail) s.add(P(G.cyl(0.02, 0.02, 0.085, 6), C.cattail, 0, h - 0.02, 0));
    else s.add(P(G.cone(0.016, 0.1, 3), C.leafLight, 0.012, h * 0.62, 0, { r: [0, 0, -0.35], noCast: true }));
    s.rotation.z = x * 1.6;
    s.rotation.x = -z * 1.6;
    s.userData.rest = [s.rotation.x, s.rotation.z];
    g.add(s);
    parts.push(s);
  }
  g.userData.tick = (env, ph) => {
    for (let i = 0; i < parts.length; i++) {
      const s = parts[i];
      s.rotation.z = s.userData.rest[1] + Math.sin(env.t * 1.4 + ph + i) * 0.07;
    }
  };
  return g;
}

export function lilyPad() {
  const g = group();
  const arc = Math.PI * 1.82;
  const pads = group();
  pads.add(P(G.cyl(0.12, 0.12, 0.014, 9, arc), C.pad, 0, 0.007, 0, { r: [0, 0.4, 0], noCast: true }));
  pads.add(P(G.cyl(0.075, 0.075, 0.014, 8, arc), C.padDark, 0.15, 0.007, 0.09, { r: [0, 2.2, 0], noCast: true }));
  pads.add(P(G.cyl(0.055, 0.055, 0.014, 7, arc), C.pad, -0.11, 0.007, 0.12, { r: [0, 4, 0], noCast: true }));
  const bloom = group(0.02, 0.014, -0.01);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bloom.add(P(G.cone(0.02, 0.06, 4), i % 2 ? C.petalPink : '#ffb3cd', Math.cos(a) * 0.025, 0.022, Math.sin(a) * 0.025,
      { r: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7], noCast: true }));
  }
  bloom.add(P(G.sph(0.018, 6, 4), glow(C.petalYellow, '#ffb300', 0.35), 0, 0.03, 0, { noCast: true }));
  pads.add(bloom);
  g.add(pads);
  g.userData.tick = (env, ph) => {
    pads.position.y = Math.sin(env.t * 1.6 + ph) * 0.006;
    pads.rotation.y = Math.sin(env.t * 0.4 + ph) * 0.12;
  };
  return g;
}
