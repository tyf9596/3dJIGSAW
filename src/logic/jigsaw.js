// Pure game logic for the 3D jigsaw: no three.js, no DOM. Unit tested in jigsaw.test.js.
//
// Vocabulary
//   tiles  the SOLVED layout, row-major (index = row * cols + col)
//   key    a canonical string for a tile's content; two tiles are content-equal when keys match
//   order  the live board: order[pos] is the index (into `tiles`) of the tile sitting at `pos`

/** Deterministic PRNG: the same seed always yields the same sequence of numbers in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fixed2 = (n) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return (v === 0 ? 0 : v).toFixed(2);
};

const turn = (deg) => {
  const d = (Number(deg) || 0) % 360;
  return fixed2(d < 0 ? d + 360 : d);
};

/** JSON with object keys in sorted order, so equal values always give equal text. */
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
}

/**
 * Canonical string for one prop: kind, position (2 decimals), rotation, scale (1 when omitted),
 * and its args when it has any.
 */
export function propKey(prop) {
  const scale = prop.scale == null ? 1 : prop.scale;
  let key = `${prop.kind}@${fixed2(prop.x)},${fixed2(prop.z)},${turn(prop.rotation)},${fixed2(scale)}`;
  if (prop.y) key += `^${fixed2(prop.y)}`;
  return prop.args == null ? key : `${key}#${stable(prop.args)}`;
}

/** Canonical string for a tile. Prop order does not matter. */
export function tileKey(tile) {
  const props = (tile.props || []).map(propKey).sort();
  return `${tile.ground}|${props.join(';')}`;
}

export function tileKeys(tiles) {
  return tiles.map(tileKey);
}

export function tilesEqual(a, b) {
  return tileKey(a) === tileKey(b);
}

export function identity(n) {
  return Array.from({ length: n }, (_, i) => i);
}

export function distinctCount(keys) {
  return new Set(keys).size;
}

/** A position is home when the tile sitting there has the content the solved layout wants there. */
export function isHome(order, keys, pos) {
  return keys[order[pos]] === keys[pos];
}

export function homeCount(order, keys) {
  let n = 0;
  for (let pos = 0; pos < order.length; pos++) if (isHome(order, keys, pos)) n++;
  return n;
}

export function isSolved(order, keys) {
  return homeCount(order, keys) === order.length;
}

/** Returns a new order with the tiles at positions a and b exchanged. */
export function swapped(order, a, b) {
  const next = order.slice();
  next[a] = order[b];
  next[b] = order[a];
  return next;
}

/**
 * Scrambles the solved layout: `shuffleSwaps` swaps of two distinct random positions, drawn from
 * `seed`, never undoing the swap just made. Positions listed in `fixed` are never touched: those
 * tiles start at home and give the player something to build from.
 *
 * If the swaps leave the board solved (tiny boards, or swaps between identical tiles) it keeps
 * swapping until it is not, and then moves any free tile that is still at home, so that only the
 * fixed tiles start in place (when the tiles allow it). A board whose free tiles are all
 * identical cannot be scrambled and comes back as it is.
 */
export function scramble(keys, shuffleSwaps, seed, fixed = []) {
  const n = keys.length;
  const order = identity(n);
  const pinned = new Set(fixed);
  const free = order.filter((pos) => !pinned.has(pos));
  const m = free.length;
  if (m < 2) return order;
  const rand = mulberry32(seed);
  const exchange = (a, b) => {
    const t = order[a];
    order[a] = order[b];
    order[b] = t;
  };
  let last = -1;
  const swapOnce = () => {
    let i;
    let j;
    let code;
    do {
      i = Math.floor(rand() * m);
      j = Math.floor(rand() * (m - 1));
      if (j >= i) j += 1;
      code = i < j ? i * m + j : j * m + i;
    } while (code === last && m > 2);
    last = code;
    exchange(free[i], free[j]);
  };
  const count = Math.max(0, Math.floor(Number(shuffleSwaps) || 0));
  for (let i = 0; i < count; i++) swapOnce();
  if (distinctCount(free.map((pos) => keys[pos])) > 1) {
    let guard = 0;
    while (isSolved(order, keys) && guard++ < 10000) swapOnce();
    // Each pass moves one tile off its home without sending another one home, so this ends.
    for (guard = 0; guard < n; guard++) {
      const a = free.find((pos) => isHome(order, keys, pos));
      if (a === undefined) break;
      const options = free.filter((b) => b !== a && keys[b] !== keys[a] && keys[order[b]] !== keys[a]);
      if (!options.length) break;
      exchange(a, options[Math.floor(rand() * options.length)]);
    }
  }
  return order;
}

/** Groups of tile indices that share the same content (each group has two or more). */
export function duplicateGroups(tiles) {
  const byKey = new Map();
  tiles.forEach((tile, i) => {
    const key = tileKey(tile);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(i);
  });
  return [...byKey.values()].filter((group) => group.length > 1);
}

/** Every content-equal pair [i, j] with i < j. */
export function duplicatePairs(tiles) {
  const pairs = [];
  for (const group of duplicateGroups(tiles)) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) pairs.push([group[i], group[j]]);
    }
  }
  return pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

export function isOutOfMoves(moves, maxMoves) {
  return maxMoves > 0 && moves >= maxMoves;
}

/** 'won' beats 'lost': solving the board on the last allowed move is a win. */
export function outcome(order, keys, moves, maxMoves) {
  if (isSolved(order, keys)) return 'won';
  if (isOutOfMoves(moves, maxMoves)) return 'lost';
  return 'playing';
}

/**
 * A board with exactly two different free tiles exchanged, or null when the free tiles are all
 * identical. Fixed positions are left alone.
 */
export function oneSwapFromSolved(keys, fixed = []) {
  const pinned = new Set(fixed);
  for (let a = 0; a < keys.length; a++) {
    if (pinned.has(a)) continue;
    for (let b = a + 1; b < keys.length; b++) {
      if (!pinned.has(b) && keys[a] !== keys[b]) return swapped(identity(keys.length), a, b);
    }
  }
  return null;
}

/** Resizes a solved layout, keeping tiles by (col, row) and filling new cells with makeBlank(). */
export function resizeTiles(tiles, cols, rows, newCols, newRows, makeBlank) {
  const out = [];
  for (let row = 0; row < newRows; row++) {
    for (let col = 0; col < newCols; col++) {
      const old = col < cols && row < rows ? tiles[row * cols + col] : undefined;
      out.push(old || makeBlank());
    }
  }
  return out;
}
