// Dev only: props on a bare tile under the game's lights, as one still of four pictures. For
// looking at a model on its own while it is being made, without a level round it.
//
//   viewer.html?kind=eiffelTower            one prop from four sides
//     &args={"cat":true}                    its arguments, as JSON
//     &scale=1.2 &rot=90                    as a scene would place it
//     &kinds=planeTree,poplar,topiary       several props in a row instead of one (default arguments)
//     &t=3.5                                the clock its tick is given (default 0)
//     &since=4                              seconds since its face was finished (default -1: not yet)
//     &times=0,2,4,6                        one view at four moments of `since` instead of four views
//     &yaw=35 &pitch=38                     that one view
//     &zoom=1.3                             nearer
//     &merge=0                              leave the parts unmerged
//     &craft=0                              the plain version, where a finer one exists
//     &save=name                            also saved as captures/name.png; the title turns to "saved name"
//     &file=fine/street.js                  take the builders from this one file of src/three/props
//                                           (kinds it lacks come from the catalogue); a broken file
//                                           elsewhere then cannot stop this page
//
// The square on the ground is one tile (1 x 1); the peg person is the game's own, 0.16 tall.
import * as THREE from 'three';
import { P, G, setCraft } from '../three/kit.js';
import { personParts } from '../three/props/act.js';

const q = new URLSearchParams(location.search);
const note = document.getElementById('note');
const num = (name, fallback) => (q.has(name) && Number.isFinite(Number(q.get(name))) ? Number(q.get(name)) : fallback);
if (q.get('craft') === '0') setCraft(false);

const CELL = 700;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(CELL * 2, CELL * 2, false);
renderer.setClearColor('#cfe6f2', 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#fff7ea', '#d9b3bd', 1.55));
const sun = new THREE.DirectionalLight('#fff3dc', 2.15);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#cfe0ff', 0.45);
fill.position.set(5, 3, -4);
scene.add(fill);

const kinds = (q.get('kinds') || q.get('kind') || '').split(',').map((k) => k.trim()).filter(Boolean);
let args = {};
try {
  args = q.has('args') ? JSON.parse(q.get('args')) : {};
} catch (error) {
  note.textContent = `args is not JSON: ${error.message}`;
}

const root = new THREE.Group();
scene.add(root);
const lines = [];

// Where the builders come from: the named file first, the whole catalogue for what it lacks.
let own = {};
if (q.has('file') && /^[\w/.-]+\.js$/.test(q.get('file')) && !q.get('file').includes('..')) {
  try {
    own = await import(`../three/props/${q.get('file')}`);
  } catch (error) {
    lines.push(`${q.get('file')}: ${error.stack || error.message}`);
  }
}
let catalogue = null;
const fromCatalogue = async (kind, a) => {
  if (!catalogue) {
    try {
      catalogue = await import('../three/props/index.js');
    } catch (error) {
      catalogue = {};
      lines.push(`the catalogue did not load: ${error.message}`);
    }
  }
  if (!catalogue.hasProp || !catalogue.hasProp(kind)) return undefined;
  return catalogue.buildProp(kind, a, null);
};
const make = async (kind, a) => {
  if (typeof own[kind] === 'function' && q.get('craft') !== '0') {
    const g = own[kind](a, null);
    if (g) g.name = kind;
    return g;
  }
  return fromCatalogue(kind, a);
};
const ticks = [];
let x = 0;
const boxes = [];
for (const kind of kinds) {
  let prop = null;
  try {
    prop = await make(kind, kinds.length === 1 ? args : {});
  } catch (error) {
    lines.push(`${kind}: ${error.stack || error.message}`);
    continue;
  }
  if (prop === undefined) lines.push(`${kind}: no such prop`);
  if (!prop) continue;
  prop.scale.setScalar(num('scale', 1));
  prop.rotation.y = THREE.MathUtils.degToRad(num('rot', 0));
  prop.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(prop);
  const size = box.getSize(new THREE.Vector3());
  if (kinds.length > 1) {
    prop.position.x = x - box.min.x;
    x += size.x + 0.12;
  }
  root.add(prop);
  if (prop.userData.tick) ticks.push(prop.userData.tick);
  boxes.push({ kind, size, box });
}
if (kinds.length > 1) for (const prop of root.children) prop.position.x -= (x - 0.12) / 2;

const env = { t: num('t', 0), since: num('since', -1), party: 0 };
const pose = (since) => {
  env.since = since;
  for (const tick of ticks) tick(env, 0);
  root.updateMatrixWorld(true);
};
pose(env.since);

let triangles = 0;
root.traverse((o) => {
  if (o.isMesh) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
});
let meshes = 0;
if (q.get('merge') !== '0') {
  try {
    (await import('../three/tiles.js')).mergeStatic(root);
  } catch (error) {
    lines.push(`not merged: ${error.message}`);
  }
}
root.traverse((o) => {
  if (o.isMesh) meshes += 1;
});

// The ground: one tile marked out on a wider floor, and somebody to measure by.
const span = Math.max(2, kinds.length > 1 ? x + 0.6 : 2);
scene.add(P(G.box(span + 2, 0.02, 4), '#efe4cf', 0, -0.01, 0, { noCast: true }));
const edge = '#c9b99c';
for (const [w, d, px, pz] of [[1, 0.008, 0, -0.5], [1, 0.008, 0, 0.5], [0.008, 1, -0.5, 0], [0.008, 1, 0.5, 0]]) {
  scene.add(P(G.box(w, 0.002, d), edge, px, 0.001, pz, { noCast: true }));
}
if (q.get('person') !== '0') for (const part of personParts('#3a6fd4', { x: 0.44, z: 0.44 })) scene.add(part);

const bounds = new THREE.Box3().setFromObject(root);
if (bounds.isEmpty()) bounds.set(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 0.3, 0.3));
bounds.min.y = Math.min(bounds.min.y, 0);
const centre = bounds.getCenter(new THREE.Vector3());
const radius = Math.max(0.12, bounds.getSize(new THREE.Vector3()).length() / 2);

const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const dist = (radius / Math.sin(THREE.MathUtils.degToRad(15))) * 1.08 / num('zoom', 1);
sun.target.position.copy(centre);
sun.position.copy(centre).add(new THREE.Vector3(-0.55, 1, 0.62).multiplyScalar(radius * 4 + 4));
const cam = sun.shadow.camera;
cam.left = cam.bottom = -radius * 1.6;
cam.right = cam.top = radius * 1.6;
cam.near = 0.1;
cam.far = radius * 12 + 12;
cam.updateProjectionMatrix();

const look = (yaw, pitch) => {
  const a = THREE.MathUtils.degToRad(yaw);
  const p = THREE.MathUtils.degToRad(pitch);
  camera.position.set(centre.x + Math.sin(a) * Math.cos(p) * dist, centre.y + Math.sin(p) * dist, centre.z + Math.cos(a) * Math.cos(p) * dist);
  camera.lookAt(centre);
};

const times = q.has('times') ? q.get('times').split(',').map(Number).filter(Number.isFinite).slice(0, 4) : null;
const views = times
  ? times.map((s) => ({ label: `since ${s}`, yaw: num('yaw', 35), pitch: num('pitch', 38), since: s }))
  : [
    { label: 'as in the game', yaw: num('yaw', 35), pitch: num('pitch', 40) },
    { label: 'from behind', yaw: num('yaw', 35) + 180, pitch: num('pitch', 40) },
    { label: 'front', yaw: 0, pitch: 8 },
    { label: 'side', yaw: 90, pitch: 8 },
  ];

views.forEach((view, i) => {
  if (view.since != null) pose(view.since);
  look(view.yaw, view.pitch);
  const cx = (i % 2) * CELL;
  const cy = (1 - Math.floor(i / 2)) * CELL;
  renderer.setViewport(cx, cy, CELL, CELL);
  renderer.setScissor(cx, cy, CELL, CELL);
  renderer.render(scene, camera);
});

// The four pictures with their labels, on a canvas of their own.
const sheet = document.getElementById('sheet');
sheet.width = CELL * 2;
sheet.height = CELL * 2 + 64;
const ctx = sheet.getContext('2d');
ctx.fillStyle = '#f4efe6';
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.drawImage(renderer.domElement, 0, 64);
ctx.fillStyle = '#f4efe6';
ctx.fillRect(CELL - 2, 64, 4, CELL * 2);
ctx.fillRect(0, 64 + CELL - 2, CELL * 2, 4);
ctx.fillStyle = '#3d2b35';
ctx.font = '600 22px system-ui, sans-serif';
const sizes = boxes.map((b) => `${b.kind} ${b.size.x.toFixed(2)} x ${b.size.y.toFixed(2)} x ${b.size.z.toFixed(2)}`).join('   ');
ctx.fillText(`${sizes}`.slice(0, 118), 14, 28);
ctx.font = '500 18px system-ui, sans-serif';
ctx.fillText(`w x h x d in tiles · ${Math.round(triangles)} triangles · ${meshes} meshes after merging · t ${env.t}`, 14, 53);
ctx.font = '600 18px system-ui, sans-serif';
views.forEach((view, i) => {
  const lx = (i % 2) * CELL + 14;
  const ly = 64 + Math.floor(i / 2) * CELL + 26;
  ctx.fillStyle = 'rgba(244,239,230,0.85)';
  ctx.fillRect(lx - 6, ly - 19, ctx.measureText(view.label).width + 12, 26);
  ctx.fillStyle = '#3d2b35';
  ctx.fillText(view.label, lx, ly);
});

window.viewer = { boxes, triangles, meshes, lines };
note.textContent = [`${sizes}`, `${Math.round(triangles)} triangles, ${meshes} meshes after merging`, ...lines].join('\n');

const name = q.get('save');
if (name && /^[\w-]{1,60}$/.test(name)) {
  const blob = await new Promise((done) => sheet.toBlob(done, 'image/png'));
  const answer = await fetch(`/__capture/${name}.png`, { method: 'POST', body: blob });
  document.title = answer.ok ? `saved ${name}` : `not saved (${answer.status})`;
} else {
  document.title = lines.length ? 'prop viewer: errors' : 'prop viewer: done';
}
