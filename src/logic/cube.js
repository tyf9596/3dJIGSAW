// Pure logic for the solids the game folds: no three.js, no DOM.
//
// A solid is authored unfolded, as one map in "net" coordinates, and is made of square panels of
// 2 × 2 tiles hinged edge to edge like a paper model. A tile is one unit square of the map. The
// cube's net is the usual cross: the top face T at the centre, F below it, D below F, B above,
// L and R either side. Folded, T is the top, F the front, B the back, L and R the sides, D the
// bottom.
//
//            B
//         L  T  R
//            F
//            D
//
// A face is one flat side of the folded solid. On the cube every face is one panel; on a longer
// solid a face can be two panels side by side (eight tiles). A position is panel * 4 + slot, with
// slot = row * 2 + col inside the panel (row 0 is the edge nearer the top of the map, col 0 the
// west edge).
import { mulberry32, isHome, isSolved } from './jigsaw.js';

export const TILES_PER_FACE = 4; // tiles on one panel

/**
 * The solids. Each panel: its id, the face it belongs to, where it lies on the unfolded map (`at`,
 * in panels: T is at 0,0 and south is +z), the panel it hinges on, and `flat` when it lies in its
 * parent's plane instead of folding (two panels of one long face). A parent comes before its
 * children.
 */
export const SOLIDS = {
  cube: [
    { id: 'T', face: 'T', at: [0, 0] },
    { id: 'F', face: 'F', at: [0, 1], parent: 'T' },
    { id: 'B', face: 'B', at: [0, -1], parent: 'T' },
    { id: 'L', face: 'L', at: [-1, 0], parent: 'T' },
    { id: 'R', face: 'R', at: [1, 0], parent: 'T' },
    { id: 'D', face: 'D', at: [0, 2], parent: 'F' },
  ],
  // Two cubes long: four of its six faces are double, eight tiles each.
  brick: [
    { id: 'T1', face: 'T', at: [0, 0] },
    { id: 'T2', face: 'T', at: [1, 0], parent: 'T1', flat: true },
    { id: 'F1', face: 'F', at: [0, 1], parent: 'T1' },
    { id: 'F2', face: 'F', at: [1, 1], parent: 'T2' },
    { id: 'B1', face: 'B', at: [0, -1], parent: 'T1' },
    { id: 'B2', face: 'B', at: [1, -1], parent: 'T2' },
    { id: 'L', face: 'L', at: [-1, 0], parent: 'T1' },
    { id: 'R', face: 'R', at: [2, 0], parent: 'T2' },
    { id: 'D1', face: 'D', at: [0, 2], parent: 'F1' },
    { id: 'D2', face: 'D', at: [1, 2], parent: 'F2' },
  ],
};

/**
 * Everything the game needs to know about a solid's shape:
 *   faces      face ids, in order of first appearance (a face index is an index into this)
 *   panels     { id, face, at, parent, flat, origin } with face and parent as indices (parent -1 for
 *              the root) and origin the panel's north-west corner on the map, in tiles
 *   cells      one per tile: { pos, panel, face, slot, x, z } with x, z its north-west corner
 *   positions  per face, the positions of its tiles
 *   bounds     the map's extent in tiles: { x0, x1, z0, z1 }
 */
export function makeLayout(name = 'cube') {
  const known = Object.prototype.hasOwnProperty.call(SOLIDS, name);
  const spec = SOLIDS[known ? name : 'cube'];
  const faces = [];
  const index = new Map(spec.map((p, i) => [p.id, i]));
  const panels = spec.map((p) => {
    if (!faces.includes(p.face)) faces.push(p.face);
    return {
      id: p.id, face: faces.indexOf(p.face), at: p.at.slice(), parent: p.parent ? index.get(p.parent) : -1, flat: !!p.flat,
      origin: [p.at[0] * 2 - 1, p.at[1] * 2 - 1],
    };
  });
  const cells = [];
  const positions = faces.map(() => []);
  panels.forEach((panel, pi) => {
    for (let slot = 0; slot < TILES_PER_FACE; slot++) {
      const pos = pi * TILES_PER_FACE + slot;
      cells.push({ pos, panel: pi, face: panel.face, slot, x: panel.origin[0] + (slot % 2), z: panel.origin[1] + Math.floor(slot / 2) });
      positions[panel.face].push(pos);
    }
  });
  const xs = cells.map((c) => c.x);
  const zs = cells.map((c) => c.z);
  return {
    name: known ? name : 'cube', faces, panels, cells, positions, tiles: cells.length,
    bounds: { x0: Math.min(...xs), x1: Math.max(...xs) + 1, z0: Math.min(...zs), z1: Math.max(...zs) + 1 },
    faceOf: (pos) => cells[pos].face,
    positionsOf: (face) => positions[face],
  };
}

/** The cube, the layout every function below falls back to. */
export const CUBE = makeLayout('cube');
const pick = (layout) => (layout && layout.cells ? layout : CUBE);

export const FACES = CUBE.faces;
export const CUBE_TILES = CUBE.tiles;

/** North-west corner of each face of the cube on the map; a face is 2 × 2. */
export const FACE_ORIGIN = Object.fromEntries(CUBE.panels.map((p) => [p.id, p.origin]));

/** The cube's 24 cells: { pos, face, slot, x, z } with x, z the cell's north-west corner on the map. */
export function cubeCells() {
  return CUBE.cells.map((c) => ({ ...c }));
}

export function faceOf(pos, layout) {
  return pick(layout).cells[pos].face;
}

export function positionsOf(face, layout) {
  return pick(layout).positions[face].slice();
}

/** A face is done when each of its positions holds the tile that belongs there. */
export function faceSolved(order, keys, face, layout) {
  return pick(layout).positions[face].every((pos) => isHome(order, keys, pos));
}

export function solvedFaces(order, keys, layout) {
  return pick(layout).faces.map((_, face) => faceSolved(order, keys, face, layout));
}

/** How many tiles sit on a face that is not their own. */
export function strayCount(order, layout) {
  const l = pick(layout);
  let n = 0;
  for (let pos = 0; pos < order.length; pos++) if (l.cells[order[pos]].face !== l.cells[pos].face) n++;
  return n;
}

/**
 * Scrambles a whole solid.
 *  1. Every face shuffles its own free tiles so that none is left at home.
 *  2. `mix` times, two free tiles on different faces change places. With mix 0 every piece a
 *     face needs is already on that face; each exchange sends up to two pieces astray.
 *  3. Any free tile the exchanges happened to send home is moved again.
 * Positions in `fixed` are never touched. The same seed always gives the same result.
 */
export function scrambleCube(keys, options = {}) {
  const layout = pick(options.layout);
  return scrambleFaces(Array.from({ length: keys.length }, (_, i) => i), keys, layout.faces.map((_, face) => face), options);
}

/**
 * The same, for one wave: only the tiles on the listed faces are shuffled, and they stray only
 * among those faces. Everything else on `order` stays exactly where it is. Returns a new order.
 */
export function scrambleFaces(from, keys, faces, { seed = 1, mix = 0, fixed = [], layout } = {}) {
  const l = pick(layout);
  const face = (pos) => l.cells[pos].face;
  const order = from.slice();
  const n = order.length;
  const pinned = new Set(fixed);
  const inPlay = new Set(faces);
  const rand = mulberry32(seed);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const exchange = (a, b) => {
    const t = order[a];
    order[a] = order[b];
    order[b] = t;
  };
  const free = order.map((_, pos) => pos).filter((pos) => inPlay.has(face(pos)) && !pinned.has(pos));

  for (const f of faces) {
    const own = l.positions[f].filter((pos) => !pinned.has(pos));
    if (own.length < 2) continue;
    // Fisher–Yates, repeated until no tile of the face is at home (a handful of tries at most).
    const start = own.map((pos) => order[pos]);
    for (let attempt = 0; attempt < 50; attempt++) {
      const tiles = start.slice();
      for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const t = tiles[i];
        tiles[i] = tiles[j];
        tiles[j] = t;
      }
      own.forEach((pos, i) => {
        order[pos] = tiles[i];
      });
      if (own.every((pos) => !isHome(order, keys, pos))) break;
    }
  }

  for (let i = 0; i < Math.max(0, Math.floor(mix)); i++) {
    if (free.length < 2) break;
    const a = any(free);
    const others = free.filter((pos) => face(pos) !== face(a));
    if (!others.length) break;
    exchange(a, any(others));
  }

  for (let guard = 0; guard < n; guard++) {
    const a = free.find((pos) => isHome(order, keys, pos));
    if (a === undefined) break;
    const onFace = (b) => face(b) === face(a);
    const safe = (b) => b !== a && keys[b] !== keys[a] && keys[order[b]] !== keys[a];
    // Prefer a partner on the same face, so the clean-up does not add strays of its own.
    const options = free.filter((b) => safe(b) && onFace(b));
    const pool = options.length ? options : free.filter(safe);
    if (!pool.length) break;
    exchange(a, any(pool));
  }
  return order;
}

/** True when the solid is finished. */
export function cubeSolved(order, keys) {
  return isSolved(order, keys);
}
