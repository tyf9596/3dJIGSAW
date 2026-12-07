// Landmark models generated with Tripo (assets/models/*.glb). They are loaded once, normalised
// (standing on y = 0, centred, a known size, front to +z) and then cloned wherever a level uses them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { P, G, C } from '../kit.js';

/**
 * height / width: the model's size in tiles (height wins when both are given).
 * turn: degrees to bring the model's front to +z.
 * gain: brightens the baked texture, which is authored darker than this game's palette.
 */
export const MODELS = {
  eiffel: { src: 'assets/models/eiffel.glb', height: 1.5, turn: 0, gain: 1.9 },
  louvre: { src: 'assets/models/louvre.glb', width: 0.84, turn: 270, gain: 2.1 },
  arc: { src: 'assets/models/arc.glb', height: 0.5, turn: 90, gain: 1.6 },
  notreDame: { src: 'assets/models/notredame.glb', height: 0.74, turn: 0, gain: 2.1 },
  haussmann: { src: 'assets/models/haussmann.glb', height: 0.46, turn: 0, gain: 2.1 },
};

const MAX_TEXTURE = 1024;
const templates = new Map();
let pending = null;

function normalise(scene, spec) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const k = spec.height ? spec.height / size.y : spec.width / Math.max(size.x, size.z);
  scene.position.set(-centre.x, -box.min.y, -centre.z);
  const holder = new THREE.Group();
  holder.add(scene);
  holder.scale.setScalar(k);
  holder.rotation.y = THREE.MathUtils.degToRad(spec.turn || 0);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material;
    // The models come with 2048 px textures; at the size they are shown, 1024 is plenty and
    // takes a quarter of the memory.
    const image = old.map && old.map.image;
    if (image && image.width > MAX_TEXTURE) {
      const canvas = document.createElement('canvas');
      canvas.width = MAX_TEXTURE;
      canvas.height = Math.round((MAX_TEXTURE * image.height) / image.width);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      old.map.image = canvas;
      old.map.needsUpdate = true;
    }
    const m = new THREE.MeshLambertMaterial({ map: old.map || null, color: old.color ? old.color.clone() : new THREE.Color('#ffffff') });
    m.color.multiplyScalar(spec.gain || 1);
    // A little of the texture as its own light keeps the shaded sides from going muddy.
    m.emissive.set('#ffffff');
    m.emissiveMap = old.map || null;
    m.emissiveIntensity = old.map ? 0.14 : 0;
    o.material = m;
    o.castShadow = true;
    o.receiveShadow = true;
  });
  const root = new THREE.Group();
  root.add(holder);
  return root;
}

/** Loads every landmark model. Resolves when all have loaded or failed; a failure only warns. */
export function preloadModels() {
  if (!pending) {
    const loader = new GLTFLoader();
    pending = Promise.all(Object.entries(MODELS).map(async ([kind, spec]) => {
      try {
        const gltf = await loader.loadAsync(spec.src);
        templates.set(kind, normalise(gltf.scene, spec));
      } catch (error) {
        console.warn(`[models] ${spec.src} could not be loaded: ${error && error.message ? error.message : error}`);
      }
    }));
  }
  return pending;
}

export function isModel(kind) {
  return Object.prototype.hasOwnProperty.call(MODELS, kind);
}

/** A fresh copy of a landmark (sharing its geometry), or a plain stand-in block if it never loaded. */
export function buildModel(kind) {
  const template = templates.get(kind);
  if (template) return template.clone(true);
  const spec = MODELS[kind];
  const h = spec.height || 0.3;
  const stand = new THREE.Group();
  stand.add(P(G.box(0.3, h, 0.3), C.limeShade, 0, h / 2, 0));
  return stand;
}
