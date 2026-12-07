// Paris: terrain shapes (river banks, lawns, roads) and the smaller city props.
// The big landmarks are generated models, see models.js.
// Props stand on y = 0 (the land surface) facing +z. Terrain is built in absolute tile heights.
import * as THREE from 'three';
import { G, P, C, group, geo, mat, glow, frustum, archWall, polySlab, TOP_Y, WATER_Y, BED_Y } from '../kit.js';
import { sinceOf, smooth, hump } from './act.js';

const WATER_BLUE = '#63c2e6';

// ---------------------------------------------------------------- terrain

// Land is cut to the tile as real geometry instead of being clipped while drawing: the piece a
// tile gets is a closed slab with walls along the tile's edges, so nothing shows through them.

/** Sutherland–Hodgman: the part of polygon `points` ([x, z] pairs) inside the rectangle. */
function clipToRect(points, rect) {
  if (!rect) return points;
  const { x0, z0, x1, z1 } = rect;
  const cuts = [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]];
  let out = points;
  for (const [axis, limit, sign] of cuts) {
    const input = out;
    out = [];
    const inside = (p) => (p[axis] - limit) * sign >= 0;
    for (let i = 0; i < input.length; i++) {
      const a = input[i];
      const b = input[(i + 1) % input.length];
      const ia = inside(a);
      const ib = inside(b);
      if (ia !== ib) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (ib) out.push(b);
    }
    if (out.length < 3) return [];
  }
  return out.filter((p, i) => {
    const q = out[(i + out.length - 1) % out.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5;
  });
}

const rectKey = (rect) => (rect ? `${rect.x0},${rect.z0},${rect.x1},${rect.z1}` : 'all');

/** A solid slab of the part of `outline` inside `rect`; null when nothing of it is. Never needs clipping. */
function landPiece(key, outline, rect, y0, height, color) {
  const pts = clipToRect(outline, rect);
  if (pts.length < 3) return null;
  const m = P(geo(`land|${key}|${rectKey(rect)}|${y0}|${height}`, () => polySlab(pts, y0, height)), color, 0, 0, 0, { noCast: true });
  m.userData.whole = true;
  return m;
}

const outlines = new Map();
function outline(key, make) {
  if (!outlines.has(key)) outlines.set(key, make().getPoints(6).map((p) => [p.x, -p.y]));
  return outlines.get(key);
}

/**
 * The land either side of a river. `centre` is the river's centreline as board points [x, z],
 * running west to east past both board edges; `half` its half-width. Each bank gets a lower quay
 * walkway `ledge` wide along the water. `rect` is the tile's footprint in board coordinates.
 */
export function banks({ centre = [[-0.5, 1.5], [3.5, 1.5]], half = 0.24, ledge = 0.05, bounds = [-0.5, -0.5, 3.5, 3.5], color = C.paving, quay = C.limeShade } = {}, rect = null) {
  const g = group();
  const [x0, z0, x1, z1] = bounds;
  const key = JSON.stringify([centre, half, ledge, bounds]);
  const v = (x, z) => new THREE.Vector2(x, -z);
  const edge = (dz) => centre.map(([x, z]) => v(x, z + dz));

  const bank = (name, dz, cornerZ) => outline(`bank|${name}|${key}`, () => {
    const pts = edge(dz);
    const s = new THREE.Shape();
    s.moveTo(x0, -cornerZ);
    s.lineTo(pts[0].x, pts[0].y);
    s.splineThru(pts.slice(1));
    s.lineTo(x1, -cornerZ);
    return s;
  });
  const walk = (name, dz, toward) => outline(`walk|${name}|${key}`, () => {
    const outer = edge(dz);
    const inner = edge(dz + toward * ledge).reverse();
    const s = new THREE.Shape();
    s.moveTo(outer[0].x, outer[0].y);
    s.splineThru(outer.slice(1));
    s.lineTo(inner[0].x, inner[0].y);
    s.splineThru(inner.slice(1));
    return s;
  });

  const pieces = [
    landPiece(`bankN|${key}`, bank('north', -half, z0), rect, BED_Y, TOP_Y - BED_Y, color),
    landPiece(`bankS|${key}`, bank('south', half, z1), rect, BED_Y, TOP_Y - BED_Y, color),
    landPiece(`walkN|${key}`, walk('north', -half, 1), rect, BED_Y, 0.034, quay),
    landPiece(`walkS|${key}`, walk('south', half, -1), rect, BED_Y, 0.034, quay),
  ];
  for (const piece of pieces) if (piece) g.add(piece);
  return g;
}

/** A piece of land standing in the water (a bank, an island): a polygon of board points [x, z]. */
export function land({ points = [[0, 0], [1, 0], [1, 1], [0, 1]], color = C.paving } = {}, rect = null) {
  const g = group();
  const piece = landPiece(`land|${JSON.stringify(points)}`, points, rect, BED_Y, TOP_Y - BED_Y, color);
  if (piece) g.add(piece);
  return g;
}

/** A thin flat shape lying on the land: a lawn, a square, a courtyard. Points are board [x, z]. */
export function patch({ points = [[0, 0], [1, 0], [1, 1], [0, 1]], color = C.lawn, h = 0.008, y = 0 } = {}, rect = null) {
  const g = group();
  const piece = landPiece(`patch|${JSON.stringify(points)}`, points, rect, TOP_Y + y, h, color);
  if (piece) g.add(piece);
  return g;
}

/** A road or path: a polyline of board points [x, z] with a width. */
export function strip({ points = [[0, 0], [1, 0]], width = 0.1, color = C.road, h = 0.005, y = 0 } = {}) {
  const g = group();
  const cy = TOP_Y + y + h / 2;
  for (let i = 0; i < points.length; i++) {
    const [ax, az] = points[i];
    g.add(P(G.cyl(width / 2, width / 2, h, 14), color, ax, cy, az, { noCast: true }));
    if (i === points.length - 1) break;
    const [bx, bz] = points[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    g.add(P(G.box(1, h, width), color, (ax + bx) / 2, cy, (az + bz) / 2,
      { r: [0, Math.atan2(-(bz - az), bx - ax), 0], s: [len, 1, 1], noCast: true }));
  }
  return g;
}

/** A round plaza or basin floor, centred on the prop's position. */
export function disc({ r = 0.2, color = C.paving, h = 0.006, y = 0 } = {}) {
  const g = group();
  g.add(P(G.cyl(r, r, h, 28), color, 0, TOP_Y + y + h / 2, 0, { noCast: true }));
  return g;
}

// ---------------------------------------------------------------- on the river

/** A stone bridge along local X, standing on both banks; the water is 0.08 below the land. */
export function stoneBridge({ length = 0.62 } = {}) {
  const g = group();
  const k = length / 0.62;
  const drop = WATER_Y - TOP_Y;
  const arches = [-0.19, 0, 0.19].map((x) => [x * k, 0.068 * k, drop]);
  g.add(P(archWall(length, -0.125, 0.024, 0.2, arches), C.lime));
  g.add(P(G.box(length, 0.006, 0.168), C.road, 0, 0.026, 0, { noCast: true }));
  for (const sz of [-1, 1]) {
    g.add(P(G.box(length, 0.032, 0.02), C.limeShade, 0, 0.04, sz * 0.094));
    for (const x of [-0.095 * k, 0.095 * k]) {
      g.add(P(G.cyl(0.024, 0.03, 0.09, 6), C.limeShade, x, -0.07, sz * 0.104));
    }
    for (const x of [-0.19 * k, 0.19 * k]) {
      g.add(P(G.cyl(0.005, 0.007, 0.09, 5), C.iron, x, 0.1, sz * 0.094));
      g.add(P(G.sph(0.014, 6, 4), glow(C.lamp, '#ffb84a', 0.8), x, 0.152, sz * 0.094, { noCast: true }));
    }
  }
  return g;
}

/** A river tour boat, bow toward local +X. */
export function boat() {
  const g = group();
  const body = group();
  g.add(body);
  body.add(P(G.box(0.26, 0.04, 0.085), C.hull, -0.02, 0.02, 0));
  body.add(P(G.cyl(0.049, 0.049, 0.04, 3), C.hull, 0.1345, 0.02, 0, { r: [0, Math.PI / 2, 0] }));
  body.add(P(G.box(0.262, 0.012, 0.088), C.awning, -0.02, 0.008, 0, { noCast: true }));
  body.add(P(G.box(0.24, 0.006, 0.074), '#ecdcbb', -0.02, 0.043, 0, { noCast: true }));
  body.add(P(G.box(0.17, 0.034, 0.06), mat(C.glass, { emissive: '#7fd4e8', emissiveIntensity: 0.3 }), -0.04, 0.063, 0));
  body.add(P(G.box(0.186, 0.008, 0.07), C.hull, -0.04, 0.084, 0));
  body.add(P(G.cyl(0.004, 0.004, 0.07, 4), C.iron, -0.14, 0.08, 0, { noCast: true }));
  body.add(P(G.box(0.036, 0.022, 0.004), C.awning, -0.122, 0.104, 0, { noCast: true }));
  g.userData.tick = (env, ph) => {
    body.position.y = Math.sin(env.t * 1.6 + ph) * 0.006;
    body.rotation.x = Math.sin(env.t * 1.2 + ph) * 0.05;
    body.rotation.z = Math.sin(env.t * 0.9 + ph * 2) * 0.025;
  };
  return g;
}

// ---------------------------------------------------------------- street furniture

export function obelisk() {
  const g = group();
  g.add(P(G.box(0.085, 0.03, 0.085), C.limeShade, 0, 0.015, 0));
  g.add(P(G.box(0.06, 0.03, 0.06), C.lime, 0, 0.045, 0));
  g.add(P(frustum(0.04, 0.04, 0.024, 0.024, 0.3), '#e9bfa2', 0, 0.06, 0));
  g.add(P(frustum(0.024, 0.024, 0.002, 0.002, 0.035), glow(C.gold, '#ffb300', 0.6), 0, 0.36, 0));
  return g;
}

export function fountain() {
  const g = group();
  g.add(P(G.cyl(0.15, 0.16, 0.036, 18), C.lime, 0, 0.018, 0));
  g.add(P(G.cyl(0.128, 0.128, 0.012, 18), mat(WATER_BLUE, { emissive: WATER_BLUE, emissiveIntensity: 0.3 }), 0, 0.034, 0, { noCast: true }));
  g.add(P(G.cyl(0.022, 0.032, 0.05, 8), C.limeShade, 0, 0.05, 0));
  g.add(P(G.cyl(0.045, 0.02, 0.012, 10), C.lime, 0, 0.08, 0));
  const jet = P(G.cone(0.016, 0.07, 6), mat('#ffffff', { transparent: true, opacity: 0.85 }), 0, 0.12, 0, { noCast: true });
  jet.userData.live = true;
  g.add(jet);
  // the water falling back from the top of a high jet
  const crown = P(G.dome(0.07, 10, 3), mat('#ffffff', { transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.12, 0, { noCast: true });
  crown.userData.live = true;
  crown.receiveShadow = false;
  crown.visible = false;
  g.add(crown);
  g.userData.tick = (env, ph) => {
    // A finished face sets it playing: high for the first seconds, and again every so often.
    const since = sinceOf(env);
    const glad = since < 0 ? 0 : Math.max(1 - smooth((since - 4) / 2), hump(since % 8, 0, 2.6));
    const s = 1 + Math.sin(env.t * 5 + ph) * 0.18 + glad * (3 + Math.sin(env.t * 9 + ph) * 0.5);
    jet.scale.set(1 + glad * 1.2, s, 1 + glad * 1.2);
    jet.position.y = 0.086 + 0.035 * s;
    crown.visible = glad > 0.08;
    if (crown.visible) {
      crown.position.y = 0.086 + 0.07 * s - 0.05 * glad;
      crown.scale.set(glad * (1 + Math.sin(env.t * 11 + ph) * 0.12), glad * 0.7, glad * (1 + Math.sin(env.t * 11 + ph) * 0.12));
    }
  };
  return g;
}

function cityTree(colors) {
  const g = group();
  g.add(P(G.cyl(0.014, 0.022, 0.13, 6), '#b7a48b', 0, 0.065, 0));
  const crown = group(0, 0.12, 0);
  crown.add(P(G.ico(0.088, 1), colors[0], 0, 0.075, 0));
  crown.add(P(G.ico(0.062, 1), colors[1], 0.055, 0.05, 0.03));
  crown.add(P(G.ico(0.058, 1), colors[2], -0.052, 0.058, -0.02));
  crown.add(P(G.ico(0.05, 1), colors[1], 0.005, 0.135, -0.01));
  g.add(crown);
  // Drawn large on purpose: a city tree should read as a ball of green from across the cube.
  for (const part of g.children) part.scale.multiplyScalar(1.45);
  crown.position.y *= 1.45;
  // City trees stand still: there are many of them, and a still tree can be merged with its tile.
  return g;
}

export function planeTree() {
  return cityTree([C.leaf, C.leafLight, C.leafDark]);
}

export function blossomTree() {
  return cityTree([C.blossom, '#ffc4d8', C.blossomDark]);
}

export function topiary() {
  const g = group();
  g.add(P(G.cyl(0.03, 0.036, 0.03, 6), C.terracotta, 0, 0.015, 0));
  g.add(P(G.cyl(0.008, 0.01, 0.05, 5), C.trunkDark, 0, 0.05, 0));
  g.add(P(G.cone(0.046, 0.15, 7), C.pineDark, 0, 0.14, 0));
  return g;
}

export function streetLamp() {
  const g = group();
  g.add(P(G.cyl(0.012, 0.018, 0.02, 6), C.iron, 0, 0.01, 0));
  g.add(P(G.cyl(0.005, 0.008, 0.17, 5), C.iron, 0, 0.1, 0));
  g.add(P(G.box(0.07, 0.006, 0.006), C.iron, 0, 0.18, 0));
  for (const sx of [-1, 1]) g.add(P(G.sph(0.016, 6, 4), glow(C.lamp, '#ffb84a', 0.8), sx * 0.035, 0.166, 0, { noCast: true }));
  g.add(P(G.sph(0.018, 6, 4), glow(C.lamp, '#ffb84a', 0.8), 0, 0.198, 0, { noCast: true }));
  return g;
}

/** A hot-air balloon drifting high over its tile. */
export function balloon() {
  const g = group();
  const craft = group(0, 0.78, 0);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const gore = P(G.gore(0.13, i, n), mat(i % 2 ? '#ff7a59' : '#fff3da', { side: THREE.DoubleSide }), 0, 0, 0);
    gore.scale.set(1, 1.12, 1);
    craft.add(gore);
  }
  craft.add(P(G.cyl(0.062, 0.03, 0.075, 8), '#ff7a59', 0, -0.158, 0));
  craft.add(P(G.box(0.042, 0.034, 0.042), C.woodMid, 0, -0.262, 0));
  craft.add(P(G.box(0.048, 0.008, 0.048), C.woodDark, 0, -0.243, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    craft.add(P(G.cyl(0.0025, 0.0025, 0.056, 3), C.woodDark, x * 0.02, -0.218, z * 0.02, { noCast: true }));
  }
  craft.userData.live = true;
  g.add(craft);
  g.userData.tick = (env, ph) => {
    craft.position.y = 0.78 + Math.sin(env.t * 0.8 + ph) * 0.03;
    craft.rotation.y = env.t * 0.15 + ph;
  };
  return g;
}

export function carousel() {
  const g = group();
  g.add(P(G.cyl(0.125, 0.135, 0.02, 12), C.lime, 0, 0.01, 0));
  g.add(P(G.cyl(0.012, 0.012, 0.13, 6), C.gold, 0, 0.085, 0));
  const ride = group(0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.085;
    const z = Math.sin(a) * 0.085;
    ride.add(P(G.cyl(0.003, 0.003, 0.11, 4), C.gold, x, 0.085, z, { noCast: true }));
    const horse = P(G.box(0.03, 0.022, 0.014), i % 2 ? '#fffaf0' : '#ffd3df', x, 0.06, z, { r: [0, -a + Math.PI / 2, 0] });
    horse.userData.i = i;
    ride.add(horse);
  }
  ride.add(P(G.cone(0.15, 0.075, 12), C.awning, 0, 0.178, 0));
  ride.add(P(G.cyl(0.152, 0.152, 0.016, 12), '#fff3da', 0, 0.142, 0));
  ride.add(P(G.sph(0.016, 6, 4), C.gold, 0, 0.224, 0, { noCast: true }));
  ride.userData.live = true;
  g.add(ride);
  g.userData.tick = (env, ph) => {
    ride.rotation.y = env.t * 0.9 + ph;
    for (const c of ride.children) {
      if (c.userData.i != null) c.position.y = 0.06 + Math.sin(env.t * 3 + c.userData.i * 2.1) * 0.012;
    }
  };
  return g;
}

/** Two pavement tables under striped parasols. */
export function cafe() {
  const g = group();
  for (const [x, z, color] of [[-0.06, 0, C.awning], [0.065, 0.03, '#fff3da']]) {
    g.add(P(G.cyl(0.003, 0.003, 0.1, 4), C.iron, x, 0.05, z, { noCast: true }));
    g.add(P(G.cyl(0.024, 0.024, 0.005, 8), '#fffaf0', x, 0.04, z));
    g.add(P(G.cone(0.052, 0.034, 8), color, x, 0.112, z));
    for (const [cx, cz] of [[0.036, 0.01], [-0.034, 0.016]]) g.add(P(G.box(0.014, 0.024, 0.014), C.woodDark, x + cx, 0.012, z + cz));
  }
  return g;
}

/** The green book boxes of the quays, along local X. */
export function bookstalls() {
  const g = group();
  for (const x of [-0.085, 0, 0.085]) {
    g.add(P(G.box(0.07, 0.03, 0.028), '#2f7d5b', x, 0.045, 0));
    g.add(P(G.box(0.074, 0.006, 0.034), '#256349', x, 0.063, 0));
    g.add(P(G.box(0.05, 0.03, 0.01), C.limeShade, x, 0.015, 0));
  }
  return g;
}
