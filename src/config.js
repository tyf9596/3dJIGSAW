// Cross-level, editor-tunable controls. defaults.json holds the shipped values; the Controls
// panel (dev drawer in the game, tab in the Level Editor) edits a copy kept in localStorage.

export const FALLBACK_DEFAULTS = {
  background: 'sunset',
  cameraPitch: 50,
  cameraZoom: 1,
  orbitRange: 45,
  cameraSpringBack: true,
  grassColor: '#62d24a',
  waterColor: '#2fb4ee',
  dirtColor: '#b57a4a',
  winTitle: 'AMAZING!',
  loseTitle: '',
};

export const BACKGROUNDS = ['sunset', 'meadow', 'dusk', 'none', 'chromakey'];

export const CONTROLS = [
  { key: 'background', label: 'Background', type: 'select', options: BACKGROUNDS,
    hint: 'none is see-through, chromakey is flat green' },
  { key: 'cameraPitch', label: 'Camera pitch', type: 'number', min: 25, max: 75, step: 1,
    hint: 'degrees the camera looks down at the board' },
  { key: 'cameraZoom', label: 'Camera zoom', type: 'number', min: 0.6, max: 1.6, step: 0.05,
    hint: 'multiplies the board-fit distance; smaller is closer' },
  { key: 'orbitRange', label: 'Orbit range', type: 'number', min: 0, max: 180, step: 5,
    hint: 'max yaw each side when dragging; 0 disables orbit' },
  { key: 'cameraSpringBack', label: 'Spring back', type: 'boolean',
    hint: 'yaw eases back to centre on release' },
  { key: 'grassColor', label: 'Grass colour', type: 'color' },
  { key: 'waterColor', label: 'Water colour', type: 'color' },
  { key: 'dirtColor', label: 'Dirt colour', type: 'color' },
  { key: 'winTitle', label: 'Win overlay title', type: 'string' },
  { key: 'loseTitle', label: 'Lose overlay title', type: 'string', hint: 'blank → "Level N Failed"' },
];

const STORE_KEY = 'jigsaw3d.controls';

function clean(values, defaults) {
  const out = { ...defaults };
  for (const c of CONTROLS) {
    const v = values ? values[c.key] : undefined;
    if (v === undefined || v === null) continue;
    if (c.type === 'number') {
      const n = Number(v);
      if (Number.isFinite(n)) out[c.key] = Math.min(c.max, Math.max(c.min, n));
    } else if (c.type === 'boolean') {
      out[c.key] = !!v;
    } else if (c.type === 'select') {
      if (c.options.includes(v)) out[c.key] = v;
    } else if (c.type === 'color') {
      if (/^#[0-9a-f]{6}$/i.test(v)) out[c.key] = v;
    } else {
      out[c.key] = String(v);
    }
  }
  return out;
}

export async function loadDefaults() {
  try {
    const res = await fetch('./defaults.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return clean(await res.json(), FALLBACK_DEFAULTS);
  } catch (error) {
    console.warn(`[config] defaults.json could not be loaded (${error.message}); using built-in defaults.`);
    return { ...FALLBACK_DEFAULTS };
  }
}

export function readOverrides() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || 'null') || {};
  } catch {
    return {};
  }
}

export function writeOverrides(overrides) {
  try {
    if (overrides && Object.keys(overrides).length) localStorage.setItem(STORE_KEY, JSON.stringify(overrides));
    else localStorage.removeItem(STORE_KEY);
  } catch {
    /* private window: the controls still work for this page load */
  }
}

/** defaults.json merged with whatever the Controls panel changed. */
export async function loadConfig() {
  const defaults = await loadDefaults();
  return { defaults, config: clean(readOverrides(), defaults) };
}

export function applyControl(config, defaults, key, value) {
  const next = clean({ ...config, [key]: value }, defaults);
  const overrides = {};
  for (const c of CONTROLS) if (next[c.key] !== defaults[c.key]) overrides[c.key] = next[c.key];
  writeOverrides(overrides);
  return next;
}
