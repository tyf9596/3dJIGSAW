// Level Editor boot (dev only): the editor scene on the left, the Custom Panel beside it.
import { loadLevels } from '../levels.js';
import { loadConfig } from '../config.js';
import { LevelEditorScene } from './LevelEditorScene.js';
import { EditorPanel } from './panel.js';
import { preloadModels } from '../three/props/models.js';

// The editor works on flat boards; the cube levels are authored as a map in levels/*.scene.json.
const [{ config, defaults }, levels] = await Promise.all([loadConfig(), loadLevels('./levels/', { list: 'archive' }), preloadModels()]);

let panel = null;
const scene = new LevelEditorScene(document.getElementById('stage'), {
  envelope: JSON.parse(JSON.stringify(levels[0])),
  config,
  onChange: (kind) => panel && panel.sync(kind),
});
panel = new EditorPanel(document.getElementById('panel'), { scene, levels, defaults });

window.editor = scene;
