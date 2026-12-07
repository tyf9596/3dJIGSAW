// Dev-only drawer for the game page: the cross-level Controls and buttons for the cheats.
import { CONTROLS, applyControl, writeOverrides } from '../config.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/**
 * Builds the Controls form. onChange(nextConfig) fires after every edit.
 * Shared by the game's dev drawer and the Level Editor panel.
 */
export function buildControls(host, getConfig, defaults, onChange) {
  host.textContent = '';
  const inputs = new Map();
  for (const c of CONTROLS) {
    const row = el('label', 'ctl');
    row.append(el('span', 'ctl-label', c.label));
    let input;
    const value = getConfig()[c.key];
    if (c.type === 'select') {
      input = el('select');
      for (const o of c.options) {
        const opt = el('option', null, o);
        opt.value = o;
        input.append(opt);
      }
      input.value = value;
    } else if (c.type === 'boolean') {
      input = el('input');
      input.type = 'checkbox';
      input.checked = !!value;
    } else if (c.type === 'number') {
      input = el('input');
      input.type = 'range';
      input.min = c.min;
      input.max = c.max;
      input.step = c.step;
      input.value = value;
    } else if (c.type === 'color') {
      input = el('input');
      input.type = 'color';
      input.value = value;
    } else {
      input = el('input');
      input.type = 'text';
      input.value = value;
      input.placeholder = c.hint || '';
    }
    const out = el('span', 'ctl-value', c.type === 'number' ? String(value) : '');
    const commit = () => {
      const raw = c.type === 'boolean' ? input.checked : c.type === 'number' ? Number(input.value) : input.value;
      if (c.type === 'number') out.textContent = String(raw);
      onChange(applyControl(getConfig(), defaults, c.key, raw));
    };
    input.addEventListener(c.type === 'string' ? 'change' : 'input', commit);
    if (c.hint) row.title = c.hint;
    row.append(input, out);
    host.append(row);
    inputs.set(c.key, { input, out, c });
  }
  const reset = el('button', 'mini', 'Reset to defaults');
  reset.type = 'button';
  reset.addEventListener('click', () => {
    writeOverrides({});
    for (const { input, out, c } of inputs.values()) {
      const v = defaults[c.key];
      if (c.type === 'boolean') input.checked = !!v;
      else input.value = v;
      if (c.type === 'number') out.textContent = String(v);
    }
    onChange({ ...defaults });
  });
  host.append(reset);
}

const CHEATS = [
  ['goToLevel', 'level', 1],
  ['scrambleWithSeed', 'seed', 7],
  ['oneSwapFromWin'],
  ['solved'],
  ['selectTile', 'index', 0],
  ['lastMove'],
  ['outOfMoves'],
  ['orbitTo', 'yaw', 30],
  // the cube's own (the drawer only lists the cheats the running scene registered)
  ['lookAt', 'face', 0],
  ['lastFace', 'face', 1],
  ['unfold'],
];

export function mountDevDrawer(scene, defaults) {
  const drawer = el('div', 'dev-drawer');
  const toggle = el('button', 'dev-toggle', 'DEV');
  toggle.type = 'button';
  toggle.addEventListener('click', () => drawer.classList.toggle('open'));

  const body = el('div', 'dev-body');
  body.append(el('h3', null, 'Controls'));
  const controls = el('div', 'ctl-list');
  body.append(controls);
  buildControls(controls, () => scene.config, defaults, (next) => scene.setConfig(next));

  body.append(el('h3', null, 'Cheats'));
  for (const [name, arg, initial] of CHEATS) {
    if (!window.cheats || typeof window.cheats[name] !== 'function') continue;
    const row = el('div', 'cheat');
    const btn = el('button', 'mini', name);
    btn.type = 'button';
    let input = null;
    if (arg) {
      input = el('input');
      input.type = 'number';
      input.value = initial;
      input.title = arg;
    }
    btn.addEventListener('click', () => {
      try {
        window.cheats[name](arg ? { [arg]: Number(input.value) } : {});
      } catch (error) {
        console.warn(`[cheat] ${name}: ${error.message}`);
      }
    });
    row.append(btn);
    if (input) row.append(input);
    body.append(row);
  }
  const link = el('a', 'mini', 'Open the Level Editor');
  link.href = 'editor.html';
  body.append(link);

  drawer.append(toggle, body);
  document.body.append(drawer);
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'tools.css';
  document.head.append(css);
}
