// The cast: five woodland characters of this prototype's own design.
// Same contract as nature.js. Characters breathe, look around, and hop when env.party > 0.
import * as THREE from 'three';
import { G, P, C, group } from '../kit.js';

const UP = new THREE.Vector3(0, 1, 0);

/** Characters are the charm of a tile, so they are built a little larger than life. */
const CAST_SCALE = 1.25;
function seat(g, body) {
  const rig = group();
  rig.scale.setScalar(CAST_SCALE);
  rig.add(body);
  g.add(rig);
}

/** Shared life: breathing, a slow look left and right, party hops. Returns the tick to extend. */
function alive(g, body, extra) {
  g.userData.character = true;
  g.userData.tick = (env, ph) => {
    const t = env.t;
    const hop = env.party > 0 ? Math.abs(Math.sin(t * 8 + ph)) * 0.16 * env.party : 0;
    const breath = Math.sin(t * 2.4 + ph);
    body.position.y = hop;
    body.scale.set(1 - breath * 0.015, 1 + breath * 0.03, 1 - breath * 0.015);
    body.rotation.y = Math.sin(t * 0.7 + ph) * 0.175 + (env.party > 0 ? Math.sin(t * 5 + ph) * 0.5 * env.party : 0);
    if (extra) extra(env, ph, hop);
  };
}

export function fox() {
  const g = group();
  const body = group();
  seat(g, body);
  body.add(P(G.cyl(0.062, 0.096, 0.17, 8), C.fox, 0, 0.085, 0));
  body.add(P(G.sph(0.06, 7, 5), C.white, 0, 0.078, 0.052, { s: [0.85, 1.15, 0.6], noCast: true }));
  for (const sx of [-1, 1]) {
    body.add(P(G.sph(0.028, 6, 4), C.dark, sx * 0.046, 0.02, 0.088, { s: [1, 0.7, 1.25] }));
    body.add(P(G.sph(0.034, 6, 4), C.foxDark, sx * 0.085, 0.03, 0.01, { s: [0.9, 0.85, 1.4] }));
  }
  body.add(P(G.tor(0.068, 0.023, 5, 9), C.scarf, 0, 0.172, 0, { r: [Math.PI / 2, 0, 0] }));
  body.add(P(G.box(0.036, 0.075, 0.018), C.scarf, 0.05, 0.13, 0.066, { r: [0.15, 0, -0.25] }));

  const head = group(0, 0.262, 0.012);
  head.add(P(G.ico(0.1, 1), C.fox, 0, 0, 0, { s: [1.12, 0.95, 1] }));
  for (const sx of [-1, 1]) {
    head.add(P(G.sph(0.05, 6, 4), C.white, sx * 0.058, -0.032, 0.052, { s: [1, 0.8, 0.85], noCast: true }));
    head.add(P(G.sph(0.0145, 6, 4), C.dark, sx * 0.043, 0.018, 0.09, { noCast: true }));
    head.add(P(G.cone(0.042, 0.095, 4), C.fox, sx * 0.064, 0.105, -0.005, { r: [0, 0, -sx * 0.28] }));
    head.add(P(G.cone(0.023, 0.058, 4), C.dark, sx * 0.064, 0.1, 0.014, { r: [0, 0, -sx * 0.28], noCast: true }));
  }
  head.add(P(G.cone(0.04, 0.09, 6), C.white, 0, -0.026, 0.108, { r: [Math.PI / 2, 0, 0] }));
  head.add(P(G.sph(0.017, 6, 4), C.dark, 0, -0.022, 0.153, { noCast: true }));
  body.add(head);

  const tail = group(0, 0.05, -0.08);
  tail.add(P(G.sph(0.055, 7, 5), C.fox, 0, 0.035, -0.075, { s: [0.9, 0.9, 1.9], r: [-0.55, 0, 0] }));
  tail.add(P(G.sph(0.04, 6, 4), C.white, 0, 0.092, -0.165, { s: [0.95, 0.95, 1.35], r: [-0.55, 0, 0] }));
  body.add(tail);

  alive(g, body, (env, ph) => {
    head.rotation.z = Math.sin(env.t * 1.1 + ph) * 0.09;
    tail.rotation.y = Math.sin(env.t * 3.2 + ph) * 0.4;
  });
  return g;
}

export function owl() {
  const g = group();
  const body = group();
  seat(g, body);
  body.add(P(G.sph(0.115, 8, 6), C.owl, 0, 0.15, 0, { s: [1, 1.22, 0.95] }));
  body.add(P(G.sph(0.085, 7, 5), C.owlBelly, 0, 0.115, 0.052, { s: [0.95, 1.05, 0.65], noCast: true }));
  for (const [x, y] of [[0, 0.1], [-0.035, 0.125], [0.035, 0.125], [0, 0.15]]) {
    body.add(P(G.cone(0.012, 0.02, 3), C.owl, x, y, 0.108, { r: [Math.PI, 0, 0], noCast: true }));
  }
  const wings = [];
  for (const sx of [-1, 1]) {
    body.add(P(G.cyl(0.048, 0.048, 0.014, 9), C.white, sx * 0.046, 0.218, 0.09, { r: [Math.PI / 2 - 0.18, 0, 0], noCast: true }));
    body.add(P(G.sph(0.021, 6, 4), C.dark, sx * 0.046, 0.216, 0.102, { noCast: true }));
    body.add(P(G.sph(0.007, 4, 3), C.white, sx * 0.046 + 0.007, 0.224, 0.12, { noCast: true }));
    body.add(P(G.cone(0.03, 0.075, 4), C.owlDark, sx * 0.07, 0.3, 0, { r: [0, 0, -sx * 0.45] }));
    const wing = P(G.sph(0.07, 6, 5), C.owlDark, sx * 0.108, 0.14, -0.005, { s: [0.4, 1.05, 0.75], r: [0, 0, sx * 0.15] });
    wings.push(wing);
    body.add(wing);
    body.add(P(G.box(0.036, 0.016, 0.05), C.beak, sx * 0.04, 0.008, 0.062));
  }
  body.add(P(G.cone(0.021, 0.048, 4), C.beak, 0, 0.186, 0.116, { r: [Math.PI * 0.62, 0, 0] }));
  alive(g, body, (env, ph) => {
    const flap = env.party > 0 ? Math.sin(env.t * 16 + ph) * 0.5 * env.party : Math.max(0, Math.sin(env.t * 0.9 + ph)) ** 8 * 0.35;
    wings[0].rotation.z = -0.15 - flap;
    wings[1].rotation.z = 0.15 + flap;
    body.rotation.y = Math.sin(env.t * 0.55 + ph) * 0.32;
  });
  return g;
}

export function frog() {
  const g = group();
  const body = group();
  seat(g, body);
  body.add(P(G.sph(0.095, 8, 6), C.frog, 0, 0.068, 0, { s: [1.15, 0.72, 1.05] }));
  body.add(P(G.sph(0.075, 7, 5), C.frogBelly, 0, 0.05, 0.048, { s: [1, 0.6, 0.7], noCast: true }));
  for (const sx of [-1, 1]) {
    body.add(P(G.sph(0.037, 7, 5), C.frog, sx * 0.053, 0.134, 0.035));
    body.add(P(G.sph(0.026, 6, 4), C.white, sx * 0.053, 0.14, 0.054, { noCast: true }));
    body.add(P(G.sph(0.0135, 5, 4), C.dark, sx * 0.053, 0.142, 0.076, { noCast: true }));
    body.add(P(G.sph(0.05, 6, 4), C.frogDark, sx * 0.102, 0.036, -0.03, { s: [0.8, 0.62, 1.3] }));
    body.add(P(G.sph(0.023, 5, 4), C.frogDark, sx * 0.062, 0.014, 0.088, { s: [1.2, 0.5, 1.4] }));
    body.add(P(G.sph(0.015, 5, 4), '#ff9db0', sx * 0.078, 0.075, 0.078, { noCast: true }));
  }
  body.add(P(G.box(0.085, 0.007, 0.012), C.frogDark, 0, 0.066, 0.099, { noCast: true }));
  alive(g, body, (env, ph, hop) => {
    if (hop > 0) return;
    const c = (env.t * 0.5 + ph * 0.4) % 2.6;
    if (c < 0.5) {
      const k = c / 0.5;
      body.position.y = Math.sin(k * Math.PI) * 0.08;
      body.scale.set(1, 1 + Math.sin(k * Math.PI) * 0.12, 1);
    } else if (c < 0.62) {
      body.scale.set(1.08, 0.86, 1.08);
    }
  });
  return g;
}

export function hedgehog() {
  const g = group();
  const body = group();
  seat(g, body);
  const centre = new THREE.Vector3(0, 0.075, -0.012);
  const stretch = new THREE.Vector3(0.1, 0.085, 0.115);
  body.add(P(G.sph(0.1, 8, 6), C.hog, centre.x, centre.y, centre.z, { s: [1, 0.85, 1.15] }));
  const spike = (lat, lon, len) => {
    const d = new THREE.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
    const cone = P(G.cone(0.024, len, 4), (Math.round(lon * 3) + Math.round(lat * 5)) % 2 ? C.hogDark : '#8d6a52',
      centre.x + d.x * stretch.x, centre.y + d.y * stretch.y, centre.z + d.z * stretch.z);
    cone.quaternion.setFromUnitVectors(UP, d);
    body.add(cone);
  };
  for (const [lat, n, from, to] of [[0.3, 7, 1.25, 5.03], [0.78, 6, 1.0, 5.28], [1.2, 5, 0.6, 5.68]]) {
    for (let i = 0; i < n; i++) spike(lat, from + ((to - from) * i) / (n - 1), 0.075);
  }
  spike(1.5, 0, 0.07);

  const face = group(0, 0, 0);
  face.add(P(G.cone(0.058, 0.115, 7), C.hogFace, 0, 0.058, 0.1, { r: [Math.PI / 2, 0, 0] }));
  face.add(P(G.sph(0.019, 6, 4), C.dark, 0, 0.06, 0.16, { noCast: true }));
  for (const sx of [-1, 1]) {
    face.add(P(G.sph(0.0125, 5, 4), C.dark, sx * 0.03, 0.088, 0.108, { noCast: true }));
    face.add(P(G.sph(0.024, 5, 4), C.hogFace, sx * 0.058, 0.118, 0.062));
    body.add(P(G.sph(0.023, 5, 4), C.hogFace, sx * 0.05, 0.012, 0.075, { s: [1, 0.6, 1.25] }));
    body.add(P(G.sph(0.023, 5, 4), C.hogFace, sx * 0.058, 0.012, -0.06, { s: [1, 0.6, 1.25] }));
  }
  body.add(face);
  alive(g, body, (env, ph) => {
    face.rotation.x = Math.sin(env.t * 3.4 + ph) * 0.05;
  });
  return g;
}

export function duck() {
  const g = group();
  const body = group();
  seat(g, body);
  body.add(P(G.sph(0.095, 8, 6), C.duck, 0, 0.06, -0.01, { s: [0.9, 0.72, 1.2] }));
  body.add(P(G.cone(0.04, 0.085, 5), C.duck, 0, 0.1, -0.115, { r: [-0.9, 0, 0] }));
  for (const sx of [-1, 1]) {
    body.add(P(G.sph(0.06, 6, 5), C.duckDark, sx * 0.08, 0.072, -0.015, { s: [0.3, 0.6, 1] }));
  }
  body.add(P(G.cyl(0.036, 0.042, 0.06, 7), C.duck, 0, 0.118, 0.058));
  const head = group(0, 0.172, 0.066);
  head.add(P(G.sph(0.062, 8, 6), C.duck, 0, 0, 0));
  head.add(P(G.box(0.052, 0.018, 0.055), C.beak, 0, -0.014, 0.068));
  head.add(P(G.box(0.044, 0.01, 0.045), '#f08a2c', 0, -0.027, 0.062, { noCast: true }));
  for (const sx of [-1, 1]) head.add(P(G.sph(0.0115, 5, 4), C.dark, sx * 0.032, 0.016, 0.047, { noCast: true }));
  head.add(P(G.cone(0.014, 0.04, 3), C.duckDark, 0, 0.068, -0.01, { r: [-0.5, 0, 0], noCast: true }));
  body.add(head);
  alive(g, body, (env, ph, hop) => {
    if (hop === 0) body.position.y = Math.sin(env.t * 1.8 + ph) * 0.012;
    body.rotation.z = Math.sin(env.t * 1.3 + ph) * 0.07;
    head.rotation.x = Math.max(0, Math.sin(env.t * 0.8 + ph * 2)) ** 10 * 0.5;
  });
  return g;
}
