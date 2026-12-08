// The story demo's scenes. Each is { dur, build() } and build() returns a stage:
//   { scene, cam(t) -> { pos, at, fov }, pose(t), solids: [{ name, obj, mover }] }
// pose(t) is a pure function of t: any moment can be shown again, in any order.
import * as THREE from 'three';
import { G, P, group, glow } from '../three/kit.js';
import { STORY, stHero, stWitch } from '../three/props/story/story.js';
import * as S from './sets.js';

const { heroRig, witchRig, applyPose, blendPose, clonePose, heroPose, witchPose, tickCat, pieceGeo, sparkleGeo, jigsaw, DIMS } = STORY;
const PI = Math.PI;
const TAU = PI * 2;
const FLAT = { noCast: true };
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (k) => {
  const c = clamp01(k);
  return c * c * (3 - 2 * c);
};
const win = (t, a, b) => smooth((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const hump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * PI));
const dice = (i) => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const tor = (R, r, tube, seg) => G.tor(R, r, tube, seg);

// ---------------------------------------------------------------- shared

function dayStage(centre = [0, 0, 0], span = 4) {
  const scene = new THREE.Scene();
  scene.background = S.gradient(S.SUNSET);
  scene.add(new THREE.HemisphereLight('#fff7ea', '#d9b3bd', 1.55));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  const c = V3(centre);
  sun.position.copy(c).add(new THREE.Vector3(-0.55, 1, 0.62).multiplyScalar(span * 3));
  sun.target.position.copy(c);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -span;
  sc.right = sc.top = span;
  sc.near = 0.1;
  sc.far = span * 10;
  sc.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.45);
  fill.position.set(5, 3, -4);
  scene.add(fill);
  return scene;
}

function nightStage(span = 8) {
  const scene = new THREE.Scene();
  scene.background = S.gradient(S.NIGHT, false);
  scene.add(new THREE.HemisphereLight('#a3b0ff', '#3a2c5c', 1.15));
  const moon = new THREE.DirectionalLight('#c8d2ff', 1.05);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.03;
  moon.position.set(-4, 9, -12);
  moon.target.position.set(0, 0, -1);
  const sc = moon.shadow.camera;
  sc.left = sc.bottom = -span;
  sc.right = sc.top = span;
  sc.near = 0.5;
  sc.far = 40;
  sc.updateProjectionMatrix();
  scene.add(moon, moon.target);
  const front = new THREE.DirectionalLight('#ffd9b8', 0.4);
  front.position.set(3, 4, 8);
  scene.add(front);
  return scene;
}

const PURPLE = () => glow('#dcc2ff', '#a05cff', 1.3);
const TEAL = () => glow('#c4fff6', '#2fe0c8', 1.5);
const GOLD = () => glow('#fff3c4', '#ffcf6a', 1.2);

/** A pool of small meshes for sparkles, confetti and puffs; the scene sets each one every frame. */
function pool(n, geo, material, parent) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = false;
    m.visible = false;
    parent.add(m);
    list.push(m);
  }
  return list;
}

const SPARK = () => sparkleGeo();
const BIT = () => pieceGeo(1, 5);

/** The witch at a given scale, posed by the scene: `at` is where her rig's root goes, `ry` her turn. */
function makeWitch(scale) {
  const rig = witchRig();
  const g = group();
  g.scale.setScalar(scale);
  g.add(rig.root);
  return {
    rig, g, scale,
    set(p, at, ry, t, mirror = false) {
      g.position.set(at[0], at[1], at[2]);
      g.rotation.set(0, ry, 0);
      g.scale.set(mirror ? -scale : scale, scale, scale);
      g.updateMatrixWorld(true);
      applyPose(rig, p);
      tickCat(rig, t);
    },
  };
}

/** A pose of hers with the hover offsets taken out, so that the scene says exactly where she is. */
function wpose(name, t, extra = {}, ph = 0) {
  const p = witchPose(name, t, ph, extra.broom ? { broom: extra.broom } : {});
  p.y = (extra.bob ?? 0.025) * Math.sin(t * 2.4 + ph);
  return Object.assign(p, extra);
}

function wandTip(w) {
  const v = new THREE.Vector3(0, -0.135, 0.18);
  return w.rig.arms[1].el.localToWorld(v);
}

function bristleEnd(w) {
  return w.rig.broom.localToWorld(new THREE.Vector3(-0.6, 0, 0));
}

function keyed(keys, t) {
  // keys: [[time, value]] with values arrays; smooth between neighbours.
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, a] = keys[i];
    const [tb, b] = keys[i + 1];
    if (t <= tb) {
      const k = smooth((t - ta) / (tb - ta));
      return a.map((v, j) => lerp(v, b[j], k));
    }
  }
  return keys[keys.length - 1][1];
}

function camKeys(keys) {
  return (t) => {
    const v = keyed(keys.map(([tt, pos, at, fov]) => [tt, [...pos, ...at, fov]]), t);
    return { pos: v.slice(0, 3), at: v.slice(3, 6), fov: v[6] };
  };
}

// ---------------------------------------------------------------- cast

const HERO_POSES = ['idle', 'puzzling', 'cheer', 'power', 'point', 'walk'];
const WITCH_POSES = ['fly', 'giggle', 'peek', 'startled', 'crash', 'wave'];

function cast() {
  const scene = dayStage([0, 0.6, 0], 5);
  const solids = [];
  // Two turntables side by side, each turning its character round.
  const turns = [];
  const plate = (x, tint) => {
    const turn = group(x, 0, 0);
    turn.add(P(G.cyl(0.58, 0.6, 0.1, 36), tint, 0, 0.05, 0));
    turn.add(P(tor(0.59, 0.022, 5, 40), '#ffcb47', 0, 0.1, 0, { r: [PI / 2, 0, 0] }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      turn.add(P(pieceGeo(1, 6), i % 2 ? '#ffcb47' : '#fff3dc', Math.sin(a) * 0.5, 0.105, Math.cos(a) * 0.5, { s: [0.07, 0.07, 0.01], r: [-PI / 2, 0, a], ...FLAT }));
    }
    scene.add(turn);
    turns.push(turn);
    return turn;
  };
  const hero = stHero({ pose: 'idle', size: 1.08 });
  hero.position.set(0, 0.1, 0);
  plate(-0.66, '#2fb8a8').add(hero);
  const witch = stWitch({ pose: 'wave', size: 1.45 });
  witch.position.set(0, 0.1, 0);
  plate(0.66, '#8a6fd8').add(witch);
  solids.push({ name: 'hero', obj: hero, mover: true }, { name: 'witch', obj: witch, mover: true });
  // Two lineups on long low stages, away from the turntable.
  const rows = [];
  const row = (names, make, x0, z) => {
    const r = group(x0, 0, z);
    r.add(P(G.box(8.2, 0.08, 1.7), '#fff3dc', 0, 0.04, 0));
    r.add(P(G.box(8.3, 0.03, 1.8), '#ffcb47', 0, 0.015, 0));
    names.forEach((name, i) => {
      const x = (i - 2.5) * 1.35;
      r.add(P(G.cyl(0.5, 0.52, 0.04, 28), i % 2 ? '#ffd9a8' : '#c4ecf2', x, 0.1, 0, FLAT));
      const prop = make(name, i);
      prop.position.set(x, 0.12, 0);
      r.add(prop);
      rows.push(prop);
      solids.push({ name: `${name}`, obj: prop, mover: true });
    });
    scene.add(r);
  };
  row(HERO_POSES, (pose, i) => stHero({ pose, size: 1.08, seed: i }), 30, 0);
  row(WITCH_POSES, (pose, i) => stWitch({ pose, size: 1.45, seed: i }), 60, 0);
  const all = [hero, witch, ...rows];
  void turns;
  return {
    scene, solids,
    pose(t) {
      turns.forEach((tt, i) => { tt.rotation.y = (i ? 0.25 : -0.25) + (Math.min(t, 8) / 8) * TAU * (i ? -1 : 1); });
      for (const p of all) p.userData.tick({ t, since: -1 });
    },
    cam(t) {
      if (t < 8) return { pos: [0, 1.25, 4.4], at: [0, 0.64, 0], fov: 30 };
      if (t < 12) {
        const x = 30 + lerp(-1.75, 1.75, smooth((t - 8) / 4));
        return { pos: [x, 1.55, 6.6], at: [x, 0.62, 0], fov: 30 };
      }
      const x = 60 + lerp(-1.75, 1.75, smooth((t - 12) / 4));
      return { pos: [x, 1.7, 7.0], at: [x, 0.78, 0], fov: 30 };
    },
  };
}

// ---------------------------------------------------------------- the opening

const OPEN = {
  witchIn: 1.6, witchOut: 3.35,
  burst: 4.3,
  grab: 6.9, press: 8.15, fix: 8.6, ring: 9.5,
};

function opening() {
  const scene = nightStage(9);
  const R = S.ROOM;
  const solids = [];
  scene.add(S.nightSky());
  // The cube under it all, its top the street; the room and the skyline stand on it.
  const cube = S.standInCube({ size: 8, top: false });
  cube.group.position.set(0, -4 - 0.32, -2.6);
  cube.group.add(P(G.box(8, 0.32, 8), '#cfc6d8', 0, 4 + 0.16, 0));
  cube.tiles.forEach((tile, i) => {
    if (i % 3 === 1) cube.place(tile, tile.face, (tile.slot + 2) % 4, 1);
  });
  scene.add(cube.group);
  const room = S.room();
  scene.add(room.group);
  const sky = S.skyline();
  scene.add(sky.group);
  const lampLight = new THREE.PointLight('#ffcf8a', 2.0, 6, 1.3);
  lampLight.position.copy(room.lampAt);
  scene.add(lampLight);
  const spill = new THREE.PointLight('#ffb870', 0.8, 5, 1.5);
  spill.position.set(0, 1.4, 0.6);
  scene.add(spill);
  // The hero, the board and its pieces.
  const hero = heroRig({ pack: false });
  hero.root.position.z = R.heroZ;
  scene.add(hero.root);
  solids.push({ name: 'hero', obj: hero.root, mover: true });
  const boardZ = R.near + 0.035 + 4 * R.pitch;
  const jig = jigsaw({ cols: 5, rows: 4, pitch: R.pitch, thick: 0.014, liveParts: true, res: 8 });
  jig.group.position.set(0, R.top, boardZ);
  scene.add(jig.group);
  const SLOT_PLACED = [1, 3];
  const SLOT_GLOW = [2, 3];
  const pieceAt = (c, r) => jig.pieces.find((p) => p.col === c && p.row === r);
  const glowSlot = pieceAt(...SLOT_GLOW);
  const placed = pieceAt(...SLOT_PLACED);
  const slotWorld = (p) => new THREE.Vector3(p.x, R.top + p.y, boardZ + p.z);
  // Where the pieces land: on the floor round the table, clear of everything standing there.
  const spots = [];
  for (let i = 0; spots.length < jig.pieces.length && i < 400; i++) {
    const side = dice(i * 3.1);
    let x;
    let z;
    if (side < 0.55) {
      x = -1.2 + dice(i * 7.7) * 2.5;
      z = 0.3 + dice(i * 5.3) * 0.75;
    } else {
      x = (side < 0.78 ? -1 : 1) * (0.78 + dice(i * 9.1) * 0.5);
      z = -0.75 + dice(i * 4.4) * 0.95;
    }
    if (Math.hypot(x - 0.32, z - (R.heroZ - 0.05)) < 0.25 || Math.hypot(x + 1.7, z + 0.7) < 0.35) continue;
    if (spots.every((s) => Math.hypot(s[0] - x, s[1] - z) > 0.17)) spots.push([x, z]);
  }
  const rugTop = (x, z) => {
    const r = Math.hypot(x - 0.15, z - 0.35) - 0.065;
    return r < 0.26 ? 0.02 : r < 0.46 ? 0.016 : r < 0.62 ? 0.012 : 0;
  };
  const order = jig.pieces.map((p, i) => i).filter((i) => jig.pieces[i] !== glowSlot);
  const angleOf = (x, z) => Math.atan2(x, z - (R.near + 0.2));
  const bySpot = spots.map((s, i) => i).sort((a, b) => angleOf(...spots[a]) - angleOf(...spots[b]));
  const byPiece = order.slice().sort((a, b) => angleOf(jig.pieces[a].x, boardZ + jig.pieces[a].z) - angleOf(jig.pieces[b].x, boardZ + jig.pieces[b].z));
  const flights = new Map();
  byPiece.forEach((pi, k) => {
    const s = spots[bySpot[Math.round((k / Math.max(1, byPiece.length - 1)) * (bySpot.length - 1))]];
    const p = jig.pieces[pi];
    flights.set(pi, {
      t0: OPEN.burst + dice(pi * 2.3) * 0.18, T: 0.95 + dice(pi * 4.1) * 0.35, H: 1.0 + dice(pi * 6.7) * 0.55,
      from: [p.x, R.top + p.y, boardZ + p.z], to: [s[0], rugTop(s[0], s[1]) + 0.007, s[1]],
      yaw: dice(pi * 8.8) * TAU, tx: 1 + Math.floor(dice(pi * 1.9) * 2), tz: Math.floor(dice(pi * 3.7) * 2),
    });
  });
  // The glowing piece: a copy of the slot's piece that lights up once it is in the air.
  const glowPiece = live(P(pieceGeo(1, 9), TEAL(), 0, 0, 0, { s: [R.pitch, R.pitch, 0.014], ...FLAT }));
  scene.add(glowPiece);
  const glowHome = P(pieceGeo(1, 9), TEAL(), 0, 0, 0, { s: [R.pitch, R.pitch, 0.014], r: [-PI / 2, 0, 0], ...FLAT });
  glowHome.position.copy(slotWorld(glowSlot));
  scene.add(glowHome);
  const HOVER = new THREE.Vector3(-0.08, 0.6, -0.4);
  const HOLD = new THREE.Vector3(-0.06, 0.68, -0.43);
  const pressAt = slotWorld(glowSlot);
  // The witch, her sparkles, the comets she throws.
  const witch = makeWitch(0.62);
  scene.add(witch.g);
  solids.push({ name: 'witch', obj: witch.g, mover: true });
  const fx = group();
  scene.add(fx);
  const trail = pool(46, BIT(), PURPLE(), fx);
  const comets = [0, 1, 2].map(() => pool(7, SPARK(), PURPLE(), fx));
  const pops = pool(30, BIT(), PURPLE(), fx);
  const orbit = pool(24, SPARK(), PURPLE(), fx);
  const orbitT = pool(8, SPARK(), TEAL(), fx);
  const teal = pool(26, SPARK(), TEAL(), fx);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#7ff5e6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(G.tor(1, 0.04, 6, 48), ringMat);
  ring.rotation.x = PI / 2;
  scene.add(ring);
  const clickMat = new THREE.MeshBasicMaterial({ color: '#bffcf3', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const click = new THREE.Mesh(G.tor(1, 0.08, 4, 32), clickMat);
  click.rotation.x = PI / 2;
  scene.add(click);
  const B = sky.buildings;
  for (const id of 'ABCDEFGHIJ') solids.push({ name: `bldg${id}`, obj: B[id].g, mover: 'ACD'.includes(id) });
  solids.push({ name: 'room', obj: room.group, mover: false });
  solids.push({ name: 'board', obj: jig.group, mover: true });
  solids.push({ name: 'glowPiece', obj: glowPiece, mover: true });

  const witchX = (t) => {
    const a = OPEN.witchIn;
    const b = OPEN.witchOut;
    if (t < a + 0.6) return lerp(-5.5, -0.75, 1 - (1 - clamp01((t - a) / 0.6)) ** 2);
    if (t < b - 0.5) return lerp(-0.75, 0.55, (t - a - 0.6) / (b - 0.5 - a - 0.6));
    return lerp(0.55, 6.5, clamp01((t - b + 0.5) / 0.5) ** 2);
  };
  const witchAt = (t) => [witchX(t), 1.55 + 0.05 * Math.sin(t * 5), -1.58];
  const COMETS = [['A', 2.62], ['D', 2.7], ['C', 2.78]];
  const cometTarget = (id) => {
    const b = B[id];
    return [b.x, b.h + (id === 'C' ? 1.6 : id === 'D' ? 0.6 : 0.1), b.z];
  };
  const hop = (b, from, to, t0, T, H, spin0, spin1, t) => {
    const u = clamp01((t - t0) / T);
    const pre = hump(t, t0 - 0.18, t0 + 0.02);
    const post = hump(t, t0 + T - 0.02, t0 + T + 0.22);
    b.g.position.set(lerp(from[0], to[0], u), 4 * H * u * (1 - u), lerp(from[1], to[1], u));
    b.g.rotation.y = lerp(spin0, spin1, smooth(u));
    const sq = 1 - 0.1 * pre - 0.12 * post + (u > 0 && u < 1 ? 0.06 * Math.sin(u * PI) : 0);
    b.g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  };
  const seated = { lift: R.seat + 0.063 - DIMS.hipY, legL: [1.45, 0.06, 1.15], legR: [1.45, 0.06, 1.15], pack: 0 };
  const O = { seat: R.seat, top: R.top, near: 0.145, pitch: R.pitch, under: 0.036, lean: 0.12, from: [-0.28, R.top + 0.054, 0.18], to: [-0.08, R.top + 0.088, 0.22], pack: false };
  const restL = { space: 'world', at: [0.1, R.top + 0.076, -0.415], w: 1, pole: [0.9, -0.4, -0.2] };
  const restR = { space: 'world', at: [-0.12, R.top + 0.076, -0.42], w: 1, pole: [-0.9, -0.4, -0.2] };
  const heroAt = (t) => {
    const kick = Math.sin(t * 2.4);
    const legs = { legL: [1.45, 0.06, 1.1 + kick * 0.12], legR: [1.45, 0.06, 1.1 - kick * 0.12] };
    const P0 = heroPose('puzzling', t, 0.3, O);
    if (t > OPEN.burst - 0.1) P0.carry = 0;
    const startled = { ...seated, ...legs, spine: [-0.14, 0, 0], head: [-0.22, 0.1 * Math.sin(t * 7), 0.05], armL: [0.6, 1.5, 0.9, 0], armR: [0.6, 1.5, 0.9, 0], eyes: 'wide', mouth: 'o', brow: 1, tilt: -0.15, blink: 0, look: [0, 1] };
    const watch = { ...seated, ...legs, spine: [-0.08, 0, 0], head: [-0.32, 0.05, 0.05], armL: [0.6, 0.4, 1.4, 0], armR: [0.9, 0.3, 1.2, 0], ikL: restL, eyes: 'wide', mouth: 'o', brow: 0.8, look: [0, 1], blink: 0 };
    const reachK = win(t, 6.2, 6.85);
    const reachP = { ...watch, spine: [0.16, 0, 0], head: [0.05, 0, 0.05], look: [-0.3, -0.6], mouth: 'smile', eyes: 'wide', ikR: { space: 'world', at: [HOVER.x, HOVER.y + 0.046 + (1 - reachK) * 0.08, HOVER.z], w: 1, pole: [-0.9, 0.35, -0.3] } };
    const holdP = { ...reachP, spine: [0.02, 0, 0], head: [0.22, -0.05, 0.12], look: [-0.2, -0.8], eyes: 'happy', mouth: 'grin', brow: 0.5, ikR: { space: 'world', at: [HOLD.x, HOLD.y + 0.046, HOLD.z], w: 1, pole: [-0.9, 0.35, -0.3] }, carry: 2, carrySize: R.pitch };
    const pressK = win(t, 7.6, OPEN.press);
    const pressP = { ...holdP, spine: [0.2, 0, 0], head: [0.3, 0, 0], look: [0, -1], eyes: 'open', mouth: 'flat', brow: -0.2, tilt: 0.25, ikR: { space: 'world', at: [lerp(HOLD.x, pressAt.x, pressK), lerp(HOLD.y + 0.046, pressAt.y + 0.046, pressK) + hump(t, 7.6, OPEN.press) * 0.03, lerp(HOLD.z, pressAt.z, pressK)], w: 1, pole: [-0.9, 0.35, -0.3] }, carry: t < OPEN.press ? 2 : 0 };
    const lifted = { ...pressP, ikR: { space: 'world', at: [pressAt.x - 0.04, pressAt.y + 0.046 + 0.07, pressAt.z - 0.02], w: 1, pole: [-0.9, 0.35, -0.3] }, carry: 0, eyes: 'happy', mouth: 'smile' };
    const back = { ...seated, ...legs, spine: [-0.08, 0.5, 0], head: [-0.38, 0.75, 0.12], armL: [0.6, 0.4, 1.4, 0], armR: [0.6, 0.3, 1.3, 0], ikL: restL, ikR: restR, eyes: 'wide', mouth: 'o', brow: 1, tilt: -0.1, look: [0.6, 1], blink: 0 };
    const bounce = Math.abs(Math.sin(t * 6));
    const grin = { ...seated, legL: [1.45, 0.08, 0.8 + bounce * 0.4], legR: [1.45, 0.08, 1.2 - bounce * 0.4], spine: [-0.06, -0.05, 0], head: [-0.06, 0.04, 0.07], armR: [0.3, 2.45 + bounce * 0.15, 1.35, 0], armL: [1.0, 0.25, 2.0, 0], eyes: 'open', mouth: 'grin', brow: -0.45, tilt: 0.38, look: [0, 0] };
    const keys = [
      [0, P0], [OPEN.burst - 0.1, P0], [OPEN.burst + 0.15, startled], [5.5, startled], [5.9, watch], [6.2, watch], [6.6, reachP],
      [OPEN.grab, reachP], [7.15, holdP], [7.6, holdP], [7.62, pressP], [OPEN.press + 0.15, pressP], [8.4, lifted], [8.7, lifted], [9.05, back], [10.3, back], [10.75, grin], [15, grin],
    ];
    for (let i = 0; i < keys.length - 1; i++) {
      const [ta, a] = keys[i];
      const [tb, b] = keys[i + 1];
      if (t >= ta && t <= tb) {
        const k = tb > ta ? smooth((t - ta) / (tb - ta)) : 1;
        const out = a === b ? clonePose(a) : blendPose(a, b, k);
        if (a === reachP && b === reachP) out.ikR = reachP.ikR;
        if (t >= OPEN.grab && t < OPEN.press) {
          out.carry = 2;
          out.carrySize = R.pitch;
        }
        return out;
      }
    }
    return grin;
  };

  return {
    scene, solids, rigs: { hero, witch: witch.rig },
    pose(t) {
      // The hero.
      const hp = heroAt(t);
      hp.z = R.heroZ;
      applyPose(hero, hp);
      hero.root.updateMatrixWorld(true);
      room.steam.userData.tick(t);
      // The board: pieces at home, then flying off and lying where they fell.
      jig.pieces.forEach((p, i) => {
        const m = p.mesh;
        if (p === glowSlot) {
          m.visible = t < OPEN.burst;
          return;
        }
        if (p === placed && t < 2.1) {
          m.visible = false;
          return;
        }
        m.visible = true;
        const f = flights.get(i);
        const u = clamp01((t - f.t0) / f.T);
        const home = [p.x, p.y, p.z];
        if (u <= 0) {
          m.position.set(...home);
          m.rotation.set(-PI / 2, 0, 0);
          return;
        }
        const w = lerp3(f.from, f.to, u);
        w[1] += 4 * f.H * u * (1 - u);
        m.position.set(w[0], w[1] - R.top, w[2] - boardZ);
        const r = smooth(u / 0.85);
        m.rotation.set(-PI / 2 + TAU * f.tx * r, TAU * f.tz * r, f.yaw * r);
      });
      // The glowing piece: out of the burst, a hover, down to the hand, held, pressed home.
      const g0 = slotWorld(glowSlot);
      glowHome.visible = t >= OPEN.press;
      glowPiece.visible = t >= OPEN.burst && t < OPEN.grab;
      if (glowPiece.visible) {
        const peak = new THREE.Vector3(0.05, 1.3, -0.22);
        const mid = new THREE.Vector3(HOVER.x + 0.02, 0.61, -0.28);
        let at;
        if (t < 5.2) {
          const k = smooth((t - OPEN.burst) / 0.9);
          at = g0.clone().lerp(peak, k);
          at.y += Math.sin(k * PI) * 0.15;
        } else if (t < 6.2) {
          at = peak.clone().lerp(mid, smooth((t - 5.2) / 1.0));
          at.x += Math.sin(t * 5) * 0.03 * (1 - smooth((t - 5.2) / 1.0));
        } else {
          // The last stretch ends exactly under the reaching palm, where the held piece will be.
          const palm = hero.arms[1].hand.getWorldPosition(new THREE.Vector3());
          palm.y -= 0.046;
          at = mid.clone().lerp(palm, smooth((t - 6.2) / 0.6));
        }
        glowPiece.position.copy(at);
        const settle = smooth((t - 5.9) / 0.6);
        glowPiece.rotation.set(lerp(-PI / 2 + TAU * 2 * smooth((t - OPEN.burst) / 1.9), -PI / 2, settle), 0, lerp(t * 2.2, 0, settle));
        glowPiece.scale.set(R.pitch * (1 + 0.15 * Math.sin(t * 6) * (1 - settle)), R.pitch * (1 + 0.15 * Math.sin(t * 6) * (1 - settle)), 0.014);
      }
      // The witch flies past, giggles, waves her wand, and is gone.
      const wOn = t > OPEN.witchIn && t < OPEN.witchOut + 0.1;
      witch.g.visible = wOn;
      const wa = witchAt(t);
      if (wOn) {
        const centre = t > 2.15 && t < 2.95;
        let p = wpose('fly', t, { bob: 0 });
        if (t > 2.12 && t < 2.55) p = blendPose(p, wpose('giggle', t, { bob: 0 }), hump(t, 2.12, 2.6) * 1.6 > 1 ? 1 : hump(t, 2.12, 2.6) * 1.6);
        if (t > 2.5 && t < 2.95) {
          const k = hump(t, 2.5, 2.95);
          p.armR = [lerp(p.armR[0], 2.6, k), lerp(p.armR[1], 0.9, k), lerp(p.armR[2], 0.2, k), 0];
          p.mouth = 'grin';
          p.wink = 1;
        }
        p.rz = centre ? 0 : -0.12;
        p.spine = [p.spine[0], p.spine[1], p.spine[2] + (centre ? 0 : 0.1)];
        witch.set(p, wa, 0, t);
      }
      // Her trail: little purple pieces left where she was, drifting down and fading.
      trail.forEach((m, i) => {
        const te = OPEN.witchIn + 0.15 + i * 0.037;
        const age = t - te;
        m.visible = wOn && age >= 0 && age < 0.9 && te < OPEN.witchOut;
        if (!m.visible) return;
        const p = witchAt(te);
        m.position.set(p[0] - 0.3 + (dice(i) - 0.5) * 0.15, p[1] - 0.05 - age * 0.35 + (dice(i + 3) - 0.5) * 0.12, p[2] + (dice(i + 7) - 0.5) * 0.15);
        m.rotation.set(age * 3 + i, age * 4, i);
        m.scale.setScalar(0.06 * (1 - age / 0.9) + 0.005);
        m.scale.z *= 0.3;
      });
      // Comets from her wand to three buildings, and a pop of sparkles where each lands.
      COMETS.forEach(([id, t0], c) => {
        const from = [0.4 + c * 0.05, 1.95, -1.58];
        const to = cometTarget(id);
        comets[c].forEach((m, k) => {
          const u = (t - t0) / 0.42 - k * 0.06;
          m.visible = u > 0 && u < 1;
          if (!m.visible) return;
          const p = lerp3(from, to, u);
          p[1] += Math.sin(u * PI) * 0.8;
          m.position.set(...p);
          m.rotation.set(0, 0, t * 8 + k);
          m.scale.setScalar(0.16 * (1 - k / 8));
        });
        for (let k = 0; k < 10; k++) {
          const m = pops[c * 10 + k];
          const age = t - (t0 + 0.42);
          m.visible = age > 0 && age < 0.5;
          if (!m.visible) continue;
          const a = (k / 10) * TAU;
          m.position.set(to[0] + Math.sin(a) * age * 1.2, to[1] + age * 0.8 - age * age * 2, to[2] + Math.cos(a) * age * 1.2);
          m.rotation.set(a, age * 5, 0);
          m.scale.set(0.07 * (1 - age / 0.5), 0.07 * (1 - age / 0.5), 0.02);
        }
      });
      // The buildings: A and D swap, C hops off to an empty lot; the hero's piece brings C home.
      const a = B.A;
      const d = B.D;
      const c = B.C;
      hop(a, [a.x, a.z], [d.x, d.z], 3.05, 0.9, 3.4, 0, PI, t);
      hop(d, [d.x, d.z], [a.x, a.z], 3.05, 0.9, 0.6, 0, -PI / 2, t);
      if (t < OPEN.fix) hop(c, [c.x, c.z], S.C_WRONG, 3.25, 0.95, 2.2, 0, PI / 2, t);
      else hop(c, S.C_WRONG, [c.x, c.z], OPEN.fix, 0.9, 2.4, PI / 2, 0, t);
      // Sparkles swirl round each building while it is off the ground: purple for her, teal for the fix.
      const swirl = (list, b, t0, T, k0) => {
        for (let k = 0; k < 8; k++) {
          const m = list[k0 + k];
          const u = (t - t0) / T;
          m.visible = u > -0.1 && u < 1.15;
          if (!m.visible) continue;
          const a = t * 5 + (k / 8) * TAU;
          const y = b.g.position.y + (0.15 + (k / 8) * b.h * 0.9) * b.g.scale.y;
          const r = Math.max(b.w, b.d) * 0.75;
          m.position.set(b.g.position.x + Math.sin(a) * r, y, b.g.position.z + Math.cos(a) * r);
          m.rotation.set(0, a, t * 7);
          m.scale.setScalar(0.13 * Math.max(0, Math.min(1, (1.15 - u) * 4, (u + 0.1) * 4)));
        }
      };
      swirl(orbit, a, 3.05, 0.9, 0);
      swirl(orbit, d, 3.05, 0.9, 8);
      if (t < OPEN.fix) swirl(orbit, c, 3.25, 0.95, 16);
      else {
        for (let k = 16; k < 24; k++) orbit[k].visible = false;
      }
      if (t >= OPEN.fix) swirl(orbitT, c, OPEN.fix, 0.9, 0);
      else orbitT.forEach((m) => { m.visible = false; });
      // The click on the board, the ring of light at the tower's foot, teal sparkles.
      const ck = (t - OPEN.press) / 0.45;
      click.visible = ck > 0 && ck < 1;
      click.position.copy(pressAt).add(new THREE.Vector3(0, 0.012, 0));
      click.scale.setScalar(0.04 + ck * 0.22);
      clickMat.opacity = 1 - ck;
      const rk = (t - OPEN.ring) / 0.9;
      ring.visible = rk > 0 && rk < 1;
      ring.position.set(c.x, 0.06, c.z);
      ring.scale.setScalar(0.7 + rk * 1.1);
      ringMat.opacity = (1 - rk) * 0.95;
      teal.forEach((m, k) => {
        const local = k < 10;
        const t0 = local ? OPEN.press : OPEN.ring;
        const age = t - t0;
        m.visible = age > 0 && age < 0.8;
        if (!m.visible) return;
        const ang = (k / (local ? 10 : 16)) * TAU;
        const r = local ? 0.05 + age * 0.35 : 0.6 + age * 1.4;
        const base = local ? pressAt : new THREE.Vector3(c.x, 0.1, c.z);
        m.position.set(base.x + Math.sin(ang) * r, base.y + 0.02 + age * (local ? 0.4 : 2.2) - age * age * (local ? 0.3 : 1.2), base.z + Math.cos(ang) * r);
        m.rotation.set(0, ang, t * 6);
        m.scale.setScalar((local ? 0.04 : 0.14) * (1 - age / 0.8));
      });
    },
    cam: camKeys([
      [0, [0.95, 1.05, 1.15], [-0.05, 0.82, -0.6], 42],
      [1.9, [0.85, 1.05, 1.0], [-0.05, 0.84, -0.62], 42],
      [2.4, [0.55, 1.2, 1.3], [0, 1.3, -1.4], 46],
      [3.2, [0.7, 1.5, 0.95], [-0.1, 1.5, -2.8], 50],
      [4.1, [0.7, 1.5, 0.95], [-0.1, 1.5, -2.8], 50],
      [4.4, [0.9, 1.05, 0.95], [0, 0.72, -0.35], 50],
      [5.6, [0.75, 1.0, 0.8], [-0.04, 0.8, -0.45], 44],
      [7.0, [0.62, 0.98, 0.5], [-0.05, 0.72, -0.45], 42],
      [8.3, [0.6, 1.0, 0.52], [-0.02, 0.7, -0.45], 42],
      [8.8, [0.45, 1.3, -0.15], [0.9, 1.9, -4.6], 52],
      [9.7, [0.45, 1.3, -0.15], [0.9, 1.9, -4.6], 52],
      [10.0, [0.82, 1.06, -0.42], [-0.05, 0.98, -0.78], 46],
      [10.3, [0.82, 1.06, -0.42], [-0.05, 0.98, -0.78], 46],
      [10.6, [0.5, 1.0, 0.5], [0, 0.84, -0.6], 40],
      [11.9, [0.5, 1.0, 0.5], [0, 0.84, -0.6], 40],
      [15, [13, 9.5, 16], [0, -2.4, -2.6], 38],
    ]),
  };
}

function live(o) {
  o.userData.live = true;
  return o;
}

// ---------------------------------------------------------------- the cube scenes

const CUBE_VIEW = { pos: [4.6, 3.0, 5.6], at: [0, 0.25, 0], fov: 31 };
const W_SCALE = 0.6;

/**
 * Which tile shows in which slot while the cube is jumbled: the twelve tiles of the three faces
 * the camera sees, shuffled among themselves, some of them turned.
 */
const JUMBLE = (() => {
  const seen = [];
  for (const f of [0, 1, 2]) for (let s = 0; s < 4; s++) seen.push([f, s]);
  const to = [5, 9, 0, 11, 2, 7, 10, 1, 4, 3, 8, 6];
  const turns = [1, 0, 2, 3, 1, 2, 0, 1, 3, 0, 2, 1];
  return seen.map(([f, s], i) => ({ face: f, slot: s, to: seen[to[i]], turns: turns[i] }));
})();

function cubeSet() {
  const scene = dayStage([0, 0, 0], 3.2);
  const cube = S.standInCube({ size: 2 });
  scene.add(cube.group);
  const tileOf = (f, s) => cube.tiles.find((t) => t.face === f && t.slot === s);
  return { scene, cube, tileOf };
}

function scatter() {
  const { scene, cube, tileOf } = cubeSet();
  const witch = makeWitch(W_SCALE);
  scene.add(witch.g);
  const fx = group();
  scene.add(fx);
  const trail = pool(60, BIT(), PURPLE(), fx);
  const puffs = pool(60, BIT(), PURPLE(), fx);
  const solids = [{ name: 'cube', obj: cube.group, mover: false }, { name: 'witch', obj: witch.g, mover: true }];
  const R0 = 1.9;
  const TH0 = 3.83;
  const theta = (t) => TH0 - TAU * smooth(clamp01(t / 2.0)) * 0.98 - TAU * 0.02 * clamp01(t / 2.0);
  const rootAt = (t) => {
    const th = theta(t);
    const duck = win(t, 2.45, 2.92);
    return [Math.sin(th) * R0, 1.3 + 0.08 * Math.sin(th * 2) - duck * 1.65, Math.cos(th) * R0];
  };
  const drops = JUMBLE.map((j, i) => {
    const n = S.CUBE_FACES[j.to[0]].n;
    let t0;
    const rank = j.to[1];
    if (j.to[0] === 2) t0 = 0.4 + rank * 0.19;
    else if (j.to[0] === 1) t0 = 0.98 + rank * 0.19;
    else t0 = [0.2, 0.36, 1.45, 1.62][rank];
    return { ...j, n, t0, T: 0.6 };
  });
  return {
    scene, solids,
    pose(t) {
      // The tiles: hidden until she lets them go, then falling into their (wrong) places.
      for (const d of drops) {
        const tile = tileOf(d.face, d.slot);
        const u = clamp01((t - d.t0) / d.T);
        tile.g.visible = t >= d.t0;
        if (!tile.g.visible) continue;
        const end = cube.frame(d.to[0], d.to[1]);
        cube.place(tile, d.to[0], d.to[1], d.turns);
        tile.g.scale.setScalar(1);
        if (u >= 1) continue;
        const endQ = tile.g.quaternion.clone();
        // Each tile pops out of a puff of her sparkles square in front of its (wrong) slot, small and
        // spinning, then drops straight in along the face's normal: it never sweeps across a neighbour.
        const pop = smooth(u / 0.35);
        tile.g.position.copy(end.pos).addScaledVector(end.n, lerp(0.75, 0.62, pop) * (1 - smooth((u - 0.35) / 0.65)));
        const spin = new THREE.Quaternion().setFromAxisAngle(end.n, (1 - pop) * 3.5);
        tile.g.quaternion.copy(spin.multiply(endQ));
        tile.g.scale.setScalar(lerp(0.15, 1, pop));
      }
      // The puffs the tiles pop out of.
      drops.forEach((d, k) => {
        const age = t - d.t0;
        const fr = cube.frame(d.to[0], d.to[1]);
        for (let q = 0; q < 5; q++) {
          const m = puffs[k * 5 + q];
          m.visible = age > -0.05 && age < 0.45;
          if (!m.visible) continue;
          const a = (q / 5) * TAU + k;
          const r = 0.12 + Math.max(0, age) * 0.9;
          m.position.copy(fr.pos).addScaledVector(fr.n, 0.78).addScaledVector(fr.u, Math.cos(a) * r).addScaledVector(fr.v, Math.sin(a) * r);
          m.rotation.set(a, age * 6, q);
          const sc = 0.07 * (1 - Math.max(0, age) / 0.45);
          m.scale.set(sc, sc, sc * 0.3);
        }
      });
      // The witch circles once, sprinkling, giggles over the far corner and ducks behind.
      const th = theta(t);
      let p = wpose('fly', t, { bob: 0 });
      p.armR = [1.5 + 0.3 * Math.sin(t * 9), 0.4, 0.5, 0];
      p.rz = t < 2 ? 0.1 : 0;
      if (t > 1.95) p = blendPose(p, wpose('giggle', t, { bob: 0 }), win(t, 1.95, 2.15));
      if (t > 2.5) {
        p.eyes = 'happy';
        p.mouth = 'tongue';
        p.armR = [2.6, 0.4, 0.3, 0];
        p.ikR = null;
      }
      witch.set(p, rootAt(t), th + PI, t);
      trail.forEach((m, i) => {
        const te = 0.05 + i * 0.032;
        const age = t - te;
        m.visible = age >= 0 && age < 0.8 && te < 2.0;
        if (!m.visible) return;
        const r = rootAt(te);
        const th2 = theta(te);
        m.position.set(r[0] + Math.cos(th2) * 0.12 + (dice(i) - 0.5) * 0.12, r[1] + 0.05 - age * 0.5, r[2] - Math.sin(th2) * 0.12 + (dice(i + 4) - 0.5) * 0.12);
        m.rotation.set(age * 3 + i, age * 5, i);
        m.scale.set(0.055 * (1 - age / 0.8) + 0.004, 0.055 * (1 - age / 0.8) + 0.004, 0.015);
      });
    },
    cam: () => CUBE_VIEW,
  };
}

/** The cube half done: most tiles home, two missing, two turned. */
function midPuzzle(cube, tileOf) {
  for (const t of cube.tiles) cube.place(t, t.face, t.slot);
  tileOf(0, 0).g.visible = false;
  tileOf(1, 3).g.visible = false;
  cube.place(tileOf(1, 1), 1, 1, 2);
  cube.place(tileOf(2, 2), 2, 2, 1);
  cube.place(tileOf(0, 3), 0, 3, 3);
}

function peek() {
  const { scene, cube, tileOf } = cubeSet();
  midPuzzle(cube, tileOf);
  const witch = makeWitch(W_SCALE);
  scene.add(witch.g);
  const fx = group();
  scene.add(fx);
  const spit = pool(14, SPARK(), glow('#ffffff', '#cfe8ff', 0.8), fx);
  const solids = [{ name: 'cube', obj: cube.group, mover: false }, { name: 'witch', obj: witch.g, mover: true }];
  const at = [-1.5, 0, -1.5];
  const view = { pos: [4.4, 2.1, 2.3], at: [-0.75, 0.92, -0.95], fov: 27 };
  const ry = Math.atan2(view.pos[0] - at[0], view.pos[2] - at[2]);
  return {
    scene, solids,
    pose(t) {
      const up = win(t, 0.25, 0.75) - win(t, 2.3, 2.7);
      const y = lerp(0.3, 0.98, up);
      let p = wpose('fly', t, { bob: 0 });
      p.armL = [0.3, 0.4, 0.4, 0];
      p.armR = [0.3, 0.4, 0.4, 0];
      p.ikL = null;
      p.spine = [0.22 * up, 0, 0];
      p.head = [0.05, 0, 0];
      p.mouth = 'smirk';
      p.wand = 0;
      const ears = win(t, 0.75, 1.0) - win(t, 2.15, 2.35);
      if (ears > 0) {
        const wag = Math.sin(t * 16) * 0.012;
        p.ikL = { space: 'head', at: [0.235, DIMS.cy + 0.03 + wag, 0.02], w: ears, pole: [0.9, -0.6, -0.4] };
        p.ikR = { space: 'head', at: [-0.235, DIMS.cy + 0.03 - wag, 0.02], w: ears, pole: [-0.9, -0.6, -0.4] };
      }
      if (t > 0.95 && t < 2.1) {
        p.mouth = 'tongue';
        p.wink = -1;
        p.head = [0.05, 0.18 * Math.sin(t * 14), 0.1 * Math.sin(t * 7)];
        p.brow = 0.5;
      } else if (t >= 2.1) {
        p.mouth = 'giggle';
        p.eyes = 'happy';
      }
      witch.set(p, [at[0], y, at[2]], ry, t);
      spit.forEach((m, i) => {
        const te = 1.0 + i * 0.075;
        const age = t - te;
        m.visible = age > 0 && age < 0.45 && te < 2.1;
        if (!m.visible) return;
        const mouth = witch.rig.head.localToWorld(new THREE.Vector3(0, DIMS.cy - 0.1, 0.26));
        const a = (dice(i) - 0.5) * 1.6;
        m.position.copy(mouth).add(new THREE.Vector3(Math.sin(ry + a) * age * 0.9, age * 0.35 - age * age * 1.5, Math.cos(ry + a) * age * 0.9));
        m.scale.setScalar(0.035 * (1 - age / 0.45) + 0.004);
        m.rotation.set(0, ry, t * 9);
      });
    },
    cam: () => view,
  };
}

function escape() {
  const { scene, cube } = cubeSet();
  const witch = makeWitch(W_SCALE);
  scene.add(witch.g);
  const fx = group();
  scene.add(fx);
  const smokeMat = new THREE.MeshLambertMaterial({ color: '#efe9f5', transparent: true, opacity: 0.88, flatShading: true });
  const puffs = pool(40, G.ico(1, 1), smokeMat, fx);
  const tints = ['#e4483c', '#ffcb47', '#3a6fd4', '#2fb8a8', '#ff86ad', '#86e04f', '#b594ff'];
  const confetti = [];
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(i % 5 === 0 ? BIT() : G.box(1, 0.08, 0.6), glow(tints[i % tints.length], tints[i % tints.length], 0.25));
    m.visible = false;
    fx.add(m);
    confetti.push(m);
  }
  const ringMat = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(G.tor(1, 0.03, 4, 48), ringMat);
  ring.rotation.x = PI / 2;
  scene.add(ring);
  const solids = [{ name: 'cube', obj: cube.group, mover: false }, { name: 'witch', obj: witch.g, mover: true }];
  const face = Math.atan2(CUBE_VIEW.pos[0], CUBE_VIEW.pos[2]);
  const left = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
  const start = new THREE.Vector3(-0.35, 1.42, -0.45);
  const path = (t) => {
    const s = Math.max(0, t - 1.35);
    const go = s * s * 0.38 + s * 0.62;
    const p = start.clone().addScaledVector(left, go);
    p.y += go * 0.1 + Math.sin(s * 9) * 0.14 * clamp01(s * 2);
    p.addScaledVector(new THREE.Vector3(Math.sin(face), 0, Math.cos(face)), Math.sin(s * 7 + 1) * 0.25 * clamp01(s * 2) - go * 0.35);
    const sput = t > 0.6 && t < 1.4 ? (dice(Math.floor(t * 18)) - 0.5) * 0.06 : 0;
    p.x += sput;
    p.y += sput * 0.7 + (t > 0.25 && t < 0.6 ? hump(t, 0.25, 0.6) * 0.18 : 0);
    return p;
  };
  return {
    scene, solids,
    pose(t) {
      const at = path(t);
      let p = wpose('fly', t, { bob: 0 });
      p.mouth = 'smirk';
      if (t > 0.25) {
        const k = win(t, 0.25, 0.4);
        p = blendPose(p, wpose('startled', t, { bob: 0, broom: 'ride' }), k);
        p.y = 0;
      }
      if (t > 0.6) {
        p.ikL = { space: 'broom', at: [0.19, 0.05, 0.012], w: 1, pole: [0.9, -0.5, -0.3] };
        p.armR = [0.8, 0.9, 0.6, 0];
        p.ikR = { space: 'broom', at: [0.08, 0.05, 0.01], w: win(t, 0.6, 0.8), pole: [-0.9, -0.5, -0.3] };
        p.eyes = t < 1.4 ? 'squeeze' : 'wide';
        p.mouth = t < 1.4 ? 'flat' : 'o';
        p.hatUp = 0.03;
        p.rz = t < 1.4 ? Math.sin(t * 40) * 0.08 : -0.18 + Math.sin(t * 9) * 0.12;
        p.puff = 1;
        p.scarf = 1;
        p.tails = [0.8, 0.8];
      }
      // The hat flies off; she reaches back and slaps it on again.
      const off = win(t, 2.0, 2.4);
      const back = win(t, 2.62, 2.9);
      if (t > 2.0 && t < 2.9) {
        const hb = witch.rig.hatBase;
        const fly = [hb.pos.x - 0.38 * off, hb.pos.y + 0.28 * off, hb.pos.z - 0.12 * off];
        const cur = lerp3(fly, [hb.pos.x, hb.pos.y, hb.pos.z], back);
        const spin = off * 2.2 * (1 - back);
        p.hatAt = [cur[0], cur[1], cur[2], hb.rot.x - spin * 0.4, 0, hb.rot.z + spin];
        const grab = win(t, 2.3, 2.5) - win(t, 2.85, 2.95);
        if (grab > 0) p.ikR = { space: 'head', at: [cur[0] + 0.02, cur[1] + 0.02, cur[2] + 0.02], w: grab, pole: [-0.9, -0.3, -0.4] };
        p.eyes = 'wide';
        p.mouth = 'o';
      }
      witch.set(p, at.toArray(), face, t);
      witch.g.visible = t < 3.75;
      // Smoke: puffs from the bristles, left where they came out, swelling and fading.
      puffs.forEach((m, i) => {
        const te = 0.6 + i * 0.075;
        const age = t - te;
        m.visible = age > 0 && age < 0.9 && te < 3.6;
        if (!m.visible) return;
        const w = path(te);
        const b = new THREE.Vector3(-0.62 * W_SCALE, 0.3 * W_SCALE - 0.075 * W_SCALE, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).add(w);
        m.position.set(b.x + (dice(i) - 0.5) * 0.08, b.y + age * 0.25, b.z + (dice(i + 2) - 0.5) * 0.08);
        m.scale.setScalar(0.04 + age * 0.12 - Math.max(0, age - 0.6) * 0.35);
      });
      // Confetti out of a ring round the finished cube, never over it.
      confetti.forEach((m, i) => {
        const t0 = 0.02 + (i % 10) * 0.03;
        const age = t - t0;
        m.visible = age > 0 && age < 3.6;
        if (!m.visible) return;
        const a = (i / confetti.length) * TAU * 3 + dice(i) * 0.5;
        const r = 1.65 + age * (0.5 + dice(i + 1) * 0.5);
        const vy = 2.6 + dice(i + 5) * 1.6;
        const y = 0.9 + vy * age - 2.2 * age * age;
        m.position.set(Math.sin(a) * r, Math.max(-3, y), Math.cos(a) * r);
        m.rotation.set(age * (5 + i % 4), age * 3 + i, age * 4);
        m.scale.setScalar(i % 5 === 0 ? 0.08 : 0.09);
      });
      const rk = t / 0.8;
      ring.visible = rk > 0 && rk < 1;
      ring.position.set(0, 1.12, 0);
      ring.scale.setScalar(1.6 + rk * 1.0);
      ringMat.opacity = 1 - rk;
    },
    cam: () => ({ pos: [5.3, 3.3, 6.4], at: [0.2, 0.75, 0], fov: 33 }),
  };
}

// ---------------------------------------------------------------- the postcard

function postcardScene() {
  const scene = dayStage([0, 0, 0], 3);
  scene.add(S.desk());
  const card = S.postcard();
  scene.add(card);
  const stamp = S.stamp();
  scene.add(stamp);
  const mark = S.postmark();
  scene.add(mark);
  const fx = group();
  scene.add(fx);
  const dots = pool(34, G.box(0.07, 0.008, 0.026), glow('#c9a2ff', '#8a4dff', 0.7), fx);
  const witch = makeWitch(0.3);
  scene.add(witch.g);
  const solids = [{ name: 'card', obj: card, mover: true }, { name: 'stamp', obj: stamp, mover: true }, { name: 'witch', obj: witch.g, mover: true }];
  const C = S.CARD;
  const STAMP_AT = [0.58, 0, -0.3];
  const MARK_AT = [0.3, 0, -0.18];
  // The dotted path: from the tower on the picture off the card's right edge and away.
  const pts = [[0.02, -0.34], [0.35, -0.55], [0.95, -0.4], [1.35, 0.05], [1.9, -0.35], [2.8, -0.9]];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const onCard = (x, z) => Math.abs(x) < C.w / 2 - 0.02 && Math.abs(z) < C.d / 2 - 0.02;
  return {
    scene, solids,
    pose(t) {
      // The card drops in, tilted, flattening as it falls, and settles with a little bounce.
      const k = clamp01(t / 0.7);
      const fall = 1 - k * k;
      const bounce = hump(t, 0.7, 0.95) * 0.03 + hump(t, 1.2, 1.38) * -0.0 ;
      card.position.set(lerp(-0.35, 0, k), fall * 1.9 + bounce + 0.0005, lerp(-0.25, 0, k));
      card.rotation.set(0.28 * fall * fall, lerp(-0.5, -0.06, smooth(k)), -0.2 * fall * fall);
      const top = card.position.y + C.t;
      // The stamp thumps down, squashes, and the postmark rings out beside it.
      const s = clamp01((t - 0.95) / 0.28);
      const land = t >= 1.23;
      const sq = land ? 1 - 0.45 * hump(t, 1.23, 1.45) : 1;
      stamp.visible = t > 0.95;
      stamp.position.set(STAMP_AT[0], top + (1 - s * s) * 1.2, STAMP_AT[2]);
      stamp.rotation.set(0, -0.06 + (1 - s) * 0.8, 0);
      stamp.scale.set(1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5);
      stamp.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0).add(new THREE.Vector3(0, 0, 0));
      const mk = clamp01((t - 1.3) / 0.15);
      mark.visible = t > 1.3;
      mark.position.set(MARK_AT[0], top + 0.001, MARK_AT[2]);
      mark.rotation.y = 0.3;
      mark.scale.setScalar(lerp(1.25, 1, mk));
      // The dotted path draws itself, the witch at its head, off the card and out of the picture.
      const head = clamp01((t - 1.45) / 1.45);
      dots.forEach((m, i) => {
        const u = i / dots.length;
        m.visible = u < head && t > 1.45;
        if (!m.visible) return;
        const p = curve.getPointAt(u);
        const tan = curve.getTangentAt(u);
        m.position.set(p.x, (onCard(p.x, p.z) ? top : 0) + 0.006, p.z);
        m.rotation.set(0, Math.atan2(-tan.z, tan.x), 0);
      });
      witch.g.visible = t > 1.45;
      if (witch.g.visible) {
        const p = curve.getPointAt(Math.min(0.999, head));
        const tan = curve.getTangentAt(Math.min(0.999, head));
        const wp = wpose('fly', t, { bob: 0.03 });
        wp.mouth = 'grin';
        wp.armR = [2.5, 0.6, 0.3, 0];
        witch.set(wp, [p.x, 0.5 + 0.05 * Math.sin(t * 6), p.z], Math.atan2(tan.x, tan.z) - PI / 2 + 0.6, t);
      }
    },
    cam: () => ({ pos: [0.45, 3.1, 2.45], at: [0.35, 0, -0.1], fov: 38 }),
  };
}

export const SCENES = {
  cast: { dur: 16, build: cast, label: 'Cast' },
  opening: { dur: 15, build: opening, label: 'Opening' },
  scatter: { dur: 3, build: scatter, label: 'Scatter' },
  peek: { dur: 3, build: peek, label: 'Peek' },
  escape: { dur: 4, build: escape, label: 'Escape' },
  postcard: { dur: 3, build: postcardScene, label: 'Postcard' },
};
