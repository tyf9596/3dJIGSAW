// Written against the Vitest API. Until the project has a Node toolchain, tests.html runs this
// file in the browser through a small shim (tests/vitest-shim.js) mapped to 'vitest'.
import { describe, it, expect } from 'vitest';
import {
  mulberry32, propKey, tileKey, tilesEqual, tileKeys, identity, isHome, homeCount, isSolved,
  swapped, scramble, duplicateGroups, duplicatePairs, isOutOfMoves, outcome, oneSwapFromSolved,
  resizeTiles,
} from './jigsaw.js';

const grass = (...props) => ({ ground: 'grass', props });
const prop = (kind, x, z, rotation = 0, scale) => (scale == null ? { kind, x, z, rotation } : { kind, x, z, rotation, scale });
const distinctKeys = (n) => Array.from({ length: n }, (_, i) => `k${i}`);

describe('mulberry32', () => {
  it('repeats for the same seed and differs between seeds', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const c = mulberry32(8);
    const seqA = [a(), a(), a(), a()];
    expect([b(), b(), b(), b()]).toEqual(seqA);
    expect([c(), c(), c(), c()]).not.toEqual(seqA);
  });

  it('stays inside [0, 1)', () => {
    const r = mulberry32(123);
    for (let i = 0; i < 500; i++) {
      const v = r();
      expect(v >= 0 && v < 1).toBe(true);
    }
  });
});

describe('content equality', () => {
  it('ignores prop order', () => {
    const a = grass(prop('rock', 0.2, 0.3), prop('bush', 0.7, 0.7));
    const b = grass(prop('bush', 0.7, 0.7), prop('rock', 0.2, 0.3));
    expect(tilesEqual(a, b)).toBe(true);
  });

  it('rounds positions to two decimals', () => {
    expect(tilesEqual(grass(prop('rock', 0.2, 0.3)), grass(prop('rock', 0.2004, 0.2996)))).toBe(true);
    expect(tilesEqual(grass(prop('rock', 0.2, 0.3)), grass(prop('rock', 0.21, 0.3)))).toBe(false);
  });

  it('treats a missing scale as 1 and wraps rotation', () => {
    expect(propKey(prop('rock', 0.5, 0.5, 0))).toBe(propKey(prop('rock', 0.5, 0.5, 0, 1)));
    expect(propKey(prop('rock', 0.5, 0.5, 360))).toBe(propKey(prop('rock', 0.5, 0.5, 0)));
    expect(propKey(prop('rock', 0.5, 0.5, -90))).toBe(propKey(prop('rock', 0.5, 0.5, 270)));
  });

  it('tells ground, kind, rotation and scale apart', () => {
    const base = grass(prop('rock', 0.5, 0.5));
    expect(tilesEqual(base, { ground: 'dirt', props: base.props })).toBe(false);
    expect(tilesEqual(base, grass(prop('bush', 0.5, 0.5)))).toBe(false);
    expect(tilesEqual(base, grass(prop('rock', 0.5, 0.5, 15)))).toBe(false);
    expect(tilesEqual(base, grass(prop('rock', 0.5, 0.5, 0, 1.2)))).toBe(false);
  });

  it('gives a tile with no props list a key', () => {
    expect(tileKey({ ground: 'water' })).toBe('water|');
  });

  it('includes prop args, whatever order their keys come in', () => {
    const a = { kind: 'patch', x: 0, z: 0, rotation: 0, args: { color: '#fff', points: [[0, 1], [2, 3]] } };
    const b = { kind: 'patch', x: 0, z: 0, rotation: 0, args: { points: [[0, 1], [2, 3]], color: '#fff' } };
    const c = { kind: 'patch', x: 0, z: 0, rotation: 0, args: { points: [[0, 1], [2, 4]], color: '#fff' } };
    expect(propKey(a)).toBe(propKey(b));
    expect(propKey(a)).not.toBe(propKey(c));
    expect(propKey(a)).not.toBe(propKey({ kind: 'patch', x: 0, z: 0, rotation: 0 }));
  });

  it('allows positions outside the tile, for props that straddle an edge', () => {
    expect(tilesEqual(grass(prop('eiffel', 1, 0.6)), grass(prop('eiffel', 0, 0.6)))).toBe(false);
    expect(propKey(prop('eiffel', -1, 0.6))).not.toBe(propKey(prop('eiffel', 1, 0.6)));
  });
});

describe('scramble', () => {
  it('is deterministic for a seed', () => {
    const keys = distinctKeys(16);
    expect(scramble(keys, 12, 7)).toEqual(scramble(keys, 12, 7));
    expect(scramble(keys, 12, 7)).not.toEqual(scramble(keys, 12, 8));
  });

  it('returns a permutation', () => {
    const order = scramble(distinctKeys(36), 40, 99);
    expect(order.slice().sort((a, b) => a - b)).toEqual(identity(36));
  });

  it('never returns a solved board when the tiles differ', () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const swaps of [0, 1, 2, 3, 12]) {
        expect(isSolved(scramble(distinctKeys(4), swaps, seed), distinctKeys(4))).toBe(false);
      }
    }
  });

  it('does not undo the swap it just made', () => {
    // Two swaps on distinct tiles can only restore the board by repeating the same pair.
    for (let seed = 0; seed < 300; seed++) {
      const order = scramble(distinctKeys(9), 2, seed);
      const moved = order.filter((id, pos) => id !== pos).length;
      expect(moved).toBeGreaterThan(2);
    }
  });

  it('leaves an all-identical board alone without hanging', () => {
    const keys = Array(16).fill('same');
    const order = scramble(keys, 8, 1);
    expect(order).toHaveLength(16);
    expect(isSolved(order, keys)).toBe(true);
  });

  it('gets past swaps between identical tiles', () => {
    const keys = ['a', 'a', 'a', 'b'];
    for (let seed = 0; seed < 100; seed++) expect(isSolved(scramble(keys, 1, seed), keys)).toBe(false);
  });

  it('handles a two-tile board', () => {
    expect(scramble(['a', 'b'], 4, 3)).toEqual([1, 0]);
  });

  it('never moves a fixed tile', () => {
    const keys = distinctKeys(9);
    for (let seed = 0; seed < 200; seed++) {
      const order = scramble(keys, 8, seed, [4, 6]);
      expect(order[4]).toBe(4);
      expect(order[6]).toBe(6);
      expect(order.slice().sort((a, b) => a - b)).toEqual(identity(9));
    }
  });

  it('leaves only the fixed tiles at home', () => {
    const keys = distinctKeys(9);
    for (let seed = 0; seed < 300; seed++) {
      for (const swaps of [0, 1, 4, 8]) {
        expect(homeCount(scramble(keys, swaps, seed, [4, 6]), keys)).toBe(2);
        expect(homeCount(scramble(keys, swaps, seed), keys)).toBe(0);
      }
    }
  });

  it('is deterministic with fixed tiles', () => {
    const keys = distinctKeys(9);
    expect(scramble(keys, 8, 3, [4, 6])).toEqual(scramble(keys, 8, 3, [4, 6]));
  });

  it('returns the board untouched when fewer than two tiles are free', () => {
    expect(scramble(['a', 'b', 'c'], 5, 1, [0, 1])).toEqual([0, 1, 2]);
    expect(scramble(['a', 'b', 'c'], 5, 1, [0, 1, 2])).toEqual([0, 1, 2]);
  });
});

describe('home, solved, swap', () => {
  const keys = ['a', 'b', 'c', 'd'];

  it('counts tiles that are home', () => {
    expect(homeCount([0, 1, 2, 3], keys)).toBe(4);
    expect(homeCount([1, 0, 2, 3], keys)).toBe(2);
    expect(isHome([1, 0, 2, 3], keys, 2)).toBe(true);
    expect(isHome([1, 0, 2, 3], keys, 0)).toBe(false);
  });

  it('swaps without touching the input', () => {
    const order = [0, 1, 2, 3];
    expect(swapped(order, 0, 3)).toEqual([3, 1, 2, 0]);
    expect(order).toEqual([0, 1, 2, 3]);
  });

  it('accepts a duplicate tile in either home', () => {
    const dup = ['a', 'b', 'a', 'c'];
    expect(isSolved([2, 1, 0, 3], dup)).toBe(true);
    expect(isSolved([1, 0, 2, 3], dup)).toBe(false);
  });
});

describe('duplicates', () => {
  it('finds content-equal tiles', () => {
    const tiles = [grass(), grass(prop('rock', 0.5, 0.5)), grass(), grass(prop('rock', 0.5, 0.5)), grass()];
    expect(duplicateGroups(tiles)).toEqual([[0, 2, 4], [1, 3]]);
    expect(duplicatePairs(tiles)).toEqual([[0, 2], [0, 4], [1, 3], [2, 4]]);
  });

  it('finds none on a distinct board', () => {
    const tiles = [grass(), { ground: 'dirt', props: [] }, grass(prop('rock', 0.1, 0.1))];
    expect(duplicatePairs(tiles)).toEqual([]);
    expect(tileKeys(tiles)).toHaveLength(3);
  });
});

describe('move budget', () => {
  const keys = ['a', 'b', 'c'];

  it('is unlimited at zero', () => {
    expect(isOutOfMoves(999, 0)).toBe(false);
    expect(outcome([1, 0, 2], keys, 999, 0)).toBe('playing');
  });

  it('loses when the budget runs out', () => {
    expect(isOutOfMoves(4, 5)).toBe(false);
    expect(isOutOfMoves(5, 5)).toBe(true);
    expect(outcome([1, 0, 2], keys, 5, 5)).toBe('lost');
  });

  it('wins on the last allowed move', () => {
    expect(outcome([0, 1, 2], keys, 5, 5)).toBe('won');
  });
});

describe('oneSwapFromSolved', () => {
  it('returns a board one swap away', () => {
    const keys = ['a', 'a', 'b', 'c'];
    const order = oneSwapFromSolved(keys);
    expect(isSolved(order, keys)).toBe(false);
    expect(homeCount(order, keys)).toBe(2);
    expect(order).toEqual([2, 1, 0, 3]);
  });

  it('gives up on an all-identical board', () => {
    expect(oneSwapFromSolved(['a', 'a', 'a'])).toBeNull();
  });

  it('swaps only free tiles', () => {
    expect(oneSwapFromSolved(['a', 'b', 'c', 'd'], [0, 1])).toEqual([0, 1, 3, 2]);
    expect(oneSwapFromSolved(['a', 'b', 'c'], [0, 1])).toBeNull();
  });
});

describe('resizeTiles', () => {
  const blank = () => ({ ground: 'grass', props: [] });
  const tiles = ['t0', 't1', 't2', 't3', 't4', 't5']; // 3 cols x 2 rows

  it('keeps tiles by coordinate when growing', () => {
    const out = resizeTiles(tiles, 3, 2, 4, 3, blank);
    expect(out).toHaveLength(12);
    expect(out.slice(0, 3)).toEqual(['t0', 't1', 't2']);
    expect(out[3]).toEqual(blank());
    expect(out.slice(4, 7)).toEqual(['t3', 't4', 't5']);
    expect(out[8]).toEqual(blank());
  });

  it('keeps tiles by coordinate when shrinking', () => {
    expect(resizeTiles(tiles, 3, 2, 2, 2, blank)).toEqual(['t0', 't1', 't3', 't4']);
  });
});
