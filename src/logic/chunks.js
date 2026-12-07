// Pieces that already fit each other. No three.js, no DOM.
//
// Two tiles side by side on a face belong together when they lie the way they do in the finished
// picture: the one to the right really is the right-hand neighbour of the other. That can be true
// long before either is home: the pair may sit in the wrong row, or on the wrong face altogether.
// Tiles that belong together form a chunk, and a chunk is moved as one piece: every tile of it
// makes the same step, and the tiles it lands on go back into the squares it leaves.
import { CUBE } from './cube.js';

const pick = (layout) => (layout && layout.cells ? layout : CUBE);

/**
 * Per face, the grid its tiles make on the map: `at(gx, gz)` gives the position at a square of
 * that grid (-1 outside the face), and `of(pos)` gives a position's square.
 */
export function faceGrids(layout) {
  const l = pick(layout);
  return l.faces.map((_, face) => {
    const cells = l.positions[face].map((pos) => l.cells[pos]);
    const x0 = Math.min(...cells.map((c) => c.x));
    const z0 = Math.min(...cells.map((c) => c.z));
    const lookup = new Map(cells.map((c) => [`${c.x - x0},${c.z - z0}`, c.pos]));
    return {
      at: (gx, gz) => (lookup.has(`${gx},${gz}`) ? lookup.get(`${gx},${gz}`) : -1),
      of: (pos) => [l.cells[pos].x - x0, l.cells[pos].z - z0],
    };
  });
}

/**
 * The chunks on the solid: each a list of two or more positions whose tiles fit together.
 * Positions marked in `locked` (tiles already home) are left out: they are part of the picture
 * and no longer move. Tiles that look the same count as the same tile, as they do for "home".
 */
export function findChunks(order, keys, layout, locked = []) {
  const l = pick(layout);
  const grids = faceGrids(l);
  const parent = order.map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  // The home position one step from a tile's own home, or -1 where its face ends.
  const beside = (tile, dx, dz) => {
    const grid = grids[l.cells[tile].face];
    const [gx, gz] = grid.of(tile);
    return grid.at(gx + dx, gz + dz);
  };
  const fits = (p, q, dx, dz) => {
    const a = order[p];
    const b = order[q];
    const right = beside(a, dx, dz);
    if (right >= 0 && keys[right] === keys[b]) return true;
    const left = beside(b, -dx, -dz);
    return left >= 0 && keys[left] === keys[a];
  };
  for (const cell of l.cells) {
    const p = cell.pos;
    if (locked[p]) continue;
    const grid = grids[cell.face];
    const [gx, gz] = grid.of(p);
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const q = grid.at(gx + dx, gz + dz);
      if (q < 0 || locked[q]) continue;
      if (fits(p, q, dx, dz)) parent[find(p)] = find(q);
    }
  }
  const groups = new Map();
  for (let p = 0; p < order.length; p++) {
    if (locked[p]) continue;
    const root = find(p);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(p);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

/** The chunk that holds `pos`, or the position on its own. */
export function chunkAt(chunks, pos) {
  return chunks.find((chunk) => chunk.includes(pos)) || [pos];
}

/**
 * Moves a chunk so that its tile at `anchor` lands on `target`. Every tile of the chunk makes the
 * same step, onto another face too, where the chunk keeps its shape; the tiles it lands on go back
 * into the squares it leaves. Returns { order, moves } with moves as [from, to] pairs, or null
 * when the chunk would hang over the edge of a face or land on a locked tile.
 */
export function moveChunk(order, layout, chunk, anchor, target, locked = []) {
  const l = pick(layout);
  if (anchor === target || !chunk.includes(anchor) || chunk.includes(target)) return null;
  const grids = faceGrids(l);
  const here = grids[l.cells[anchor].face];
  const there = grids[l.cells[target].face];
  const [ax, az] = here.of(anchor);
  const [tx, tz] = there.of(target);
  const dx = tx - ax;
  const dz = tz - az;
  const forward = (pos) => {
    const [gx, gz] = here.of(pos);
    return there.at(gx + dx, gz + dz);
  };
  const back = (pos) => {
    const [gx, gz] = there.of(pos);
    return here.at(gx - dx, gz - dz);
  };
  const leaving = new Set(chunk);
  const landing = new Set();
  const moves = [];
  for (const pos of chunk) {
    const to = forward(pos);
    if (to < 0 || (locked[to] && !leaving.has(to))) return null;
    landing.add(to);
    moves.push([pos, to]);
  }
  for (const to of landing) {
    if (leaving.has(to)) continue;
    // The tile here steps back along the move until it reaches a square the chunk has left.
    let home = back(to);
    while (landing.has(home)) home = back(home);
    moves.push([to, home]);
  }
  const next = order.slice();
  for (const [from, to] of moves) next[to] = order[from];
  return { order: next, moves };
}
