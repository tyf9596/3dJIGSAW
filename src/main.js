// Gameplay-only boot: load the levels and the controls, then start the scene they need.
//   ?dev        cheats on window.cheats plus the Controls drawer
//   ?level=N    start on level N (or #level-N)
//   ?board      play the earlier flat boards (kept in the "archive" list of levels/index.json)
//   ?draft      play the flat level last sent over from the Level Editor
//   ?craft=0    the plain version of the buildings that have a finer one (see kit.js, crafted)
import { loadLevels, loadCities, sanitizePayload } from './levels.js';
import { loadConfig } from './config.js';

const params = new URLSearchParams(location.search);
const dev = params.has('dev');

const [{ config, defaults }, loaded, cities] = await Promise.all([
  loadConfig(),
  loadLevels('./levels/', { list: params.has('board') ? 'archive' : 'levels' }),
  loadCities('./levels/'),
]);
let levels = loaded;

if (params.has('draft')) {
  try {
    const draft = JSON.parse(localStorage.getItem('jigsaw3d.draft') || 'null');
    if (draft && draft.payload) {
      const { payload, warnings } = sanitizePayload(draft.payload);
      for (const w of warnings) console.warn(`[draft] ${w}`);
      levels = [{ id: draft.id || 'draft', order: 1, name: draft.name || 'Draft', payload }];
    }
  } catch (error) {
    console.warn(`[draft] could not be read: ${error.message}`);
  }
}

// The game is the cube. A flat board (the archive, an editor draft) still plays on the old scene,
// which is also the only one that needs the generated landmark models.
const cubes = levels.filter((level) => level.payload.shape === 'cube');
let Scene;
if (cubes.length) {
  levels = cubes;
  ({ CubeScene: Scene } = await import('./scenes/CubeScene.js'));
} else {
  const { preloadModels } = await import('./three/props/models.js');
  await preloadModels();
  ({ GameplayScene: Scene } = await import('./scenes/GameplayScene.js'));
}

// ?craft=0 builds the plain version of the buildings that have a finer one, to compare the two.
if (params.get('craft') === '0') (await import('./three/kit.js')).setCraft(false);

// A shared link can name the level in its hash too (…#level-3), for hosts that drop the query string.
const hashLevel = /^#level-(\d+)$/.exec(location.hash);
const wanted = Number(params.get('level')) || (hashLevel ? Number(hashLevel[1]) : 1);
const start = Math.min(levels.length, Math.max(1, Math.round(wanted) || 1)) - 1;
// `cities`: the squares and river mouths between the levels of each city, for its flat map.
const scene = new Scene(document.getElementById('stage'), { levels, config, levelIndex: start, dev, cities });

const loading = document.getElementById('loading');
if (loading) {
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 500);
}

if (dev) {
  window.game = scene;
  const { mountDevDrawer } = await import('./dev/devDrawer.js');
  mountDevDrawer(scene, defaults);
  const { mountShots } = await import('./dev/shots.js');
  mountShots(scene);
}
