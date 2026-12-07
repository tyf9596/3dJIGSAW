// Level payload shape, the Blank Level, tolerant loading. No three.js, no DOM (fetch aside).

/**
 * @typedef {'grass' | 'dirt' | 'water' | 'stone'} GroundKind
 *
 * @typedef {string} PropKind  One of PROP_KINDS, or of TERRAIN_KINDS inside a level's scene.
 *
 * @typedef {object} PropPlacement
 * @property {PropKind} kind
 * @property {number} x         On a tile: tile-local, 0..1, west → east (it may run past the edge,
 *                              the tile clips it). In a scene: board coordinates, 0..cols.
 * @property {number} z         The same, back → front (0..rows in a scene).
 * @property {number} rotation  Yaw in degrees, 0..359.
 * @property {number} [scale]   Uniform scale; 1 when omitted. Editor range 0.5..1.5.
 * @property {object} [args]    Shape parameters for kinds that take them (terrain, stoneBridge).
 *
 * @typedef {object} JigsawTile
 * @property {GroundKind} ground
 * @property {PropPlacement[]} props
 *
 * @typedef {object} JigsawLevelPayload
 * @property {number} cols          2..6
 * @property {number} rows          2..6
 * @property {JigsawTile[]} tiles   The SOLVED layout, row-major, length cols * rows.
 * @property {number} shuffleSwaps  Random swaps applied from `seed` to scramble the solved layout.
 * @property {number} seed
 * @property {number} maxMoves      0 = unlimited. Otherwise the level is lost when moves reach this.
 * @property {string} prompt        The clue caption; empty hides it. Any language.
 * @property {number[]} [fixed]     Tile indices that are never scrambled: they start at home, locked.
 * @property {PropPlacement[]} [scene]  Objects in board coordinates (x 0..cols, z 0..rows) that may
 *   span tiles: landmarks, rivers, roads. bakeTiles() cuts them into the tiles. Terrain kinds
 *   (banks, patch, strip, disc) take their shape from `args`.
 *
 * @typedef {object} LevelEnvelope
 * @property {string} id
 * @property {number} order
 * @property {string} name
 * @property {JigsawLevelPayload} payload
 */

import { makeLayout, SOLIDS } from './logic/cube.js';

export const GRID_MIN = 2;
export const GRID_MAX = 6;

/** @type {GroundKind[]} */
export const GROUND_KINDS = ['grass', 'dirt', 'water', 'stone'];

/** Kinds the editor palette offers, by group. */
export const PROP_GROUPS = {
  Nature: ['roundTree', 'pineTree', 'bush', 'rock', 'flowerPatch', 'mushroom', 'reeds', 'lilyPad'],
  Built: ['hut', 'fence', 'gate', 'well', 'lantern', 'signpost', 'chest', 'bench', 'pathStone', 'bridge',
    'campfire', 'pumpkin', 'barrel', 'crate'],
  Characters: ['fox', 'owl', 'frog', 'hedgehog', 'duck'],
  Paris: ['eiffel', 'louvre', 'arc', 'notreDame', 'haussmann', 'stoneBridge', 'boat', 'obelisk', 'fountain',
    'planeTree', 'topiary', 'blossomTree', 'streetLamp', 'balloon', 'carousel', 'cafe', 'bookstalls'],
  'Paris cube': ['eiffelTower', 'louvrePalace', 'triumphArch', 'cathedral', 'moulin', 'basilica', 'domeChurch',
    'longHall', 'stairs', 'traffic', 'vines', 'cannons'],
  'Paris more': ['hill', 'poplar', 'grove', 'train', 'rowboat', 'julyColumn', 'pompidou', 'pantheon', 'clockTower',
    'library', 'castleKeep', 'grandeArche', 'skyscraper', 'racetrack', 'cableBridge', 'rotunda', 'chalet', 'stadium',
    'montparnasse', 'boatPond', 'liberty', 'greenhouse', 'bigBalloon', 'observatory', 'weatherMast', 'station',
    'footbridge', 'lockGate', 'geode', 'folie', 'cliffTemple', 'market'],
  'Paris culture': ['gingham', 'coffeeCup', 'croissant', 'baguette', 'wine', 'cheese', 'grapes', 'cask', 'macarons',
    'eclair', 'tart', 'doily', 'palette', 'easel', 'books', 'gown', 'spool', 'scissors', 'perfume', 'hatBox',
    'tennisCourt', 'racket', 'tennisBall', 'boules', 'pitch', 'football', 'rooster', 'tricolore', 'filmStrip',
    'filmCamera', 'clapper', 'popcorn', 'gramophone', 'frame', 'vase'],
  // What plays on a face once it is finished (props/finales.js, finalesCentre.js, finalesOuter.js).
  'Little scenes': ['crowd', 'fireworks', 'heist', 'sparrow', 'flypast', 'bellRinger', 'pondChase', 'cheeseHeist',
    'lastTrain', 'wiseOwl', 'bubbleShow', 'keeper', 'dragon', 'paraDrop', 'swanLake', 'balloonRelease', 'fishLeap',
    'paperPlanes', 'couture', 'antParade', 'carreau', 'waltz', 'popcornTime', 'rally', 'orrery', 'disco', 'bigCatch',
    'genie', 'goal', 'cascade'],
  // Streets of houses no two alike, and what stands among them (props/parisCity.js).
  'Paris city': ['houseRow', 'house', 'cornerCafe', 'ferrisWheel', 'operaHouse', 'giraffe', 'marianne', 'glasshouse', 'flowerBed'],
};

export const PROP_KINDS = Object.values(PROP_GROUPS).flat();

/** Flat ground shapes given in board coordinates through `args`; only a level's `scene` uses them. */
export const TERRAIN_KINDS = ['banks', 'land', 'patch', 'strip', 'disc'];

export const PROP_LABELS = {
  roundTree: 'Round tree', pineTree: 'Pine', bush: 'Bush', rock: 'Rock', flowerPatch: 'Flowers',
  mushroom: 'Mushroom', reeds: 'Reeds', lilyPad: 'Lily pad', hut: 'Hut', fence: 'Fence', gate: 'Gate',
  well: 'Well', lantern: 'Lantern', signpost: 'Signpost', chest: 'Chest', bench: 'Bench',
  pathStone: 'Path stones', bridge: 'Bridge', campfire: 'Campfire', pumpkin: 'Pumpkin', barrel: 'Barrel',
  crate: 'Crate', fox: 'Fox', owl: 'Owl', frog: 'Frog', hedgehog: 'Hedgehog', duck: 'Duck',
  eiffel: 'Eiffel Tower', louvre: 'Louvre', arc: 'Arc de Triomphe', notreDame: 'Notre-Dame',
  haussmann: 'Paris block', stoneBridge: 'Stone bridge', boat: 'River boat', obelisk: 'Obelisk',
  fountain: 'Fountain', planeTree: 'Plane tree', topiary: 'Topiary', blossomTree: 'Blossom tree',
  streetLamp: 'Street lamp', balloon: 'Balloon', carousel: 'Carousel', cafe: 'Café', bookstalls: 'Bookstalls',
  eiffelTower: 'Eiffel Tower (built)', louvrePalace: 'Louvre (built)', triumphArch: 'Arc (built)',
  cathedral: 'Cathedral', moulin: 'Windmill', basilica: 'Basilica', domeChurch: 'Dome church',
  longHall: 'Long hall', stairs: 'Stairs', traffic: 'Traffic', vines: 'Vines', cannons: 'Cannons',
};

/**
 * How far a kind reaches from its origin at scale 1, in tiles. A scene object is given to every
 * tile its reach touches, and each tile shows only the part inside its own footprint; reaching
 * too far only costs a little drawing, reaching too short cuts the object off.
 */
const REACH = {
  eiffel: 0.42, louvre: 0.78, arc: 0.36, notreDame: 0.5, haussmann: 0.42, stoneBridge: 0.38, boat: 0.24,
  obelisk: 0.1, fountain: 0.22, planeTree: 0.3, topiary: 0.14, blossomTree: 0.3, streetLamp: 0.1,
  balloon: 0.22, carousel: 0.2, cafe: 0.2, bookstalls: 0.2,
  // The cube's landmarks stand at a face centre and stay inside the face, so a reach of exactly
  // one tile gives them to that face's four tiles and to no other.
  eiffelTower: 1, louvrePalace: 1, triumphArch: 1, cathedral: 1, moulin: 1, domeChurch: 1, traffic: 1,
  basilica: 0.3, longHall: 0.9, stairs: 0.4, vines: 0.3, cannons: 0.3,
  pompidou: 1, pantheon: 1, clockTower: 1, library: 1, castleKeep: 1, grandeArche: 1, racetrack: 1, cableBridge: 1,
  stadium: 1, montparnasse: 1, observatory: 1, station: 1, footbridge: 1, geode: 1, cliffTemple: 1, market: 1,
  julyColumn: 0.42, rotunda: 0.32, boatPond: 0.46, liberty: 0.2, bigBalloon: 0.36, greenhouse: 0.4, skyscraper: 0.26,
  train: 0.46, rowboat: 0.1, folie: 0.22, weatherMast: 0.2, lockGate: 0.36, poplar: 0.1, chalet: 0.22,
  roundTree: 0.36, pineTree: 0.26, hut: 0.36, bridge: 0.55, fence: 0.5, gate: 0.5, well: 0.26,
  // The oversized things: the ground patterns cover a face, the rest reach as far as they are wide.
  gingham: 1, tennisCourt: 1, pitch: 1, filmStrip: 1, doily: 1,
  coffeeCup: 0.56, croissant: 0.5, baguette: 0.54, wine: 0.5, cheese: 0.66, grapes: 0.18, cask: 0.22,
  macarons: 0.46, eclair: 0.27, tart: 0.22, palette: 0.48, easel: 0.6, books: 0.64, gown: 0.5, spool: 0.3,
  scissors: 0.55, perfume: 0.17, hatBox: 0.24, racket: 0.64, tennisBall: 0.17, boules: 0.56, football: 0.18,
  rooster: 0.52, tricolore: 0.28, filmCamera: 0.42, clapper: 0.42, popcorn: 0.19, gramophone: 0.62, frame: 0.24,
  vase: 0.1,
  // Little scenes range over the face they play on.
  crowd: 0.45, fireworks: 1, heist: 1, sparrow: 0.3,
  flypast: 1, bellRinger: 1, pondChase: 1, cheeseHeist: 1, lastTrain: 1, wiseOwl: 0.8, bubbleShow: 1, keeper: 1, dragon: 1,
  paraDrop: 1, swanLake: 1, balloonRelease: 1, fishLeap: 1, paperPlanes: 1, couture: 1, antParade: 1, carreau: 1, waltz: 1,
  popcornTime: 1, rally: 1, orrery: 1, disco: 1, bigCatch: 1, genie: 1, goal: 1, cascade: 1,
  house: 0.3, cornerCafe: 0.36, ferrisWheel: 0.5, operaHouse: 0.64, giraffe: 0.3, marianne: 0.3, glasshouse: 0.42, flowerBed: 0.3,
};
const DEFAULT_REACH = 0.24;

/** @returns {JigsawTile} */
export function blankTile() {
  return { ground: 'grass', props: [] };
}

/** What New instantiates in the editor. @returns {JigsawLevelPayload} */
export function blankLevel() {
  return {
    cols: 4,
    rows: 4,
    tiles: Array.from({ length: 16 }, blankTile),
    shuffleSwaps: 8,
    seed: 1,
    maxMoves: 0,
    prompt: '',
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

/**
 * Turns whatever was loaded into a payload the game can render, and says what it had to fix.
 * Misconfigured content never throws: an unknown prop is skipped, a short tile list is padded
 * with blank grass, an out-of-range grid is clamped.
 * @returns {{ payload: JigsawLevelPayload, warnings: string[] }}
 */
export function sanitizePayload(raw) {
  const warnings = [];
  const src = raw && typeof raw === 'object' ? raw : {};
  if (src !== raw) warnings.push('Payload is missing; using a blank level.');

  const grid = (name) => {
    const given = Math.round(num(src[name], 4));
    const fixed = clamp(given, GRID_MIN, GRID_MAX);
    if (fixed !== src[name]) warnings.push(`${name} ${JSON.stringify(src[name])} is out of range; using ${fixed}.`);
    return fixed;
  };
  const cols = grid('cols');
  const rows = grid('rows');
  const want = cols * rows;

  const list = Array.isArray(src.tiles) ? src.tiles : [];
  if (list.length !== want) {
    warnings.push(`tiles has ${list.length} entries but ${cols}×${rows} needs ${want}; ${list.length < want ? 'padding with blank grass' : 'ignoring the extra'}.`);
  }

  const tiles = [];
  for (let i = 0; i < want; i++) {
    const t = list[i];
    if (!t || typeof t !== 'object') {
      tiles.push(blankTile());
      continue;
    }
    let ground = t.ground;
    if (!GROUND_KINDS.includes(ground)) {
      warnings.push(`Tile ${i}: unknown ground ${JSON.stringify(ground)}; using grass.`);
      ground = 'grass';
    }
    const props = [];
    for (const p of Array.isArray(t.props) ? t.props : []) {
      if (!p || !PROP_KINDS.includes(p.kind)) {
        warnings.push(`Tile ${i}: unknown prop ${JSON.stringify(p && p.kind)}; skipped.`);
        continue;
      }
      // A prop may sit past the edge (a building shared with the neighbour): the tile clips it.
      const x = num(p.x, 0.5);
      const z = num(p.z, 0.5);
      if (x < -1 || x > 2 || z < -1 || z > 2) warnings.push(`Tile ${i}: ${p.kind} sits far outside the tile; clamped.`);
      const clean = { kind: p.kind, x: clamp(x, -1, 2), z: clamp(z, -1, 2), rotation: num(p.rotation, 0) };
      if (p.scale != null && num(p.scale, 1) !== 1) clean.scale = clamp(num(p.scale, 1), 0.2, 3);
      if (p.args && typeof p.args === 'object') clean.args = p.args;
      props.push(clean);
    }
    tiles.push({ ground, props });
  }

  const fixed = [];
  for (const f of Array.isArray(src.fixed) ? src.fixed : []) {
    const pos = Math.round(num(f, -1));
    if (pos < 0 || pos >= want) warnings.push(`fixed: ${JSON.stringify(f)} is not a tile of this board; ignored.`);
    else if (!fixed.includes(pos)) fixed.push(pos);
  }

  const scene = sanitizeScene(src.scene, warnings);

  const payload = {
    cols,
    rows,
    tiles,
    shuffleSwaps: Math.max(0, Math.round(num(src.shuffleSwaps, 8))),
    seed: Math.round(num(src.seed, 1)),
    maxMoves: Math.max(0, Math.round(num(src.maxMoves, 0))),
    prompt: typeof src.prompt === 'string' ? src.prompt : '',
  };
  if (fixed.length) payload.fixed = fixed;
  if (scene.length) payload.scene = scene;
  return { payload, warnings };
}

/**
 * Scene entries with a name for a kind and usable numbers; anything else is skipped with a
 * warning. The kinds are not checked against a list here: the prop catalogue (three/props) is
 * what knows them, and a kind it does not build is left out when the level is drawn (with ?dev,
 * cheats.missing() names them).
 */
function sanitizeScene(list, warnings) {
  const scene = [];
  (Array.isArray(list) ? list : []).forEach((o, i) => {
    if (!o || typeof o.kind !== 'string' || !/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(o.kind)) {
      warnings.push(`scene[${i}]: ${JSON.stringify(o && o.kind)} is not a kind; skipped.`);
      return;
    }
    const clean = { kind: o.kind, x: num(o.x, 0), z: num(o.z, 0), rotation: num(o.rotation, 0) };
    if (o.scale != null && num(o.scale, 1) !== 1) clean.scale = clamp(num(o.scale, 1), 0.1, 5);
    if (o.y != null && num(o.y, 0) !== 0) clean.y = num(o.y, 0);
    if (o.args && typeof o.args === 'object') clean.args = o.args;
    if (o.reach != null) clean.reach = Math.max(0, num(o.reach, DEFAULT_REACH));
    scene.push(clean);
  });
  return scene;
}

/**
 * A cube level: six named faces and one scene drawn on the unfolded map (see logic/cube.js for
 * the layout). `mix` is how many pairs of tiles start exchanged between faces.
 */
export function sanitizeCubePayload(raw) {
  const warnings = [];
  const src = raw && typeof raw === 'object' ? raw : {};
  // The solid the level folds into (logic/cube.js); its faces and tiles follow from that.
  const solid = typeof src.solid === 'string' && Object.prototype.hasOwnProperty.call(SOLIDS, src.solid) ? src.solid : 'cube';
  const layout = makeLayout(solid);
  const FACES = layout.faces;
  const CUBE_TILES = layout.tiles;
  const faces = {};
  for (const id of FACES) {
    const f = (src.faces && src.faces[id]) || {};
    const colour = (v, fallback) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
    faces[id] = {
      name: typeof f.name === 'string' && f.name ? f.name : `Face ${id}`,
      blurb: typeof f.blurb === 'string' ? f.blurb : '',
      ground: f.ground === 'water' ? 'water' : colour(f.ground, '#e9dcc0'),
      edge: colour(f.edge, '#bfa98a'),
      // A picture for the face's note: a path inside the project, never a remote address, or the
      // picture itself as a data: URL (tools/pack.py puts them there for the one-file build).
      image: typeof f.image === 'string' && ((/^[\w./-]+\.(jpg|jpeg|png|webp)$/i.test(f.image) && !f.image.includes('..'))
        || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f.image)) ? f.image : '',
    };
  }
  const fixed = [];
  for (const f of Array.isArray(src.fixed) ? src.fixed : []) {
    const pos = Math.round(num(f, -1));
    if (pos < 0 || pos >= CUBE_TILES) warnings.push(`fixed: ${JSON.stringify(f)} is not a tile of the cube; ignored.`);
    else if (!fixed.includes(pos)) fixed.push(pos);
  }
  // Waves: the faces come into play group by group. Every face must appear exactly once; a
  // level without waves (or with a broken list) plays all six at once.
  let waves = (Array.isArray(src.waves) ? src.waves : []).map((w) => (Array.isArray(w) ? w.filter((id) => FACES.includes(id)) : [])).filter((w) => w.length);
  const listed = waves.flat();
  if (listed.length !== FACES.length || new Set(listed).size !== FACES.length) {
    if (src.waves) warnings.push('waves must name each face once; playing all of them together.');
    waves = [FACES.slice()];
  }
  // mix: pairs of pieces exchanged between the faces of a wave, one number per wave (or one for all).
  const mixes = waves.map((_, i) => Math.max(0, Math.round(num(Array.isArray(src.mix) ? src.mix[i] : src.mix, 0))));
  const slot = Array.isArray(src.slot) ? [Math.round(num(src.slot[0], 0)), Math.round(num(src.slot[1], 0))] : [0, 0];
  const payload = {
    shape: 'cube',
    solid,
    // How the level is modelled and lit: '' the flat-shaded look, 'clay' rounded and matte.
    style: src.style === 'clay' ? 'clay' : '',
    faces,
    scene: sanitizeScene(src.scene, warnings),
    seed: Math.round(num(src.seed, 1)),
    waves,
    mix: mixes,
    slot,
    maxMoves: 0,
    prompt: typeof src.prompt === 'string' ? src.prompt : '',
    title: typeof src.title === 'string' ? src.title : '',
  };
  if (fixed.length) payload.fixed = fixed;
  if (typeof src.sceneFile === 'string') payload.sceneFile = src.sceneFile;
  return { payload, warnings };
}

/** The rectangle a scene object can reach, in board coordinates: [x0, z0, x1, z1]. */
function sceneBounds(o) {
  const a = o.args || {};
  if (o.kind === 'banks') return [-Infinity, -Infinity, Infinity, Infinity];
  if (['patch', 'strip', 'land', 'grove'].includes(o.kind) && Array.isArray(a.points) && a.points.length) {
    const pad = o.kind === 'strip' ? num(a.width, 0.1) / 2 : o.kind === 'grove' ? 0.22 : 0;
    const xs = a.points.map((p) => num(p[0], 0));
    const zs = a.points.map((p) => num(p[1], 0));
    return [o.x + Math.min(...xs) - pad, o.z + Math.min(...zs) - pad, o.x + Math.max(...xs) + pad, o.z + Math.max(...zs) + pad];
  }
  let reach = o.reach;
  if (reach == null) {
    if (o.kind === 'disc') reach = num(a.r, 0.2);
    else if (o.kind === 'hill') reach = num(a.r, 0.5);
    else if (o.kind === 'haussmann') reach = Math.hypot(num(a.w, 0.42), num(a.d, 0.26)) / 2 + 0.06;
    else if (o.kind === 'houseRow' || o.kind === 'terrace') {
      // A terrace is long and thin: the box round it as it is turned, not a square of its length.
      const scale = o.scale == null ? 1 : o.scale;
      const half = (num(a.length, 1.2) / 2 + 0.06) * scale;
      const deep = 0.24 * scale;
      const turn = (o.rotation * Math.PI) / 180;
      const rx = Math.abs(Math.cos(turn)) * half + Math.abs(Math.sin(turn)) * deep;
      const rz = Math.abs(Math.sin(turn)) * half + Math.abs(Math.cos(turn)) * deep;
      return [o.x - rx, o.z - rz, o.x + rx, o.z + rz];
    }
    else reach = (REACH[o.kind] || DEFAULT_REACH) * (o.scale == null ? 1 : o.scale);
  }
  return [o.x - reach, o.z - reach, o.x + reach, o.z + reach];
}

/**
 * The tiles as they are drawn and compared: each tile's own props, plus its share of the level's
 * `scene`. A scene object lives in board coordinates (x 0..cols, z 0..rows) and is handed, in
 * tile-local coordinates, to every tile it can reach; a landmark that sits on a tile edge so ends
 * up on both neighbours, and each of them shows its half. The payload itself is left untouched.
 * @returns {JigsawTile[]}
 */
export function bakeTiles(payload) {
  const { cols, rows } = payload;
  const tiles = payload.tiles.map((t) => ({ ground: t.ground, props: t.props.slice() }));
  const cells = tiles.map((_, i) => ({ x: i % cols, z: Math.floor(i / cols) }));
  return distribute(payload.scene, cells, tiles);
}

/**
 * The same for any set of unit cells: `cells[i]` gives the north-west corner { x, z } and the
 * `ground` of tile i. The cube uses this with its 24 cells of the unfolded map.
 */
export function bakeCells(scene, cells) {
  return distribute(scene, cells, cells.map((c) => ({ ground: c.ground, props: [] })));
}

function distribute(scene, cells, tiles) {
  (scene || []).forEach((o, id) => {
    const [x0, z0, x1, z1] = sceneBounds(o);
    cells.forEach((cell, i) => {
      if (x1 <= cell.x || x0 >= cell.x + 1 || z1 <= cell.z || z0 >= cell.z + 1) return;
      const prop = { kind: o.kind, x: o.x - cell.x, z: o.z - cell.z, rotation: o.rotation, scene: true, id };
      if (o.scale != null) prop.scale = o.scale;
      if (o.y != null) prop.y = o.y;
      if (o.args) prop.args = o.args;
      tiles[i].props.push(prop);
    });
  });
  return tiles;
}

export function newLevelId() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

/** @returns {LevelEnvelope} */
export function blankEnvelope(order = 1) {
  return { id: newLevelId(), order, name: 'New Level', payload: blankLevel() };
}

/**
 * Loads the levels listed in levels/index.json (a static page cannot glob a folder), sorted by
 * `order`: the game's own under "levels", or with `list: 'archive'` the earlier flat boards kept
 * for the editor. A cube level may keep its scene in a shared file named by `sceneFile`. A file
 * that fails to load is skipped with a warning; with nothing left, a blank level keeps the game
 * bootable.
 * @returns {Promise<LevelEnvelope[]>}
 */
export async function loadLevels(base = './levels/', { list = 'levels' } = {}) {
  /** @type {LevelEnvelope[]} */
  const levels = [];
  const getJson = async (file) => {
    const res = await fetch(base + file, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  try {
    const index = await getJson('index.json');
    // The game's levels are listed city by city ("cities"); an index without cities has one list.
    const cities = list === 'levels' && Array.isArray(index.cities) ? index.cities.filter((c) => c && Array.isArray(c.levels)) : null;
    const files = cities ? cities.flatMap((c) => c.levels) : Array.isArray(index[list]) ? index[list] : [];
    const cityOf = new Map();
    (cities || []).forEach((c, n) => c.levels.forEach((file) => cityOf.set(file, { id: String(c.id || n), rank: n })));
    const loaded = await Promise.all(files.map(async (file) => {
      try {
        const data = await getJson(file);
        const p = data.payload;
        if (p && p.shape === 'cube' && typeof p.sceneFile === 'string') {
          // The shared file holds the map and, unless the level names its own, the six faces.
          const shared = await getJson(p.sceneFile);
          p.scene = Array.isArray(shared) ? shared : shared.scene;
          if (!p.faces && shared.faces) p.faces = shared.faces;
        }
        return { file, data };
      } catch (error) {
        console.warn(`[levels] ${file} could not be loaded: ${error.message}`);
        return null;
      }
    }));
    for (const entry of loaded) {
      if (!entry) continue;
      const cube = entry.data.payload && entry.data.payload.shape === 'cube';
      const { payload, warnings } = cube ? sanitizeCubePayload(entry.data.payload) : sanitizePayload(entry.data.payload);
      for (const w of warnings) console.warn(`[levels] ${entry.file}: ${w}`);
      levels.push({
        id: entry.file.replace(/\.json$/i, ''),
        order: num(entry.data.order, levels.length + 1),
        name: typeof entry.data.name === 'string' ? entry.data.name : 'Untitled',
        payload,
        // The city the level is a piece of, and that city's place in the game.
        city: cityOf.has(entry.file) ? cityOf.get(entry.file).id : '',
        rank: cityOf.has(entry.file) ? cityOf.get(entry.file).rank : 0,
      });
    }
  } catch (error) {
    console.warn(`[levels] index.json could not be loaded: ${error.message}`);
  }
  levels.sort((a, b) => (a.rank || 0) - (b.rank || 0) || a.order - b.order);
  if (!levels.length) levels.push({ ...blankEnvelope(1), name: 'Blank Level' });
  return levels;
}

/**
 * What lies between the levels in the flat city, from the file levels/index.json names under
 * "city": the squares where the levels' streets meet (a cell of the city each, with a scene of
 * its own in the cell's coordinates) and the mouths, where the river leaves the plots. Null
 * without such a file; the city is then the levels alone.
 */
export async function loadCity(base = './levels/') {
  const cities = await loadCities(base);
  const first = Object.keys(cities)[0];
  return first == null ? null : cities[first];
}

/**
 * The same for every city of the game, by the city's id: { name, squares, mouths }. An index
 * with a single "city" file and no "cities" gives one city under the id ''.
 */
export async function loadCities(base = './levels/') {
  const cities = {};
  const getJson = async (file) => {
    const res = await fetch(base + file, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  const colour = (v, fallback) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
  let list = [];
  try {
    const index = await getJson('index.json');
    if (Array.isArray(index.cities)) {
      list = index.cities.filter((c) => c && typeof c === 'object')
        .map((c, n) => ({ id: String(c.id || n), name: typeof c.name === 'string' ? c.name : '', file: c.file }));
    } else if (typeof index.city === 'string') list = [{ id: '', name: '', file: index.city }];
  } catch (error) {
    console.warn(`[city] index.json could not be loaded: ${error.message}`);
  }
  await Promise.all(list.map(async (entry) => {
    const city = { name: entry.name, squares: [], mouths: [] };
    cities[entry.id] = city;
    if (typeof entry.file !== 'string') return;
    try {
      const src = await getJson(entry.file);
      const warnings = [];
      city.squares = (Array.isArray(src.squares) ? src.squares : []).filter((s) => s && Array.isArray(s.cell)).map((s) => ({
        cell: [Math.round(num(s.cell[0], 0)), Math.round(num(s.cell[1], 0))],
        name: typeof s.name === 'string' ? s.name : '',
        ground: s.ground === 'water' ? 'water' : colour(s.ground, '#efe4cf'),
        edge: colour(s.edge, '#b9aa8f'),
        scene: sanitizeScene(s.scene, warnings),
      }));
      city.mouths = (Array.isArray(src.mouths) ? src.mouths : []).filter((m) => m && (m.side === 'east' || m.side === 'west')).map((m) => ({
        x: num(m.x, 0), z0: num(m.z0, 0), z1: num(m.z1, 0), side: m.side,
      }));
      for (const w of warnings) console.warn(`[city] ${entry.file}: ${w}`);
    } catch (error) {
      console.warn(`[city] ${entry.file} could not be loaded: ${error.message}`);
    }
  }));
  // In the order of the index, whatever order the files arrived in.
  return Object.fromEntries(list.map((entry) => [entry.id, cities[entry.id]]));
}
