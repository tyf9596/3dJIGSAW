// What the little scenes on a face are made of: their timing, and figures cheap enough to move.
//
// A prop's tick gets `env.since`: the seconds since the face it stands on was finished, and -1
// while that face is still being solved. A scene is written as a plain function of that number
// (and of env.t, the layer's clock), with no state of its own. That matters: something that runs
// across a face is built once for every tile it touches, each copy cut to its tile, and the
// copies only make one picture if they all show the same moment.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, P, group, getStyle } from '../kit.js';

export const clamp01 = (k) => Math.min(1, Math.max(0, k));
export const smooth = (k) => {
  const c = clamp01(k);
  return c * c * (3 - 2 * c);
};
export const easeOut = (k) => 1 - (1 - clamp01(k)) ** 3;
/** Seconds since the face was finished; -1 before, and wherever nobody keeps that clock. */
export const sinceOf = (env) => (env && env.since != null ? env.since : -1);
/** 0 → 1 → 0 across the window a..b. */
export const hump = (s, a, b) => (s <= a || s >= b ? 0 : Math.sin(((s - a) / (b - a)) * Math.PI));
/** A fixed "random" number in 0..1 for an index. */
export const dice = (i) => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Marks something as moving (it is kept out of the tile's merged mesh) and returns it. */
export function live(o) {
  o.userData.live = true;
  return o;
}

/** Something that flies about or hides must never take a tap meant for the tile under it. */
export function ghost(o) {
  o.traverse((n) => {
    n.raycast = () => {};
  });
  return o;
}

const fused = new Map();

/**
 * A moving figure as one mesh per colour instead of one per part. `make` returns the parts as
 * meshes laid out in the figure's own coordinates; they are built once per key and look.
 */
export function fuse(key, make) {
  const id = `${getStyle()}|${key}`;
  let list = fused.get(id);
  if (!list) {
    const buckets = new Map();
    for (const mesh of make()) {
      mesh.updateMatrix();
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      g.applyMatrix4(mesh.matrix);
      if (!buckets.has(mesh.material)) buckets.set(mesh.material, { parts: [], cast: false });
      const bucket = buckets.get(mesh.material);
      bucket.parts.push(g);
      bucket.cast = bucket.cast || mesh.castShadow;
    }
    list = [...buckets].map(([material, bucket]) => {
      const geometry = mergeGeometries(bucket.parts);
      for (const part of bucket.parts) part.dispose();
      return { geometry, material, cast: bucket.cast };
    });
    fused.set(id, list);
  }
  const g = group();
  for (const { geometry, material, cast } of list) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return live(g);
}

export const SKIN = ['#f2c9a0', '#d9a273', '#8a5a3c'];

/** The parts of a peg person standing at x, z: a body, a head, a hat if wanted. About 0.16 tall. */
export function personParts(body, { head = SKIN[0], hat = null, x = 0, y = 0, z = 0 } = {}) {
  const parts = [
    P(G.cyl(0.02, 0.03, 0.092, 6), body, x, y + 0.046, z),
    P(G.sph(0.031, 7, 5), head, x, y + 0.122, z),
  ];
  if (hat) parts.push(P(G.cyl(0.034, 0.034, 0.014, 7), hat, x, y + 0.153, z, { noCast: true }));
  return parts;
}

/** A peg person as a moving figure, feet on its origin. */
export function person(body, options = {}) {
  return fuse(`person|${body}|${options.head || ''}|${options.hat || ''}`, () => personParts(body, options));
}

/**
 * A crowd in three sets that jump out of step with each other, so that the row ripples. Returns
 * the group and the function that moves it; `tick(env, phase)` is for the prop that owns it.
 */
export function crowdRows({ n = 9, w = 0.7, rows = 1 } = {}) {
  const g = group();
  const shirts = ['#e4483c', '#3a6fd4', '#ffcb47'];
  const sets = shirts.map((shirt, k) => {
    const set = fuse(`crowd|${n}|${w}|${rows}|${k}`, () => {
      const parts = [];
      for (let row = 0; row < rows; row++) {
        for (let i = 0; i < n; i++) {
          if ((i + row * 2) % 3 !== k) continue;
          const x = (n > 1 ? (i / (n - 1) - 0.5) * w : 0) + (row % 2) * (w / Math.max(1, n - 1)) * 0.5;
          parts.push(...personParts(shirt, { head: SKIN[k], x, y: row * 0.04, z: -row * 0.075 + (dice(i + row * 31) - 0.5) * 0.02 }));
        }
      }
      return parts;
    });
    g.add(set);
    return set;
  });
  const tick = (env, phase = 0) => {
    const s = sinceOf(env);
    // Wild for the first seconds after the face is done, and a cheer every so often from then on.
    const level = s < 0 ? 0 : Math.max(1 - smooth((s - 5) / 2.5), 0.6 * hump(s % 7, 0, 2.2));
    sets.forEach((set, k) => {
      set.position.y = level * 0.075 * Math.abs(Math.sin(env.t * 9 + k * 2.1 + phase));
      set.position.x = Math.sin(env.t * 1.7 + k * 2 + phase) * 0.006;
    });
  };
  return { group: g, tick };
}

// ---------------------------------------------------------------- what the scenes share

/** A clock that stands still: a prop poses itself with it once when it is built. */
export const STILL = { t: 0, since: -1, party: 0 };

/** A point `d` along a path of [x, z, y] corners, and the way the path heads there. */
export function along(path, d, out) {
  let left = Math.max(0, d);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= len || i === path.length - 2) {
      const k = Math.min(1, left / len);
      out.x = a[0] + (b[0] - a[0]) * k;
      out.z = a[1] + (b[1] - a[1]) * k;
      out.y = (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * k;
      out.heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return out;
    }
    left -= len;
  }
  return out;
}

export const pathLength = (path) => path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);

/**
 * Invisible corners, [x, y, z] each. A tile only keeps a prop whose bounds touch it, so a scene
 * that ranges over a face marks how far it goes; without them the far tiles get no copy.
 */
export function span(g, points) {
  for (const [x, y, z] of points) {
    const m = live(P(G.box(0.01, 0.01, 0.01), '#000000', x, y, z, { noCast: true }));
    m.visible = false;
    m.raycast = () => {};
    g.add(m);
  }
  return g;
}

const spot = { x: 0, y: 0, z: 0, heading: 0 };

/** Runs a figure `d` along a path, nose first, with a bob in its step. Returns where it is. */
export function runAlong(figure, path, d, bob = 0.022, lean = 0.2) {
  along(path, d, spot);
  figure.position.set(spot.x, spot.y + Math.abs(Math.sin(d * 34)) * bob, spot.z);
  figure.rotation.set(lean, spot.heading, 0);
  return spot;
}

export const lerp = (a, b, k) => a + (b - a) * k;

/**
 * Seconds into the round that began `start` seconds after the face was finished and comes again
 * every `every`; -1 before the first. Most scenes are a round like that, played over and over.
 */
export const cycle = (s, start, every) => (s < start ? -1 : (s - start) % every);

/** The tints of a splash, for `burst`. */
export const WATER_DROPS = ['#dff4ff', '#bfe9fb', '#ffffff', '#dff4ff', '#bfe9fb', '#ffffff'];

/** Moves a four-legged figure (nose toward +X) `d` along a path. Returns where it is. */
export function trot(figure, path, d, bob = 0.02) {
  along(path, d, spot);
  figure.position.set(spot.x, spot.y + Math.abs(Math.sin(d * 40)) * bob, spot.z);
  figure.rotation.set(0, spot.heading - Math.PI / 2, Math.sin(d * 40) * 0.12);
  return spot;
}

/**
 * Birds on the wing, `n` of them in a loose bunch, heads toward +Z. They are two meshes, wings
 * up and wings down, shown in turn by `userData.flap(t)`; whoever owns the bunch moves and turns it.
 */
export function flight({ key, n = 5, spread = 0.12, body = '#8d93a8', wing = '#6f7690', size = 1 } = {}) {
  const make = (lift) => () => {
    const parts = [];
    for (let i = 0; i < n; i++) {
      const x = (dice(i * 3.3 + 1) - 0.5) * 2 * spread;
      const y = (dice(i * 5.1 + 2) - 0.5) * spread;
      const z = (dice(i * 7.7 + 3) - 0.5) * 2 * spread;
      parts.push(P(G.sph(1, 6, 4), body, x, y, z, { s: [0.017 * size, 0.015 * size, 0.036 * size], noCast: true }));
      for (const side of [-1, 1]) {
        parts.push(P(G.box(0.052 * size, 0.005 * size, 0.028 * size), wing,
          x + side * 0.026 * size * Math.cos(lift), y + 0.026 * size * Math.sin(lift), z, { r: [0, 0, side * lift], noCast: true }));
      }
    }
    return parts;
  };
  const g = group();
  const up = fuse(`${key}|${n}|${spread}|${size}|up`, make(0.75));
  const down = fuse(`${key}|${n}|${spread}|${size}|down`, make(-0.5));
  g.add(up, down);
  g.rotation.order = 'YXZ';
  g.userData.flap = (t) => {
    const a = Math.floor(t * 9) % 2 === 0;
    up.visible = a;
    down.visible = !a;
  };
  g.userData.flap(0);
  return ghost(live(g));
}

/** Birds sitting at the given [x, y, z] spots, heads toward +Z, as one figure. */
export function perched(key, spots, body = '#8d93a8', head = '#a9afc2') {
  return ghost(fuse(`perched|${key}`, () => spots.flatMap(([x, y, z], i) => [
    P(G.sph(1, 6, 4), body, x, y + 0.02, z, { s: [0.02, 0.02, 0.03] }),
    P(G.sph(0.013, 6, 4), head, x + (i % 2 ? 0.006 : -0.006), y + 0.044, z + 0.016, { noCast: true }),
  ])));
}

/**
 * Bits flying out from a point: one for each tint, on a ring one unit across, as one figure.
 * `burstPose` opens it: k runs 0 to 1, after which the bits lie where they fell (`stay`) or are gone.
 */
export function burst(key, tints, bit = 0.2) {
  const b = ghost(fuse(`burst|${key}`, () => tints.map((tint, i) => {
    const a = (i / tints.length) * Math.PI * 2 + 0.4;
    return P(G.box(bit, bit * 0.6, bit * 0.8), tint, Math.sin(a), 0, Math.cos(a), { r: [i, i * 2.1, i * 0.7], noCast: true });
  })));
  b.visible = false;
  return b;
}

export function burstPose(b, k, x, y, z, { size = 0.12, height = 0.2, stay = false } = {}) {
  b.visible = k > 0 && (stay || k < 1);
  if (!b.visible) return;
  const c = clamp01(k);
  b.position.set(x, y + Math.sin(c * Math.PI) * height, z);
  const wide = size * (0.25 + 0.75 * easeOut(c));
  b.scale.set(wide, stay ? size * 0.9 : size * (1 - c * 0.6), wide);
  b.rotation.y = c * 2.4;
}

const part = (w, h, d, c, x, y, z, o) => P(G.box(w, h, d), c, x, y, z, o);

/** A small dog, nose toward +X, about 0.12 long. */
export function dogParts(coat = '#c98d5a', ear = '#6b4630') {
  return [
    part(0.1, 0.05, 0.046, coat, 0, 0.062, 0),
    part(0.048, 0.046, 0.044, coat, 0.066, 0.094, 0),
    part(0.03, 0.022, 0.028, '#fff3e0', 0.096, 0.084, 0, { noCast: true }),
    P(G.sph(0.008, 5, 4), '#1d1a26', 0.112, 0.09, 0, { noCast: true }),
    ...[-1, 1].map((s) => part(0.014, 0.032, 0.012, ear, 0.054, 0.118, s * 0.02)),
    ...[[-0.034, 0.014], [-0.034, -0.014], [0.034, 0.014], [0.034, -0.014]].map(([x, z]) => part(0.015, 0.042, 0.015, coat, x, 0.021, z)),
    part(0.012, 0.045, 0.012, coat, -0.056, 0.098, 0, { r: [0, 0, 0.5] }),
  ];
}

/** A duck afloat, bill toward +X, about 0.08 long; `x, z` place it, for a family in one figure. */
export function duckParts(body = '#fffaf0', x = 0, z = 0, k = 1) {
  return [
    P(G.sph(1, 7, 5), body, x, 0.02 * k, z, { s: [0.042 * k, 0.026 * k, 0.03 * k] }),
    P(G.sph(0.019 * k, 6, 5), body, x + 0.03 * k, 0.052 * k, z),
    part(0.02 * k, 0.008 * k, 0.016 * k, '#ff9a3c', x + 0.052 * k, 0.049 * k, z, { noCast: true }),
    part(0.02 * k, 0.014 * k, 0.02 * k, body, x - 0.044 * k, 0.034 * k, z, { r: [0, 0, 0.6] }),
  ];
}

/** A mouse, nose toward +X, about 0.1 long with its tail. */
export function mouseParts(coat = '#9a9aa8') {
  return [
    P(G.sph(1, 7, 5), coat, 0, 0.024, 0, { s: [0.036, 0.024, 0.024] }),
    P(G.sph(0.018, 6, 5), coat, 0.036, 0.032, 0),
    P(G.sph(0.006, 5, 4), '#ff9fc4', 0.055, 0.03, 0, { noCast: true }),
    ...[-1, 1].map((s) => P(G.cyl(0.014, 0.014, 0.004, 8), '#ffb9cf', 0.03, 0.054, s * 0.016, { r: [Math.PI / 2, 0, 0], noCast: true })),
    part(0.055, 0.005, 0.005, '#ffb9cf', -0.06, 0.016, 0, { noCast: true }),
  ];
}

let heartGeometry = null;

/** A heart about one unit across, standing in the XY plane. */
export function heartGeo() {
  if (heartGeometry) return heartGeometry;
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.95, 0.05, -0.55, 0.78, 0, 0.3);
  s.bezierCurveTo(0.55, 0.78, 0.95, 0.05, 0, -0.5);
  heartGeometry = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -0.15);
  return heartGeometry;
}
