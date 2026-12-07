// The Level Editor's Custom Panel: level settings, palette, selected-prop inspector, validation,
// Preview scramble, Save. It reads and writes the level only through the editor scene.
import { GROUND_KINDS, PROP_GROUPS, PROP_KINDS, PROP_LABELS, GRID_MIN, GRID_MAX, blankEnvelope } from '../levels.js';
import { randomSeed } from '../scenes/GameplayScene.js';
import { buildControls } from '../dev/devDrawer.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(label, className, onClick) {
  const b = el('button', className || 'mini', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

const clone = (value) => JSON.parse(JSON.stringify(value));

export class EditorPanel {
  /**
   * @param {HTMLElement} host
   * @param {{ scene: import('./LevelEditorScene.js').LevelEditorScene, levels: object[], defaults: object }} options
   */
  constructor(host, { scene, levels, defaults }) {
    this.host = host;
    this.scene = scene;
    this.levels = levels;
    this.defaults = defaults;
    this.fields = {};
    this.toolButtons = new Map();
    this.inspectorKey = null;
    host.classList.add('panel');
    this.build();
    this.sync('load');
  }

  // ---------------------------------------------------------------- construction

  build() {
    const { host, scene } = this;

    host.append(el('h3', null, 'Level'));
    const picker = el('select');
    this.levels.forEach((level, i) => {
      const o = el('option', null, `${level.order}. ${level.name}`);
      o.value = String(i);
      picker.append(o);
    });
    picker.addEventListener('change', () => this.open(clone(this.levels[Number(picker.value)])));
    this.picker = picker;
    const pickRow = el('div', 'row wide');
    pickRow.append(el('span', null, 'Open'), picker, button('New', 'mini', () => {
      picker.selectedIndex = -1;
      this.open(blankEnvelope(this.levels.length + 1));
    }));
    host.append(pickRow);

    this.textField('name', 'Name', (v) => scene.setSettings({ name: v }));
    this.numberField('order', 'Order', 1, 9999, (v) => scene.setSettings({ order: v }));

    const bar = el('div', 'bar');
    bar.append(
      button('Save', 'mini primary', () => this.save()),
      button('Copy JSON', 'mini', () => this.copy()),
      button('Play', 'mini', () => this.play()),
    );
    host.append(bar);
    this.note = el('p', 'note');
    host.append(this.note);

    host.append(el('h3', null, 'Level settings'));
    this.numberField('cols', 'Columns', GRID_MIN, GRID_MAX, (v) => scene.setSettings({ cols: v }));
    this.numberField('rows', 'Rows', GRID_MIN, GRID_MAX, (v) => scene.setSettings({ rows: v }));
    this.numberField('shuffleSwaps', 'Shuffle swaps', 0, 999, (v) => scene.setSettings({ shuffleSwaps: v }));
    const seedRow = this.numberField('seed', 'Seed', 0, 0x7fffffff, (v) => scene.setSettings({ seed: v }));
    seedRow.classList.add('wide');
    seedRow.append(button('Reshuffle', 'mini', () => scene.setSettings({ seed: randomSeed() })));
    this.numberField('maxMoves', 'Max moves', 0, 999, (v) => scene.setSettings({ maxMoves: v })).title = '0 = unlimited';
    this.textField('prompt', 'Clue', (v) => scene.setSettings({ prompt: v }));

    const preview = el('label', 'toggle');
    this.previewBox = el('input');
    this.previewBox.type = 'checkbox';
    this.previewBox.addEventListener('change', () => scene.setPreview(this.previewBox.checked));
    preview.append(this.previewBox, el('span', null, 'Preview scramble'));
    host.append(preview);

    host.append(el('h3', null, 'Palette'));
    const basics = el('div', 'palette');
    basics.append(this.tool('select', 'Select / move'), this.tool('erase', 'Erase'));
    host.append(basics);
    host.append(el('div', 'group-label', 'Ground'));
    const grounds = el('div', 'palette');
    for (const kind of GROUND_KINDS) grounds.append(this.tool(`ground:${kind}`, kind, kind));
    host.append(grounds);
    for (const [name, kinds] of Object.entries(PROP_GROUPS)) {
      host.append(el('div', 'group-label', name));
      const grid = el('div', 'palette');
      for (const kind of kinds) grid.append(this.tool(`prop:${kind}`, PROP_LABELS[kind] || kind));
      host.append(grid);
    }

    host.append(el('h3', null, 'Selected'));
    this.inspector = el('div', 'inspector');
    host.append(this.inspector);

    host.append(el('h3', null, 'Validation'));
    this.warningList = el('ul', 'warnings');
    host.append(this.warningList);

    const details = el('details');
    const summary = el('summary', null, 'Game controls (all levels)');
    summary.style.cssText = 'margin-top:16px;font-weight:700;cursor:pointer';
    const controls = el('div', 'ctl-list');
    controls.style.marginTop = '8px';
    details.append(summary, controls);
    host.append(details);
    buildControls(controls, () => scene.config, this.defaults, (next) => scene.setConfig(next));
  }

  row(label, input, className = 'row') {
    const row = el('label', className);
    row.append(el('span', null, label), input);
    this.host.append(row);
    return row;
  }

  textField(key, label, commit) {
    const input = el('input');
    input.type = 'text';
    input.addEventListener('input', () => commit(input.value));
    this.fields[key] = input;
    return this.row(label, input);
  }

  numberField(key, label, min, max, commit) {
    const input = el('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    input.addEventListener('change', () => {
      const v = Math.min(max, Math.max(min, Math.round(Number(input.value) || 0)));
      input.value = String(v);
      commit(v);
    });
    this.fields[key] = input;
    return this.row(label, input);
  }

  tool(id, label, groundKind) {
    const b = el('button', 'tool');
    b.type = 'button';
    if (groundKind) {
      const swatch = el('span', 'swatch');
      swatch.dataset.ground = groundKind;
      b.append(swatch);
    }
    b.append(el('span', null, label));
    b.addEventListener('click', () => this.scene.setTool(id));
    this.toolButtons.set(id, b);
    return b;
  }

  // ---------------------------------------------------------------- actions

  open(envelope) {
    this.previewBox.checked = false;
    this.note.textContent = '';
    this.scene.loadEnvelope(envelope);
  }

  save() {
    const env = this.scene.envelope;
    const blob = new Blob([this.scene.serialise() + '\n'], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${env.id}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    this.note.textContent = `Saved ${env.id}.json. Put it in levels/ and list it in levels/index.json to play it.`;
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(this.scene.serialise());
      this.note.textContent = 'Level JSON copied.';
    } catch {
      this.note.textContent = 'Copy was blocked by the browser; use Save instead.';
    }
  }

  /** Hands the level to the game page as a draft and opens it. */
  play() {
    const env = this.scene.envelope;
    try {
      localStorage.setItem('jigsaw3d.draft', JSON.stringify({ id: env.id, name: env.name, payload: env.payload }));
      window.open('index.html?draft&dev', '_blank');
    } catch {
      this.note.textContent = 'This browser blocked local storage, so the draft cannot be handed to the game.';
    }
  }

  // ---------------------------------------------------------------- refresh

  /** Called by the scene whenever something changed. */
  sync(kind) {
    const { scene } = this;
    const env = scene.envelope;
    const p = env.payload;
    const values = {
      name: env.name, order: env.order, cols: p.cols, rows: p.rows, shuffleSwaps: p.shuffleSwaps,
      seed: p.seed, maxMoves: p.maxMoves, prompt: p.prompt,
    };
    for (const [key, input] of Object.entries(this.fields)) {
      if (document.activeElement !== input) input.value = String(values[key]);
    }
    this.previewBox.checked = scene.preview;
    for (const [id, b] of this.toolButtons) {
      b.classList.toggle('active', id === scene.tool);
      b.disabled = scene.preview;
      const swatch = b.querySelector('.swatch');
      if (swatch) {
        const g = swatch.dataset.ground;
        swatch.style.background = g === 'grass' ? scene.config.grassColor : g === 'water' ? scene.config.waterColor
          : g === 'dirt' ? scene.config.dirtColor : '#cdc8d8';
      }
    }
    this.syncInspector();
    if (kind !== 'drag') this.syncWarnings();
  }

  syncInspector() {
    const { scene } = this;
    const s = scene.preview ? null : scene.selection;
    const prop = s ? scene.selectedProp() : null;
    const key = !s ? 'none' : prop ? `prop:${s.tileId}:${s.propIndex}` : `tile:${s.tileId}`;
    if (key !== this.inspectorKey) {
      this.inspectorKey = key;
      this.inspector.textContent = '';
      this.propInputs = null;
      if (!s) {
        this.inspector.append(el('div', 'empty', scene.preview
          ? 'Preview scramble is on. Turn it off to edit.'
          : 'Nothing selected. Pick a tool, then tap the board.'));
      } else if (!prop) {
        this.tileInfo = el('div', 'empty');
        this.inspector.append(this.tileInfo);
      } else {
        this.buildPropInspector();
      }
    }
    if (s && !prop && this.tileInfo) {
      const tile = scene.tiles[s.tileId];
      const cols = scene.envelope.payload.cols;
      const count = tile.props.length;
      this.tileInfo.textContent = `Tile ${s.tileId} (row ${Math.floor(s.tileId / cols)}, col ${s.tileId % cols}) · ground: ${tile.ground} · ${count} ${count === 1 ? 'prop' : 'props'}`;
    }
    if (prop && this.propInputs) {
      const view = { kind: prop.kind, x: prop.x, z: prop.z, rotation: prop.rotation || 0, scale: prop.scale == null ? 1 : prop.scale };
      for (const [name, { input, out }] of Object.entries(this.propInputs)) {
        if (document.activeElement !== input) input.value = String(view[name]);
        if (out) out.textContent = name === 'rotation' ? `${view[name]}°` : Number(view[name]).toFixed(2);
      }
    }
  }

  buildPropInspector() {
    const { scene } = this;
    this.propInputs = {};
    const kind = el('select');
    for (const k of PROP_KINDS) {
      const o = el('option', null, PROP_LABELS[k] || k);
      o.value = k;
      kind.append(o);
    }
    kind.addEventListener('change', () => {
      this.inspectorKey = null;
      scene.updateSelectedProp({ kind: kind.value });
    });
    const kindRow = el('label', 'row');
    kindRow.append(el('span', null, 'Kind'), kind);
    this.inspector.append(kindRow);
    this.propInputs.kind = { input: kind };

    const slider = (name, label, min, max, step) => {
      const input = el('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      const out = el('output');
      input.addEventListener('input', () => scene.updateSelectedProp({ [name]: Number(input.value) }));
      const row = el('label', 'row slider');
      row.append(el('span', null, label), input, out);
      this.inspector.append(row);
      this.propInputs[name] = { input, out };
    };
    slider('x', 'x (west → east)', 0, 1, 0.01);
    slider('z', 'z (back → front)', 0, 1, 0.01);
    slider('rotation', 'Rotation', 0, 345, 15);
    slider('scale', 'Scale', 0.5, 1.5, 0.05);

    const bar = el('div', 'bar');
    bar.append(
      button('Duplicate', 'mini', () => scene.duplicateSelected()),
      button('Delete', 'mini danger', () => scene.deleteSelected()),
    );
    this.inspector.append(bar);
  }

  syncWarnings() {
    const warnings = this.scene.warnings();
    this.warningList.textContent = '';
    if (!warnings.length) {
      this.warningList.append(el('li', 'ok', 'No warnings: every tile is distinct.'));
      return;
    }
    for (const w of warnings.slice(0, 12)) this.warningList.append(el('li', null, w));
    if (warnings.length > 12) this.warningList.append(el('li', null, `… and ${warnings.length - 12} more`));
  }
}
