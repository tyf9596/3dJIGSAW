// A solid of square panels that can fold flat into one map: the cube, and longer solids.
//
// The panels are hinged the way a paper model is. Each panel group is laid out in map ("net")
// coordinates and hangs from a pivot on the edge it shares with its parent (logic/cube.js gives
// the tree). One angle, `fold`, turns every hinge: at 90 degrees the panels close into the solid,
// at 0 they lie flat as the map. Tiles are children of the panel they sit on, so they need no
// knowledge of any of this; while a tile flies between two slots it is handed to the board root
// and steered in world space. A face is one flat side of the folded solid: one panel on the cube,
// two side by side on a longer solid.
import * as THREE from 'three';
import { JigsawLayer, LIFT } from './JigsawLayer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { P, G, TOP_Y, WATER_Y, setStyle, getStyle, tileInset } from './kit.js';
import { buildTile, setDormant, mergeStatic, THIN_BOTTOM, LOOSE, FLOAT } from './tiles.js';
import { buildProp, levelOf, hasProp } from './props/index.js';
import { makeLayout } from '../logic/cube.js';

const HALF = 1; // half a panel's edge: a panel is 2 × 2 tiles, and the map lies this high
const RIGHT = Math.PI / 2;
const TILE_Y = -THIN_BOTTOM; // a tile's origin sits this far above the face it lies on
const PLATE = '#4b3554';
const PLATE_GEO = new THREE.BoxGeometry(2, 0.12, 2);
const clamp = THREE.MathUtils.clamp;

const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeOutBack = (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
const linear = (k) => k;
const bounce = (k) => {
  const n = 7.5625;
  const d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};
const ATLAS_CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [0, 0]];
const ATLAS_PITCH = 0.98;

/** What the flat city shows by default around a level: its own net and a little of its neighbours. */
function atlasViewOf(layout) {
  const { x0, x1, z0, z1 } = layout.bounds;
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2 + 1.5, hz: (z1 - z0) / 2 + 1.3 };
}

/**
 * Where a panel hinges: the pivot on the map (the middle of the edge it shares with its parent, in
 * tiles), the axis it turns about and which way. The root has no hinge; a `flat` panel has one
 * that never turns.
 */
function hingeOf(panel, parent) {
  if (!parent) return { at: [panel.origin[0] + 1, panel.origin[1] + 1], axis: null, sign: 0 };
  const dx = panel.at[0] - parent.at[0];
  const dz = panel.at[1] - parent.at[1];
  return { at: [parent.origin[0] + 1 + dx, parent.origin[1] + 1 + dz], axis: dz ? 'x' : 'z', sign: panel.flat ? 0 : dz || -dx };
}

// ---- face views (see the camera section of CubeLayer)
const VIEW_EL = 0.78; // how far above the table face's plane the camera stands, in radians
const VIEW_AZ = 0.14; // and how far round toward the face on the right: a sliver of it, for depth
const SHOT_EL = 0.62; // the close-up stands a little lower and further round
const SHOT_AZ = 0.5;
const ORIGIN = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Orientation of a camera that sees a face as a table top: `n` is the face's outward normal and
 * `s` the direction in the face's plane that points down the screen, toward the camera.
 */
function viewQuat(n, s, az = VIEW_AZ, el = VIEW_EL) {
  const r = new THREE.Vector3().crossVectors(n, s); // what is seen on the right
  const dir = n.clone().multiplyScalar(Math.sin(el))
    .addScaledVector(s, Math.cos(el) * Math.cos(az))
    .addScaledVector(r, Math.cos(el) * Math.sin(az));
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(dir, ORIGIN, n));
}

/** Orientation of a camera on a plain orbit, world up: heading and height in radians. */
function orbitQuat(yaw, pitch) {
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(dir, ORIGIN, UP));
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
const ORBIT_SPIN = new THREE.Quaternion();
const ORBIT_TIP = new THREE.Quaternion();

// A tile's footprint as four planes, in the tile's own frame. `inset` pulls them in from the edge.
const LOCAL_NORMALS = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
const LOCAL_PLANE = new THREE.Plane();

export class CubeLayer extends JigsawLayer {
  constructor(container, config) {
    super(container, config);
    this.view = new THREE.Quaternion(); // the camera's orientation (see the camera section)
    this.fold = RIGHT;
    this.spread = 0; // 0 the cube, 1 the flat map: blends what the camera frames
    this.wide = 0; // 0 this level's map, 1 the atlas of all levels
    this.shotK = 0; // 0 the orbiting camera, 1 the close-up of `shotFace`
    this.shotFace = null;
    this.panels = [];
    this.anchors = [];
    this.plates = [];
    // What measure() works out for the solid of the level in hand.
    this.faceData = [];
    this.views = [];
    this.startView = new THREE.Quaternion();
    this.solidCentre = new THREE.Vector3();
    this.solidSize = HALF;
    this.solidPoints = [];
    this.mapPoints = [];
    this.mapCentre = new THREE.Vector3(0, HALF, 1);
    this.mapReach = 4.2;
    this.homeView = { cx: 0, cz: 1, hx: 4.5, hz: 5.3 };
    this.inset = 0;
    this.atlasZoom = 1; // 1 the default framing of the flat city; the player pinches it in and out
    this.atlasPan = new THREE.Vector2(); // and drags it about
    this.atlasView = { ...this.homeView };
    this.atlasShift = [0, 0];
    this.city = null; // the squares and river mouths between the levels (setCity)
    this.atlasExtras = [];
  }

  /**
   * What lies between the levels in the flat city (levels.js loadCities). Set before the city is
   * first shown. Another city is another map: the one already built is dropped, and the next
   * showing builds its own from the levels it is given.
   */
  setCity(city) {
    if (city === this.city) return;
    this.city = city;
    if (!this.atlas) return;
    this.atlas.removeFromParent();
    // Merged meshes own their geometry (they carry vertex colours); the rest is shared and stays.
    this.atlas.traverse((o) => {
      if (o.isMesh && o.geometry.attributes.color) o.geometry.dispose();
    });
    this.atlas = null;
    this.atlasLevels = [];
    this.atlasExtras = [];
  }

  // ---------------------------------------------------------------- level

  /**
   * `tiles` are the baked tiles in position order, `layout` the solid's shape (logic/cube.js),
   * order[pos] the solved-tile index sitting at pos. With `flat` the level starts unfolded, lying
   * in the flat city that is still on show (see enterLevel).
   */
  setLevel(payload, order, tiles, layout, { flat = false } = {}) {
    this.clearLevel();
    this.payload = payload;
    this.layout = layout;
    this.cells = layout.cells;
    this.fold = flat ? 0 : RIGHT;
    this.spread = flat ? 1 : 0;
    this.shotK = 0;
    this.shotFace = null;
    this.partyTarget = 0;
    if (!flat) this.hideAtlas();
    this.applyStyle(payload.style);

    const net = new THREE.Group();
    net.name = 'net';
    net.position.y = HALF;
    this.board.add(net);
    this.net = net;

    // Panel groups. Their local frame is the map's: x east, z south, y out of the panel.
    this.panels = [];
    for (const spec of layout.panels) {
      const parent = spec.parent >= 0 ? this.panels[spec.parent] : null;
      const hinge = hingeOf(spec, parent ? layout.panels[spec.parent] : null);
      const group = new THREE.Group();
      group.name = `panel:${spec.id}`;
      // `origin` is where this group's own origin lies on the map.
      const origin = new THREE.Vector2(hinge.at[0], hinge.at[1]);
      if (parent) {
        group.position.set(origin.x - parent.origin.x, 0, origin.y - parent.origin.y);
        parent.group.add(group);
      } else {
        group.position.set(origin.x, 0, origin.y);
        net.add(group);
      }
      const centre = new THREE.Vector3(spec.origin[0] + 1 - origin.x, 0, spec.origin[1] + 1 - origin.y);
      // Always a plain block, whatever the look: rounded plates would leave the solid open along its edges.
      const plate = P(PLATE_GEO, PLATE, centre.x, -0.06, centre.z);
      plate.userData.plate = true;
      group.add(plate);
      this.plates.push(plate);
      this.panels.push({ id: spec.id, face: spec.face, group, hinge, origin, centre });
    }
    this.measure();

    this.anchors = layout.cells.map((cell) => {
      const panel = this.panels[cell.panel];
      const anchor = new THREE.Object3D();
      anchor.position.set(cell.x + 0.5 - panel.origin.x, TILE_Y, cell.z + 0.5 - panel.origin.y);
      panel.group.add(anchor);
      return anchor;
    });

    this.inset = tileInset();
    this.tiles = tiles.map((tile, id) => {
      const face = payload.faces[layout.faces[layout.cells[id].face]];
      const g = buildTile(tile, this.config, { thin: true, edge: face.edge, merge: true });
      g.userData.tileId = id;
      g.userData.free = false;
      return g;
    });
    this.setOrder(order);

    const shadow = this.sun.shadow.camera;
    shadow.near = 1;
    shadow.far = 60;
    this.frameShadow();
    this.cameraDirty = true;
  }

  /**
   * Folds the solid shut for a moment and notes what the camera needs to know about it: where each
   * face is and which way it looks, the views of it, and the points that must stay in the frame,
   * folded and flat.
   */
  measure() {
    const keep = this.fold;
    this.fold = RIGHT;
    this.applyFold();
    const q = new THREE.Quaternion();
    const box = new THREE.Box3();
    this.faceData = this.layout.faces.map(() => ({ centre: new THREE.Vector3(), normal: null, south: null, east: null, long: null, parts: [] }));
    for (const panel of this.panels) {
      const face = this.faceData[panel.face];
      const centre = panel.centre.clone().applyMatrix4(panel.group.matrixWorld);
      panel.group.getWorldQuaternion(q);
      const axis = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q).round();
      const east = axis(1, 0, 0);
      const south = axis(0, 0, 1);
      face.parts.push(centre);
      if (!face.normal) Object.assign(face, { normal: axis(0, 1, 0), south, east });
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box.expandByPoint(centre.clone().addScaledVector(east, dx).addScaledVector(south, dz));
    }
    for (const face of this.faceData) {
      for (const c of face.parts) face.centre.add(c);
      face.centre.divideScalar(face.parts.length);
      // A face of two panels is twice as long one way: the close-up looks along that length.
      if (face.parts.length > 1) face.long = face.parts[1].clone().sub(face.parts[0]).normalize();
    }
    box.getCenter(this.solidCentre);
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    this.solidSize = Math.max(half.x, half.y, half.z);
    // In frame when folded: the corners, a little proud, and a point well out from each side for
    // what stands on it.
    this.solidPoints = [];
    for (const x of [-1, 0, 1]) {
      for (const y of [-1, 0, 1]) {
        for (const z of [-1, 0, 1]) {
          const n = Math.abs(x) + Math.abs(y) + Math.abs(z);
          if (n !== 1 && n !== 3) continue;
          const out = n === 3 ? 0.42 : 1.3;
          this.solidPoints.push(new THREE.Vector3(x * (half.x + out), y * (half.y + out), z * (half.z + out)).add(this.solidCentre));
        }
      }
    }
    // In frame when flat: the map's corners, and the same again at the height of its landmarks.
    const { x0, x1, z0, z1 } = this.layout.bounds;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const flat = [[x0 - 0.2, z0 - 0.2], [x1 + 0.2, z0 - 0.2], [x0 - 0.2, z1 + 0.2], [x1 + 0.2, z1 + 0.2], [cx - 1.2, z0 - 0.2], [cx + 1.2, z1 + 0.2], [cx, cz]];
    this.mapPoints = this.solidPoints.map((_, i) => {
      const [x, z] = flat[i % flat.length];
      return new THREE.Vector3(x, i < 7 ? HALF : HALF + 1.1, z);
    });
    this.mapCentre.set(cx, HALF, cz);
    this.mapReach = Math.max(x1 - x0, z1 - z0) / 2 + 0.2;
    this.homeView = atlasViewOf(this.layout);
    // The face views: every face as the table, with each of its four edges nearest the camera.
    this.views = [];
    this.faceData.forEach((face, f) => {
      for (const s of [face.south, face.east, face.south.clone().negate(), face.east.clone().negate()]) {
        this.views.push({ f, s, r: new THREE.Vector3().crossVectors(face.normal, s), q: viewQuat(face.normal, s) });
      }
    });
    this.startView = viewQuat(this.faceData[0].normal, this.faceData[0].long ? this.faceData[0].east : this.faceData[0].south);
    this.fold = keep;
    this.applyFold();
  }

  clearLevel() {
    for (const t of this.tiles) t.removeFromParent();
    super.clearLevel();
    this.panels = [];
    this.anchors = [];
    this.plates = [];
    this.net = null;
  }

  applyFold() {
    for (const panel of this.panels) {
      if (!panel.hinge.axis) continue;
      panel.group.rotation[panel.hinge.axis] = this.fold * panel.hinge.sign;
    }
    this.board.updateMatrixWorld(true);
  }

  frameShadow() {
    const reach = (3.2 + this.solidSize) * (1 - this.spread) + (this.mapReach + 3.4) * this.spread + this.wide * 9;
    const cam = this.sun.shadow.camera;
    cam.left = -reach;
    cam.right = reach;
    cam.top = reach;
    cam.bottom = -reach;
    cam.updateProjectionMatrix();
  }

  /**
   * The look of the level about to be built (kit.js): '' flat-shaded, 'clay' rounded and matte.
   * Clay also gets a soft all-round light of its own, which the flat look does not use.
   */
  applyStyle(style) {
    const clay = setStyle(style) === 'clay';
    if (clay && !this.softLight) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.softLight = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }
    this.scene.environment = clay ? this.softLight : null;
    this.scene.environmentIntensity = 0.22;
    // Matte clay wants less light from all round and more from the key, so that forms turn.
    if (!this.lights) {
      this.lights = this.scene.children.filter((o) => o.isLight).map((light) => ({ light, base: light.intensity }));
    }
    for (const { light, base } of this.lights) {
      light.intensity = base * (!clay ? 1 : light.isHemisphereLight ? 0.52 : light === this.sun ? 0.98 : 0.6);
    }
  }

  /** Puts a tile into a slot: child of that face, resting on its anchor. */
  seat(tile, pos) {
    const u = tile.userData;
    const anchor = this.anchors[pos];
    anchor.parent.add(tile);
    tile.quaternion.identity();
    u.pos = pos;
    u.x = anchor.position.x;
    u.z = anchor.position.z;
    u.y = 0;
    u.free = false;
    this.atPos[pos] = tile;
  }

  /** World pose of a slot, a little proud of the face by `lift`. */
  slotPose(pos, lift = 0) {
    const anchor = this.anchors[pos];
    anchor.updateWorldMatrix(true, false);
    const position = new THREE.Vector3(0, lift, 0).applyMatrix4(anchor.matrixWorld);
    const quaternion = anchor.getWorldQuaternion(new THREE.Quaternion());
    return { position, quaternion };
  }

  /**
   * Flies a tile from where it is to a slot, swinging out round the cube so that it never
   * passes through it. Resolves when the tile has been seated.
   */
  fly(tile, pos, seconds, bulge) {
    const u = tile.userData;
    this.cancel(tile, 'move');
    tile.updateWorldMatrix(true, false);
    const from = { position: tile.getWorldPosition(new THREE.Vector3()), quaternion: tile.getWorldQuaternion(new THREE.Quaternion()) };
    const to = this.slotPose(pos, u.float);
    this.board.attach(tile);
    u.free = true;
    // It leaves whatever pieces it had closed up on; where it lands, setChunks says afresh.
    this.cancel(tile, 'join');
    u.jx = 0;
    u.jz = 0;
    u.pos = pos;
    this.atPos[pos] = tile;
    const flight = (u.flight = (u.flight || 0) + 1);
    const centre = this.solidCentre.clone();
    const a = from.position.clone().sub(centre);
    const b = to.position.clone().sub(centre);
    const ra = a.length();
    const rb = b.length();
    const turn = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
    const step = new THREE.Quaternion();
    const none = new THREE.Quaternion();
    return this.run(tile, 'move', seconds, (k) => {
      step.slerpQuaternions(none, turn, k);
      const radius = ra + (rb - ra) * k + Math.sin(Math.PI * k) * bulge;
      tile.position.copy(a).normalize().applyQuaternion(step).multiplyScalar(radius).add(centre);
      tile.quaternion.slerpQuaternions(from.quaternion, to.quaternion, k);
    }, easeInOut).then(() => {
      // A newer flight (a reshuffle mid-air) takes over; only the latest one seats the tile.
      if (u.flight === flight && this.atPos[pos] === tile) this.seat(tile, pos);
    });
  }

  setOrder(order, { animate = false } = {}) {
    const jobs = [];
    for (let pos = 0; pos < order.length; pos++) {
      const tile = this.tiles[order[pos]];
      if (!tile) continue;
      const stays = tile.parent && tile.userData.pos === pos && !tile.userData.free;
      if (!animate || !tile.parent) {
        this.cancel(tile, 'move');
        this.seat(tile, pos);
      } else if (!stays) {
        jobs.push(this.fly(tile, pos, 0.62 + (pos % 5) * 0.05, 0.55 + (pos % 3) * 0.3));
      } else {
        this.atPos[pos] = tile;
      }
    }
    return Promise.all(jobs);
  }

  intro() {
    const jobs = [];
    for (let pos = 0; pos < this.atPos.length; pos++) {
      const tile = this.atPos[pos];
      const u = tile.userData;
      u.sx = u.sy = 0.001;
      const cell = this.cells[pos];
      jobs.push(this.delay(cell.panel * 0.07 + cell.slot * 0.03).then(() => this.run(tile, 'scale', 0.42, (k) => {
        u.sx = u.sy = Math.max(0.001, k);
      }, easeOutBack)));
    }
    return Promise.all(jobs);
  }

  // ---------------------------------------------------------------- tiles

  poseTile(tile, u) {
    const s = u.grow * u.sx;
    tile.scale.set(s, u.grow * u.sy, s);
    if (!u.free) tile.position.set(u.x + u.shake + u.jx, TILE_Y + u.y + u.float, u.z + u.jz);
    // The tile may be on any face, mid-flight or mid-unfold: carry its footprint planes with it.
    tile.updateWorldMatrix(true, false);
    for (let i = 0; i < 4; i++) u.planes[i].copy(LOCAL_PLANE.set(LOCAL_NORMALS[i], 0.5 - this.inset)).applyMatrix4(tile.matrixWorld);
  }

  async swap(a, b) {
    const A = this.atPos[a];
    const B = this.atPos[b];
    await Promise.all([this.fly(A, b, 0.46, 1.05), this.fly(B, a, 0.46, 0.55)]);
    for (const t of [A, B]) {
      t.userData.selected = false;
      this.paintRim(t);
      this.land(t);
    }
    this.selectedTile = null;
    this.selectedTiles = [];
  }

  // ---------------------------------------------------------------- chunks: pieces that fit each other

  select(pos) {
    this.selectChunk(pos == null ? null : [pos]);
  }

  /** Lifts and lights every tile of a chunk (or puts the lifted ones back down, with null). */
  selectChunk(positions) {
    for (const tile of this.selectedTiles || []) {
      tile.userData.selected = false;
      this.paintRim(tile);
      this.liftTo(tile, 0, 0.16, easeOut);
    }
    this.selectedTiles = (positions || []).map((pos) => this.atPos[pos]).filter(Boolean);
    this.selectedTile = this.selectedTiles[0] || null;
    for (const tile of this.selectedTiles) {
      tile.userData.selected = true;
      this.paintRim(tile);
      this.liftTo(tile, LIFT, 0.22, easeOutBack);
    }
  }

  /**
   * Draws the tiles of each chunk as one piece. A loose tile is drawn a little small, which leaves
   * a gap all round it; the tiles of a chunk close up on the chunk's middle instead, so the gaps
   * between them shut and the gap runs round the chunk as a whole.
   */
  setChunks(chunks) {
    const want = new Map();
    for (const chunk of chunks) {
      let cx = 0;
      let cz = 0;
      for (const pos of chunk) {
        cx += this.cells[pos].x + 0.5;
        cz += this.cells[pos].z + 0.5;
      }
      cx /= chunk.length;
      cz /= chunk.length;
      for (const pos of chunk) {
        const tile = this.atPos[pos];
        if (tile) want.set(tile, [(cx - this.cells[pos].x - 0.5) * (1 - LOOSE), (cz - this.cells[pos].z - 0.5) * (1 - LOOSE)]);
      }
    }
    for (const tile of this.tiles) {
      const u = tile.userData;
      const [jx, jz] = want.get(tile) || [0, 0];
      const fx = u.jx;
      const fz = u.jz;
      if (Math.abs(jx - fx) < 1e-4 && Math.abs(jz - fz) < 1e-4) continue;
      this.run(tile, 'join', 0.2, (k) => {
        u.jx = fx + (jx - fx) * k;
        u.jz = fz + (jz - fz) * k;
      }, easeOut);
    }
  }

  /** A small hop, all together: "these now make one piece". */
  hopChunk(chunk) {
    for (const pos of chunk) {
      const tile = this.atPos[pos];
      if (!tile || tile.userData.free) continue;
      const u = tile.userData;
      this.run(tile, 'scale', 0.3, (k) => {
        const s = Math.sin(k * Math.PI);
        u.sx = 1 + s * 0.05;
        u.sy = 1 + s * 0.3;
      }, linear);
    }
  }

  /**
   * Flies tiles to new places, all at once: `moves` are [from, to] positions. The first `lead` of
   * them are the chunk in hand, which goes over the top in one piece; the tiles it lands on come
   * back underneath it. Resolves once all are down.
   */
  async carry(moves, lead = moves.length) {
    const flights = moves.map(([from, to]) => [this.atPos[from], to]);
    await Promise.all(flights.map(([tile, to], i) => this.fly(tile, to, 0.5, i < lead ? 1.05 : 0.45)));
    for (const [tile] of flights) {
      tile.userData.selected = false;
      this.paintRim(tile);
      this.land(tile);
    }
    this.selectedTile = null;
    this.selectedTiles = [];
  }

  /** Starts the clock that the props of a finished face time their finale by (see JigsawLayer.advance). */
  playFinale(face) {
    for (const pos of this.layout.positionsOf(face)) {
      const tile = this.atPos[pos];
      if (tile) tile.userData.doneAt = this.time;
    }
  }

  /** A face's tiles bounce one after another: "this face is done". */
  pulseFace(face) {
    this.layout.positionsOf(face).forEach((pos, i) => {
      const tile = this.atPos[pos];
      if (!tile) return;
      const u = tile.userData;
      this.delay(0.12 + i * 0.07).then(() => this.run(tile, 'move', 0.5, (k) => {
        u.y = Math.sin(Math.PI * k) * 0.16;
      }, easeOut));
    });
  }

  // ---------------------------------------------------------------- camera

  /**
   * The camera's orientation is one quaternion, `view`. On the cube it rests in a face view: one
   * face lies like a table top with the camera above its near edge, a second face hangs below it,
   * and whatever stands on the table face stands upright on screen, whichever face of the cube it
   * is. Every move between views is the single shortest turn from one orientation to the other,
   * so the cube never swings round the long way. The player turns the cube freely by dragging and
   * it stays as left; the camera goes to a face view only when the game turns it (a new wave, a
   * face finished).
   */
  viewAxes() {
    if (!this.view) return super.viewAxes(); // the base constructor may ask before `view` exists
    return { dir: new THREE.Vector3(0, 0, 1).applyQuaternion(this.view), up: new THREE.Vector3(0, 1, 0).applyQuaternion(this.view) };
  }

  stopTurn() {
    if (this._turn) {
      this.tweens.delete(this._turn);
      this._turn.resolve();
      this._turn = null;
    }
  }

  /** Eases the orientation to `to` the short way. `also(k)` runs alongside it (the close-up's blend). */
  turnView(to, seconds = 0.7, also) {
    this.stopTurn();
    const from = this.view.clone();
    if (!also && from.angleTo(to) < 0.01) {
      this.view.copy(to);
      this.cameraDirty = true;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this._turn = {
        t: 0, seconds, ease: easeInOut, resolve,
        fn: (k) => {
          this.view.slerpQuaternions(from, to, k);
          if (also) also(k);
          this.cameraDirty = true;
        },
      };
      this.tweens.add(this._turn);
    });
  }

  /**
   * The view that best shows the faces still to be done (`open`): the nearest one that has such a
   * face as its table, preferring a view in which a second and a third of them are in sight too.
   */
  bestView(open) {
    let best = null;
    let least = Infinity;
    for (const v of this.views) {
      if (!open.includes(v.f)) continue;
      const seen = (dir) => open.some((g) => g !== v.f && this.faceData[g].normal.dot(dir) > 0.9);
      const side = seen(v.r) ? 1 : seen(v.r.clone().negate()) ? -1 : 0;
      const q = viewQuat(this.faceData[v.f].normal, v.s, side ? side * 0.42 : VIEW_AZ);
      // A long face is best looked at along its length: it stands tall on an upright screen.
      const lengthwise = this.faceData[v.f].long && Math.abs(v.s.dot(this.faceData[v.f].long)) > 0.9;
      const cost = this.view.angleTo(q) - (seen(v.s) ? 1.2 : 0) - (side ? 0.3 : 0) - (lengthwise ? 1.5 : 0);
      if (cost < least) {
        least = cost;
        best = q;
      }
    }
    return best;
  }

  /**
   * The nearest view, of those that have `face` as the table when one is given, and of those that
   * look along `along` when that is given (the length of a long face).
   */
  nearestView(face = null, az = VIEW_AZ, el = VIEW_EL, along = null) {
    let best = null;
    let least = Infinity;
    for (const v of this.views) {
      if (face != null && v.f !== face) continue;
      if (along && Math.abs(v.s.dot(along)) < 0.9) continue;
      const q = az === VIEW_AZ && el === VIEW_EL ? v.q : viewQuat(this.faceData[v.f].normal, v.s, az, el);
      const angle = this.view.angleTo(q);
      if (angle < least) {
        least = angle;
        best = q;
      }
    }
    return best;
  }

  /** Turns the cube to the faces still to be done: the start of a wave, a face just finished. */
  viewFaces(open, seconds = 0.8) {
    const q = this.bestView(open);
    return q ? this.turnView(q, seconds) : Promise.resolve();
  }

  /** Brings one face up as the table. */
  focusFace(face, seconds = 0.7) {
    return this.turnView(this.nearestView(face), seconds);
  }

  orbitStart() {
    // The close-up and the flat map are not turned by hand.
    this._orbit = this.shotFace == null && this.spread < 0.5 ? this.view.clone() : null;
    if (!this._orbit) return;
    this.stopTurn();
    // Sideways turns go about the face that is the table right now, so what stands on it stays
    // upright. The table is the face that points both up the screen and toward the camera; taking
    // the two together keeps the choice steady from a low view right up to looking straight down.
    const { up, dir } = this.viewAxes();
    const lean = up.add(dir);
    this._spin = this.faceData.map((face) => face.normal).reduce((best, n) => (n.dot(lean) > best.dot(lean) ? n : best));
  }

  /**
   * Drag turns the cube freely and it stays where it is left: sideways spins it about the table
   * face, like a turntable, and up and down tips it over toward or away from the camera.
   */
  orbitMove(dx, dy = 0) {
    if (!this._orbit) return;
    ORBIT_SPIN.setFromAxisAngle(this._spin, -dx * 0.0085);
    ORBIT_TIP.setFromAxisAngle(X_AXIS, -dy * 0.0075);
    this.view.copy(ORBIT_SPIN).multiply(this._orbit).multiply(ORBIT_TIP);
    this.cameraDirty = true;
  }

  orbitEnd() {
    this._orbit = null;
  }

  resetCamera() {
    this.stopTurn();
    this.view.copy(this.startView);
    this.cameraDirty = true;
  }

  /** Dev: the camera on a plain orbit, world up, at a heading in degrees. */
  holdAt(degrees) {
    this.stopTurn();
    this.view.copy(orbitQuat(THREE.MathUtils.degToRad(degrees), 0.5));
    this.cameraDirty = true;
  }

  /** Dev: eases the camera to plain orbit angles, world up. */
  turnTo(yaw, pitch, seconds = 0.7) {
    return this.turnView(orbitQuat(yaw || 0, pitch), seconds);
  }

  /** The finale: every hinge opens and the cube lies flat as one map, seen from above. */
  async unfold(seconds = 2.6) {
    this.stopTurn();
    this.partyTarget = 1;
    const from = this.view.clone();
    const to = orbitQuat(0, 1.02);
    await this.tween(seconds, (k) => {
      this.fold = RIGHT * (1 - k);
      this.spread = k;
      this.view.slerpQuaternions(from, to, Math.min(1, k * 1.6));
      this.applyFold();
      this.frameShadow();
      this.cameraDirty = true;
    }, easeInOut);
    this.partyTarget = 0.4;
  }

  /** Back to the cube at once (a new level, a reshuffle). */
  refold() {
    this.fold = RIGHT;
    this.spread = 0;
    this.shotK = 0;
    this.shotFace = null;
    this.hideAtlas();
    this.applyFold();
    this.frameShadow();
    this.cameraDirty = true;
  }

  fitCamera() {
    const k = this.spread;
    const w = this.wide;
    this.target.copy(this.solidCentre).lerp(this.mapCentre, k);
    this.bounds = this.solidPoints.map((p, i) => p.clone().lerp(this.mapPoints[i], k));
    if (w > 0 && this.atlasPoints) {
      this.target.lerp(this.atlasTarget, w);
      this.bounds.forEach((p, i) => p.lerp(this.atlasPoints[i], w));
    }
    super.fitCamera();
    // The key light rides with the camera, in front of it, above and to its left, so that the
    // table face and the face below it are both lit whichever way the cube is turned.
    const { dir, up } = this.viewAxes();
    const right = new THREE.Vector3().crossVectors(up, dir);
    this.sun.position.copy(dir).multiplyScalar(0.8).addScaledVector(up, 0.35).addScaledVector(right, -0.45)
      .normalize().multiplyScalar(24).add(this.target);
    this.sun.target.position.copy(this.target);
    if (this.shotK > 0 && this.shotFace != null) this.applyShot();
    this.sun.target.updateMatrixWorld();
  }

  /**
   * The close-up of a finished face. showFace has already turned the cube so that the face is the
   * table; the close-up keeps that orientation and only comes nearer, aimed at the face instead of
   * at the cube's centre. `shotK` blends from the cube's framing (0) to the close-up (1).
   */
  applyShot() {
    const face = this.faceData[this.shotFace];
    const cam = this.camera;
    const W = this.container.clientWidth;
    const H = this.container.clientHeight;
    // Aim part of the way up whatever stands on the face, so a tall landmark and a flat spread
    // are both held in the middle of the frame.
    const tall = Math.min(2, this.shotHeight || 0.6);
    const lift = clamp(0.2 + 0.25 * tall, 0.3, 0.65);
    const focus = face.centre.clone().addScaledVector(face.normal, lift);
    const { dir } = this.viewAxes();
    const ins = this.insets;
    const availW = Math.max(40, W - ins.left - ins.right);
    const availH = Math.max(40, H - ins.top - ins.bottom);
    const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const limit = Math.min(tanV * (availW / H), tanV * (availH / H)) * 0.96;
    // Close on purpose: the face's corners leave the frame, what stands on it fills it.
    const reach = (face.long ? 1.55 : 0.92) + 0.02 * tall;
    const distance = (reach * Math.sqrt(1 + limit * limit)) / limit;
    const k = this.shotK;
    cam.position.lerp(focus.clone().addScaledVector(dir, distance), k);
    const ox = W / 2 - (ins.left + availW / 2);
    const oy = H / 2 - (ins.top + availH / 2);
    cam.setViewOffset(W, H, cam.view.offsetX + (ox - cam.view.offsetX) * k, cam.view.offsetY + (oy - cam.view.offsetY) * k, W, H);
    cam.near = 0.5;
    cam.far = 120;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  /**
   * Goes to the close-up of a face: the cube turns the short way until the face is the table
   * (if it is the table already, it does not turn at all) while the camera comes in.
   */
  showFace(face, seconds = 0.9) {
    this.shotFace = face;
    // How far the face's scenery stands out of it, which the close-up frames (see applyShot).
    const box = new THREE.Box3();
    const { normal: n, centre, long } = this.faceData[face];
    let tall = 0;
    for (const pos of this.layout.positionsOf(face)) {
      const tile = this.atPos[pos];
      if (!tile) continue;
      box.setFromObject(tile.userData.props);
      if (!box.isEmpty()) tall = Math.max(tall, Math.max(box.max.dot(n), box.min.dot(n)) - centre.dot(n) - TILE_Y);
    }
    this.shotHeight = clamp(tall, 0.2, 2.2);
    // A long face is looked at along its length, which is the way it fits an upright screen.
    const to = this.nearestView(face, long ? 0.3 : SHOT_AZ, SHOT_EL, long);
    const from = this.shotK;
    return this.turnView(to, seconds + Math.min(0.5, this.view.angleTo(to) * 0.2), (k) => {
      this.shotK = from + (1 - from) * k;
    });
  }

  /**
   * Backs out of the close-up and, in the same move, turns on to the faces still to be done
   * (`open`). With none left it settles into the plain view of the face it was showing.
   */
  async leaveFace(seconds = 0.6, open = []) {
    const from = this.shotK;
    const to = this.bestView(open) || this.nearestView(this.shotFace);
    await this.turnView(to, seconds + Math.min(0.5, this.view.angleTo(to) * 0.2), (k) => {
      this.shotK = from * (1 - k);
    });
    this.shotFace = null;
  }

  // ---------------------------------------------------------------- faces in and out of play

  /** The tile at pos turns bare and grey, flush with its neighbours. */
  sleep(pos) {
    const tile = this.atPos[pos];
    if (!tile) return;
    this.lock(pos, false);
    setDormant(tile, true);
  }

  /** The tile at pos comes into play: what stands on it rises out of the bare plate. */
  awaken(pos, wait = 0) {
    const tile = this.atPos[pos];
    if (!tile || !tile.userData.dormant) return;
    const props = tile.userData.props;
    this.delay(wait).then(() => {
      setDormant(tile, false);
      this.run(tile, 'rise', 0.55, (k) => {
        props.scale.y = Math.max(0.02, k);
      }, easeOutBack);
    });
  }

  /**
   * The tile at pos comes into play as the piece it is: the bare plate goes, and the piece drops
   * onto its face from outside. `home` pieces land flush, the others land loose.
   */
  dropIn(pos, wait = 0, home = false) {
    const tile = this.atPos[pos];
    if (!tile) return;
    const u = tile.userData;
    this.delay(wait).then(() => {
      if (this.atPos[pos] !== tile || !u.dormant) return;
      setDormant(tile, false);
      u.props.scale.y = 1;
      if (home) this.lock(pos, false);
      else this.loosen(pos);
      u.y = 1.5;
      this.run(tile, 'drop', 0.62, (k) => {
        u.y = (1 - bounce(k)) * 1.5;
        u.sx = u.sy = 0.55 + 0.45 * Math.min(1, k * 2.5);
      }, linear);
    });
  }

  /** A home tile becomes a loose piece again (the start of its wave, a reshuffle). */
  loosen(pos) {
    const tile = this.atPos[pos];
    if (!tile) return;
    const u = tile.userData;
    this.cancel(tile, 'grow');
    u.locked = false;
    u.selected = false;
    u.doneAt = null;
    u.grow = LOOSE;
    u.float = FLOAT;
    this.paintRim(tile);
  }

  // ---------------------------------------------------------------- the flat map of all levels

  /**
   * Builds the atlas once: for every level a grey blank in the shape of its unfolded cube, and,
   * on demand, the finished level itself as one merged mesh. Levels sit at their `slot`.
   */
  ensureAtlas(levels) {
    if (this.atlas) return;
    const atlas = new THREE.Group();
    atlas.name = 'atlas';
    atlas.visible = false;
    this.scene.add(atlas);
    this.atlas = atlas;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    this.atlasLevels = levels.map((level) => {
      const [sx, sz] = level.payload.slot;
      const layout = makeLayout(level.payload.solid);
      const group = new THREE.Group();
      group.position.set(sx * 2, 0, sz * 2);
      const blank = new THREE.Group();
      for (const cell of layout.cells) {
        // The same bare studded plates the solid shows before a face comes into play.
        const cx = cell.x + 0.5;
        const cz = cell.z + 0.5;
        blank.add(P(G.box(0.95, 0.1, 0.95), '#cfc9d8', cx, -0.02, cz));
        for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
          blank.add(P(G.cyl(0.13, 0.13, 0.03, 12), '#dcd7e4', cx + dx, 0.045, cz + dz, { noCast: true }));
        }
      }
      x0 = Math.min(x0, sx * 2 + layout.bounds.x0);
      x1 = Math.max(x1, sx * 2 + layout.bounds.x1);
      z0 = Math.min(z0, sz * 2 + layout.bounds.z0);
      z1 = Math.max(z1, sz * 2 + layout.bounds.z1);
      const blanks = mergeStatic(blank, { everything: true });
      group.add(blank);
      atlas.add(group);
      return { level, layout, group, blank, blanks, full: null };
    });
    const base = P(G.box(x1 - x0 + 1.6, 0.2, z1 - z0 + 1.6), '#efe3d0', (x0 + x1) / 2, -0.2, (z0 + z1) / 2);
    const rim = P(G.box(x1 - x0 + 2, 0.16, z1 - z0 + 2), '#d9c8b0', (x0 + x1) / 2, -0.26, (z0 + z1) / 2);
    atlas.add(base, rim);
    this.atlasBox = { x0, x1, z0, z1 };
    this.atlasExtras = this.buildExtras();
    for (const extra of this.atlasExtras) atlas.add(extra.group);
  }

  /** The levels that have a tile on the far side of an edge of the square of side `size` centred on (cx, cz). */
  levelsTouching(cx, cz, size) {
    const reach = size / 2 + 0.5;
    const touch = [];
    this.atlasLevels.forEach((entry, i) => {
      const [sx, sz] = entry.level.payload.slot;
      const hit = entry.layout.cells.some((cell) => {
        const dx = Math.abs(sx * 2 + cell.x + 0.5 - cx);
        const dz = Math.abs(sz * 2 + cell.z + 0.5 - cz);
        return (Math.abs(dx - reach) < 0.01 && dz < size / 2) || (Math.abs(dz - reach) < 0.01 && dx < size / 2);
      });
      if (hit) touch.push(i);
    });
    return touch;
  }

  /**
   * What the flat city has besides its levels: the squares where their streets meet, and a fall
   * of water where the river leaves the plots. Each belongs to the levels it touches and comes
   * into the city with the first of them to be finished.
   */
  buildExtras() {
    const extras = [];
    const city = this.city || { squares: [], mouths: [] };
    for (const square of city.squares) {
      const root = new THREE.Group();
      root.add(P(G.box(2, 0.07, 2), square.edge, 0, -0.059, 0));
      // A square the river runs over is water with its banks in its scene, as a face of a level is.
      if (square.ground === 'water') root.add(P(G.box(2, 0.004, 2), this.config.waterColor, 0, WATER_Y, 0, { noCast: true }));
      else root.add(P(G.box(2, TOP_Y + 0.024, 2), square.ground, 0, (TOP_Y - 0.024) / 2, 0, { noCast: true }));
      this.placeScene(root, square.scene);
      mergeStatic(root, { everything: true });
      const group = new THREE.Group();
      group.position.set(square.cell[0] * 2, 0, square.cell[1] * 2);
      group.add(root);
      group.visible = false;
      extras.push({ group, touch: this.levelsTouching(square.cell[0] * 2, square.cell[1] * 2, 2) });
    }
    for (const mouth of city.mouths) {
      // The river runs off the edge of its plot, falls onto the base of the map and ends in a pool.
      const out = mouth.side === 'east' ? 1 : -1;
      const width = Math.abs(mouth.z1 - mouth.z0);
      const mid = (mouth.z0 + mouth.z1) / 2;
      const floor = -0.1; // the top of the base
      const root = new THREE.Group();
      const water = this.config.waterColor;
      const turn = out > 0 ? 0 : Math.PI;
      root.add(P(G.box(0.05, 0.006, width), water, out * 0.025, WATER_Y - 0.001, 0, { noCast: true }));
      root.add(P(G.box(0.012, WATER_Y - floor, width), '#8fdcf7', out * 0.052, (WATER_Y + floor) / 2, 0, { noCast: true }));
      // A pool as wide as the river and never much longer than a street is wide.
      const pool = width / 2 + 0.07;
      const long = Math.min(0.46, width * 0.8) / pool;
      root.add(P(G.cyl(pool, pool, 0.006, 24, Math.PI), water, out * 0.04, floor + 0.003, 0, { r: [0, turn, 0], s: [long, 1, 1], noCast: true }));
      root.add(P(G.cyl(pool * 0.8, pool * 0.8, 0.005, 20, Math.PI), '#bfeaff', out * 0.045, floor + 0.0075, 0, { r: [0, turn, 0], s: [long * 0.5, 1, 1], noCast: true }));
      for (let i = 0; i < 5; i++) {
        const z = (i / 4 - 0.5) * width * 0.82;
        root.add(P(G.sph(0.03 + (i % 2) * 0.014, 7, 5), '#ffffff', out * (0.075 + (i % 3) * 0.018), floor + 0.012, z, { noCast: true }));
      }
      mergeStatic(root, { everything: true });
      const group = new THREE.Group();
      group.position.set(mouth.x, 0, mid);
      group.add(root);
      group.visible = false;
      // It belongs to the plot the river leaves: the one with a tile just inside the edge.
      const owner = this.atlasLevels.findIndex((entry) => {
        const [sx, sz] = entry.level.payload.slot;
        return entry.layout.cells.some((cell) => Math.abs(sx * 2 + cell.x + 0.5 - (mouth.x - out * 0.5)) < 0.01 && Math.abs(sz * 2 + cell.z + 0.5 - mid) < 0.5);
      });
      extras.push({ group, touch: owner < 0 ? [] : [owner] });
    }
    return extras;
  }

  /** True when the catalogue builds this kind (for the ?dev check of a level's scene). */
  knows(kind) {
    return hasProp(kind);
  }

  /** Stands a scene's objects in `root`, whole: the flat city cuts nothing to a tile. */
  placeScene(root, scene) {
    for (const o of scene) {
      const obj = buildProp(o.kind, o.args, null);
      if (!obj) continue;
      const level = levelOf(o.kind);
      obj.position.set(o.x, (level === 'abs' ? 0 : level === 'water' ? WATER_Y + 0.004 : TOP_Y) + (o.y || 0), o.z);
      obj.rotation.y = THREE.MathUtils.degToRad(o.rotation || 0);
      obj.scale.setScalar(o.scale == null ? 1 : o.scale);
      root.add(obj);
    }
  }

  /**
   * Shows the squares and river mouths that belong to a finished level. Those that only `fresh`
   * (a level being set down just now) brings are returned still hidden, for popIn.
   */
  showExtras(finished, fresh = null) {
    const late = [];
    for (const extra of this.atlasExtras) {
      const known = extra.touch.some((i) => finished.has(i) && i !== fresh);
      const coming = fresh != null && extra.touch.includes(fresh) && finished.has(fresh);
      extra.group.visible = known;
      extra.group.scale.set(1, 1, 1);
      if (!known && coming) late.push(extra);
    }
    return late;
  }

  /** The city fills in round the piece that has just been set down. */
  async popIn(extras) {
    if (!extras.length) return;
    for (const extra of extras) {
      extra.group.scale.set(1, 0.001, 1);
      extra.group.visible = true;
    }
    await this.tween(0.5, (k) => {
      const s = easeOutBack(k);
      for (const extra of extras) extra.group.scale.set(1, Math.max(0.001, s), 1);
    }, linear);
  }

  /** A finished level as it lies unfolded: grounds, plates and every prop, whole and still. */
  buildNet(payload, layout) {
    const root = new THREE.Group();
    const before = getStyle();
    setStyle(payload.style);
    for (const cell of layout.cells) {
      const face = payload.faces[layout.faces[cell.face]];
      const x = cell.x + 0.5;
      const z = cell.z + 0.5;
      root.add(P(G.box(1, 0.07, 1), face.edge, x, -0.059, z));
      if (face.ground === 'water') root.add(P(G.box(1, 0.004, 1), this.config.waterColor, x, WATER_Y, z, { noCast: true }));
      else root.add(P(G.box(1, TOP_Y + 0.024, 1), face.ground, x, (TOP_Y - 0.024) / 2, z, { noCast: true }));
    }
    this.placeScene(root, payload.scene);
    mergeStatic(root, { everything: true });
    setStyle(before);
    return root;
  }

  /**
   * After the cube has unfolded: the camera pulls back to the whole flat city, the finished
   * levels lie in it, and this level's piece is lifted and set down into its place.
   * `finished` is the set of finished level indices, this one included.
   */
  async showAtlas(levels, current, finished) {
    this.ensureAtlas(levels);
    const [sx, sz] = levels[current].payload.slot;
    this.atlasLevels.forEach((entry, i) => {
      const done = finished.has(i) && i !== current;
      if (done && !entry.full) {
        entry.full = this.buildNet(entry.level.payload, entry.layout);
        entry.group.add(entry.full);
      }
      if (entry.full) entry.full.visible = done;
      entry.blank.visible = !finished.has(i);
      entry.blank.position.y = i === current ? -0.09 : 0;
    });
    const late = this.showExtras(finished, current);
    // This level as a piece of the city, ready for when the player moves on and it stays behind.
    const mine = this.atlasLevels[current];
    if (!mine.full) {
      mine.full = this.buildNet(mine.level.payload, mine.layout);
      mine.full.visible = false;
      mine.group.add(mine.full);
    }
    const rest = HALF + TILE_Y;
    this.atlas.position.set(-sx * 2, rest - 3, -sz * 2);
    this.atlas.visible = true;
    this.atlasShift = [sx * 2, sz * 2];
    this.atlasView = { ...this.homeView };
    this.atlasZoom = 1;
    this.atlasPan.set(0, 0);
    this.frameAtlas();
    const fromView = this.view.clone();
    const toView = orbitQuat(0, ATLAS_PITCH);
    await this.tween(1.5, (k) => {
      this.wide = k;
      this.view.slerpQuaternions(fromView, toView, k);
      this.net.position.y = HALF + Math.sin(k * Math.PI * 0.5) * 1.5;
      this.atlas.position.y = rest - 3 * (1 - k);
      this.frameShadow();
      this.cameraDirty = true;
    }, easeInOut);
    await this.tween(0.42, (k) => {
      this.net.position.y = HALF + 1.5 * (1 - k * k);
    }, linear);
    this.atlasLevels[current].blank.visible = false;
    await this.tween(0.3, (k) => {
      const s = Math.sin(k * Math.PI);
      this.net.scale.set(1 + s * 0.03, 1 - s * 0.25, 1 + s * 0.03);
    }, linear);
    this.net.scale.set(1, 1, 1);
    await this.popIn(late);
  }

  /** Points the wide framing at the part of the flat city the player is looking at. */
  frameAtlas() {
    const v = this.atlasView;
    const { x0, x1, z0, z1 } = this.atlasBox;
    const [ax, az] = this.atlasShift;
    const widest = Math.min(1, v.hx / ((x1 - x0) / 2 + 1), v.hz / ((z1 - z0) / 2 + 1));
    this.atlasZoom = clamp(this.atlasZoom, widest, 2.6);
    this.atlasPan.x = clamp(this.atlasPan.x, x0 - ax - v.cx, x1 - ax - v.cx);
    this.atlasPan.y = clamp(this.atlasPan.y, z0 - az - v.cz, z1 - az - v.cz);
    const cx = v.cx + this.atlasPan.x;
    const cz = v.cz + this.atlasPan.y;
    const hx = v.hx / this.atlasZoom;
    const hz = v.hz / this.atlasZoom;
    const rest = HALF + TILE_Y;
    this.atlasPoints = this.solidPoints.map((_, i) => {
      const [a, b] = ATLAS_CORNERS[i % ATLAS_CORNERS.length];
      return new THREE.Vector3(cx + a * hx, i < 7 ? rest : rest + 1.3, cz + b * hz);
    });
    this.atlasTarget = new THREE.Vector3(cx, rest, cz);
    this.cameraDirty = true;
  }

  panStart() {
    this._pan0 = this.atlasPan.clone();
  }

  /** Drags the flat city under the finger: screen pixels to map units at the current zoom. */
  panMove(dx, dy) {
    const cam = this.camera;
    const perPx = (2 * cam.position.distanceTo(this.target) * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / this.container.clientHeight;
    this.atlasPan.set(this._pan0.x - dx * perPx, this._pan0.y - (dy * perPx) / Math.max(0.3, this.viewAxes().dir.y));
    this.frameAtlas();
  }

  zoomAtlas(factor) {
    this.atlasZoom *= factor;
    this.frameAtlas();
  }

  /**
   * From the flat city into the next level. The level has just been set flat (setLevel with
   * `flat`): its bare plates lie exactly where its grey plot was. The camera glides over to it,
   * the city falls away beneath, the plot folds up into the cube and the camera closes in.
   * `open` are the faces of the level's first wave.
   */
  async enterLevel(levels, from, to, open = []) {
    this.ensureAtlas(levels);
    const rest = HALF + TILE_Y;
    const [fx, fz] = levels[from].payload.slot;
    const [tx, tz] = levels[to].payload.slot;
    const left = this.atlasLevels[from];
    if (!left.full) {
      left.full = this.buildNet(left.level.payload, left.layout);
      left.group.add(left.full);
    }
    left.full.visible = true;
    left.blank.visible = false;
    const next = this.atlasLevels[to];
    next.blank.visible = false;
    if (next.full) next.full.visible = false;
    // What the level just left brought with it stays; the level being entered has brought nothing yet.
    const won = new Set(this.atlasLevels.map((entry, i) => (entry.full && entry.full.visible ? i : -1)).filter((i) => i >= 0));
    this.showExtras(won);
    // The world is re-centred on the new level; the view moves with it, so the picture holds still.
    const v = this.atlasView;
    const start = {
      cx: v.cx + this.atlasPan.x + (fx - tx) * 2, cz: v.cz + this.atlasPan.y + (fz - tz) * 2,
      hx: v.hx / this.atlasZoom, hz: v.hz / this.atlasZoom,
    };
    this.atlasShift = [tx * 2, tz * 2];
    this.atlas.position.set(-tx * 2, rest, -tz * 2);
    this.atlas.visible = true;
    this.atlasZoom = 1;
    this.atlasPan.set(0, 0);
    this.wide = 1;
    this.spread = 1;
    const home = this.homeView;
    const glide = (k) => {
      this.atlasView = {
        cx: start.cx + (home.cx - start.cx) * k, cz: start.cz + (home.cz - start.cz) * k,
        hx: start.hx + (home.hx - start.hx) * k, hz: start.hz + (home.hz - start.hz) * k,
      };
      this.frameAtlas();
    };
    glide(0);
    this.frameShadow();
    await this.tween(1, glide, easeInOut);
    // The cube ends up turned to the faces of its first wave, so the pieces can drop at once.
    const fromView = this.view.clone();
    const toView = this.bestView(open) || this.startView;
    this.tween(0.75, (k) => {
      this.atlas.position.y = rest - 9 * k;
    }, easeInOut);
    await this.tween(1.6, (k) => {
      this.fold = RIGHT * k;
      this.spread = 1 - k;
      this.wide = 1 - k;
      this.view.slerpQuaternions(fromView, toView, k);
      this.applyFold();
      this.frameShadow();
      this.cameraDirty = true;
    }, easeInOut);
    this.hideAtlas();
  }

  hideAtlas() {
    this.wide = 0;
    if (this.atlas) this.atlas.visible = false;
    if (this.net) {
      this.net.position.y = HALF;
      this.net.scale.set(1, 1, 1);
    }
    this.cameraDirty = true;
  }

  // ---------------------------------------------------------------- picking

  pickTile(clientX, clientY) {
    this.setRay(clientX, clientY);
    const hits = this.raycaster.intersectObjects([...this.tiles, ...this.plates], true);
    const local = new THREE.Vector3();
    for (const hit of hits) {
      if (hit.object.userData.plate) return null; // the cube itself is in the way
      let o = hit.object;
      while (o && o.name !== 'tile') o = o.parent;
      if (!o) continue;
      o.worldToLocal(local.copy(hit.point));
      if (Math.abs(local.x) > 0.501 || Math.abs(local.z) > 0.501) continue;
      return { pos: o.userData.pos, tileId: o.userData.tileId };
    }
    return null;
  }

  projectTile(pos, lift = 0.2) {
    if (this.cameraDirty) this.fitCamera();
    const v = this.slotPose(pos, lift).position.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.container.clientWidth, y: ((1 - v.y) / 2) * this.container.clientHeight };
  }

  /** True when a slot faces the camera (its sparkles would otherwise show through the cube). */
  facesCamera(pos) {
    const pose = this.slotPose(pos);
    const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(pose.quaternion);
    return normal.dot(this.camera.position.clone().sub(pose.position)) > 0;
  }

}
