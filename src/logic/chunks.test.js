import { describe, it, expect } from 'vitest';
import { findChunks, chunkAt, moveChunk, faceGrids } from './chunks.js';
import { CUBE, makeLayout } from './cube.js';
import { identity, isSolved } from './jigsaw.js';

const keys = Array.from({ length: CUBE.tiles }, (_, i) => `k${i}`);
const brick = makeLayout('brick');
const brickKeys = Array.from({ length: brick.tiles }, (_, i) => `b${i}`);
const locks = (order, k) => order.map((tile, pos) => k[tile] === k[pos]);

describe('chunks', () => {
  it('finds nothing to join on a finished cube: every tile is home and locked', () => {
    const order = identity(24);
    expect(findChunks(order, keys, CUBE, locks(order, keys))).toEqual([]);
  });

  it('joins two rows that are right in themselves but in each other\'s place', () => {
    // Face T is positions 0 1 / 2 3: its rows have changed places.
    const order = identity(24);
    [order[0], order[1], order[2], order[3]] = [2, 3, 0, 1];
    const chunks = findChunks(order, keys, CUBE, locks(order, keys));
    expect(chunks.map((c) => c.slice().sort((a, b) => a - b))).toEqual([[0, 1], [2, 3]]);
    expect(chunkAt(chunks, 1)).toEqual(chunks.find((c) => c.includes(0)));
    expect(chunkAt(chunks, 9)).toEqual([9]);
  });

  it('does not join tiles that are side by side the wrong way round', () => {
    // The face turned half a turn: every tile has the right neighbours on the wrong sides.
    const order = identity(24);
    [order[0], order[1], order[2], order[3]] = [3, 2, 1, 0];
    expect(findChunks(order, keys, CUBE, locks(order, keys))).toEqual([]);
  });

  it('joins columns as well as rows', () => {
    // The face's two columns have changed places: each is right in itself.
    const order = identity(24);
    [order[0], order[1], order[2], order[3]] = [1, 0, 3, 2];
    const chunks = findChunks(order, keys, CUBE, locks(order, keys)).map((c) => c.slice().sort((a, b) => a - b));
    expect(chunks).toEqual([[0, 2], [1, 3]]);
  });

  it('joins a pair that has strayed onto another face', () => {
    // The top row of T sits on the bottom row of F, and F's bottom row on T's top row.
    const order = identity(24);
    [order[0], order[1], order[6], order[7]] = [6, 7, 0, 1];
    const chunks = findChunks(order, keys, CUBE, locks(order, keys)).map((c) => c.slice().sort((a, b) => a - b));
    expect(chunks).toEqual([[0, 1], [6, 7]]);
  });

  it('moves a row of two down a row, and the row it lands on comes up', () => {
    const order = identity(24);
    [order[0], order[1], order[2], order[3]] = [2, 3, 0, 1];
    const moved = moveChunk(order, CUBE, [0, 1], 0, 2, locks(order, keys));
    expect(moved.order.slice(0, 4)).toEqual([0, 1, 2, 3]);
    expect(isSolved(moved.order, keys)).toBe(true);
    expect(moved.moves.length).toBe(4);
  });

  it('carries a chunk to another face in one move', () => {
    const order = identity(24);
    [order[0], order[1], order[6], order[7]] = [6, 7, 0, 1];
    // Take the pair on T's top row by its left tile and put that tile on F's bottom-left square.
    const moved = moveChunk(order, CUBE, [0, 1], 0, 6, locks(order, keys));
    expect(isSolved(moved.order, keys)).toBe(true);
  });

  it('refuses a move that would hang over the edge of the face or land on a locked tile', () => {
    const order = identity(24);
    [order[0], order[1], order[2], order[3]] = [2, 3, 0, 1];
    // A sideways step would push the right-hand tile off the face.
    expect(moveChunk(order, CUBE, [0, 1], 0, 1, [])).toBe(null);
    const partial = identity(24);
    [partial[0], partial[1], partial[4], partial[5]] = [4, 5, 0, 1];
    const locked = locks(partial, keys);
    // T's bottom row is home and locked: the pair above cannot be put down on it.
    expect(moveChunk(partial, CUBE, [0, 1], 0, 2, locked)).toBe(null);
  });

  it('slides a chunk along a long face past the tiles in its way', () => {
    // The brick's top face is 4 x 2: positions 0 1 4 5 / 2 3 6 7. Its top row is turned one
    // square to the right: the row reads 5 0 1 4.
    const grid = faceGrids(brick)[0];
    const row = [0, 1, 2, 3].map((gx) => grid.at(gx, 0));
    expect(row).toEqual([0, 1, 4, 5]);
    const order = identity(brick.tiles);
    [order[0], order[1], order[4], order[5]] = [5, 0, 1, 4];
    const locked = locks(order, brickKeys);
    const chunks = findChunks(order, brickKeys, brick, locked);
    // Tiles 0, 1 and 4 lie in a row as they should, one square too far right.
    expect(chunks.map((c) => c.slice().sort((a, b) => a - b))).toEqual([[1, 4, 5]]);
    // Take the three by their first tile (at position 1) and put it on position 0.
    const moved = moveChunk(order, brick, chunks[0], 1, 0, locked);
    expect(isSolved(moved.order, brickKeys)).toBe(true);
    // The tile they landed on has gone round to the far end.
    expect(moved.moves).toContainEqual([0, 5]);
  });
});
