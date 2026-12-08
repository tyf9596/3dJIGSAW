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
// animate stay as they are; which those are is found by running each prop's tick (see
// stillNodes), and a part marked userData.live is always taken as moving. (Until 2026-12-08 a
// prop with a tick that marked nothing was left unmerged altogether: half the draw calls.)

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
  u.merged.push(...mergeStatic(u.props, { footprint: true }));
}

/** A merged part's vertex colours: the material's colour, with clay's lump-to-lump and foot shading. */
function paintParts(g, m, clay, index) {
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
  const tone = clay ? 0.975 + noise(index) * 0.05 : 1;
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

/** A mesh's geometry as a lone part for merging: unindexed, in `frame`, position and normal only. */
function partOf(o, frame) {
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
  g.applyMatrix4(frame);
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- what holds still
// A prop with a tick moves some of its parts and leaves the rest alone. Which are which is found
// by running the tick at many moments (ticks are pure functions of the clock): a part whose own
// pose, visibility, material and geometry are the same at every one of them holds still against
// its parent. A part that holds still all the way up to the tile can join the tile's merged mesh;
// one that holds still only up to some moving group (a taxi's body on the taxi) is merged with
// its fellows inside that group and still rides along with it. The moments cover the idle loop
// (two minutes of it, at many phases), the finale after a face is finished and the party.

const MOMENTS = (() => {
  const out = [];
  for (const t of [0, 0.1, 0.35, 0.7, 1.15]) out.push({ t, since: -1, party: 0 });
  for (let i = 1; i <= 54; i++) out.push({ t: i * 2.2360679 + noise(i) * 1.6, since: -1, party: 0 });
  [0, 0.15, 0.4, 0.8, 1.2, 1.7, 2.3, 3, 4, 5.5, 7, 9, 12, 16, 22, 30, 45, 300].forEach((since, i) => {
    out.push({ t: 40 + since + i * 0.37, since, party: 0 });
  });
  for (let i = 0; i < 8; i++) out.push({ t: 20 + i * 3.3, since: i % 2 ? 2.5 : -1, party: i % 3 === 0 ? 1 : 0.5 });
  return out.map((m, i) => ({ ...m, phase: noise(i + 911) * Math.PI * 2 }));
})();

const STILL_SEEN = new Map(); // what moves in a prop, by what it is and how it is built

const LOOK = 24; // numbers kept per node: pose (16), shown, and for a mesh what its tick may change

/** Writes what a node's tick might change into `out` (from 0); objects (material, geometry) into `refs`. */
function lookOf(o, out, refs) {
  const e = o.matrix.elements;
  for (let i = 0; i < 16; i++) out[i] = e[i];
  out[16] = o.visible ? 1 : 0;
  if (!o.isMesh) {
    out.fill(0, 17);
    return;
  }
  const m = o.material;
  const g = o.geometry;
  refs[0] = m;
  refs[1] = g;
  refs[2] = m.map || null;
  const p = g.attributes.position;
  out[17] = (m.visible ? 1 : 0) + (o.castShadow ? 2 : 0) + (o.receiveShadow ? 4 : 0) + o.renderOrder * 8;
  out[18] = m.opacity;
  out[19] = m.emissiveIntensity || 0;
  out[20] = (p ? p.version : 0) + g.drawRange.start * 1e-3 + (g.drawRange.count === Infinity ? 0 : g.drawRange.count * 1e-9);
  out[21] = m.color ? m.color.r + m.color.g * 3.1 + m.color.b * 9.7 : 0;
  out[22] = m.emissive ? m.emissive.r + m.emissive.g * 3.1 + m.emissive.b * 9.7 : 0;
  out[23] = m.map ? m.map.offset.x + m.map.offset.y * 3.1 + m.map.repeat.x * 9.7 + m.map.repeat.y * 29.3 + m.map.rotation * 87.1 : 0;
}

/**
 * The nodes under `prop` (itself included) that hold still against their parent, found by running
 * its tick (see above). Without a tick everything holds still. A node marked live never does.
 */
function stillNodes(prop) {
  const still = new Set();
  const nodes = [];
  prop.traverse((o) => nodes.push(o));
  const tick = prop.userData.tick;
  if (!tick) {
    for (const o of nodes) if (!o.userData.live) still.add(o);
    return still;
  }
  // A scene object reaches several tiles and is built the same on each: it is looked into once.
  let key = null;
  if (prop.userData.sameAs != null) {
    key = `${prop.userData.sameAs}#${nodes.map((o) => (o.isMesh ? `${o.geometry.attributes.position.count}.${o.material.type}` : o.type[0]) + (o.userData.live ? '!' : '')).join(',')}`;
    const known = STILL_SEEN.get(key);
    if (known) {
      nodes.forEach((o, i) => {
        if (known[i]) still.add(o);
      });
      tick({ t: 0, since: -1, party: 0 }, MOMENTS[0].phase);
      return still;
    }
  }
  const n = nodes.length;
  const first = new Float64Array(n * LOOK);
  const firstRefs = new Array(n * 3).fill(null);
  const moving = new Uint8Array(n);
  nodes.forEach((o, i) => {
    if (o.userData.live || (o.isMesh && Array.isArray(o.material))) moving[i] = 1;
  });
  const now = new Float64Array(LOOK);
  const refs = [null, null, null];
  for (let k = 0; k < MOMENTS.length; k++) {
    const at = MOMENTS[k];
    try {
      tick({ t: at.t, since: at.since, party: at.party }, at.phase);
    } catch {
      return new Set(); // a tick that needs more than the clock: merge none of it
    }
    for (let i = 0; i < n; i++) {
      if (moving[i]) continue;
      const o = nodes[i];
      if (o.matrixAutoUpdate) o.updateMatrix();
      if (k === 0) {
        lookOf(o, first.subarray(i * LOOK, i * LOOK + LOOK), refs);
        if (o.isMesh) for (let r = 0; r < 3; r++) firstRefs[i * 3 + r] = refs[r];
        continue;
      }
      // The pose first (most parts that move only move), then for a mesh its look.
      const base = i * LOOK;
      const e = o.matrix.elements;
      let same = (o.visible ? 1 : 0) === first[base + 16];
      for (let j = 0; same && j < 16; j++) if (Math.abs(e[j] - first[base + j]) > 1e-7) same = false;
      if (same && o.isMesh) {
        same = o.material === firstRefs[i * 3] && o.geometry === firstRefs[i * 3 + 1] && (o.material.map || null) === firstRefs[i * 3 + 2];
        if (same) lookOf(o, now, refs);
        for (let j = 17; same && j < LOOK; j++) if (Math.abs(now[j] - first[base + j]) > 1e-7) same = false;
      }
      if (!same) moving[i] = 1;
    }
  }
  // Back to the start of the clock, as the first frame will have it.
  tick({ t: 0, since: -1, party: 0 }, MOMENTS[0].phase);
  // Only what is shown all along counts: something hidden at every moment looked at may still
  // come out at some other moment, and a part that only flashes up now and then is left alone.
  for (let i = 0; i < n; i++) if (!moving[i] && first[i * LOOK + 16] === 1) still.add(nodes[i]);
  if (key) {
    if (STILL_SEEN.size > 400) STILL_SEEN.clear();
    STILL_SEEN.set(key, nodes.map((o) => still.has(o)));
  }
  return still;
}

/** Leaves only the triangles that reach into the footprint |x|, |z| <= lim; the rest are clipped anyway. */
function dropOutside(geo, lim) {
  const pos = geo.attributes.position.array;
  const n = pos.length / 9;
  const keep = new Uint8Array(n);
  let kept = 0;
  for (let t = 0; t < n; t++) {
    const b = t * 9;
    const x0 = pos[b], x1 = pos[b + 3], x2 = pos[b + 6];
    const z0 = pos[b + 2], z1 = pos[b + 5], z2 = pos[b + 8];
    const out = (x0 > lim && x1 > lim && x2 > lim) || (x0 < -lim && x1 < -lim && x2 < -lim)
      || (z0 > lim && z1 > lim && z2 > lim) || (z0 < -lim && z1 < -lim && z2 < -lim);
    if (!out) {
      keep[t] = 1;
      kept += 1;
    }
  }
  if (kept === n) return geo;
  const trimmed = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const step = attr.itemSize * 3;
    const src = attr.array;
    const dst = new src.constructor(kept * step);
    let w = 0;
    for (let t = 0; t < n; t++) {
      if (!keep[t]) continue;
      dst.set(src.subarray(t * step, t * step + step), w);
      w += step;
    }
    trimmed.setAttribute(name, new THREE.BufferAttribute(dst, attr.itemSize, attr.normalized));
  }
  geo.dispose();
  return trimmed;
}

const NORMALS = new THREE.Matrix3();

/**
 * One geometry from many meshes' parts, written straight into its arrays: each part's triangles
 * unindexed and moved into the frame it is merged in, with normals, and with vertex colours when
 * the parts are plain colours (see paintParts). Null when there is nothing to draw.
 */
function bake(parts) {
  let count = 0;
  const sizes = parts.map(({ o }) => {
    const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    return n - (n % 3);
  });
  for (const n of sizes) count += n;
  if (!count) return null;
  const painted = parts[0].colour != null;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = painted ? new Float32Array(count * 3) : null;
  let w = 0;
  parts.forEach(({ o, frame, colour, clay, tone: seed }, p) => {
    const g = o.geometry;
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const I = g.index;
    const n = sizes[p];
    const e = frame.elements;
    const q = NORMALS.getNormalMatrix(frame).elements;
    const from = w;
    // Plain arrays are read directly; anything else (interleaved, packed) through its accessors.
    const pa = !P.isInterleavedBufferAttribute && !P.normalized && P.itemSize === 3 ? P.array : null;
    const na = N && !N.isInterleavedBufferAttribute && !N.normalized && N.itemSize === 3 ? N.array : null;
    const ia = I ? I.array : null;
    for (let k = 0; k < n; k++, w++) {
      const i = ia ? ia[k] : k;
      const x = pa ? pa[i * 3] : P.getX(i);
      const y = pa ? pa[i * 3 + 1] : P.getY(i);
      const z = pa ? pa[i * 3 + 2] : P.getZ(i);
      const d = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
      pos[w * 3] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * d;
      pos[w * 3 + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * d;
      pos[w * 3 + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * d;
      if (!N) continue;
      const a = na ? na[i * 3] : N.getX(i);
      const b = na ? na[i * 3 + 1] : N.getY(i);
      const c = na ? na[i * 3 + 2] : N.getZ(i);
      const nx = q[0] * a + q[3] * b + q[6] * c;
      const ny = q[1] * a + q[4] * b + q[7] * c;
      const nz = q[2] * a + q[5] * b + q[8] * c;
      const l = Math.hypot(nx, ny, nz) || 1;
      nor[w * 3] = nx / l;
      nor[w * 3 + 1] = ny / l;
      nor[w * 3 + 2] = nz / l;
    }
    if (!N) {
      // No normals of its own: each triangle faces the way its corners turn (as computeVertexNormals).
      for (let t = from; t < w; t += 3) {
        const ax = pos[t * 3], ay = pos[t * 3 + 1], az = pos[t * 3 + 2];
        const bx = pos[t * 3 + 3], by = pos[t * 3 + 4], bz = pos[t * 3 + 5];
        const cx = pos[t * 3 + 6], cy = pos[t * 3 + 7], cz = pos[t * 3 + 8];
        const ux = cx - bx, uy = cy - by, uz = cz - bz;
        const vx = ax - bx, vy = ay - by, vz = az - bz;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        for (let v = t; v < t + 3; v++) {
          nor[v * 3] = nx;
          nor[v * 3 + 1] = ny;
          nor[v * 3 + 2] = nz;
        }
      }
    }
    if (!painted) return;
    // The colours, as paintParts gives them.
    let lo = Infinity;
    let hi = -Infinity;
    if (clay) {
      for (let v = from; v < w; v++) {
        const y = pos[v * 3 + 1];
        if (y < lo) lo = y;
        if (y > hi) hi = y;
      }
    }
    const stands = clay && hi - lo > 0.05;
    const span = Math.min(0.14, (hi - lo) * 0.6);
    const tone = clay ? 0.975 + noise(seed) * 0.05 : 1;
    for (let v = from; v < w; v++) {
      let k = tone;
      if (stands) {
        const t = Math.min(1, (pos[v * 3 + 1] - lo) / span);
        k *= 0.76 + 0.24 * t * t * (3 - 2 * t);
      }
      col[v * 3] = colour.r * k;
      col[v * 3 + 1] = colour.g * k;
      col[v * 3 + 2] = colour.b * k;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const meshRaycast = THREE.Mesh.prototype.raycast;
const noRaycast = () => {};

/**
 * Merges the meshes under `root` that never move (see above) and returns the new geometries,
 * which the caller owns. With `footprint` (a tile's props), triangles that lie wholly outside the
 * tile, and so are always clipped away, are left out of what is merged at the tile's level. With
 * `everything`, moving parts are merged too, frozen as they stand: that is for the map of finished
 * levels, where nothing animates.
 */
export function mergeStatic(root, { everything = false, footprint = false } = {}) {
  if (everything) return mergeFrozen(root);
  const made = [];
  const plan = [];
  for (const prop of root.children) {
    const still = stillNodes(prop);
    // Parts that were merged before the ticks were looked into keep how they were merged then.
    let marks = false;
    prop.traverse((o) => {
      if (o.userData.live) marks = true;
    });
    const before = !prop.userData.tick || marks;
    plan.push({ prop, still, before });
  }
  root.updateMatrixWorld(true);
  const toHost = new THREE.Matrix4();
  const inverse = new Map();
  const buckets = new Map();
  const gone = [];
  let index = 0;
  for (const { prop, still, before } of plan) {
    prop.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !still.has(o) || !o.visible) return;
      if (!o.geometry.attributes.position || o.morphTargetInfluences) return;
      // The highest node this mesh holds still against, with everything between shown.
      let n = o;
      while (n.parent !== root && still.has(n.parent) && n.parent.visible) n = n.parent;
      const host = n.parent;
      const m = o.material;
      const paint = plainColour(m);
      const clay = !!m.isMeshStandardMaterial;
      const whole = !!o.userData.whole;
      // Merged as it was before: a part of a prop without a tick, or a part a prop did not mark live.
      const old = host === root && before && !o.userData.live;
      // Merging keeps only shape and colour: a part whose look needs more (a picture, colours of
      // its own on the vertices) was never merged and is not now.
      if (!old && (m.map || m.vertexColors)) return;
      const cast = old ? !(paint && whole) : o.castShadow;
      const receive = old ? true : o.receiveShadow;
      const ghost = !old && o.raycast !== meshRaycast;
      const key = `${host.id}|${!paint ? m.uuid : `${whole ? 'whole' : 'paint'}${clay ? ':clay' : ''}`}|${cast}|${receive}|${ghost}|${o.renderOrder}`;
      if (!inverse.has(host)) inverse.set(host, host.matrixWorld.clone().invert());
      const frame = toHost.multiplyMatrices(inverse.get(host), o.matrixWorld).clone();
      const part = { o, frame, colour: paint ? m.color : null, clay, tone: index };
      index += 1;
      const shared = clay ? (whole ? CLAY_WHOLE : CLAY) : whole ? PAINT_WHOLE : PAINT;
      if (!buckets.has(key)) {
        buckets.set(key, { host, material: paint ? shared : m, whole: paint && whole, cast, receive, ghost, order: o.renderOrder, parts: [], meshes: [] });
      }
      const bucket = buckets.get(key);
      bucket.parts.push(part);
      bucket.meshes.push(o);
    });
  }
  for (const bucket of buckets.values()) {
    // A part on its own inside a moving group gains nothing from merging: it stays as it is.
    if (bucket.host !== root && bucket.parts.length < 2) continue;
    let merged = bake(bucket.parts);
    if (!merged) continue;
    if (footprint && bucket.host === root && !bucket.whole) merged = dropOutside(merged, 0.5 + 1e-4);
    gone.push(...bucket.meshes);
    if (!merged.attributes.position.count) {
      merged.dispose();
      continue;
    }
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    mesh.renderOrder = bucket.order;
    mesh.userData.whole = bucket.whole;
    if (bucket.ghost) mesh.raycast = noRaycast;
    bucket.host.add(mesh);
    made.push(merged);
  }
  // A merged mesh that carries other parts stays as their frame, drawn by no camera.
  for (const o of gone) {
    if (o.children.length) o.layers.disableAll();
    else o.removeFromParent();
  }
  return made;
}

/** The map's merge: every shown mesh, moving or not, frozen as it stands at the start of its clock. */
function mergeFrozen(root) {
  const made = [];
  // First set every moving prop as it stands at the start of its clock, so that parts sized or
  // placed only by their tick (smoke puffs, bubbles built at unit size) are not merged at the
  // size they were made.
  for (const prop of root.children) {
    if (!prop.userData.tick) continue;
    try {
      prop.userData.tick({ t: 0, since: -1, party: 0, dt: 0 }, 0);
    } catch {
      // a tick that needs more of the game than a still clock: leave it as built
    }
  }
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const local = new THREE.Matrix4();
  const buckets = new Map();
  const gone = [];
  for (const prop of root.children) {
    prop.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || !isShown(o, prop)) return;
      const m = o.material;
      const paint = plainColour(m);
      const clay = !!m.isMeshStandardMaterial;
      const key = !paint ? m.uuid : `${o.userData.whole ? 'whole' : 'paint'}${clay ? ':clay' : ''}`;
      const g = partOf(o, local.multiplyMatrices(toRoot, o.matrixWorld));
      if (paint) paintParts(g, m, clay, gone.length);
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
    obj.userData.sameAs = `${p.kind}|${JSON.stringify(p.args ?? null)}|${p.id ?? ''}`;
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
