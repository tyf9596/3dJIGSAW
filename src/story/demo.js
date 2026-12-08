// The story demo page: one scene per button, each a pure function of time.
//   story.html?scene=NAME           plays NAME and loops
//   story.html?scene=NAME&t=SECONDS shows NAME frozen at that moment
//   window.story.show(name, t)      the same from the console
//   window.story.snap(name, t, file, { w, h, cam }) renders that moment and saves captures/<file>.png
//                                   (cam: { pos, at, fov } in place of the scene's own camera)
//   window.story.check(name, times) lists parts passing through each other at those moments
import * as THREE from 'three';
import { SCENES } from './scenes.js';

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const camera = new THREE.PerspectiveCamera(40, 4 / 3, 0.05, 200);

const built = new Map();
const state = { name: null, t: 0, playing: true, last: performance.now() };

function stageOf(name) {
  if (!SCENES[name]) throw new Error(`no scene ${name}`);
  if (!built.has(name)) built.set(name, SCENES[name].build());
  return built.get(name);
}

/** Pose a scene at t and aim the camera; the horizontal view of a 4:3 frame is kept at any aspect. */
function setMoment(name, t, aspect, over = null) {
  const st = stageOf(name);
  st.pose(t);
  const c = over || st.cam(t);
  camera.position.set(...c.pos);
  camera.aspect = aspect;
  const tan = Math.tan((c.fov * Math.PI) / 360);
  camera.fov = aspect >= 4 / 3 ? c.fov : (2 * Math.atan((tan * (4 / 3)) / aspect) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  camera.lookAt(...c.at);
  st.scene.updateMatrixWorld(true);
  return st;
}

function fit() {
  const r = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(320, Math.floor(r.width));
  const h = Math.max(240, Math.floor(r.height));
  if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
  return w / h;
}

function draw() {
  const aspect = fit();
  const st = setMoment(state.name, state.t, aspect);
  renderer.render(st.scene, camera);
}

// ---------------------------------------------------------------- controls

const bar = document.getElementById('scenes');
const play = document.getElementById('play');
const slider = document.getElementById('time');
const clock = document.getElementById('clock');

for (const [name, s] of Object.entries(SCENES)) {
  const b = document.createElement('button');
  b.textContent = s.label;
  b.dataset.scene = name;
  b.onclick = () => show(name);
  bar.appendChild(b);
}
play.onclick = () => {
  state.playing = !state.playing;
  state.last = performance.now();
  ui();
};
slider.oninput = () => {
  state.playing = false;
  state.t = (Number(slider.value) / 1000) * SCENES[state.name].dur;
  ui();
  draw();
};

function ui() {
  for (const b of bar.children) b.classList.toggle('on', b.dataset.scene === state.name);
  play.textContent = state.playing ? 'Pause' : 'Play';
  slider.value = String(Math.round((state.t / SCENES[state.name].dur) * 1000));
  clock.textContent = `${state.t.toFixed(2)} / ${SCENES[state.name].dur}s`;
}

function show(name, t = null) {
  state.name = name;
  state.t = t ?? 0;
  state.playing = t === null;
  state.last = performance.now();
  const url = new URL(location.href);
  url.searchParams.set('scene', name);
  if (t === null) url.searchParams.delete('t');
  else url.searchParams.set('t', String(t));
  history.replaceState(null, '', url);
  ui();
  draw();
  return name;
}

function frame(now) {
  if (state.playing) {
    const dur = SCENES[state.name].dur;
    state.t += Math.min(0.1, (now - state.last) / 1000);
    if (state.t > dur + 0.8) state.t = 0;
    ui();
  }
  state.last = now;
  draw();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- stills

async function snap(name, t, file, { w = 1280, h = 960, cam = null } = {}) {
  if (!/^[\w-]{1,60}$/.test(file)) throw new Error(`bad still name ${file}`);
  renderer.setSize(w, h, false);
  const st = setMoment(name, t, w / h, cam);
  renderer.render(st.scene, camera);
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
  const res = await fetch(`/__capture/${file}.png`, { method: 'POST', body: blob });
  draw();
  return `${res.status} captures/${file}.png`;
}

// ---------------------------------------------------------------- the pass-through check

const tmp = new THREE.Box3();
const ray = new THREE.Raycaster();
const DIR = new THREE.Vector3(0.31, 0.87, 0.38).normalize();

function shown(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

function meshesOf(obj) {
  const out = [];
  obj.traverse((m) => {
    if (!m.isMesh || !shown(m)) return;
    const mt = m.material;
    if (mt.transparent && mt.blending === THREE.AdditiveBlending) return;
    out.push({ m, box: new THREE.Box3().setFromObject(m) });
  });
  return out;
}

/** How many sampled points of mesh a lie inside closed mesh b (counted by ray parity). */
function inside(a, b, cap = 300) {
  const pos = a.m.geometry.attributes.position;
  const step = Math.max(1, Math.floor(pos.count / cap));
  const v = new THREE.Vector3();
  const side = b.m.material.side;
  b.m.material.side = THREE.DoubleSide;
  let n = 0;
  for (let i = 0; i < pos.count; i += step) {
    v.fromBufferAttribute(pos, i).applyMatrix4(a.m.matrixWorld);
    if (!b.box.containsPoint(v)) continue;
    ray.set(v, DIR);
    ray.near = 0.002;
    ray.far = Infinity;
    const hits = ray.intersectObject(b.m, false);
    if (hits.length % 2 === 1) n++;
  }
  b.m.material.side = side;
  return n;
}

const hex = (m) => (m.material.color ? `#${m.material.color.getHexString()}` : '?');

/**
 * Pose `name` at each time and list parts passing through each other: pairs of solids, at least
 * one of them moving, with points of one inside the other. Touching does not count.
 */
function check(name, times, { min = 2, eps = 0.004 } = {}) {
  const st = stageOf(name);
  const report = {};
  for (const t of times) {
    setMoment(name, t, 4 / 3);
    const sets = st.solids.map((s) => ({ ...s, list: meshesOf(s.obj) }));
    const found = [];
    for (let i = 0; i < sets.length; i++) {
      for (let j = i + 1; j < sets.length; j++) {
        const A = sets[i];
        const B = sets[j];
        if (!A.mover && !B.mover) continue;
        for (const a of A.list) {
          for (const b of B.list) {
            tmp.copy(a.box).expandByScalar(-eps);
            if (tmp.isEmpty() || !tmp.intersectsBox(b.box)) continue;
            const n = inside(a, b) + inside(b, a);
            if (n >= min) found.push(`${A.name}${hex(a.m)} x ${B.name}${hex(b.m)}: ${n}`);
          }
        }
      }
    }
    report[t] = found.length ? found : 'clear';
  }
  draw();
  return report;
}

window.story = { show, snap, check, scenes: Object.keys(SCENES), camera, renderer, stageOf };

const q = new URLSearchParams(location.search);
const first = SCENES[q.get('scene')] ? q.get('scene') : 'cast';
show(first, q.has('t') ? Number(q.get('t')) : null);
requestAnimationFrame(frame);
addEventListener('resize', draw);
