// Little scenes: what happens on a face once it is finished. A picture that is merely complete
// is a still life; these give it a punchline. Each is a prop like any other, placed in a level's
// scene, and each is a plain function of `env.since` (see act.js), so it plays the same on every
// tile it runs across. Everything exported from here is a prop: helpers live in act.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, P, group, glow } from '../kit.js';
import { smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, crowdRows, along, pathLength } from './act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- a crowd

/** A row (or rows) of fans along local X, facing +Z. They go wild when their face is finished. */
export function crowd(args = {}) {
  const { group: g, tick } = crowdRows(args);
  g.userData.tick = tick;
  return g;
}

// ---------------------------------------------------------------- fireworks

let burstGeometry = null;

/** One burst: streaks flying out from a point, as a single shape that is scaled up as it opens. */
function burstGeo() {
  if (burstGeometry) return burstGeometry;
  const parts = [];
  const n = 18;
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    // Evenly over the sphere.
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    dir.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const streak = new THREE.BoxGeometry(0.07, 0.5, 0.07).toNonIndexed();
    streak.deleteAttribute('uv');
    q.setFromUnitVectors(up, dir);
    streak.applyMatrix4(m.compose(dir.clone().multiplyScalar(0.75), q, new THREE.Vector3(1, 1, 1)));
    parts.push(streak);
  }
  burstGeometry = mergeGeometries(parts);
  return burstGeometry;
}

/**
 * Fireworks over whatever stands at this spot: a dozen bursts in three colours, set off when the
 * face is finished. `h` is the height they open at, `spread` how far to the sides, `r` their size.
 */
export function fireworks({ h = 1.9, r = 0.4, spread = 0.5 } = {}) {
  const g = group();
  const tints = [glow('#ffe27a', '#ffb300', 1.2), glow('#ff9cc0', '#ff3d7f', 1.2), glow('#9be8ff', '#28b4ff', 1.2)];
  const bursts = tints.map((tint) => {
    const b = ghost(live(new THREE.Mesh(burstGeo(), tint)));
    b.castShadow = false;
    b.receiveShadow = false;
    // As built it stands for the room the show takes up, so that every tile under it gets a copy.
    b.position.set(0, h, 0);
    b.scale.setScalar(spread + r);
    b.visible = false;
    g.add(b);
    return b;
  });
  const GAP = 0.6;
  const LIFE = 1.5;
  const SHOTS = 12;
  const RISE = 0.3;
  g.userData.tick = (env) => {
    const s = sinceOf(env) - 0.3;
    bursts.forEach((b, colour) => {
      // The latest shot in this colour: shots go off one every GAP seconds, colours in turn.
      const now = Math.floor(s / GAP);
      const shot = now - ((((now - colour) % 3) + 3) % 3);
      const u = s - shot * GAP;
      if (s < 0 || shot < 0 || shot >= SHOTS || u > LIFE) {
        b.visible = false;
        return;
      }
      const x = (dice(shot * 3.1) - 0.5) * 2 * spread;
      const z = (dice(shot * 5.7 + 1) - 0.5) * spread;
      const y = h + dice(shot * 9.3 + 2) * 0.3;
      if (u < RISE) {
        // The rocket: a spark climbing from the top of the tower to where it will open.
        const k = easeOut(u / RISE);
        b.position.set(x * k, h - 0.45 + (y - h + 0.45) * k, z * k);
        b.scale.setScalar(0.05);
        b.visible = true;
        return;
      }
      const k = (u - RISE) / (LIFE - RISE);
      b.position.set(x, y - 0.16 * k * k, z);
      b.scale.setScalar(r * (0.1 + 0.9 * easeOut(k)) * (0.75 + 0.5 * dice(shot)));
      b.rotation.set(shot * 0.7, shot * 1.3, 0);
      // It twinkles out rather than stopping dead.
      b.visible = k < 0.7 || Math.floor(u * 26) % 2 === 0;
    });
  };
  return g;
}

// ---------------------------------------------------------------- the heist

/**
 * The Louvre, 1911: somebody walks out with the Mona Lisa. When the face is finished a thief
 * runs out of the palace with a gilt frame over his head, along the quay and away over the
 * bridge, and a guard runs after him as far as the bridge and is left hopping with rage.
 * The default path is the Louvre face of the first cube; `path` takes any other, as [x, z, y].
 */
export function heist({ path = null } = {}) {
  const route = path || [[-0.64, 0.19], [-0.5, 0.2], [-0.47, 0.41], [0.45, 0.41, 0.006], [0.45, 0.5, 0.03], [0.45, 1.16, 0.03]];
  const total = pathLength(route);
  // Where the guard gives up: at the foot of the bridge, two corners before the end.
  const post = pathLength(route.slice(0, route.length - 2)) + 0.04;
  const g = group();
  const thief = ghost(fuse('thief', () => [
    ...personParts('#2f2b3d', { head: '#f2c9a0', hat: '#1d1a26' }),
    // The picture, held up over his head: a gilt frame, a dark portrait, a pale face.
    P(G.box(0.012, 0.03, 0.012), '#2f2b3d', -0.032, 0.165, 0),
    P(G.box(0.012, 0.03, 0.012), '#2f2b3d', 0.032, 0.165, 0),
    P(G.box(0.12, 0.092, 0.014), '#ffcb47', 0, 0.226, 0, { r: [-0.3, 0, 0] }),
    P(G.box(0.092, 0.064, 0.018), '#4c5a3c', 0, 0.226, 0, { r: [-0.3, 0, 0], noCast: true }),
    P(G.cyl(0.017, 0.017, 0.022, 7), '#f2c9a0', 0, 0.232, 0, { r: [RIGHT - 0.3, 0, 0], noCast: true }),
  ]));
  const guard = ghost(fuse('guard', () => [
    ...personParts('#27376b', { head: '#d9a273', hat: '#e4483c' }),
    P(G.box(0.07, 0.014, 0.014), '#27376b', 0, 0.1, 0.012, { noCast: true }),
  ]));
  for (const figure of [thief, guard]) {
    figure.rotation.order = 'YXZ';
    figure.scale.setScalar(1.4);
    figure.position.set(route[0][0], 0, route[0][1]);
    figure.visible = false;
    g.add(figure);
  }
  // The thief leaves over the far end of the path; a marker there keeps the prop on those tiles.
  const end = route[route.length - 1];
  const marker = ghost(live(P(G.box(0.01, 0.01, 0.01), '#000000', end[0], 0, end[1], { noCast: true })));
  marker.visible = false;
  g.add(marker);
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const run = (figure, d, bob) => {
    along(route, d, at);
    figure.position.set(at.x, at.y + Math.abs(Math.sin(d * 34)) * bob, at.z);
    figure.rotation.set(0.22, at.heading, 0);
  };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const dThief = (s - 0.6) * 0.46;
    thief.visible = s > 0.6 && dThief < total;
    if (thief.visible) run(thief, dThief, 0.022);
    guard.visible = s > 1.3;
    if (!guard.visible) return;
    const dGuard = (s - 1.3) * 0.43;
    if (dGuard < post) {
      run(guard, dGuard, 0.022);
      return;
    }
    // At the bridge: he hops with rage for a while, then stands his ground and keeps watch.
    along(route, post, at);
    const since = s - 1.3 - post / 0.43;
    const rage = 1 - smooth((since - 3.5) / 1.5);
    guard.position.set(at.x, at.y + rage * 0.05 * Math.abs(Math.sin(env.t * 11)), at.z);
    guard.rotation.set(0, at.heading + Math.sin(env.t * (0.8 + rage * 5)) * (0.5 - rage * 0.25), 0);
  };
  return g;
}

// ---------------------------------------------------------------- the sparrow

/**
 * A sparrow as big as breakfast. It waits where it is put, hopping now and then; when the face is
 * finished it hops over to the spot `tx, tz` away and `ty` up (in its own coordinates: the top of
 * the croissant, so that it shows from every side), pecks at it, and flies back with a crumb. It
 * comes back for more every dozen seconds.
 */
export function sparrow({ tx = 0.5, ty = 0, tz = 0, color = '#9a6b4a' } = {}) {
  const g = group();
  const bird = group();
  bird.rotation.order = 'YXZ';
  g.add(bird);
  bird.add(fuse(`sparrow|${color}`, () => [
    P(G.sph(1, 9, 6), color, 0, 0.105, 0, { s: [0.095, 0.085, 0.13] }),
    P(G.sph(1, 8, 5), '#efe3cf', 0, 0.088, 0.03, { s: [0.08, 0.066, 0.1], noCast: true }),
    P(G.sph(0.066, 8, 6), '#7d4f33', 0, 0.195, 0.085),
    P(G.sph(0.04, 6, 4), '#efe3cf', 0.036, 0.18, 0.11, { noCast: true }),
    P(G.sph(0.04, 6, 4), '#efe3cf', -0.036, 0.18, 0.11, { noCast: true }),
    P(G.sph(0.013, 5, 4), '#1d1a26', 0.045, 0.205, 0.125, { noCast: true }),
    P(G.sph(0.013, 5, 4), '#1d1a26', -0.045, 0.205, 0.125, { noCast: true }),
    P(G.cone(0.024, 0.06, 4), '#f2b33d', 0, 0.188, 0.165, { r: [RIGHT, 0, 0], noCast: true }),
    P(G.box(0.06, 0.016, 0.13), '#6b4630', 0, 0.13, -0.16, { r: [-0.45, 0, 0] }),
    P(G.box(0.008, 0.03, 0.008), '#f2b33d', 0.03, 0.015, 0.01, { noCast: true }),
    P(G.box(0.008, 0.03, 0.008), '#f2b33d', -0.03, 0.015, 0.01, { noCast: true }),
  ]));
  const wings = [-1, 1].map((side) => {
    const wing = live(group(side * 0.085, 0.135, -0.01));
    wing.add(P(G.box(0.15, 0.014, 0.1), '#6b4630', side * 0.075, 0, -0.01));
    bird.add(wing);
    return wing;
  });
  const crumb = live(P(G.sph(0.026, 5, 4), '#f3b250', 0, 0.185, 0.2, { noCast: true }));
  crumb.visible = false;
  bird.add(crumb);
  // The far end of its errand, so that the tiles on the way get their copy of it.
  const marker = live(P(G.box(0.01, 0.01, 0.01), '#000000', tx, ty + 0.1, tz, { noCast: true }));
  marker.visible = false;
  g.add(marker);
  ghost(g);

  const toward = Math.atan2(tx, tz);
  const HOPS = 5;
  const fold = (k) => wings.forEach((wing, i) => {
    wing.rotation.z = (i ? -1 : 1) * k;
  });
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const t = env.t + ph;
    let x = 0;
    let z = 0;
    let y = 0;
    let turn = toward;
    let nod = 0;
    let flap = 1.25; // wings folded down along its sides
    let carrying = false;
    const c = s < 0.7 ? -1 : (s - 0.7) % 12;
    if (c < 0 || c >= 5.2) {
      // Waiting: a hop on the spot now and then, a look to one side and the other.
      y = hump(t % 3.1, 0, 0.28) * 0.05;
      turn = toward + Math.sin(t * 0.9) * 0.5;
      nod = c >= 5.2 && c < 7 ? Math.max(0, Math.sin((c - 5.2) * 9)) * 0.5 : 0;
      carrying = c >= 5.2 && c < 6.2;
    } else if (c < 1.4) {
      // Over to the croissant in a few hops, the last ones up onto it.
      const p = (c / 1.4) * HOPS;
      const k = (Math.floor(p) + smooth(p % 1)) / HOPS;
      x = tx * k;
      z = tz * k;
      y = ty * smooth((k - 0.5) / 0.5) + Math.abs(Math.sin(p * Math.PI)) * 0.09;
    } else if (c < 3.4) {
      x = tx;
      z = tz;
      y = ty;
      nod = Math.max(0, Math.sin((c - 1.4) * TAU * 2)) * 0.85;
    } else if (c < 3.8) {
      x = tx;
      z = tz;
      y = ty;
      carrying = true;
      turn = toward + smooth((c - 3.4) / 0.4) * Math.PI;
    } else {
      // Home with the crumb, on the wing.
      const k = smooth((c - 3.8) / 1.4);
      x = tx * (1 - k);
      z = tz * (1 - k);
      y = ty * (1 - k) + Math.sin(k * Math.PI) * 0.38;
      turn = toward + Math.PI * (1 + smooth((c - 4.7) / 0.5));
      flap = Math.sin(env.t * 34) * 0.9;
      carrying = true;
    }
    bird.position.set(x, y, z);
    bird.rotation.set(nod, turn, 0);
    fold(flap);
    crumb.visible = carrying;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}
