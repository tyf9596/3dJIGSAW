// A tile: a stone block carrying one cut of the diorama. Everything on it is clipped to the
// tile's footprint, so a landmark that sits on an edge shows as a clean half on each neighbour.
// A loose tile is drawn a little small, leaving a gap; a tile that is home grows to fill its
// cell, so tiles that belong together close up into one piece.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, P, G, cutMaterial, clayMaterial, tileInset, TOP_Y, WATER_Y, BED_Y } from './kit.js';
import { buildProp, levelOf } from './props/index.js';

export { TOP_Y, WATER_Y };
export const CELL = 1; // board pitch; a tile's content is authored at this size
export const LOOSE = 0.9; // scale of a tile that is not home yet
export const FLOAT = 0.07; // how far a loose tile sits proud of the board; a tile that is home drops flush
export const BLOCK_BOTTOM = -0.46;

export const BAND = {
  rest: new THREE.Color('#ff8f6e'), // the coral of the buttons: "this piece is loose"
  selected: new THREE.Color('#fff06e'),
  flash: new THREE.Color('#ffc93c'),
};

const BLOCK_TOP = '#d2bc9c';
const BLOCK_LOW = '#ab8f74';
const STONE_BASE = '#aba5bb';
const STONE_A = '#d8d3e2';
const STONE_B = '#c8c2d6';

// One rippling surface shared by every water tile; updateWater() moves its vertices. The waves
// repeat exactly once per tile, so joined tiles meet without a seam.
const WATER_SEG = 8;
const TAU = Math.PI * 2;
let waterGeo = null;
let waterRest = null;
function waterGeometry() {
  if (!waterGeo) {
    waterGeo = new THREE.PlaneGeometry(1, 1, WATER_SEG, WATER_SEG);
    waterGeo.rotateX(-Math.PI / 2);
    waterRest = waterGeo.attributes.position.array.slice();
  }
  return waterGeo;
}

export function updateWater(t) {
  if (!waterGeo) return;
  const pos = waterGeo.attributes.position;
  const a = pos.array;
  for (let i = 0; i < a.length; i += 3) {
    const x = waterRest[i];
    const z = waterRest[i + 2];
    a[i + 1] = Math.sin(TAU * 2 * x + t * 1.7) * 0.006 + Math.cos(TAU * z - t * 1.3) * 0.006 + Math.sin(TAU * (x + z) + t * 0.9) * 0.004;
  }
  pos.needsUpdate = true;
}

function shade(hex, lightness) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, lightness);
  return `#${c.getHexString()}`;
}

/** The ground of a tile, edge to edge. Identical for every tile of a kind. */
function buildGround(kind, config) {
  const g = new THREE.Group();
  g.name = `ground:${kind}`;
  if (kind === 'water') {
    // The stone block itself comes up to just under the surface (see buildTile), so the water
    // needs no walls of its own: a wall here would show in front of the land's cut faces.
    const water = new THREE.Mesh(waterGeometry(), mat(config.waterColor, { emissive: config.waterColor, emissiveIntensity: 0.28 }));
    water.position.y = WATER_Y;
    water.receiveShadow = true;
    g.add(water);
    // The troughs of the ripples dip below the top of the block. What shows there is this floor,
    // deeper water, and not the stone the tile is made of.
    const floor = mat(shade(config.waterColor, -0.07), { emissive: config.waterColor, emissiveIntensity: 0.2 });
    g.add(P(G.box(1, 0.002, 1), floor, 0, BED_Y + 0.0012, 0, { noCast: true }));
    return g;
  }
  const top = (color) => g.add(P(G.box(1, TOP_Y + 0.024, 1), color, 0, (TOP_Y - 0.024) / 2, 0, { noCast: true }));
  const patch = (x, z, r, color) => g.add(P(G.cyl(r, r, 0.004, 7), color, x, TOP_Y + 0.002, z, { noCast: true }));
  if (kind[0] === '#') {
    // A plain land colour: the level's scene draws everything else on top.
    top(kind);
    return g;
  }
  if (kind === 'stone') {
    top(STONE_BASE);
    for (const [x, z, color] of [[-0.25, -0.25, STONE_A], [0.25, -0.25, STONE_B], [-0.25, 0.25, STONE_B], [0.25, 0.25, STONE_A]]) {
      g.add(P(G.box(0.46, 0.012, 0.46), color, x, TOP_Y + 0.004, z, { noCast: true }));
    }
    return g;
  }
  if (kind === 'dirt') {
    const base = config.dirtColor;
    top(base);
    const dark = shade(base, -0.08);
    const light = shade(base, 0.07);
    patch(-0.24, -0.2, 0.1, light);
    patch(0.2, 0.22, 0.12, light);
    patch(0.22, -0.26, 0.07, dark);
    patch(-0.2, 0.26, 0.08, dark);
    for (const [x, z, s] of [[0.33, 0.02, 1], [-0.34, 0.05, 0.8], [0.02, -0.35, 0.7], [-0.03, 0.36, 0.9]]) {
      g.add(P(G.dod(0.026), dark, x, TOP_Y + 0.008, z, { s: [s, s * 0.6, s], noCast: true }));
    }
    return g;
  }
  const base = config.grassColor;
  top(base);
  const light = shade(base, 0.055);
  const dark = shade(base, -0.05);
  patch(-0.22, -0.24, 0.13, light);
  patch(0.24, 0.2, 0.11, light);
  patch(0.26, -0.22, 0.08, dark);
  patch(-0.24, 0.25, 0.09, dark);
  for (const [x, z] of [[-0.36, -0.02], [0.02, -0.37], [0.37, 0.03], [-0.02, 0.37], [0.36, -0.36], [-0.37, 0.37]]) {
    g.add(P(G.cone(0.014, 0.05, 3), dark, x, TOP_Y + 0.02, z, { r: [0.15, 0, 0.2], noCast: true }));
    g.add(P(G.cone(0.012, 0.04, 3), light, x + 0.025, TOP_Y + 0.016, z + 0.012, { r: [-0.1, 0, -0.25], noCast: true }));
  }
  return g;
}

/** Halves of one scene object must move together, so their idle phase comes from its id. */
function phaseOf(p, i) {
  const seed = p.id != null ? p.id * 7.31 + 1.7 : (p.x || 0) * 12.9898 + (p.z || 0) * 78.233 + i * 3.7;
  const v = Math.sin(seed) * 43758.5453;
  return (v - Math.floor(v)) * Math.PI * 2;
}

/** Swaps every material under `obj` for this tile's clipped copy of it. */
function cutify(obj, u) {
  const swap = (base) => {
    let m = u.mats.get(base);
    if (!m) {
      m = cutMaterial(base, u.planes);
      u.mats.set(base, m);
      if (base.userData.base != null) u.flickers.push(m);
    }
    return m;
  };
  obj.traverse((o) => {
    // Land pieces are already cut to the tile as geometry and keep their plain material.
    if (!o.isMesh || o.userData.whole) return;
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
}

// ---------------------------------------------------------------- merging
// A tile can hold a few hundred little meshes, each its own draw call (twice, with shadows).
// Everything that never moves is therefore merged: meshes in plain colours go into one mesh
// that carries the colours on its vertices, the rest into one mesh per material. Parts that
// animate stay as they are: a prop marks them with userData.live, and a prop that has a tick
// but marks nothing is left alone altogether.

const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const PAINT_WHOLE = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
// The clay look's own pair: matte, and shaded smoothly from the normals the shapes come with.
const CLAY = clayMaterial({ vertexColors: true });
const CLAY_WHOLE = clayMaterial({ vertexColors: true });

function plainColour(m) {
  return (m.isMeshLambertMaterial || m.isMeshStandardMaterial) && !m.map && !m.transparent && m.userData.base == null
    && m.emissiveIntensity * (m.emissive.r + m.emissive.g + m.emissive.b) === 0;
}

function noise(i) {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
}

function isLive(o, prop) {
  for (let n = o; n && n !== prop.parent; n = n.parent) if (n.userData.live) return true;
  return false;
}

/** False for whatever is hidden just now (a firework before its time, a thief still indoors). */
function isShown(o, prop) {
  for (let n = o; n && n !== prop.parent; n = n.parent) if (!n.visible) return false;
  return true;
}

/** Shows a tile as bare and grey (its face is not in play yet) or as itself. */
export function setDormant(group, dormant) {
  const u = group.userData;
  u.dormant = dormant;
  u.cap.visible = dormant;
  u.props.visible = !dormant;
  if (u.ground) u.ground.visible = !dormant;
}

function merge(u) {
  u.merged.push(...mergeStatic(u.props));
}

/**
 * Merges the static meshes under `root` (see above) and returns the new geometries, which the
 * caller owns. With `everything`, moving parts are merged too, frozen as they stand: that is
 * for the map of finished levels, where nothing animates.
 */
export function mergeStatic(root, { everything = false } = {}) {
  const made = [];
  // Frozen for the map: first set every moving prop as it stands at the start of its clock, so that
  // parts sized or placed only by their tick (smoke puffs, bubbles built at unit size) are not
  // merged at the size they were made.
  if (everything) {
    for (const prop of root.children) {
      if (!prop.userData.tick) continue;
      try {
        prop.userData.tick({ t: 0, since: -1, party: 0, dt: 0 }, 0);
      } catch {
        // a tick that needs more of the game than a still clock: leave it as built
      }
    }
  }
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const local = new THREE.Matrix4();
  const buckets = new Map();
  const gone = [];
  for (const prop of root.children) {
    let marks = false;
    prop.traverse((o) => {
      if (o.userData.live) marks = true;
    });
    if (prop.userData.tick && !marks && !everything) continue;
    prop.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || (!everything && isLive(o, prop)) || !isShown(o, prop)) return;
      const m = o.material;
      const paint = plainColour(m);
      const clay = !!m.isMeshStandardMaterial;
      const key = !paint ? m.uuid : `${o.userData.whole ? 'whole' : 'paint'}${clay ? ':clay' : ''}`;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(local.multiplyMatrices(toRoot, o.matrixWorld));
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (paint) {
        const position = g.attributes.position;
        const n = position.count;
        const colours = new Float32Array(n * 3);
        // Clay is never one even tone: each lump is a touch lighter or darker than the next, and
        // whatever stands up is darker toward its foot, where it is pressed onto what is under it.
        let lo = Infinity;
        let hi = -Infinity;
        if (clay) {
          for (let i = 0; i < n; i++) {
            const y = position.getY(i);
            if (y < lo) lo = y;
            if (y > hi) hi = y;
          }
        }
        const stands = clay && hi - lo > 0.05;
        const span = Math.min(0.14, (hi - lo) * 0.6);
        const tone = clay ? 0.975 + noise(gone.length) * 0.05 : 1;
        for (let i = 0; i < n; i++) {
          let k = tone;
          if (stands) {
            const t = Math.min(1, (position.getY(i) - lo) / span);
            k *= 0.76 + 0.24 * t * t * (3 - 2 * t);
          }
          colours[i * 3] = m.color.r * k;
          colours[i * 3 + 1] = m.color.g * k;
          colours[i * 3 + 2] = m.color.b * k;
        }
        g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      }
      const whole = !!o.userData.whole;
      const shared = clay ? (whole ? CLAY_WHOLE : CLAY) : whole ? PAINT_WHOLE : PAINT;
      if (!buckets.has(key)) buckets.set(key, { material: paint ? shared : m, whole: paint && whole, parts: [] });
      buckets.get(key).parts.push(g);
      gone.push(o);
    });
  }
  for (const o of gone) o.removeFromParent();
  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.parts);
    for (const part of bucket.parts) part.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = !bucket.whole;
    mesh.receiveShadow = true;
    mesh.userData.whole = bucket.whole;
    root.add(mesh);
    made.push(merged);
  }
  return made;
}

const reach = new THREE.Box3();

/** (Re)builds the props of a tile group from tile data. Unknown kinds are skipped. */
export function fillProps(group, tile) {
  const u = group.userData;
  u.props.clear();
  for (const g of u.merged) g.dispose();
  u.merged = [];
  u.ticks = [];
  u.propObjects = [];
  const inset = tileInset();
  (tile.props || []).forEach((p, i) => {
    // The tile's footprint as the prop sees it (terrain is neither turned nor scaled).
    const obj = buildProp(p.kind, p.args, { x0: -p.x + inset, z0: -p.z + inset, x1: 1 - p.x - inset, z1: 1 - p.z - inset });
    u.propObjects.push(obj);
    if (!obj) return;
    placeProp(obj, p, tile.ground);
    obj.userData.propIndex = i;
    // A scene object is handed to every tile it might reach; one that turns out to lie wholly
    // outside this tile would be clipped away entirely, so it is not drawn at all.
    obj.updateMatrixWorld(true);
    reach.setFromObject(obj);
    if (reach.isEmpty() || reach.max.x < -0.5 || reach.min.x > 0.5 || reach.max.z < -0.5 || reach.min.z > 0.5) {
      u.propObjects[i] = null;
      return;
    }
    u.props.add(obj);
    if (obj.userData.tick) u.ticks.push({ tick: obj.userData.tick, phase: phaseOf(p, i) });
  });
  if (u.merge) merge(u);
  cutify(u.props, u);
}

export function placeProp(obj, p, ground) {
  const level = levelOf(p.kind);
  let y = TOP_Y;
  if (level === 'abs') y = 0;
  else if (p.scene) y = level === 'water' ? WATER_Y + 0.004 : TOP_Y;
  else if (ground === 'water' && level !== 'span') y = WATER_Y + 0.004;
  obj.position.set((p.x - 0.5) * CELL, y + (p.y || 0), (p.z - 0.5) * CELL);
  obj.rotation.y = THREE.MathUtils.degToRad(p.rotation || 0);
  obj.scale.setScalar(p.scale == null ? 1 : p.scale);
}

export function setGround(group, tile, config) {
  const u = group.userData;
  if (u.ground) group.remove(u.ground);
  u.ground = buildGround(tile.ground, config);
  group.add(u.ground);
}

/** Bottom of a thin tile (the cube's): it lies on a face with its plate from here up to the water. */
export const THIN_BOTTOM = -0.094;

/**
 * Builds one tile group, named 'tile', with its block, ground and clipped props. The flat board
 * uses a tall stone block; `thin` gives the cube's tile, a plate in the colour `edge`.
 */
export function buildTile(tile, config, { thin = false, edge = BLOCK_TOP, merge: merged = false } = {}) {
  const g = new THREE.Group();
  g.name = 'tile';
  if (thin) {
    g.add(P(G.box(1, 0.07, 1), edge, 0, -0.059, 0));
  } else {
    g.add(P(G.box(1, 0.26, 1), BLOCK_LOW, 0, -0.33, 0)); // its foot stays inside the base plate
    g.add(P(G.box(1, 0.176, 1), BLOCK_TOP, 0, -0.112, 0)); // up to y = -0.024, just under the water
  }
  const band = new THREE.MeshLambertMaterial({ color: BAND.rest, flatShading: true, emissive: 0x000000 });
  const bandMesh = new THREE.Mesh(thin ? G.box(1.02, 0.034, 1.02) : G.box(1.016, 0.05, 1.016), band);
  bandMesh.position.y = thin ? -0.07 : -0.052;
  bandMesh.receiveShadow = true;
  g.add(bandMesh);
  const props = new THREE.Group();
  props.name = 'props';
  g.add(props);
  // What a tile shows before its face comes into play: a bare grey plate with four studs.
  const cap = new THREE.Group();
  cap.add(P(G.box(1, TOP_Y + 0.024, 1), '#cfc9d8', 0, (TOP_Y - 0.024) / 2, 0, { noCast: true }));
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
    cap.add(P(G.cyl(0.13, 0.13, 0.03, 12), '#dcd7e4', x, TOP_Y + 0.015, z, { noCast: true }));
  }
  cap.visible = false;
  g.add(cap);
  g.userData = {
    band, bandMesh, props, cap, dormant: false, ground: null, ticks: [], propObjects: [],
    // Four world-space planes fencing the footprint; the layer keeps them in step with the tile.
    planes: [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)],
    mats: new Map(), flickers: [],
    // merge: fold the static props into a couple of meshes (the cube; the editor needs them apart).
    merge: merged, merged: [],
    x: 0, y: 0, z: 0, sx: 1, sy: 1, grow: LOOSE, float: FLOAT, shake: 0, pos: 0, tileId: 0,
    // jx, jz: how far the tile has closed up on the pieces it fits; doneAt: when its face was finished.
    jx: 0, jz: 0, doneAt: null,
    locked: false, selected: false, tw: {},
  };
  setGround(g, tile, config);
  fillProps(g, tile);
  return g;
}

export function disposeTile(group) {
  const u = group.userData;
  for (const g of u.merged) g.dispose();
  u.merged = [];
  u.band.dispose();
  for (const m of u.mats.values()) m.dispose();
  u.mats.clear();
  u.flickers.length = 0;
}
