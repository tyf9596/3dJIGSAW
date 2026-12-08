// The cube game: six faces of four tiles. Same rules as the flat board (tap two tiles to swap,
// a tile that is home locks), plus:
//   - the player turns the cube freely;
//   - faces come into play in waves: the others wait, bare and grey, until the wave before them
//     is finished;
//   - each finished face gets a close-up and a short note about what it shows;
//   - the finished cube unfolds, and the unfolded cube is itself one piece of a larger flat map
//     that the levels complete together.
import { GameplayScene, randomSeed } from './GameplayScene.js';
import { CubeLayer } from '../three/CubeLayer.js';
import { bakeCells } from '../levels.js';
import { tileKeys, identity, isHome, isSolved } from '../logic/jigsaw.js';
import { findChunks, chunkAt, moveChunk } from '../logic/chunks.js';
import { makeLayout, faceSolved, scrambleFaces } from '../logic/cube.js';
import { chaptersOf, resultStrip } from '../ui/chapters.js';
import { comicSeen, loadComic, playComic } from '../ui/comic.js';

export class CubeScene extends GameplayScene {
  createLayer(root, config) {
    root.classList.add('cube');
    return new CubeLayer(root, config);
  }

  /**
   * While a face's note is up the camera keeps clear of it. Asked for here, and not only where the
   * note opens, because anything that lays the stage out again (the window resizing, a phone's
   * address bar sliding away) asks for the insets afresh and would otherwise push the close-up
   * back down behind the note.
   */
  currentInsets() {
    const insets = super.currentInsets();
    return this.hud.cardShown ? { ...insets, bottom: this.hud.cardHeight() } : insets;
  }

  /** `from` is the level just left, when the player comes in through the flat city (Next Level). */
  buildLevel({ from = null } = {}) {
    const { payload, name } = this.level;
    const viaMap = from != null && this.layer.wide > 0.5;
    this.run += 1;
    this.payload = payload;
    // The city this level is a piece of has a flat map of its own, and its own count of pieces.
    const district = this.district;
    this.cityLevels = district.map((i) => this.levels[i]);
    this.cityAt = district.indexOf(this.levelIndex);
    this.layer.setCity(this.cities[this.level.city || ''] || null);
    // Its levels before this one count as finished (a fresh game starts at the first; ?level=N skips ahead).
    if (!this.finished) this.finished = new Set(district.filter((i) => i < this.levelIndex));
    // The solid this level folds into: its panels, faces and tiles (logic/cube.js).
    this.solid = makeLayout(payload.solid);
    const FACES = this.solid.faces;
    this.cells = this.solid.cells;
    // The whole solid is drawn as one map; each tile gets the square of it that is its cell.
    this.baked = bakeCells(payload.scene, this.cells.map((c) => ({ x: c.x, z: c.z, ground: payload.faces[FACES[c.face]].ground })));
    this.keys = tileKeys(this.baked);
    this.fixed = payload.fixed || [];
    this.waves = payload.waves.map((wave) => wave.map((id) => FACES.indexOf(id)));
    // The pictures for the faces' notes, fetched now so that a note opens with its picture in place.
    this.pictures = FACES.map((id) => payload.faces[id].image).filter(Boolean).map((src) => Object.assign(new Image(), { src }));
    this.wave = -1;
    this.maxMoves = 0;
    this.moves = 0;
    this.selected = null;
    this.state = 'playing';
    this.busy = true;
    this.order = identity(this.keys.length);
    this.locked = this.order.map(() => true);
    this.done = FACES.map(() => false);
    this.chunks = [];
    this.chunkSize = new Map();
    this.stray = null;
    if (this.tipUp) this.hideTip();
    if (!this.strayClock) {
      let last = performance.now();
      this.strayClock = setInterval(() => {
        const now = performance.now();
        this.strayTick(Math.min(1, (now - last) / 1000));
        last = now;
      }, 250);
    }
    this.fx.clear();
    this.hud.hideOverlays();
    this.hud.hideCard();
    this.hud.setLevel(name, payload.prompt);
    this.hud.setChapters(chaptersOf(this.levels, this.cities, this.levelIndex, false), this.levelIndex, (i) => this.goToLevel(i));
    if (viaMap) this.layer.setInsets(this.currentInsets(), 0.6);
    else this.layout();
    this.layer.setLevel(payload, this.order, this.baked, this.solid, { flat: viaMap });
    if (!viaMap) this.layer.resetCamera();
    for (let pos = 0; pos < this.order.length; pos++) this.layer.sleep(pos);
    this.refreshHud();
    if (this.dev) this.registerCheats();
    this.open(viaMap ? from : null);
  }

  /** The level's bare cube arrives (folded up out of the flat city, after the first level), then its first wave. */
  async open(from) {
    const run = this.run;
    // The very first time the game is played, the story comes first, as a comic over the stage.
    if (from == null && this.comicDue()) {
      this.comicShown = true;
      await playComic(this.root, await loadComic());
      if (run !== this.run) return;
    }
    if (from == null) await this.layer.intro();
    else await this.layer.enterLevel(this.cityLevels, this.district.indexOf(from), this.cityAt, this.waves[0] || []);
    if (run !== this.run) return;
    await this.nextWave();
    if (run === this.run && this.wave < this.waves.length) this.busy = false;
  }

  /**
   * Whether the opening comic plays now: on the first level, once per device (?comic plays it
   * again; ?level=N or a shared #level-N link starts without it), never twice in one visit.
   */
  comicDue() {
    if (this.comicShown || this.levelIndex !== 0) return false;
    const params = new URLSearchParams(location.search);
    if (params.has('comic')) return true;
    if (params.has('level') || /^#level-/.test(location.hash)) return false;
    return !comicSeen();
  }

  /** The levels of the city this level is a piece of, as places in the list of all levels. */
  get district() {
    const city = this.level.city || '';
    return this.levels.map((level, i) => ((level.city || '') === city ? i : -1)).filter((i) => i >= 0);
  }

  /** The finished levels of this city, as places in the city's own list (what the flat map counts in). */
  get cityFinished() {
    const district = this.district;
    return new Set([...this.finished].map((i) => district.indexOf(i)).filter((i) => i >= 0));
  }

  cityName(level = this.level) {
    const city = this.cities[level.city || ''];
    return (city && city.name) || '';
  }

  /** The faces in play right now. */
  get inPlay() {
    return this.waves[this.wave] || [];
  }

  /**
   * Brings the next group of faces into play: the cube turns to them and their pieces drop onto
   * it already scattered. The order is changed while they are still bare grey plates, which all
   * look alike, so nothing is seen to move before the pieces fall.
   */
  async nextWave() {
    const run = this.run;
    this.wave += 1;
    if (this.wave >= this.waves.length) return;
    const faces = this.inPlay;
    await this.layer.viewFaces(faces, this.wave ? 0.9 : 0.6);
    if (run !== this.run) return;
    const mix = this.payload.mix[this.wave] || 0;
    this.order = scrambleFaces(this.order, this.keys, faces, { seed: this.payload.seed + this.wave * 101, mix, fixed: this.fixed, layout: this.solid });
    this.selected = null;
    this.layer.setOrder(this.order);
    let n = 0;
    for (const face of faces) {
      this.done[face] = false;
      for (const pos of this.solid.positionsOf(face)) {
        this.locked[pos] = isHome(this.order, this.keys, pos);
        this.layer.dropIn(pos, n * 0.07, this.locked[pos]);
        n += 1;
      }
    }
    this.refreshHud();
    this.refreshChunks();
    this.watchStray(true);
    await this.layer.delay(0.7 + n * 0.07);
  }

  /** Scatters the pieces of the faces in play; with mix they also stray among those faces. */
  deal(seed) {
    const faces = this.inPlay;
    const mix = this.payload.mix[this.wave] || 0;
    for (const face of faces) {
      this.done[face] = false;
      for (const pos of this.solid.positionsOf(face)) this.layer.loosen(pos);
    }
    this.order = scrambleFaces(this.order, this.keys, faces, { seed, mix, fixed: this.fixed, layout: this.solid });
    this.selected = null;
    this.layer.setOrder(this.order, { animate: true });
    for (const face of faces) {
      for (const pos of this.solid.positionsOf(face)) {
        this.locked[pos] = isHome(this.order, this.keys, pos);
        if (this.locked[pos]) this.layer.lock(pos, false);
      }
    }
    this.refreshHud();
    this.refreshChunks();
    this.watchStray(true);
  }

  /**
   * Works out afresh which loose pieces fit each other (logic/chunks.js) and has them drawn as
   * one. With `announce`, pieces that have just joined give a hop and a sparkle.
   */
  refreshChunks(announce = false) {
    this.chunks = findChunks(this.order, this.keys, this.solid, this.locked);
    const size = new Map();
    for (const chunk of this.chunks) for (const pos of chunk) size.set(this.order[pos], chunk.length);
    this.layer.setChunks(this.chunks);
    if (announce) {
      for (const chunk of this.chunks) {
        if (!chunk.some((pos) => (this.chunkSize.get(this.order[pos]) || 1) < chunk.length)) continue;
        this.layer.hopChunk(chunk);
        for (const pos of chunk) {
          if (!this.layer.facesCamera(pos)) continue;
          const p = this.layer.projectTile(pos);
          this.fx.sparkle(p.x, p.y, 4);
        }
      }
    }
    this.chunkSize = size;
  }

  /** Selecting a piece selects everything it has joined up with. */
  setSelected(pos) {
    this.selected = pos;
    this.layer.selectChunk(pos == null ? null : chunkAt(this.chunks, pos));
  }

  /**
   * A tap picks a piece, and a second tap says where it goes. A piece on its own changes places
   * with the tile tapped. A chunk goes as one: the piece that was picked lands on the tile tapped,
   * the rest keep their places beside it, and the tiles underneath come back the other way.
   */
  async tap(x, y) {
    if (this.busy || this.state !== 'playing') return;
    const hit = this.layer.pickTile(x, y);
    if (!hit) {
      this.setSelected(null);
      return;
    }
    const pos = hit.pos;
    this.strayTap(pos);
    if (this.locked[pos]) {
      this.layer.shake(pos);
      return;
    }
    if (this.selected === null) {
      this.setSelected(pos);
      return;
    }
    const chunk = chunkAt(this.chunks, this.selected);
    if (chunk.includes(pos)) {
      this.setSelected(null);
      return;
    }
    if (chunk.length === 1) {
      await this.swap(this.selected, pos);
      return;
    }
    await this.carry(chunk, this.selected, pos);
  }

  async carry(chunk, anchor, target) {
    const result = moveChunk(this.order, this.solid, chunk, anchor, target, this.locked);
    if (!result) {
      // No room for it there: over the edge of the face, or onto a piece that is already home.
      for (const pos of chunk) this.layer.shake(pos);
      this.setSelected(null);
      return;
    }
    const run = this.run;
    this.busy = true;
    this.selected = null;
    await this.layer.carry(result.moves, chunk.length);
    if (run !== this.run) return;
    this.order = result.order;
    this.moves += 1;
    const touched = result.moves.map(([, to]) => to);
    for (const pos of touched) {
      if (!isHome(this.order, this.keys, pos)) continue;
      this.locked[pos] = true;
      this.layer.lock(pos, true);
      const p = this.layer.projectTile(pos);
      this.fx.sparkle(p.x, p.y);
    }
    this.refreshHud();
    await this.afterSwap(touched);
    if (run !== this.run) return;
    this.busy = false;
    if (this.armed() && isSolved(this.order, this.keys)) this.win();
  }

  /** Reshuffle deals the faces in play again, from a fresh seed. Finished waves stay finished. */
  reshuffle() {
    if (this.busy || this.state !== 'playing') return;
    this.setSelected(null);
    // Put the wave's pieces back home first, quietly, so the new deal starts from the same place.
    const mine = new Set(this.inPlay.flatMap((face) => this.solid.positionsOf(face)));
    const home = this.order.map((tile, pos) => (mine.has(pos) ? pos : tile));
    this.order = home;
    this.layer.setOrder(home);
    this.deal(randomSeed());
  }

  refreshHud() {
    this.hud.setProgress(this.done.filter(Boolean).length, this.solid.faces.length, 'faces');
    this.hud.setMoves(this.moves, 0);
  }

  async afterSwap(positions) {
    const run = this.run;
    this.refreshChunks(true);
    // A face put together right but in the wrong place goes home by itself: the player should
    // never have to guess which face a picture belongs on.
    const sent = await this.sendHome();
    if (run !== this.run) return;
    this.watchStray(true);
    for (const face of new Set([...positions, ...sent].map((pos) => this.solid.faceOf(pos)))) {
      if (this.done[face] || !this.inPlay.includes(face) || !faceSolved(this.order, this.keys, face, this.solid)) continue;
      this.done[face] = true;
      await this.faceDone(face);
      if (run !== this.run) return;
    }
    if (this.inPlay.length && this.inPlay.every((face) => this.done[face])) await this.nextWave();
  }

  /**
   * Faces whose whole picture lies finished on another face of the wave: each such picture hops,
   * then flies as one piece to its own face, and the tiles there go back the other way. Returns
   * the positions that changed.
   */
  async sendHome() {
    const run = this.run;
    const touched = [];
    for (let round = 0; round < this.solid.faces.length; round++) {
      const found = this.wrongPlace();
      if (!found) break;
      const { chunk, result } = found;
      this.layer.hopChunk(chunk);
      for (const pos of chunk) {
        if (!this.layer.facesCamera(pos)) continue;
        const p = this.layer.projectTile(pos);
        this.fx.sparkle(p.x, p.y, 6);
      }
      await this.layer.delay(0.45);
      if (run !== this.run) return touched;
      await this.layer.carry(result.moves, chunk.length);
      if (run !== this.run) return touched;
      this.order = result.order;
      for (const [, to] of result.moves) {
        touched.push(to);
        if (this.locked[to] || !isHome(this.order, this.keys, to)) continue;
        this.locked[to] = true;
        this.layer.lock(to, true);
        if (!this.layer.facesCamera(to)) continue;
        const p = this.layer.projectTile(to);
        this.fx.sparkle(p.x, p.y);
      }
      this.refreshChunks();
    }
    return touched;
  }

  /**
   * A face of the wave covered by one chunk that is the complete picture of another face of the
   * wave, with the move that takes it home; null when there is none.
   */
  wrongPlace() {
    for (const face of this.inPlay) {
      const own = this.solid.positionsOf(face);
      const chunk = this.chunks.find((c) => c.length === own.length && own.every((pos) => c.includes(pos)));
      if (!chunk) continue;
      const homes = new Set(chunk.map((pos) => this.solid.faceOf(this.order[pos])));
      if (homes.size !== 1) continue;
      const home = [...homes][0];
      if (home === face || !this.inPlay.includes(home) || this.done[home]) continue;
      const anchor = chunk[0];
      const result = moveChunk(this.order, this.solid, chunk, anchor, this.order[anchor], this.locked);
      if (!result) continue;
      const landed = result.moves.filter(([from]) => chunk.includes(from)).map(([, to]) => to);
      if (!landed.every((pos) => isHome(result.order, this.keys, pos))) continue;
      return { chunk, result };
    }
    return null;
  }

  // ---------------------------------------------------------------- the last piece is elsewhere

  /**
   * A face of the wave with every piece home but one: the piece it still needs is on another face.
   * Returns that face, or -1.
   */
  strayFace() {
    for (const face of this.inPlay) {
      if (this.done[face]) continue;
      const own = this.solid.positionsOf(face);
      if (own.filter((pos) => !this.locked[pos]).length === 1) return face;
    }
    return -1;
  }

  /** Whether this chapter has shown its tip already (once per chapter, kept between visits). */
  tipSeen(mark = false) {
    const key = `jigsaw3d.strayTip.${this.level.city || ''}`;
    if (!this.tipsShown) this.tipsShown = new Set();
    if (mark) {
      this.tipsShown.add(key);
      try { localStorage.setItem(key, '1'); } catch (e) { /* private window: memory only */ }
      return true;
    }
    if (this.tipsShown.has(key)) return true;
    try { return localStorage.getItem(key) === '1'; } catch (e) { return false; }
  }

  /**
   * The first time in a chapter that a face waits for a piece lying on another face, a player
   * who has not found it after ten seconds, or who keeps tapping that same face, gets a tip at
   * the top. Called after every move (`changed`) and on a timer.
   */
  watchStray(changed = false) {
    const face = this.strayFace();
    if (face < 0) {
      this.stray = null;
      if (this.tipUp) this.hideTip();
      return;
    }
    if (changed || !this.stray || this.stray.face !== face) this.stray = { face, time: this.stray && this.stray.face === face ? this.stray.time : 0, taps: 0 };
  }

  strayTick(dt) {
    if (!this.stray || this.tipUp || this.state !== 'playing' || this.busy || this.hud.cardShown) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (this.tipSeen()) return;
    this.stray.time += dt;
    if (this.stray.time >= 10) this.showTip();
  }

  /** A tap at `pos`: taps that keep landing on the face that waits count towards the tip. */
  strayTap(pos) {
    if (!this.stray || this.tipUp || this.tipSeen()) return;
    if (this.solid.faceOf(pos) !== this.stray.face) {
      this.stray.taps = 0;
      return;
    }
    this.stray.taps += 1;
    if (this.stray.taps >= 3) this.showTip();
  }

  showTip() {
    this.tipSeen(true);
    this.tipUp = true;
    this.hud.showTip('The last piece may be on another face. Turn the cube!');
    clearTimeout(this.tipTimer);
    this.tipTimer = setTimeout(() => this.hideTip(), 6000);
  }

  hideTip() {
    clearTimeout(this.tipTimer);
    this.tipUp = false;
    this.hud.hideTip();
  }

  /** A face has just been completed: a close-up of it, and a note saying what it is. */
  async faceDone(face) {
    const run = this.run;
    const info = this.payload.faces[this.solid.faces[face]];
    this.refreshHud();
    this.hud.quiet(true);
    this.layer.pulseFace(face);
    // What stands on the face plays its little scene while the camera comes in (see the props' ticks).
    this.layer.playFinale(face);
    // Make room for the card first, so the close-up frames the face above it.
    this.layer.setInsets({ bottom: this.hud.cardRoom(!!info.image) }, 0.5);
    await this.layer.showFace(face, 0.95);
    if (run !== this.run) return;
    for (const pos of this.solid.positionsOf(face)) {
      const p = this.layer.projectTile(pos);
      this.fx.sparkle(p.x, p.y, 8);
    }
    const count = this.done.filter(Boolean).length;
    await new Promise((resolve) => {
      this.hud.showCard({ title: info.name, text: info.blurb, step: `FACE ${count} OF ${this.solid.faces.length}`, image: info.image, onClose: resolve });
      this.layer.setInsets({ bottom: this.hud.cardHeight() }, 0.3);
    });
    if (run !== this.run) return;
    this.hud.hideCard();
    this.layer.setInsets(this.currentInsets(), 0.5);
    // Out of the close-up and straight on to a face that still wants doing, so the player is
    // never left looking at a finished one; when the wave is done, on to the next wave's faces.
    let open = this.inPlay.filter((f) => !faceSolved(this.order, this.keys, f, this.solid));
    if (!open.length) open = this.waves[this.wave + 1] || [];
    await this.layer.leaveFace(0.6, open);
  }

  /**
   * All six faces done: the cube opens out into the map it was folded from, and that map is set
   * into the flat city beside the levels already finished.
   */
  async win() {
    const run = this.run;
    this.state = 'won';
    this.busy = false;
    this.setSelected(null);
    this.hud.quiet(true);
    await this.layer.unfold(2.4);
    if (run !== this.run) return;
    await this.layer.delay(0.5);
    if (run !== this.run) return;
    this.finished.add(this.levelIndex);
    await this.layer.showAtlas(this.cityLevels, this.cityAt, this.cityFinished);
    if (run !== this.run) return;
    this.fx.confetti(3.2);
    await this.layer.delay(1.5);
    if (run !== this.run) return;
    const done = this.cityFinished.size;
    const whole = done >= this.cityLevels.length;
    const city = this.cityName() || 'the city';
    // After a city's last piece the game goes on to the next city, or starts over after the last.
    const after = this.levels[this.levelIndex + 1];
    // Where the player stands among the chapters, and what opens next.
    const chapters = chaptersOf(this.levels, this.cities, this.levelIndex, true);
    this.hud.setChapters(chapters, this.levelIndex, (i) => this.goToLevel(i));
    this.hud.showWin({
      title: whole ? `${city.toUpperCase()} ${/ & | and /.test(city) ? 'ARE' : 'IS'} MENDED!` : this.config.winTitle || 'AMAZING!',
      sub: `${done} of ${this.cityLevels.length} pieces of ${city} · ${this.moves} ${this.moves === 1 ? 'move' : 'moves'}`,
      next: !after ? 'Play Again' : whole && this.cityName(after) ? `On to ${this.cityName(after)}` : 'Next Level',
      onNext: () => this.advance(),
      strip: resultStrip(chapters, this.levelIndex),
    });
    this.layer.setInsets(this.currentInsets(), 0.45);
  }

  /** Starts any level afresh; the levels before it count as finished, so the flat city shows them. */
  goToLevel(index) {
    this.levelIndex = Math.min(this.levels.length - 1, Math.max(0, index));
    this.finished = null;
    this.buildLevel();
  }

  /**
   * Next Level leaves through the flat city: the next plot folds up into the next cube. After the
   * last level the game starts over with an empty city.
   */
  advance() {
    const from = this.levelIndex;
    if (from + 1 >= this.levels.length) {
      this.finished = null;
      this.levelIndex = 0;
      this.buildLevel();
      return;
    }
    this.levelIndex = from + 1;
    // Another city is another map: its first level arrives on its own, not out of the map just left.
    if ((this.levels[from].city || '') !== (this.level.city || '')) {
      this.finished = null;
      this.layer.hideAtlas();
      this.buildLevel();
      return;
    }
    this.buildLevel({ from });
  }

  // ---------------------------------------------------------------- the flat city under the finger

  /** True while the finished level lies in the flat city and the player may look around it. */
  get mapOpen() {
    return this.state === 'won' && this.layer.wide > 0.98;
  }

  bindInput() {
    super.bindInput();
    const el = this.root;
    el.addEventListener('wheel', (e) => {
      if (!this.mapOpen) return;
      e.preventDefault();
      this.layer.zoomAtlas(Math.exp(-e.deltaY * 0.0016));
    }, { passive: false });
    // Two fingers pinch the city in and out.
    const touches = new Map();
    let span = 0;
    el.addEventListener('pointerdown', (e) => {
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      span = 0;
    });
    el.addEventListener('pointermove', (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size !== 2 || !this.mapOpen) return;
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (span > 0 && d > 0) this.layer.zoomAtlas(d / span);
      span = d;
    });
    const lift = (e) => {
      touches.delete(e.pointerId);
      span = 0;
    };
    el.addEventListener('pointerup', lift);
    el.addEventListener('pointercancel', lift);
  }

  dragStart(press) {
    press.map = this.mapOpen;
    if (press.map) this.layer.panStart();
    else super.dragStart(press);
  }

  dragMove(press, x, y) {
    if (press.map) {
      if (this.mapOpen) this.layer.panMove(x - press.x, y - press.y);
    } else super.dragMove(press, x, y);
  }

  registerCheats() {
    const need = (v, name) => {
      const n = Number(v);
      if (!Number.isFinite(n)) throw new Error(`cheat needs a number for ${name}`);
      return n;
    };
    const face = (v) => {
      const FACES = this.solid.faces;
      const i = typeof v === 'string' ? FACES.indexOf(v.toUpperCase()) : Math.round(Number(v));
      if (!(i >= 0 && i < FACES.length)) throw new Error(`cheat needs a face: 0-5 or one of ${FACES.join(' ')}`);
      return i;
    };
    /** Every piece of the faces in play at home and locked, except those of `skip`. */
    const settle = (skip) => {
      for (const f of this.inPlay) {
        if (f === skip) continue;
        this.done[f] = true;
        for (const pos of this.solid.positionsOf(f)) this.order[pos] = pos;
      }
      if (skip != null) {
        const own = this.solid.positionsOf(skip);
        for (const pos of own) this.order[pos] = pos;
        const [a, b] = own;
        Object.assign(this.order, { [a]: b, [b]: a });
      }
      this.layer.setOrder(this.order);
      for (const f of this.inPlay) {
        for (const pos of this.solid.positionsOf(f)) {
          this.locked[pos] = isHome(this.order, this.keys, pos);
          if (this.locked[pos]) this.layer.lock(pos, false);
          else this.layer.loosen(pos);
        }
      }
      this.setSelected(null);
      this.refreshHud();
      this.refreshChunks();
    };
    window.cheats = {
      /** A fresh cube of that level; the levels before it count as finished. */
      goToLevel: ({ level }) => {
        this.levelIndex = Math.min(this.levels.length, Math.max(1, Math.round(need(level, 'level')))) - 1;
        this.finished = null;
        this.buildLevel();
      },
      /** Camera turned to a face. */
      lookAt: (args) => this.layer.focusFace(face(args.face), 0.5),
      /** The kinds this level's scene names that nothing builds: a misspelling, or a prop not written yet. */
      missing: () => [...new Set(this.payload.scene.map((o) => o.kind))].filter((kind) => !this.layer.knows(kind)),
      /** The tile at that position lifted and glowing as selected. */
      selectTile: ({ index }) => {
        if (this.state !== 'playing' || this.busy) return;
        const pos = Math.round(need(index, 'index'));
        if (pos >= 0 && pos < this.order.length) this.setSelected(pos);
      },
      /** The wave in play one swap from done: only two pieces of that face (default: its first) are exchanged. */
      lastFace: (args = {}) => {
        if (this.busy || !this.inPlay.length) return;
        const f = args.face == null ? this.inPlay[0] : face(args.face);
        settle(this.inPlay.includes(f) ? f : this.inPlay[0]);
      },
      /** The wave in play finished without its notes: the next wave comes in, or the cube unfolds. */
      finishWave: async () => {
        if (this.busy || this.state !== 'playing') return;
        this.busy = true;
        settle(null);
        await this.nextWave();
        this.busy = false;
        if (this.wave >= this.waves.length) this.win();
      },
      /** The finished cube, unfolding into the map. */
      unfold: () => {
        if (this.state !== 'playing') return;
        this.wave = this.waves.length;
        this.done = this.solid.faces.map(() => true);
        this.order = identity(this.keys.length);
        this.layer.setOrder(this.order);
        for (let pos = 0; pos < this.order.length; pos++) {
          this.layer.awaken(pos);
          this.layer.lock(pos, false);
        }
        this.locked = this.order.map(() => true);
        this.refreshHud();
        this.refreshChunks();
        this.win();
      },
      orbitTo: ({ yaw }) => this.layer.holdAt(need(yaw, 'yaw')),
    };
  }
}
