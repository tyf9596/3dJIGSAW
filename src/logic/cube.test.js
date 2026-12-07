import { describe, it, expect } from 'vitest';
import {
  FACES, CUBE_TILES, cubeCells, faceOf, positionsOf, faceSolved, solvedFaces, strayCount, scrambleCube, scrambleFaces, makeLayout,
} from './cube.js';
import { identity, homeCount, swapped } from './jigsaw.js';

const keys = Array.from({ length: CUBE_TILES }, (_, i) => `k${i}`);

describe('cube cells', () => {
  it('lays six 2 × 2 faces out as a cross, each cell once', () => {
    const cells = cubeCells();
    expect(cells).toHaveLength(24);
    expect(new Set(cells.map((c) => `${c.x},${c.z}`)).size).toBe(24);
    expect(cells.map((c) => c.pos)).toEqual(identity(24));
    const top = cells.filter((c) => FACES[c.face] === 'T').map((c) => [c.x, c.z]);
    expect(top).toEqual([[-1, -1], [0, -1], [-1, 0], [0, 0]]);
    const bottom = cells.filter((c) => FACES[c.face] === 'D').map((c) => [c.x, c.z]);
    expect(bottom).toEqual([[-1, 3], [0, 3], [-1, 4], [0, 4]]);
  });

  it('maps positions to faces', () => {
    expect(faceOf(0)).toBe(0);
    expect(faceOf(7)).toBe(1);
    expect(faceOf(23)).toBe(5);
    expect(positionsOf(2)).toEqual([8, 9, 10, 11]);
  });
});

describe('faces', () => {
  it('knows which faces are done', () => {
    const order = swapped(identity(24), 4, 5);
    expect(faceSolved(order, keys, 0)).toBe(true);
    expect(faceSolved(order, keys, 1)).toBe(false);
    expect(solvedFaces(order, keys)).toEqual([true, false, true, true, true, true]);
  });

  it('counts tiles on a foreign face', () => {
    expect(strayCount(identity(24))).toBe(0);
    expect(strayCount(swapped(identity(24), 0, 1))).toBe(0);
    expect(strayCount(swapped(identity(24), 0, 4))).toBe(2);
  });
});

describe('scrambleCube', () => {
  it('is deterministic and a permutation', () => {
    const a = scrambleCube(keys, { seed: 5, mix: 4 });
    expect(a).toEqual(scrambleCube(keys, { seed: 5, mix: 4 }));
    expect(a).not.toEqual(scrambleCube(keys, { seed: 6, mix: 4 }));
    expect(a.slice().sort((x, y) => x - y)).toEqual(identity(24));
  });

  it('with mix 0 keeps every tile on its own face and none at home', () => {
    for (let seed = 0; seed < 200; seed++) {
      const order = scrambleCube(keys, { seed, mix: 0 });
      expect(strayCount(order)).toBe(0);
      expect(homeCount(order, keys)).toBe(0);
    }
  });

  it('sends more tiles astray as mix grows', () => {
    let low = 0;
    let high = 0;
    for (let seed = 0; seed < 100; seed++) {
      const few = strayCount(scrambleCube(keys, { seed, mix: 2 }));
      const many = strayCount(scrambleCube(keys, { seed, mix: 10 }));
      expect(few <= 6).toBe(true);
      expect(homeCount(scrambleCube(keys, { seed, mix: 10 }), keys)).toBe(0);
      low += few;
      high += many;
    }
    expect(high).toBeGreaterThan(low * 2);
  });

  it('shuffles one wave of faces and leaves the rest alone', () => {
    for (let seed = 0; seed < 100; seed++) {
      const order = scrambleFaces(identity(24), keys, [0, 1], { seed, mix: 2 });
      expect(order.slice(8)).toEqual(identity(24).slice(8));
      expect(order.slice(0, 8).every((tile) => tile < 8)).toBe(true);
      expect(homeCount(order, keys)).toBe(16);
      // a second wave on top of a finished first one
      const later = scrambleFaces(identity(24), keys, [4, 2], { seed, mix: 1 });
      expect(later.slice(0, 8)).toEqual(identity(8));
      expect(homeCount(later, keys)).toBe(16);
    }
  });

  it('never moves a fixed tile', () => {
    for (let seed = 0; seed < 100; seed++) {
      const order = scrambleCube(keys, { seed, mix: 6, fixed: [0, 13, 23] });
      expect([order[0], order[13], order[23]]).toEqual([0, 13, 23]);
      expect(homeCount(order, keys)).toBe(3);
    }
  });
});

describe('a longer solid', () => {
  const brick = makeLayout('brick');
  const brickKeys = Array.from({ length: brick.tiles }, (_, i) => `b${i}`);

  it('has six faces, four of them double', () => {
    expect(brick.faces).toEqual(['T', 'F', 'B', 'L', 'R', 'D']);
    expect(brick.tiles).toBe(40);
    expect(brick.positions.map((list) => list.length)).toEqual([8, 8, 8, 4, 4, 8]);
    // No two tiles share a square of the map, and the top face is four tiles long.
    expect(new Set(brick.cells.map((c) => `${c.x},${c.z}`)).size).toBe(40);
    const top = brick.positionsOf(0).map((pos) => brick.cells[pos].x);
    expect([Math.min(...top), Math.max(...top)]).toEqual([-1, 2]);
    expect(makeLayout('nothing-of-the-kind').name).toBe('cube');
  });

  it('shuffles a double face within itself', () => {
    for (let seed = 0; seed < 100; seed++) {
      const order = scrambleFaces(identity(brick.tiles), brickKeys, [0], { seed, layout: brick });
      expect(order.slice(0, 8).slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(order.slice(8)).toEqual(identity(brick.tiles).slice(8));
      expect(homeCount(order, brickKeys)).toBe(32);
      expect(faceSolved(order, brickKeys, 0, brick)).toBe(false);
      expect(strayCount(order, brick)).toBe(0);
    }
  });
});
