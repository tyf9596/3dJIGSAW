// The three.js layer: one renderer on a canvas behind the HUD. It owns the board, tiles, props,
// idle animations, swap and lock tweens, picking, the orbiting camera and its fit to the screen.
// It knows nothing about rules: the scene tells it what to show.
import * as THREE from 'three';
import { mat, slab, roundedRect, G, P } from './kit.js';
import { buildTile, fillProps, setGround, placeProp, updateWater, disposeTile, CELL, LOOSE, FLOAT, TOP_Y, BAND } from './tiles.js';

export const LIFT = 0.3;
const SWAP_SECONDS = 0.35;
const UP = new THREE.Vector3(0, 1, 0);
const rad = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;

const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeOutBack = (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
const linear = (k) => k;

export class JigsawLayer {
  constructor(container, config) {
    this.container = container;
    this.config = config;
    this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.time = 0;
    this.yaw = 0;
    this.holdYaw = false;
    this.party = 0;
    this.partyTarget = 0;
    this.tweens = new Set();
    this.tiles = [];
    this.atPos = [];
    this.cols = 0;
    this.rows = 0;
    this.selectedTile = null;
    this.onFrame = null;
    this.cameraDirty = true;
    this.bounds = [];

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true; // each tile clips its content to its own footprint
    renderer.domElement.className = 'layer3d';
    container.prepend(renderer.domElement);
    this.renderer = renderer;
    this.canvas = renderer.domElement;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
    this.target = new THREE.Vector3(0, 0, 0);

    this.scene.add(new THREE.HemisphereLight('#fff7ea', '#d9b3bd', 1.55));
    const sun = new THREE.DirectionalLight('#fff3dc', 2.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.sun = sun;
    this.scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight('#cfe0ff', 0.45);
    fill.position.set(5, 3, -4);
    this.scene.add(fill);

    this.board = new THREE.Group();
    this.board.name = 'board';
    this.scene.add(this.board);
    this.extras = new THREE.Group();
    this.scene.add(this.extras);

    this.marker = P(G.tor(0.13, 0.014, 4, 20), mat('#ff4f9a', { emissive: '#ff4f9a', emissiveIntensity: 0.6 }), 0, 0, 0,
      { r: [Math.PI / 2, 0, 0], noCast: true });
    this.marker.visible = false;
    this.marker.renderOrder = 5;
    this.scene.add(this.marker);

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this._last = performance.now();
    this._frame = (now) => {
      this._raf = requestAnimationFrame(this._frame);
      const dt = Math.min(0.05, Math.max(0, (now - this._last) / 1000));
      this._last = now;
      this.advance(dt);
    };
    this._raf = requestAnimationFrame(this._frame);
  }

  // ---------------------------------------------------------------- level

  /**
   * Builds the board for a payload. `tiles` are the baked tiles (own props plus their cut of the
   * scene); order[pos] is the solved-tile index sitting at pos.
   */
  setLevel(payload, order, tiles = payload.tiles) {
    this.clearLevel();
    this.payload = payload;
    this.cols = payload.cols;
    this.rows = payload.rows;
    const w = this.cols * CELL;
    const d = this.rows * CELL;

    const plate = new THREE.Mesh(slab(roundedRect(w + 0.3, d + 0.3, 0.2), -0.47, 0.1, 0.02), mat('#4b3554'));
    plate.name = 'basePlate';
    plate.receiveShadow = true;
    plate.castShadow = true;
    this.extras.add(plate);
    this._plateGeo = plate.geometry;
    const lip = new THREE.Mesh(slab(roundedRect(w + 0.14, d + 0.14, 0.14), -0.372, 0.012), mat('#5e4468'));
    lip.receiveShadow = true;
    this.extras.add(lip);
    this._lipGeo = lip.geometry;
    this.extras.add(this.makeGroundShadow(w, d));

    let tallest = 0.5;
    const measure = new THREE.Box3();
    this.tiles = tiles.map((tile, id) => {
      const g = buildTile(tile, this.config);
      g.userData.tileId = id;
      this.board.add(g);
      g.userData.props.updateMatrixWorld(true);
      measure.setFromObject(g.userData.props);
      if (Number.isFinite(measure.max.y)) tallest = Math.max(tallest, measure.max.y);
      return g;
    });
    this.setOrder(order);

    // Fit against the board's footprint and most of the height of its tallest prop, so that a
    // tower standing in the back row still clears the HUD.
    const box = new THREE.Box3(
      new THREE.Vector3(-w / 2 - 0.15, -0.47, -d / 2 - 0.15),
      new THREE.Vector3(w / 2 + 0.15, Math.min(1.5, 0.5 + (tallest - 0.5) * 0.8), d / 2 + 0.15),
    );
    this.bounds = [];
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) this.bounds.push(new THREE.Vector3(x, y, z));
      }
    }
    this.target.set(0, (box.min.y + box.max.y) / 2 - 0.1, 0);

    const reach = Math.hypot(w, d) / 2 + 1.6;
    const cam = this.sun.shadow.camera;
    cam.left = -reach;
    cam.right = reach;
    cam.top = reach;
    cam.bottom = -reach;
    cam.near = 1;
    cam.far = 40;
    cam.updateProjectionMatrix();
    this.sun.position.set(-4.2, 9, 5.4).normalize().multiplyScalar(18);
    this.sun.target.position.set(0, 0, 0);

    this.cameraDirty = true;
  }

  makeGroundShadow(w, d) {
    if (!this._shadowTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const ctx = c.getContext('2d');
      const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
      grad.addColorStop(0, 'rgba(60,30,70,0.42)');
      grad.addColorStop(0.55, 'rgba(60,30,70,0.2)');
      grad.addColorStop(1, 'rgba(60,30,70,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      this._shadowTex = new THREE.CanvasTexture(c);
      this._shadowTex.colorSpace = THREE.SRGBColorSpace;
      this._shadowMat = new THREE.MeshBasicMaterial({ map: this._shadowTex, transparent: true, depthWrite: false });
    }
    const m = new THREE.Mesh(G.box(1, 0.001, 1), this._shadowMat);
    m.scale.set(w * 1.75, 1, d * 1.75);
    m.position.y = -0.5;
    m.renderOrder = -1;
    return m;
  }

  clearLevel() {
    for (const t of this.tiles) disposeTile(t);
    this.board.clear();
    this.extras.clear();
    if (this._plateGeo) this._plateGeo.dispose();
    if (this._lipGeo) this._lipGeo.dispose();
    this._plateGeo = this._lipGeo = null;
    for (const tw of this.tweens) tw.resolve();
    this.tweens.clear();
    this._yawTween = null;
    this._insetTween = null;
    this._marked = null;
    this.tiles = [];
    this.atPos = [];
    this.selectedTile = null;
    this.marker.visible = false;
    this.party = 0;
    this.partyTarget = 0;
  }

  slot(pos, out = new THREE.Vector3()) {
    const col = pos % this.cols;
    const row = Math.floor(pos / this.cols);
    return out.set((col - (this.cols - 1) / 2) * CELL, 0, (row - (this.rows - 1) / 2) * CELL);
  }

  /** Puts tiles where `order` says. With animate, they hop there; the promise settles on landing. */
  setOrder(order, { animate = false } = {}) {
    const jobs = [];
    for (let pos = 0; pos < order.length; pos++) {
      const tile = this.tiles[order[pos]];
      if (!tile) continue;
      this.atPos[pos] = tile;
      const u = tile.userData;
      u.pos = pos;
      const to = this.slot(pos);
      this.cancel(tile, 'move');
      if (!animate) {
        u.x = to.x;
        u.y = 0;
        u.z = to.z;
        continue;
      }
      const from = { x: u.x, y: u.y, z: u.z };
      const far = Math.hypot(to.x - from.x, to.z - from.z);
      if (far < 0.001 && from.y === 0) continue;
      const height = 0.35 + Math.min(1, far / 3) * 0.6 + (pos % 3) * 0.12;
      jobs.push(this.run(tile, 'move', 0.5 + (pos % 4) * 0.04, (k) => {
        u.x = from.x + (to.x - from.x) * k;
        u.z = from.z + (to.z - from.z) * k;
        u.y = from.y * (1 - k) + Math.sin(Math.PI * k) * height;
      }, easeInOut));
    }
    return Promise.all(jobs);
  }

  /** Tiles pop in one after another. */
  intro() {
    const jobs = [];
    for (let pos = 0; pos < this.atPos.length; pos++) {
      const tile = this.atPos[pos];
      const u = tile.userData;
      u.sx = u.sy = 0.001;
      const col = pos % this.cols;
      const row = Math.floor(pos / this.cols);
      jobs.push(this.delay((col + row) * 0.045).then(() => this.run(tile, 'scale', 0.42, (k) => {
        u.sx = u.sy = Math.max(0.001, k);
      }, easeOutBack)));
    }
    return Promise.all(jobs);
  }

  // ---------------------------------------------------------------- tweens

  tween(seconds, fn, ease = easeInOut) {
    return new Promise((resolve) => {
      const tw = { t: 0, seconds: Math.max(0.0001, seconds), fn, ease, resolve };
      this.tweens.add(tw);
      fn(ease(0));
    });
  }

  delay(seconds) {
    return seconds > 0 ? this.tween(seconds, () => {}, linear) : Promise.resolve();
  }

  /** A tween on one of a tile's channels ('move', 'scale', 'shake', 'rim'); replaces the one running there. */
  run(tile, channel, seconds, fn, ease = easeInOut) {
    this.cancel(tile, channel);
    let record;
    const promise = new Promise((resolve) => {
      record = { t: 0, seconds: Math.max(0.0001, seconds), fn, ease, resolve };
      this.tweens.add(record);
      fn(ease(0));
    });
    tile.userData.tw[channel] = record;
    return promise;
  }

  cancel(tile, channel) {
    const record = tile.userData.tw[channel];
    if (record) {
      this.tweens.delete(record);
      record.resolve();
      tile.userData.tw[channel] = null;
    }
  }

  // ---------------------------------------------------------------- tile states

  /** The band round a tile's block: pale on a loose tile, glowing on the selected one, gone once home. */
  paintRim(tile) {
    const u = tile.userData;
    this.cancel(tile, 'rim');
    u.bandMesh.visible = u.selected || !u.locked;
    if (u.selected) {
      u.band.color.copy(BAND.selected);
      u.band.emissive.copy(BAND.selected);
      u.band.emissiveIntensity = 0.6;
    } else {
      u.band.color.copy(BAND.rest);
      u.band.emissive.setRGB(0, 0, 0);
      u.band.emissiveIntensity = 0;
    }
  }

  liftTo(tile, y, seconds, ease) {
    const u = tile.userData;
    const from = u.y;
    return this.run(tile, 'move', seconds, (k) => {
      u.y = from + (y - from) * k;
    }, ease);
  }

  /** Lifts the tile at pos and glows its rim; null puts the selected tile back down. */
  select(pos) {
    const next = pos == null ? null : this.atPos[pos];
    if (this.selectedTile && this.selectedTile !== next) {
      const old = this.selectedTile;
      old.userData.selected = false;
      this.paintRim(old);
      this.liftTo(old, 0, 0.16, easeOut);
    }
    this.selectedTile = next || null;
    if (next) {
      next.userData.selected = true;
      this.paintRim(next);
      this.liftTo(next, LIFT, 0.22, easeOutBack);
    }
  }

  /** A short side-to-side shake: "this one is locked". */
  shake(pos) {
    const tile = this.atPos[pos];
    if (!tile) return;
    const u = tile.userData;
    this.run(tile, 'shake', 0.34, (k) => {
      u.shake = Math.sin(k * Math.PI * 5) * 0.04 * (1 - k);
    }, linear);
  }

  /** Both tiles lift, arc past each other and land. Resolves once they are down. */
  async swap(a, b) {
    const A = this.atPos[a];
    const B = this.atPos[b];
    this.cancel(A, 'move');
    this.cancel(B, 'move');
    const ua = A.userData;
    const ub = B.userData;
    const pa = this.slot(a);
    const pb = this.slot(b);
    const ya = ua.y;
    const yb = ub.y;
    const dx = pb.x - pa.x;
    const dz = pb.z - pa.z;
    const len = Math.hypot(dx, dz) || 1;
    const side = Math.min(0.34, 0.16 + len * 0.06);
    const px = (-dz / len) * side;
    const pz = (dx / len) * side;
    await this.tween(SWAP_SECONDS, (k) => {
      const arc = Math.sin(Math.PI * k);
      ua.x = pa.x + dx * k + px * arc;
      ua.z = pa.z + dz * k + pz * arc;
      ua.y = ya * (1 - k) + arc * 0.62;
      ub.x = pb.x - dx * k - px * arc;
      ub.z = pb.z - dz * k - pz * arc;
      ub.y = yb * (1 - k) + arc * 0.34;
    }, easeInOut);
    this.atPos[a] = B;
    this.atPos[b] = A;
    ua.pos = b;
    ub.pos = a;
    ua.x = pb.x; ua.z = pb.z; ua.y = 0;
    ub.x = pa.x; ub.z = pa.z; ub.y = 0;
    for (const t of [A, B]) {
      t.userData.selected = false;
      this.paintRim(t);
      this.land(t);
    }
    this.selectedTile = null;
  }

  land(tile) {
    const u = tile.userData;
    this.run(tile, 'scale', 0.2, (k) => {
      const s = Math.sin(k * Math.PI);
      u.sy = 1 - s * 0.07;
      u.sx = 1 + s * 0.035;
    }, linear);
  }

  /**
   * Marks the tile at pos as home: it grows to fill its cell, closing the gap to any neighbour
   * that is home too. With fanfare it also bounces 1 → 1.08 → 1 and its band flashes gold.
   */
  lock(pos, fanfare = true) {
    const tile = this.atPos[pos];
    if (!tile) return;
    const u = tile.userData;
    u.locked = true;
    u.selected = false;
    this.cancel(tile, 'grow');
    if (!fanfare) {
      u.grow = 1;
      u.float = 0;
      this.paintRim(tile);
      return;
    }
    const from = u.grow;
    const high = u.float;
    this.run(tile, 'grow', 0.3, (k) => {
      u.grow = from + (1 - from) * k;
      u.float = high * (1 - k);
    }, easeOut);
    this.run(tile, 'scale', 0.44, (k) => {
      const s = 1 + Math.sin(k * Math.PI) * 0.08;
      u.sx = s;
      u.sy = s;
    }, linear);
    this.cancel(tile, 'rim');
    u.bandMesh.visible = true;
    u.band.color.copy(BAND.flash);
    u.band.emissive.copy(BAND.flash);
    this.run(tile, 'rim', 0.6, (k) => {
      u.band.emissiveIntensity = 1 - k * 0.7;
    }, easeOut).then(() => {
      if (u.locked && !u.selected) u.bandMesh.visible = false;
    });
  }

  unlockAll() {
    for (const tile of this.tiles) {
      const u = tile.userData;
      this.cancel(tile, 'grow');
      u.locked = false;
      u.selected = false;
      u.grow = LOOSE;
      u.float = FLOAT;
      this.paintRim(tile);
    }
    this.selectedTile = null;
  }

  // ---------------------------------------------------------------- camera

  /** CSS px the HUD covers on each side. With seconds, the board glides to its new fit. */
  setInsets(insets, seconds = 0) {
    const to = { ...this.insets, ...insets };
    if (this._insetTween) {
      this.tweens.delete(this._insetTween);
      this._insetTween = null;
    }
    if (!(seconds > 0)) {
      this.insets = to;
      this.cameraDirty = true;
      return;
    }
    const from = { ...this.insets };
    this._insetTween = {
      t: 0, seconds, ease: easeInOut, resolve: () => {},
      fn: (k) => {
        for (const side of ['top', 'right', 'bottom', 'left']) this.insets[side] = from[side] + (to[side] - from[side]) * k;
        this.cameraDirty = true;
      },
    };
    this.tweens.add(this._insetTween);
  }

  orbitStart() {
    if (this._yawTween) {
      this.tweens.delete(this._yawTween);
      this._yawTween.resolve();
      this._yawTween = null;
    }
    this._yaw0 = this.yaw;
  }

  /** dx in CSS px since orbitStart. Dragging right turns the board to follow the finger. */
  orbitMove(dx) {
    const range = rad(this.config.orbitRange);
    if (!(range > 0)) return;
    this.yaw = clamp(this._yaw0 - dx * 0.0048, -range, range);
    this.cameraDirty = true;
  }

  orbitEnd() {
    if (this.config.cameraSpringBack && !this.holdYaw) this.yawTo(0, 0.6);
  }

  yawTo(yaw, seconds) {
    const from = this.yaw;
    if (this._yawTween) {
      this.tweens.delete(this._yawTween);
      this._yawTween.resolve();
    }
    const promise = new Promise((resolve) => {
      this._yawTween = {
        t: 0, seconds, ease: easeOut, resolve,
        fn: (k) => {
          this.yaw = from + (yaw - from) * k;
          this.cameraDirty = true;
        },
      };
      this.tweens.add(this._yawTween);
    });
    return promise;
  }

  /** Dev: hold the camera at a yaw (degrees, clamped to the orbit range) with no spring-back. */
  holdAt(degrees) {
    const range = this.config.orbitRange;
    this.orbitStart();
    this.yaw = rad(clamp(degrees, -range, range));
    this.holdYaw = true;
    this.cameraDirty = true;
  }

  resetCamera() {
    this.orbitStart();
    this.holdYaw = false;
    this.yaw = 0;
    this.cameraDirty = true;
  }

  /** The win flourish: one slow turn around the board, ending where it started. */
  async celebrate(seconds = 1.9) {
    this.orbitStart();
    this.partyTarget = 1;
    const from = this.yaw;
    const to = Math.PI * 2;
    await this.tween(seconds, (k) => {
      this.yaw = from + (to - from) * k;
      this.cameraDirty = true;
    }, easeInOut);
    this.yaw = 0;
    this.cameraDirty = true;
    this.partyTarget = 0.45;
  }

  /** Radians the camera looks down by. The flat board takes it from the controls. */
  viewPitch() {
    return rad(this.config.cameraPitch);
  }

  /**
   * Where the camera stands, as a unit vector from what it looks at, and which way is up for it.
   * The flat board orbits about the world's vertical; the cube layer turns freely.
   */
  viewAxes() {
    const pitch = this.viewPitch();
    return {
      dir: new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch)),
      up: UP,
    };
  }

  /**
   * Frustum re-fit: the world is untouched. Finds the closest distance at which the board's
   * bounds fit the area the HUD leaves free, then shifts the view so the board sits centred in it.
   */
  fitCamera() {
    const W = this.container.clientWidth;
    const H = this.container.clientHeight;
    if (!W || !H || !this.bounds.length) return;
    const cam = this.camera;
    const ins = this.insets;
    const availW = Math.max(40, W - ins.left - ins.right);
    const availH = Math.max(40, H - ins.top - ins.bottom);
    const tanV = Math.tan(rad(cam.fov) / 2);
    const limX = tanV * (availW / H) * 0.97;
    const limY = tanV * (availH / H) * 0.97;

    const { dir, up: upHint } = this.viewAxes();
    const fwd = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(fwd, upHint).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);

    const pts = this.bounds.map((p) => {
      const v = p.clone().sub(this.target);
      return [v.dot(right), v.dot(up), v.dot(fwd)];
    });
    const extent = (d) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const [x, y, z] of pts) {
        const depth = d + z;
        minX = Math.min(minX, x / depth);
        maxX = Math.max(maxX, x / depth);
        minY = Math.min(minY, y / depth);
        maxY = Math.max(maxY, y / depth);
      }
      return { hx: (maxX - minX) / 2, hy: (maxY - minY) / 2, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
    };
    let lo = Math.max(...pts.map((p) => -p[2])) + 0.6;
    let hi = 400;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      const e = extent(mid);
      if (e.hx <= limX && e.hy <= limY) hi = mid;
      else lo = mid;
    }
    const d = Math.max(lo + 0.01, hi * this.config.cameraZoom);
    const e = extent(d);

    cam.position.copy(this.target).addScaledVector(dir, d);
    cam.up.copy(upHint);
    cam.lookAt(this.target);
    cam.aspect = W / H;
    cam.near = Math.max(0.3, d - 12);
    cam.far = d + 30;
    const pxPerTan = H / 2 / tanV;
    const sx = W / 2 + e.cx * pxPerTan;
    const sy = H / 2 - e.cy * pxPerTan;
    const ax = ins.left + availW / 2;
    const ay = ins.top + availH / 2;
    cam.setViewOffset(W, H, sx - ax, sy - ay, W, H);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    this.cameraDirty = false;
  }

  resize() {
    const W = this.container.clientWidth;
    const H = this.container.clientHeight;
    if (!W || !H) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(W, H, false);
    this.cameraDirty = true;
    if (this.bounds.length) {
      this.fitCamera();
      this.renderer.render(this.scene, this.camera);
    }
  }

  // ---------------------------------------------------------------- picking

  setRay(clientX, clientY) {
    if (this.cameraDirty) this.fitCamera();
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  /** The tile under a screen point (client px), or null. */
  pickTile(clientX, clientY) {
    this.setRay(clientX, clientY);
    const hits = this.raycaster.intersectObjects(this.tiles, true);
    const local = new THREE.Vector3();
    for (const hit of hits) {
      let o = hit.object;
      while (o && o.name !== 'tile') o = o.parent;
      if (!o) continue;
      // The ray does not know about clipping: only a hit inside the tile's footprint is on a part that is drawn.
      o.worldToLocal(local.copy(hit.point));
      if (Math.abs(local.x) > 0.501 || Math.abs(local.z) > 0.501) continue;
      return { pos: o.userData.pos, tileId: o.userData.tileId };
    }
    return null;
  }

  /** Where a screen point meets the board top: the position and tile-local x, z in 0..1, or null. */
  groundHit(clientX, clientY, clampTo = null) {
    this.setRay(clientX, clientY);
    const hit = this.raycaster.ray.intersectPlane(new THREE.Plane(UP, -(TOP_Y * LOOSE + FLOAT)), new THREE.Vector3());
    if (!hit) return null;
    let col = Math.round(hit.x / CELL + (this.cols - 1) / 2);
    let row = Math.round(hit.z / CELL + (this.rows - 1) / 2);
    if (clampTo != null) {
      col = clampTo % this.cols;
      row = Math.floor(clampTo / this.cols);
    }
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return null;
    const pos = row * this.cols + col;
    const s = this.slot(pos);
    const tile = this.atPos[pos];
    const size = CELL * (tile ? tile.scale.x || LOOSE : LOOSE);
    let x = (hit.x - s.x) / size + 0.5;
    let z = (hit.z - s.z) / size + 0.5;
    if (clampTo == null && (x < 0 || x > 1 || z < 0 || z > 1)) return null;
    x = clamp(x, 0, 1);
    z = clamp(z, 0, 1);
    return { pos, x, z };
  }

  /** Screen point (px inside the container) of a board position, a little above the tile top. */
  projectTile(pos, lift = 0.15) {
    if (this.cameraDirty) this.fitCamera();
    const v = this.slot(pos).setY(lift).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.container.clientWidth, y: ((1 - v.y) / 2) * this.container.clientHeight };
  }

  /** Client-px anchors of every prop on the board, for the editor's nearest-prop pick. */
  propAnchors() {
    if (this.cameraDirty) this.fitCamera();
    const rect = this.canvas.getBoundingClientRect();
    const out = [];
    const v = new THREE.Vector3();
    this.board.updateMatrixWorld(true);
    for (const tile of this.tiles) {
      tile.userData.propObjects.forEach((obj, propIndex) => {
        if (!obj) return;
        obj.getWorldPosition(v);
        v.y += 0.1;
        v.project(this.camera);
        out.push({
          tileId: tile.userData.tileId,
          propIndex,
          x: rect.left + ((v.x + 1) / 2) * rect.width,
          y: rect.top + ((1 - v.y) / 2) * rect.height,
        });
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- editor hooks

  rebuildTile(tileId, tile) {
    const g = this.tiles[tileId];
    if (!g) return;
    setGround(g, tile, this.config);
    fillProps(g, tile);
  }

  moveProp(tileId, propIndex, prop, ground) {
    const g = this.tiles[tileId];
    const obj = g && g.userData.propObjects[propIndex];
    if (obj) placeProp(obj, prop, ground);
  }

  /** Rings a prop (editor selection); pass nulls to hide the ring. */
  setMarker(tileId, propIndex) {
    this._marked = tileId == null || propIndex == null ? null : { tileId, propIndex };
    if (!this._marked) this.marker.visible = false;
  }

  /** Tints one tile's rim (editor: the tile being worked on); null clears it. */
  highlightTile(tileId) {
    for (const tile of this.tiles) {
      tile.userData.selected = tile.userData.tileId === tileId;
      this.paintRim(tile);
    }
  }

  // ---------------------------------------------------------------- frame

  /** Puts a tile where its state says and keeps its clipping planes on its footprint. */
  poseTile(tile, u) {
    const s = u.grow * u.sx;
    const px = u.x + u.shake;
    tile.position.set(px, u.y + u.float, u.z);
    tile.scale.set(s, u.grow * u.sy, s);
    const half = (CELL / 2) * s;
    u.planes[0].constant = half - px;
    u.planes[1].constant = half + px;
    u.planes[2].constant = half - u.z;
    u.planes[3].constant = half + u.z;
  }

  advance(dt) {
    this.time += dt;
    for (const tw of [...this.tweens]) {
      if (!this.tweens.has(tw)) continue;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.seconds);
      tw.fn(tw.ease(k));
      if (k >= 1) {
        this.tweens.delete(tw);
        if (tw === this._yawTween) this._yawTween = null;
        if (tw === this._insetTween) this._insetTween = null;
        tw.resolve();
      }
    }

    this.party += (this.partyTarget - this.party) * Math.min(1, dt * 6);
    const env = { t: this.time, party: this.party > 0.01 ? this.party : 0 };
    const flicker = 0.86 + Math.sin(this.time * 9.1) * 0.07 + Math.sin(this.time * 14.7) * 0.05 + Math.sin(this.time * 3.3) * 0.04;
    for (const tile of this.tiles) {
      const u = tile.userData;
      this.poseTile(tile, u);
      // How long ago this tile's face was finished, -1 until then: props time their finale by it.
      env.since = u.doneAt == null ? -1 : this.time - u.doneAt;
      for (const entry of u.ticks) entry.tick(env, entry.phase);
      for (const m of u.flickers) m.emissiveIntensity = m.userData.base * flicker;
    }
    updateWater(this.time);

    if (this._marked) {
      const g = this.tiles[this._marked.tileId];
      const obj = g && g.userData.propObjects[this._marked.propIndex];
      if (obj) {
        obj.getWorldPosition(this.marker.position);
        this.marker.position.y = g.position.y + 0.035;
        const s = 1 + Math.sin(this.time * 5) * 0.06;
        this.marker.scale.set(s, s, s);
        this.marker.visible = true;
      } else {
        this.marker.visible = false;
      }
    }

    if (this.cameraDirty) this.fitCamera();
    if (this.onFrame) this.onFrame(dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this.resizeObserver.disconnect();
    this.clearLevel();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
