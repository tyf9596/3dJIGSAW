// Dev-only Level Editor scene. It is the Gameplay scene (same layer, same buildLevel) showing the
// solved layout unscrambled with win and lose disarmed, plus click-to-place tools on the 3D board.
import { GameplayScene } from '../scenes/GameplayScene.js';
import { identity, scramble, tileKeys, duplicateGroups, resizeTiles } from '../logic/jigsaw.js';
import { blankTile, bakeTiles, GRID_MIN, GRID_MAX, GROUND_KINDS, PROP_KINDS } from '../levels.js';

const PICK_PX = 24;
const r2 = (v) => Math.round(v * 100) / 100;
const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));

export class LevelEditorScene extends GameplayScene {
  /**
   * @param {HTMLElement} root
   * @param {{ envelope: import('../levels.js').LevelEnvelope, config: object, onChange?: (kind: string) => void }} options
   */
  constructor(root, { envelope, config, onChange }) {
    // The base constructor builds the level before the fields below exist; the overrides
    // it calls on the way (armed, initialOrder, startBoard, applyConfig) cope with that.
    super(root, { levels: [envelope], config, levelIndex: 0, dev: false });
    this.tool = 'select';
    this.selection = null;
    this.preview = false;
    this.onChange = onChange || (() => {});
    this.hud.showReshuffle(false);
  }

  get envelope() {
    return this.levels[0];
  }

  get tiles() {
    return this.envelope.payload.tiles;
  }

  // ---------------------------------------------------------------- Gameplay overrides

  armed() {
    return false;
  }

  /** Editing wants to see every side of the board: free orbit that stays where it is put. */
  applyConfig() {
    super.applyConfig();
    this.layer.config = { ...this.config, orbitRange: 180, cameraSpringBack: false };
  }

  initialOrder() {
    const p = this.payload;
    return this.preview ? scramble(this.keys, p.shuffleSwaps, p.seed, p.fixed || []) : identity(p.tiles.length);
  }

  /** No opening preview in the editor: straight to the layout. */
  beginLevel(order) {
    this.startBoard(order, { intro: true });
  }

  startBoard(order, options) {
    super.startBoard(order, options);
    if (!this.preview) this.layer.unlockAll();
    this.paintSelection();
  }

  pointerDown(press) {
    press.mode = 'orbit';
    if (this.preview) return;
    if (this.tool === 'select') {
      const near = this.nearestProp(press.x, press.y);
      if (near) {
        press.mode = 'prop';
        press.target = near;
        this.select({ tileId: near.tileId, propIndex: near.propIndex });
        return;
      }
    }
    // Orbit by drag only when the press misses the board.
    if (this.layer.pickTile(press.x, press.y) || this.layer.groundHit(press.x, press.y)) press.mode = 'board';
  }

  dragStart(press) {
    if (press.mode === 'orbit') this.layer.orbitStart();
  }

  dragMove(press, x, y) {
    if (press.mode === 'orbit') {
      this.layer.orbitMove(x - press.x);
      return;
    }
    if (press.mode !== 'prop') return;
    const { tileId, propIndex } = press.target;
    const hit = this.layer.groundHit(x, y, tileId);
    const tile = this.tiles[tileId];
    const prop = tile && tile.props[propIndex];
    if (!hit || !prop) return;
    prop.x = r2(hit.x);
    prop.z = r2(hit.z);
    this.layer.moveProp(tileId, propIndex, prop, tile.ground);
    press.moved = true;
    this.onChange('drag');
  }

  dragEnd(press) {
    if (press.mode === 'orbit') this.layer.orbitEnd();
    else if (press.moved) this.changed();
  }

  async tap(x, y) {
    if (this.preview) return;
    const tool = this.tool;
    if (tool === 'select' || tool === 'erase') {
      const near = this.nearestProp(x, y);
      if (near && tool === 'erase') {
        this.removeProp(near.tileId, near.propIndex);
      } else if (near) {
        this.select({ tileId: near.tileId, propIndex: near.propIndex });
      } else {
        const hit = this.layer.pickTile(x, y);
        this.select(hit ? { tileId: hit.tileId, propIndex: null } : null);
      }
      return;
    }
    const [family, kind] = tool.split(':');
    if (family === 'ground' && GROUND_KINDS.includes(kind)) {
      const hit = this.layer.pickTile(x, y);
      if (!hit) return;
      const tile = this.tiles[hit.tileId];
      tile.ground = kind;
      this.redraw(hit.tileId);
      this.selection = { tileId: hit.tileId, propIndex: null };
      this.paintSelection();
      this.changed();
    } else if (family === 'prop' && PROP_KINDS.includes(kind)) {
      const hit = this.layer.groundHit(x, y);
      if (!hit) return;
      const tile = this.tiles[hit.pos];
      // New props go before the tile's cut of the scene, which bakeTiles() appends after them.
      tile.props.push({ kind, x: r2(hit.x), z: r2(hit.z), rotation: 0 });
      this.redraw(hit.pos);
      this.selection = { tileId: hit.pos, propIndex: tile.props.length - 1 };
      this.paintSelection();
      this.changed();
    }
  }

  // ---------------------------------------------------------------- editing

  /** Call after the level data changed: refreshes content keys and tells the panel. */
  changed(kind = 'edit') {
    this.baked = bakeTiles(this.envelope.payload);
    this.keys = tileKeys(this.baked);
    this.onChange(kind);
  }

  /** Rebuilds one tile on the board from the level data (its own props plus its cut of the scene). */
  redraw(tileId) {
    this.baked = bakeTiles(this.envelope.payload);
    this.layer.rebuildTile(tileId, this.baked[tileId]);
  }

  loadEnvelope(envelope) {
    this.levels = [envelope];
    this.selection = null;
    this.preview = false;
    this.buildLevel();
    this.changed('load');
  }

  setTool(tool) {
    this.tool = tool;
    this.onChange('tool');
  }

  /** Shows the scrambled board for the current seed; editing is off while it is on. */
  setPreview(on) {
    this.preview = !!on;
    this.selection = null;
    this.baked = bakeTiles(this.envelope.payload);
    this.keys = tileKeys(this.baked);
    this.startBoard(this.initialOrder(), { animate: true });
    this.onChange('preview');
  }

  setSettings(patch) {
    const env = this.envelope;
    const p = env.payload;
    if (patch.name != null) env.name = String(patch.name);
    if (patch.order != null) env.order = clampInt(patch.order, 1, 9999);
    if (patch.prompt != null) p.prompt = String(patch.prompt);
    if (patch.shuffleSwaps != null) p.shuffleSwaps = clampInt(patch.shuffleSwaps, 0, 999);
    if (patch.seed != null) p.seed = clampInt(patch.seed, 0, 0x7fffffff);
    if (patch.maxMoves != null) p.maxMoves = clampInt(patch.maxMoves, 0, 999);
    const cols = patch.cols != null ? clampInt(patch.cols, GRID_MIN, GRID_MAX) : p.cols;
    const rows = patch.rows != null ? clampInt(patch.rows, GRID_MIN, GRID_MAX) : p.rows;
    if (cols !== p.cols || rows !== p.rows) {
      p.tiles = resizeTiles(p.tiles, p.cols, p.rows, cols, rows, blankTile);
      p.cols = cols;
      p.rows = rows;
      this.selection = null;
      this.buildLevel();
    } else {
      this.hud.setLevel(env.name, p.prompt);
      this.maxMoves = p.maxMoves;
      this.refreshHud();
      this.layout();
      if (this.preview && (patch.seed != null || patch.shuffleSwaps != null)) {
        this.startBoard(this.initialOrder(), { animate: true });
      }
    }
    this.changed('settings');
  }

  nearestProp(x, y) {
    let best = null;
    let bestDistance = PICK_PX;
    for (const anchor of this.layer.propAnchors()) {
      // Only a tile's own props can be picked; its cut of the scene comes after them and is not editable here.
      const own = this.tiles[anchor.tileId];
      if (!own || anchor.propIndex >= own.props.length) continue;
      const d = Math.hypot(anchor.x - x, anchor.y - y);
      if (d < bestDistance) {
        bestDistance = d;
        best = anchor;
      }
    }
    return best;
  }

  select(selection) {
    this.selection = selection;
    this.paintSelection();
    this.onChange('select');
  }

  paintSelection() {
    if (!this.layer) return;
    const s = this.preview ? null : this.selection;
    if (!this.preview) this.layer.highlightTile(s ? s.tileId : null);
    this.layer.setMarker(s && s.propIndex != null ? s.tileId : null, s ? s.propIndex : null);
  }

  selectedProp() {
    const s = this.selection;
    if (!s || s.propIndex == null) return null;
    const tile = this.tiles[s.tileId];
    return (tile && tile.props[s.propIndex]) || null;
  }

  updateSelectedProp(patch) {
    const prop = this.selectedProp();
    if (!prop) return;
    Object.assign(prop, patch);
    if (prop.scale === 1) delete prop.scale;
    const { tileId, propIndex } = this.selection;
    const tile = this.tiles[tileId];
    if (patch.kind) this.redraw(tileId);
    else this.layer.moveProp(tileId, propIndex, prop, tile.ground);
    this.changed();
  }

  /** A copy offset by 0.1, selected. */
  duplicateSelected() {
    const prop = this.selectedProp();
    if (!prop) return;
    const { tileId } = this.selection;
    const tile = this.tiles[tileId];
    tile.props.push({ ...prop, x: r2(Math.min(1, prop.x + 0.1)), z: r2(Math.min(1, prop.z + 0.1)) });
    this.redraw(tileId);
    this.selection = { tileId, propIndex: tile.props.length - 1 };
    this.paintSelection();
    this.changed();
  }

  deleteSelected() {
    const s = this.selection;
    if (s && s.propIndex != null) this.removeProp(s.tileId, s.propIndex);
  }

  removeProp(tileId, propIndex) {
    const tile = this.tiles[tileId];
    if (!tile || !tile.props[propIndex]) return;
    tile.props.splice(propIndex, 1);
    this.redraw(tileId);
    this.selection = { tileId, propIndex: null };
    this.paintSelection();
    this.changed();
  }

  /** Content-equal tiles and out-of-range values. Warnings never block Save. */
  warnings() {
    const p = this.envelope.payload;
    const out = [];
    for (const group of duplicateGroups(bakeTiles(p))) {
      if (group.length === 2) out.push(`Tiles ${group[0]} and ${group[1]} are identical`);
      else if (group.length <= 6) out.push(`Tiles ${group.slice(0, -1).join(', ')} and ${group[group.length - 1]} are identical`);
      else out.push(`${group.length} tiles are identical (${group.slice(0, 4).join(', ')} … ${group[group.length - 1]})`);
    }
    if (p.tiles.length !== p.cols * p.rows) out.push(`tiles has ${p.tiles.length} entries, ${p.cols}×${p.rows} needs ${p.cols * p.rows}`);
    if (p.shuffleSwaps < 1) out.push('shuffleSwaps is 0: the board still gets one swap so it does not start solved');
    p.tiles.forEach((tile, i) => {
      tile.props.forEach((prop) => {
        const scale = prop.scale == null ? 1 : prop.scale;
        if (prop.x < 0 || prop.x > 1 || prop.z < 0 || prop.z > 1) out.push(`Tile ${i}: ${prop.kind} is outside the tile`);
        if (scale < 0.5 || scale > 1.5) out.push(`Tile ${i}: ${prop.kind} scale ${scale} is outside 0.5–1.5`);
        if (prop.rotation < 0 || prop.rotation > 359) out.push(`Tile ${i}: ${prop.kind} rotation ${prop.rotation} is outside 0–359`);
      });
    });
    return out;
  }

  /** The level as it is saved: the solved layout plus settings. */
  serialise() {
    const env = this.envelope;
    return JSON.stringify({ order: env.order, name: env.name, payload: env.payload }, null, 2);
  }
}
