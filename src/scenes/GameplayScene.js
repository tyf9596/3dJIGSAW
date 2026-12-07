// The one gameplay scene: rules, HUD, input. Rendering of the board is the three.js layer's job.
import { JigsawLayer } from '../three/JigsawLayer.js';
import { Hud } from '../ui/hud.js';
import { Fx } from '../ui/fx.js';
import {
  tileKeys, identity, scramble, swapped, isHome, isSolved, homeCount, isOutOfMoves, oneSwapFromSolved,
} from '../logic/jigsaw.js';
import { bakeTiles } from '../levels.js';

const DRAG_PX = 8;

export function randomSeed() {
  return Math.floor(Math.random() * 0x7fffffff);
}

export class GameplayScene {
  /**
   * @param {HTMLElement} root   The stage element; the scene fills it.
   * @param {{ levels: import('../levels.js').LevelEnvelope[], config: object, levelIndex?: number, dev?: boolean, cities?: object }} options
   */
  constructor(root, { levels, config, levelIndex = 0, dev = false, cities = null }) {
    this.root = root;
    this.levels = levels;
    this.cities = cities || {}; // by city id: what lies between its levels (levels.js loadCities)
    this.config = config;
    this.levelIndex = Math.min(Math.max(0, levelIndex), levels.length - 1);
    this.dev = dev;
    this.run = 0;
    this.state = 'playing';
    this.busy = false;
    this.selected = null;

    root.classList.add('stage');
    this.bg = document.createElement('div');
    root.append(this.bg);
    this.layer = this.createLayer(root, config);
    this.fx = new Fx(root);
    this.hud = new Hud(root, { onReshuffle: () => this.reshuffle() });
    this.layer.onFrame = (dt) => this.fx.update(dt);

    this.resizeObserver = new ResizeObserver(() => this.layout());
    this.resizeObserver.observe(root);
    this.onWindowResize = () => {
      this.layout();
      this.layer.resize();
    };
    window.addEventListener('resize', this.onWindowResize);
    this.bindInput();
    this.applyConfig();
    this.buildLevel();
  }

  get level() {
    return this.levels[this.levelIndex];
  }

  /** The 3D layer this scene plays on; the cube scene supplies its own. */
  createLayer(root, config) {
    return new JigsawLayer(root, config);
  }

  // ---------------------------------------------------------------- setup

  applyConfig() {
    this.bg.className = `bg ${this.config.background}`;
    document.body.dataset.bg = this.config.background;
    this.layer.config = this.config;
  }

  /** A changed control restarts the scene with the new values. */
  setConfig(config) {
    this.config = config;
    this.applyConfig();
    this.buildLevel();
  }

  layout() {
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    if (!w || !h) return;
    this.root.style.setProperty('--s', String(Math.min(w / 1080, h / 1500)));
    // Landscape: Reshuffle moves to a corner so the board can use the full height.
    this.wide = w / h > 1.2;
    this.root.classList.toggle('wide', this.wide);
    this.layer.setInsets(this.currentInsets());
  }

  currentInsets() {
    return this.hud.winShown ? this.hud.winInsets(this.wide) : this.hud.insets(this.wide);
  }

  /** A fresh board of the current level. `seed` overrides the level's own. */
  buildLevel({ seed } = {}) {
    const { payload, name } = this.level;
    this.run += 1;
    this.payload = payload;
    // What is drawn and compared: each tile's own props plus its cut of the level's scene.
    this.baked = bakeTiles(payload);
    this.keys = tileKeys(this.baked);
    this.fixed = payload.fixed || [];
    this.maxMoves = payload.maxMoves;
    this.fx.clear();
    this.hud.hideOverlays();
    this.hud.setLevel(name, payload.prompt);
    this.hud.setLevels(this.levels.map((level) => ({ name: level.name })), this.levelIndex, (i) => this.goToLevel(i));
    this.layout();
    this.layer.setLevel(payload, identity(payload.tiles.length), this.baked);
    this.beginLevel(this.initialOrder(seed));
    if (this.dev) this.registerCheats();
  }

  /**
   * Opens a level on the finished picture, holds it for a moment so the player sees what they
   * are building, then scatters the free tiles to `order`. Input waits until they have landed.
   */
  async beginLevel(order) {
    const run = this.run;
    const n = order.length;
    this.order = identity(n);
    this.moves = 0;
    this.selected = null;
    this.state = 'playing';
    this.busy = true;
    this.locked = this.order.map(() => true);
    this.layer.unlockAll();
    this.layer.resetCamera();
    this.layer.setOrder(this.order);
    for (let pos = 0; pos < n; pos++) this.layer.lock(pos, false);
    this.refreshHud(order);
    await this.layer.intro();
    await this.layer.delay(1.1);
    if (run !== this.run) return;
    this.startBoard(order, { animate: true });
  }

  /** The level's fixed tiles stay home; every other tile starts somewhere else. */
  initialOrder(seed) {
    return scramble(this.keys, this.payload.shuffleSwaps, seed == null ? this.payload.seed : seed, this.fixed);
  }

  /** Puts an order on the board with moves at 0, nothing selected, home tiles locked. */
  startBoard(order, { intro = false, animate = false } = {}) {
    this.order = order.slice();
    this.moves = 0;
    this.selected = null;
    this.busy = false;
    this.state = 'playing';
    this.hud.hideOverlays();
    this.layout();
    this.layer.unlockAll();
    this.layer.resetCamera();
    this.layer.partyTarget = 0;
    this.layer.setOrder(this.order, { animate });
    this.locked = this.order.map((_, pos) => isHome(this.order, this.keys, pos));
    this.locked.forEach((home, pos) => home && this.layer.lock(pos, false));
    this.refreshHud();
    if (intro) this.layer.intro();
    if (this.armed() && isSolved(this.order, this.keys)) this.win();
  }

  /** The editor subclass disarms win and lose. */
  armed() {
    return true;
  }

  /** Progress and moves. `order` is the board to count (the one about to be dealt, during the opening). */
  refreshHud(order = this.order) {
    this.hud.setProgress(homeCount(order, this.keys), order.length);
    this.hud.setMoves(this.moves, this.maxMoves);
  }

  // ---------------------------------------------------------------- input

  bindInput() {
    const el = this.root;
    let press = null;
    el.addEventListener('pointerdown', (e) => {
      if (press || e.button > 0 || e.target.closest('button, .overlay, input, select, textarea')) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false, mode: null };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events have no capturable pointer */
      }
      this.pointerDown(press);
    });
    el.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id) return;
      const dx = e.clientX - press.x;
      const dy = e.clientY - press.y;
      if (!press.dragging && Math.hypot(dx, dy) > DRAG_PX) {
        press.dragging = true;
        this.dragStart(press);
      }
      if (press.dragging) this.dragMove(press, e.clientX, e.clientY);
    });
    const end = (e) => {
      if (!press || e.pointerId !== press.id) return;
      const p = press;
      press = null;
      if (p.dragging) this.dragEnd(p);
      else if (e.type === 'pointerup') this.tap(e.clientX, e.clientY);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  pointerDown() {}

  dragStart() {
    this.layer.orbitStart();
  }

  dragMove(press, x, y) {
    this.layer.orbitMove(x - press.x, y - press.y);
  }

  dragEnd() {
    this.layer.orbitEnd();
  }

  /** A press released under the drag threshold: pick a tile. */
  async tap(x, y) {
    if (this.busy || this.state !== 'playing') return;
    const hit = this.layer.pickTile(x, y);
    if (!hit) {
      this.setSelected(null);
      return;
    }
    const pos = hit.pos;
    if (this.locked[pos]) {
      this.layer.shake(pos);
      return;
    }
    if (this.selected === null) {
      this.setSelected(pos);
      return;
    }
    if (this.selected === pos) {
      this.setSelected(null);
      return;
    }
    await this.swap(this.selected, pos);
  }

  setSelected(pos) {
    this.selected = pos;
    this.layer.select(pos);
  }

  async swap(a, b) {
    const run = this.run;
    this.busy = true;
    this.selected = null;
    await this.layer.swap(a, b);
    if (run !== this.run) return;
    this.order = swapped(this.order, a, b);
    this.moves += 1;
    for (const pos of [a, b]) {
      if (isHome(this.order, this.keys, pos)) {
        this.locked[pos] = true;
        this.layer.lock(pos, true);
        const p = this.layer.projectTile(pos);
        this.fx.sparkle(p.x, p.y);
      }
    }
    this.refreshHud();
    await this.afterSwap([a, b]);
    if (run !== this.run) return;
    this.busy = false;
    if (!this.armed()) return;
    if (isSolved(this.order, this.keys)) this.win();
    else if (isOutOfMoves(this.moves, this.maxMoves)) this.lose();
  }

  /** Runs after a swap has landed and locked, before win or lose is decided. Input stays blocked meanwhile. */
  async afterSwap() {}

  // ---------------------------------------------------------------- outcomes

  /** Fresh random seed, everything unlocked, moves 0, camera back to default. */
  reshuffle() {
    if (this.busy || this.state !== 'playing') return;
    this.startBoard(this.initialOrder(randomSeed()), { animate: true });
  }

  async win() {
    const run = this.run;
    this.state = 'won';
    this.busy = false;
    this.setSelected(null);
    this.hud.quiet(true);
    this.fx.confetti(2.6);
    await this.layer.celebrate(1.9);
    if (run !== this.run) return;
    this.hud.showWin({
      title: this.config.winTitle || 'AMAZING!',
      sub: `Solved in ${this.moves} ${this.moves === 1 ? 'move' : 'moves'}`,
      onNext: () => this.advance(),
    });
    this.layer.setInsets(this.currentInsets(), 0.45);
  }

  lose() {
    this.state = 'lost';
    this.setSelected(null);
    const restart = () => this.buildLevel();
    this.hud.showLose({
      title: this.config.loseTitle || `Level ${this.levelIndex + 1} Failed`,
      onRetry: restart,
      onClose: restart,
    });
  }

  /** Starts any level, from the list behind the level chip. */
  goToLevel(index) {
    this.levelIndex = Math.min(this.levels.length - 1, Math.max(0, index));
    this.buildLevel();
  }

  /** In-session only: the last level loops to the first. */
  advance() {
    this.levelIndex = (this.levelIndex + 1) % this.levels.length;
    this.buildLevel();
  }

  // ---------------------------------------------------------------- cheats (dev only)

  registerCheats() {
    const need = (v, name) => {
      const n = Number(v);
      if (!Number.isFinite(n)) throw new Error(`cheat needs a number for ${name}`);
      return n;
    };
    window.cheats = {
      goToLevel: ({ level }) => {
        this.levelIndex = Math.min(this.levels.length, Math.max(1, Math.round(need(level, 'level')))) - 1;
        this.buildLevel();
      },
      scrambleWithSeed: ({ seed }) => this.startBoard(this.initialOrder(Math.round(need(seed, 'seed'))), { animate: true }),
      oneSwapFromWin: () => {
        const order = oneSwapFromSolved(this.keys, this.fixed);
        if (order) this.startBoard(order, { animate: true });
      },
      solved: () => this.startBoard(identity(this.keys.length), { animate: true }),
      selectTile: ({ index }) => {
        if (this.state !== 'playing' || this.busy) return;
        const pos = Math.round(need(index, 'index'));
        if (pos >= 0 && pos < this.order.length) this.setSelected(pos);
      },
      lastMove: () => {
        this.maxMoves = this.moves + 1;
        this.refreshHud();
      },
      outOfMoves: () => {
        if (this.state === 'playing') this.lose();
      },
      orbitTo: ({ yaw }) => this.layer.holdAt(need(yaw, 'yaw')),
    };
  }

  dispose() {
    this.run += 1;
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.onWindowResize);
    this.hud.dispose();
    this.fx.dispose();
    this.layer.dispose();
    this.bg.remove();
  }
}
