// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// This file: the great monuments of Paris. Each keeps the footprint, the origin and the front of
// the plain model it replaces, and the points the little scenes are measured from (said at each).
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, archWall, turned, squareDome, bar, cornice, dentils, railing, ridgeRoof, slab, roundedRect } from '../../kit.js';
import { live, personParts, SKIN } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const K = {
  cream: '#f8ead0', creamShade: '#e9d6b0', creamDark: '#cdb68c', carved: '#fff8ea',
  stone: '#ece1cb', stoneShade: '#d5c7ab', stoneDark: '#b9a888',
  slate: '#5b7fb5', slateDark: '#40608f', zinc: '#8fa3bd', zincDark: '#7389a8',
  iron: '#b7583c', ironDark: '#7f3b2a', night: '#4b3f52',
  glass: '#8fe5f4', glassDeep: '#4fc3dd', window: '#3d5b8a', door: '#8a4a34',
  red: '#e4483c', white: '#fffaf0', blue: '#3a6fd4', gold: '#ffcb47',
  copper: '#6fbfa6', copperDark: '#4f9f8a',
};
const gold = () => glow(K.gold, '#ffab00', 0.45);

/** A box by its centre. */
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each): the members of ironwork. */
function beam(a, b, t, color, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(t, mm(length), t), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/**
 * Open ironwork: a square tube of four chords through `levels` ({ x, y, z, s }: its centre and
 * half its width at a height), with braces across its four faces. Faces are numbered 0 (toward
 * -z), 1 (+x), 2 (+z), 3 (-x); those in `cross` get a cross in every panel, the others a zigzag.
 */
function lattice(levels, { chord, brace, light, dark, cross = [0, 1, 2, 3] }) {
  const parts = [];
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const at = (l, k) => [l.x + corner[k][0] * l.s, l.y, l.z + corner[k][1] * l.s];
  for (let i = 0; i < levels.length - 1; i++) {
    const a = levels[i];
    const b = levels[i + 1];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      parts.push(beam(at(a, k), at(b, k), chord, light));
      const crossed = cross.includes(k);
      if (crossed || i % 2 === 0) parts.push(beam(at(a, k), at(b, n), brace, dark));
      if (crossed || i % 2 === 1) parts.push(beam(at(a, n), at(b, k), brace, dark));
      if (i > 0) parts.push(beam(at(a, k), at(a, n), brace, light));
    }
  }
  return parts;
}

/** Four turns of a quarter about the upright axis: what a four-sided thing is made of. */
function fourfold(g, make) {
  for (let k = 0; k < 4; k++) {
    const side = group(0, 0, 0, ...make(k));
    side.rotation.y = k * RIGHT;
    g.add(side);
  }
}

/**
 * A wall front like kit's `pierced`, with two things more: a pointed arch (kind 3) for gothic
 * work, and round heads of `arc` straight pieces, so that small openings cost few faces.
 * `w` wide about x = 0, from y = 0 up to `h`, `depth` thick toward +z from z = 0. Holes are
 * [x, y, width, height, kind]: 0 square, 1 round arch, 2 round (y its lowest point), 3 pointed.
 * `crown` is the top edge as [x, y] points from right to left.
 */
function holed(w, h, depth, holes = [], crown = null, arc = 5) {
  return geo(`holed|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h);
    if (crown) for (const [x, y] of crown) s.lineTo(x, y);
    s.lineTo(-w / 2, h);
    s.closePath();
    for (const [x, y, wide, tall, kind] of holes) {
      const r = wide / 2;
      const p = new THREE.Path();
      if (kind === 2) {
        const n = arc * 2;
        p.moveTo(x + r, y + r);
        for (let i = 1; i < n; i++) {
          const a = (i / n) * TAU;
          p.lineTo(x + Math.cos(a) * r, y + r + Math.sin(a) * r);
        }
      } else {
        p.moveTo(x - r, y);
        p.lineTo(x - r, y + tall);
        if (kind === 1) {
          for (let i = 1; i < arc; i++) {
            const a = Math.PI * (1 - i / arc);
            p.lineTo(x + Math.cos(a) * r, y + tall + Math.sin(a) * r);
          }
        } else if (kind === 3) {
          p.lineTo(x - r * 0.6, y + tall + r * 1.15);
          p.lineTo(x, y + tall + r * 1.75);
          p.lineTo(x + r * 0.6, y + tall + r * 1.15);
        }
        p.lineTo(x + r, y + tall);
        p.lineTo(x + r, y);
      }
      p.closePath();
      s.holes.push(p);
    }
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 });
  });
}

/**
 * A wall skin with its openings and the dark behind them, as parts for a frame whose z = 0 is
 * the face of the wall and whose +z points out of it (see `sideOf`). `t` is its thickness;
 * `back` the dark plate as [width, height, middle y] where it is not the whole wall; `sunk` how
 * far behind the face the dark lies (less than `t` for a frame laid onto a solid wall).
 */
function skin(w, h, holes, color, { t = 0.014, dark = K.window, crown = null, x = 0, y = 0, arc = 5, back = null, sunk = t + 0.003 } = {}) {
  const [bw, bh, by] = back || [w - 0.012, h - 0.012, h / 2];
  return [
    P(holed(mm(w), mm(h), t, holes, crown, arc), color, x, y, -t),
    box(bw, bh, 0.004, dark, x, y + by, -sunk, FLAT),
  ];
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out from the centre. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/** Holes for `n` bays `pitch` apart about x = 0: `make(x, i)` gives the holes of one bay. */
const bays = (n, pitch, make) => Array.from({ length: n }, (_, i) => make(mm((i - (n - 1) / 2) * pitch), i)).flat();

/** A pediment: a low triangle `w` wide and `rise` high, `depth` thick toward +z from z = 0. */
const pediment = (w, rise, depth) => holed(w, 0.004, depth, [], [[0, rise]]);

/** A dormer for a frame (see `sideOf`): a little house `w` wide and `h` high whose front is at z. */
function dormer(w, h, deep, x, y, z, { wall = K.cream, cap = K.creamShade, dark = K.window } = {}) {
  return [
    blk(w, h, deep, wall, x, y, z - deep / 2),
    box(w * 0.5, h * 0.52, 0.004, dark, x, y + h * 0.62, z + 0.001, FLAT),
    P(ridgeRoof(mm(w + 0.012), mm(deep + 0.008), mm(w * 0.3)), cap, x, y + h, z - deep / 2 + 0.004),
  ];
}

/** A tricolour on its hoist at the origin, flying toward +x: a moving part. */
function tricolour(w, h) {
  const flag = live(group());
  [K.blue, K.white, K.red].forEach((c, i) => flag.add(box(w / 3, h, 0.006, c, w / 6 + (i * w) / 3 + 0.004, 0, 0, FLAT)));
  return flag;
}

/**
 * Frames round an upright axis: `n` of them `reach` out from (cx, cz), each turned to look
 * outward (+z of the frame points away from the axis), holding what `make(i)` returns. A prism
 * from G.cyl with n sides has its corners at `turn` 0 and the middles of its sides at TAU / 2n.
 */
function ringOf(g, n, reach, { cx = 0, cz = 0, y = 0, turn = 0 }, make) {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    const s = group(cx + Math.sin(a) * reach, y, cz + Math.cos(a) * reach, ...make(i));
    s.rotation.y = a;
    g.add(s);
  }
}

/** A profile of [reach, height] in 0..1 brought to a radius and a height, for `turned`. */
const shaped = (profile, r, h) => profile.map(([a, b]) => [mm(a * r), mm(b * h)]);
/** The tall egg of a dome of the Sacré-Coeur, and a plainer one for the small cupolas. */
const EGG = [[0, 0], [0.92, 0], [1, 0.1], [0.98, 0.25], [0.9, 0.42], [0.76, 0.6], [0.56, 0.77], [0.33, 0.9], [0.12, 0.98], [0, 1]];
const EGG_SMALL = [[0, 0], [0.92, 0], [1, 0.12], [0.9, 0.42], [0.62, 0.72], [0.26, 0.94], [0, 1]];
/** A full dome that steepens toward a flat crown, where a lantern stands. */
const DOME = [[0, 0], [1, 0], [0.99, 0.1], [0.95, 0.25], [0.87, 0.42], [0.75, 0.58], [0.58, 0.74], [0.38, 0.88], [0.22, 0.96], [0.2, 1], [0, 1]];
/** The ribs of a dome of that profile, `n` of them, as bars standing `out` proud of it. */
function ribs(g, profile, n, r, h, color, { y = 0, cx = 0, cz = 0, turn = 0, thick = 0.006, out = 0.003 } = {}) {
  const line = profile.slice(1, -1).map(([a, b]) => [0, mm(b * h), mm(a * r + out)]);
  ringOf(g, n, 0, { cx, cz, y, turn }, () => [P(bar(line, thick, { sides: 3, seg: line.length }), color, 0, 0, 0, FLAT)]);
}

/** A column of few faces standing on y: a square plinth, a round shaft that narrows, a capital. */
function pillar(h, r, c, x, y, z, { seg = 6, cap = c } = {}) {
  return [
    blk(r * 2.7, h * 0.06, r * 2.7, c, x, y, z, FLAT),
    cyl(r * 0.84, r, h * 0.82, seg, c, x, y + h * 0.06, z),
    P(frustum(mm(r * 1.8), mm(r * 1.8), mm(r * 2.8), mm(r * 2.8), mm(h * 0.08)), cap, x, y + h * 0.88, z, FLAT),
    blk(r * 3, h * 0.04, r * 3, cap, x, y + h * 0.96, z, FLAT),
  ];
}

/** A small carved figure standing on y: a tapering body and a head, `h` high. */
const figure = (h, c, x, y, z) => [
  cyl(h * 0.11, h * 0.17, h * 0.78, 5, c, x, y, z, FLAT),
  box(h * 0.2, h * 0.2, h * 0.2, c, x, y + h * 0.88, z, FLAT),
];

// ---------------------------------------------------------------- the Eiffel Tower

/**
 * The tower as ironwork: four legs of open lattice that curve in to the first deck, the great
 * arches between them, three decks with their galleries, a lift going up one leg as another
 * comes down. Kept from the plain model: the feet at +-0.42, the decks at 0.46 and 0.9, the
 * cabin at 1.46 and the tip of the needle at 1.75 (the fireworks go up from there).
 */
export function eiffelTower() {
  const g = group();
  const B = 0.42;
  const Y1 = 0.46;
  const Y2 = 0.9;
  const D1 = Y1 + 0.096; // the floor of the first deck
  const D2 = Y2 + 0.082;
  const TOP = 1.46;
  // Where a leg is at height y: its centre out along the diagonal, and half its width.
  const foot = (t) => ({ c: 0.2 + (B - 0.2) * (1 - t) ** 1.4, s: 0.1 - 0.035 * t, y: 0.05 + (Y1 - 0.05) * t });
  const waist = (t) => ({ c: 0.085 + 0.095 * (1 - t) ** 1.3, s: 0.055 - 0.02 * t, y: D1 + (Y2 - D1) * t });
  const neck = (t) => ({ c: 0, s: 0.03 + 0.07 * (1 - t) ** 1.6, y: D2 + (TOP - D2) * t });
  const levels = (at, n) => Array.from({ length: n + 1 }, (_, i) => {
    const l = at(i / n);
    return { x: mm(l.c), y: mm(l.y), z: mm(l.c), s: mm(l.s) };
  });
  const iron = { light: K.iron, dark: K.ironDark };

  fourfold(g, (k) => {
    const parts = [
      // The masonry foot of the leg.
      blk(0.27, 0.026, 0.27, K.creamDark, B, 0, B),
      P(frustum(0.25, 0.25, 0.214, 0.214, 0.03), K.creamShade, B, 0.026, B),
      ...lattice(levels(foot, 3), { chord: 0.022, brace: 0.013, cross: [1, 2], ...iron }),
      ...lattice(levels(waist, 2), { chord: 0.016, brace: 0.01, cross: [1, 2], ...iron }),
    ];
    // The arch between this leg and the next, leaning in with them, and the web that ties it
    // to the girder of the deck.
    const LEAN = 0.5;
    const R = 0.262;
    const arch = group(0, 0.17, 0.424);
    arch.rotation.x = -LEAN;
    arch.add(P(G.tor(R, 0.015, 4, 12, Math.PI), K.ironDark));
    arch.add(P(G.tor(R - 0.04, 0.009, 3, 10, Math.PI), K.iron));
    const HEAD = (Y1 - 0.004 - 0.17) / Math.cos(LEAN);
    arch.add(box(0.44, 0.014, 0.014, K.iron, 0, HEAD, 0));
    for (let i = -3; i <= 3; i++) {
      const a = RIGHT + i * 0.42;
      const out = [Math.cos(a) * R, Math.sin(a) * R, 0];
      arch.add(beam([Math.cos(a) * (R - 0.04), Math.sin(a) * (R - 0.04), 0], out, 0.009, K.iron, FLAT));
      if (Math.abs(i) < 3) arch.add(beam(out, [out[0], HEAD, 0], 0.009, K.ironDark, FLAT));
    }
    parts.push(arch);

    // First deck, this side of it: the frieze of the girder, the gallery rail, a pavilion.
    for (let i = 0; i < 9; i++) parts.push(box(0.014, 0.05, 0.008, K.iron, (i - 4) * 0.064, Y1 + 0.036, 0.292, FLAT));
    parts.push(box(0.6, 0.012, 0.012, K.iron, 0, Y1 + 0.006, 0.292, FLAT));
    parts.push(...railing(0.63, 0.034, K.ironDark, { pitch: 0.07, bar: 0.006, y: D1, z: 0.313 }));
    parts.push(blk(0.17, 0.05, 0.07, K.cream, 0, D1, 0.235));
    parts.push(blk(0.19, 0.012, 0.09, K.ironDark, 0, D1 + 0.05, 0.235));
    for (const x of [-0.05, 0, 0.05]) parts.push(box(0.026, 0.028, 0.004, K.window, x, D1 + 0.026, 0.271, FLAT));
    // Second deck.
    for (let i = 0; i < 5; i++) parts.push(box(0.01, 0.04, 0.006, K.iron, (i - 2) * 0.054, Y2 + 0.03, 0.137, FLAT));
    parts.push(...railing(0.3, 0.03, K.ironDark, { pitch: 0.06, bar: 0.005, y: D2, z: 0.15 }));
    // The gallery under the cabin at the top.
    parts.push(...railing(0.15, 0.024, K.ironDark, { pitch: 0.075, bar: 0.004, y: TOP + 0.012, z: 0.073 }));
    return parts;
  });

  // The decks themselves, and the one shaft the four legs become.
  g.add(blk(0.58, 0.07, 0.58, K.ironDark, 0, Y1, 0));
  g.add(blk(0.64, 0.026, 0.64, K.iron, 0, Y1 + 0.07, 0));
  g.add(blk(0.27, 0.06, 0.27, K.ironDark, 0, Y2, 0));
  g.add(blk(0.31, 0.022, 0.31, K.iron, 0, Y2 + 0.06, 0));
  g.add(...lattice(levels(neck, 4).map((l) => ({ ...l, x: 0, z: 0 })), { chord: 0.013, brace: 0.008, ...iron }));
  g.add(blk(0.16, 0.012, 0.16, K.iron, 0, TOP, 0));
  g.add(blk(0.1, 0.05, 0.1, K.ironDark, 0, TOP + 0.012, 0));
  for (const [x, z] of [[0, 0.051], [0, -0.051], [0.051, 0], [-0.051, 0]]) g.add(box(x ? 0.004 : 0.06, 0.022, x ? 0.06 : 0.004, K.glass, x, TOP + 0.04, z, FLAT));
  g.add(P(turned([[0, 0], [0.062, 0], [0.062, 0.008], [0.04, 0.02], [0.022, 0.03], [0.016, 0.05], [0, 0.05]], 8), K.iron, 0, TOP + 0.062, 0));
  g.add(P(G.cone(0.02, 0.24, 5), gold(), 0, 1.63, 0));
  g.add(P(G.sph(0.016, 6, 4), gold(), 0, TOP + 0.118, 0, FLAT));

  // People up on the first deck, looking out.
  for (const [x, z, body, head] of [[0.2, 0.285, K.red, SKIN[0]], [-0.285, 0.12, K.blue, SKIN[2]], [0.285, -0.16, '#ffcb47', SKIN[1]], [-0.1, -0.285, '#2fb85a', SKIN[0]]]) {
    const who = group(x, D1, z, ...personParts(body, { head }));
    who.scale.setScalar(0.42);
    g.add(who);
  }

  // The lifts: yellow cabins inside two of the legs, one going up as the other comes down.
  const lifts = [1, -1].map((side) => {
    const cabin = live(group(0, 0, 0, box(0.07, 0.06, 0.07, K.gold), box(0.076, 0.01, 0.076, K.ironDark, 0, 0.035, 0, FLAT)));
    g.add(cabin);
    return { cabin, side };
  });
  g.userData.tick = (env, ph = 0) => {
    lifts.forEach(({ cabin, side }, i) => {
      const u = 0.5 - 0.5 * Math.cos(env.t * 0.45 + ph + i * Math.PI);
      const l = foot(0.1 + 0.78 * u);
      cabin.position.set(side * l.c, l.y, side * l.c);
    });
  };
  g.userData.tick({ t: 0, since: -1, party: 0 }, 0);
  return g;
}

// ---------------------------------------------------------------- the Louvre

/**
 * The palace round its court: wings of two storeys with an arcade to the court, mansard roofs
 * with dormers and chimneys, four corner pavilions and the clock pavilion under their bell
 * roofs, and the glass pyramid with its lattice. Kept from the plain model: the outline of
 * every wing and pavilion, the pyramid on the origin (0.51 across, 0.54 high), the way out of
 * the west front pavilion into the court at x = -0.595, z = 0.18 (the door the thief of the
 * `heist` scene comes out of) and the flag on the clock pavilion.
 */
export function louvrePalace() {
  const g = group();
  const WALL = 0.24;
  const wall = K.cream;
  const trim = K.creamShade;

  // The wings. `court` is the side with the arcade (0 toward +z, 1 +x, 2 -z, 3 -x).
  const arcade = (n, pitch) => bays(n, pitch, (x) => [[x, 0.02, 0.062, 0.054, 1], [x, 0.14, 0.046, 0.066, 0]]);
  const plain = (n, pitch) => bays(n, pitch, (x) => [[x, 0.042, 0.046, 0.05, 0], [x, 0.14, 0.046, 0.066, 0]]);
  const wing = (cx, cz, length, alongX, court, n, pitch, lucarnes, stacks) => {
    g.add(blk(alongX ? length : 0.24, WALL, alongX ? 0.24 : length, wall, cx, 0, cz));
    for (const k of alongX ? [0, 2] : [1, 3]) {
      const s = sideOf(cx, cz, 0.14, k);
      s.add(...skin(length, WALL, k === court ? arcade(n, pitch) : plain(n, pitch), wall, { arc: 4 }));
      s.add(box(length, 0.012, 0.012, trim, 0, 0.119, 0));
      s.add(box(length, 0.016, 0.02, trim, 0, 0.232, 0.002));
      for (const x of lucarnes) s.add(...dormer(0.046, 0.05, 0.04, x, WALL + 0.004, -0.004));
      g.add(s);
    }
    g.add(P(alongX ? frustum(length, 0.3, length, 0.19, 0.07) : frustum(0.3, length, 0.19, length, 0.07), K.slate, cx, WALL, cz));
    g.add(P(alongX ? frustum(length, 0.19, length, 0.04, 0.035) : frustum(0.19, length, 0.04, length, 0.035), K.slateDark, cx, WALL + 0.07, cz));
    g.add(blk(alongX ? length : 0.05, 0.008, alongX ? 0.05 : length, K.zinc, cx, WALL + 0.102, cz));
    for (const d of stacks) {
      const x = cx + (alongX ? d : 0);
      const z = cz + (alongX ? 0 : d);
      g.add(blk(alongX ? 0.03 : 0.06, 0.1, alongX ? 0.06 : 0.03, wall, x, WALL + 0.07, z));
      g.add(blk(alongX ? 0.04 : 0.07, 0.01, alongX ? 0.07 : 0.04, trim, x, WALL + 0.17, z));
    }
  };
  wing(-0.405, -0.8, 0.39, true, 0, 3, 0.125, [-0.125, 0.125], [0]);
  wing(0.405, -0.8, 0.39, true, 0, 3, 0.125, [-0.125, 0.125], [0]);
  wing(-0.78, -0.31, 0.62, false, 1, 5, 0.12, [-0.12, 0.12], [0]);
  wing(0.78, -0.31, 0.62, false, 3, 5, 0.12, [-0.12, 0.12], [0]);

  // The corner pavilions. `shown` says how each side that stands free is made (0 toward +z, 1 +x,
  // 2 -z, 3 -x): 2 the full front, 1 a plainer one for the sides turned away from the court.
  const SIZE = 0.37;
  const TALL = 0.37;
  const fronts = {
    2: [
      [0, 0, 0.1, 0.145, 1],
      ...[-0.127, 0.127].flatMap((x) => [[x, 0.04, 0.044, 0.05, 0], [x, 0.13, 0.044, 0.06, 0], [x, 0.262, 0.05, 0, 2]]),
      [0, 0.25, 0.06, 0.05, 1],
    ],
    1: [[0, 0, 0.1, 0.145, 1], [-0.127, 0.04, 0.044, 0.15, 0], [0.127, 0.04, 0.044, 0.15, 0], [0, 0.25, 0.06, 0.05, 1]],
  };
  const bell = [[0, 0], [1, 0], [0.9, 0.05], [0.76, 0.1], [0.6, 0.14], [0.48, 0.165], [0.46, 0.17], [0, 0.17]];
  const crest = (x, y, z, w, d) => {
    for (const sz of [-1, 1]) g.add(box(w, 0.012, 0.005, K.night, x, y + 0.006, z + (sz * d) / 2, FLAT));
    for (const sx of [-1, 1]) {
      g.add(box(0.005, 0.012, d, K.night, x + (sx * w) / 2, y + 0.006, z, FLAT));
      for (const sz of [-1, 1]) g.add(P(G.cone(0.009, 0.04, 4), gold(), x + (sx * w) / 2, y + 0.02, z + (sz * d) / 2, FLAT));
    }
  };
  const pavilion = (cx, cz, shown, toWing) => {
    g.add(blk(SIZE - 0.04, TALL, SIZE - 0.04, wall, cx, 0, cz));
    for (let k = 0; k < 4; k++) {
      const s = sideOf(cx, cz, SIZE / 2, k);
      g.add(s);
      if (!shown[k]) {
        s.add(blk(SIZE, TALL, 0.02, wall, 0, 0, -0.01));
        continue;
      }
      s.add(...skin(SIZE, TALL, fronts[shown[k]], wall, { arc: 4 }));
      for (const x of shown[k] === 2 ? [-0.176, -0.078, 0.078, 0.176] : [-0.176, 0.176]) s.add(blk(0.018, TALL - 0.016, 0.016, trim, x, 0, 0));
      s.add(box(SIZE, 0.012, 0.014, trim, 0, 0.224, 0));
      s.add(...dormer(0.086, 0.1, 0.055, 0, TALL, -0.005));
    }
    g.add(blk(SIZE + 0.024, 0.016, SIZE + 0.024, trim, cx, TALL - 0.016, cz));
    g.add(P(squareDome(SIZE + 0.02, SIZE + 0.02, bell), K.slateDark, cx, TALL, cz));
    crest(cx, TALL + 0.17, cz, 0.17, 0.17);
    // Two tall chimneys on the side where the wing joins.
    for (const sx of [-1, 1]) {
      g.add(blk(0.044, 0.25, 0.044, wall, cx + sx * 0.128, TALL, cz + toWing * 0.128));
      g.add(blk(0.056, 0.012, 0.056, trim, cx + sx * 0.128, TALL + 0.25, cz + toWing * 0.128));
    }
  };
  pavilion(-0.78, 0.18, { 0: 2, 1: 2, 3: 1 }, -1);
  pavilion(0.78, 0.18, { 0: 2, 3: 2, 1: 1 }, -1);
  pavilion(-0.78, -0.8, { 2: 1, 3: 1 }, 1);
  pavilion(0.78, -0.8, { 2: 1, 1: 1 }, 1);

  // The clock pavilion in the middle of the back wing.
  const CW = 0.42;
  const CD = 0.36;
  const CH = 0.44;
  const CZ = -0.8;
  const CLOCK = CH + 0.062; // the middle of the dial
  g.add(blk(CW - 0.04, CH, CD - 0.04, wall, 0, 0, CZ));
  for (const k of [0, 2]) {
    const s = sideOf(0, CZ, CD / 2, k);
    g.add(s);
    s.add(...skin(CW, CH, [
      [0, 0, 0.1, 0.13, 1], [0, 0.225, 0.07, 0.07, 1], [-0.135, 0.225, 0.05, 0.085, 0], [0.135, 0.225, 0.05, 0.085, 0],
      ...(k ? [] : [[-0.135, 0, 0.066, 0.1, 1], [0.135, 0, 0.066, 0.1, 1], [0, 0.364, 0.05, 0.026, 1]]),
    ], wall, { arc: 4 }));
    s.add(box(CW, 0.012, 0.014, trim, 0, 0.202, 0));
    s.add(box(CW, 0.014, 0.02, trim, 0, 0.342, 0.002));
    for (const x of [-0.2, -0.076, 0.076, 0.2]) {
      s.add(blk(0.02, 0.196, 0.016, trim, x, 0, 0));
      s.add(blk(0.016, 0.127, 0.012, trim, x, 0.208, 0));
    }
    // The attic, with carved figures to carry the cornice, and over it the gable of the clock.
    if (!k) for (const x of [-0.16, -0.075, 0.075, 0.16]) s.add(...figure(0.07, K.carved, x, 0.349, 0.008));
    s.add(P(holed(0.19, 0.05, 0.034, [], [[0.095, 0.05], [0.082, 0.086], [0.05, 0.11], [0, 0.119], [-0.05, 0.11], [-0.082, 0.086], [-0.095, 0.05]]), wall, 0, CH, -0.02));
    s.add(box(0.21, 0.01, 0.04, trim, 0, CH + 0.005, -0.004));
    s.add(P(G.cyl(0.047, 0.047, 0.006, 12), trim, 0, CLOCK, 0.015, { r: [RIGHT, 0, 0], noCast: true }));
    s.add(P(G.cyl(0.039, 0.039, 0.006, 12), k ? K.window : K.white, 0, CLOCK, 0.018, { r: [RIGHT, 0, 0], noCast: true }));
  }
  for (const k of [1, 3]) {
    const s = sideOf(0, CZ, CW / 2, k);
    s.add(blk(CD, CH, 0.02, wall, 0, 0, -0.01));
    g.add(s);
  }
  g.add(blk(CW + 0.024, 0.016, CD + 0.024, trim, 0, CH - 0.016, CZ));
  g.add(P(squareDome(CW + 0.02, CD + 0.02, [[0, 0], [1, 0], [0.97, 0.04], [0.9, 0.09], [0.78, 0.135], [0.62, 0.17], [0.48, 0.19], [0.44, 0.2], [0, 0.2]]), K.slateDark, 0, CH, CZ));
  g.add(blk(0.12, 0.028, 0.1, trim, 0, CH + 0.2, CZ));
  crest(0, CH + 0.2, CZ, 0.17, 0.14);
  for (const sx of [-1, 1]) {
    g.add(blk(0.036, 0.27, 0.07, wall, sx * 0.172, CH, CZ));
    g.add(blk(0.046, 0.012, 0.082, trim, sx * 0.172, CH + 0.27, CZ));
  }
  g.add(cyl(0.006, 0.006, 0.2, 4, K.creamDark, 0, 0.66, CZ, FLAT));
  g.add(P(G.sph(0.01, 5, 4), gold(), 0, 0.865, CZ, FLAT));
  const flag = tricolour(0.108, 0.06);
  flag.position.set(0, 0.82, CZ);
  g.add(flag);
  // The hands of the clock.
  const hands = [[0.005, 0.03], [0.007, 0.02]].map(([w, h]) => {
    const hand = live(group(0, CLOCK, CZ + CD / 2 + 0.023, box(w, h, 0.003, K.night, 0, h / 2 - 0.004, 0, FLAT)));
    g.add(hand);
    return hand;
  });

  // The pyramid: glass, and the steel that carries it as a lattice of lozenges on every face.
  const H = 0.54;
  const HALF = 0.36 * Math.SQRT1_2;
  const glass = mat(K.glass, { emissive: K.glassDeep, emissiveIntensity: 0.4 });
  const steel = '#f6fdff';
  g.add(P(G.cone(0.36, H, 4), glass, 0, H / 2, 0, { r: [0, Math.PI / 4, 0] }));
  fourfold(g, () => {
    const slope = Math.hypot(HALF, H);
    const at = (s, f) => [s * HALF * (1 - f), H * f + (HALF / slope) * 0.003, HALF * (1 - f) + (H / slope) * 0.003];
    const parts = [box(0.54, 0.018, 0.026, K.white, 0, 0.009, 0.26, FLAT), beam([HALF, 0, HALF], [0, H + 0.004, 0], 0.012, steel, FLAT)];
    for (const f of [0.25, 0.5, 0.75]) parts.push(beam(at(-1, f), at(1, f), 0.006, steel, FLAT));
    for (const s of [-0.5, 0, 0.5]) {
      parts.push(beam(at(s, 0), at(1, (1 - s) / 2), 0.006, steel, FLAT));
      parts.push(beam(at(s, 0), at(-1, (1 + s) / 2), 0.006, steel, FLAT));
    }
    return parts;
  });
  // The way in, on the side toward the open end of the court.
  g.add(blk(0.1, 0.06, 0.03, steel, 0, 0, 0.262));
  g.add(box(0.074, 0.046, 0.004, K.window, 0, 0.025, 0.278, FLAT));
  for (const [x, z] of [[0.47, 0], [-0.47, 0], [0, -0.45]]) {
    g.add(blk(0.14, 0.006, 0.14, K.white, x, 0, z, FLAT));
    g.add(P(G.cone(0.085, 0.09, 4), glass, x, 0.049, z, { r: [0, Math.PI / 4, 0] }));
  }
  // Two visitors, one of them in a sun hat.
  for (const [x, z, body, head, hat] of [[0.14, -0.37, K.red, SKIN[0], '#fff1d6'], [0.2, -0.335, '#ffcb47', SKIN[2], null]]) {
    const who = group(x, 0, z, ...personParts(body, { head, hat }));
    who.scale.setScalar(0.6);
    g.add(who);
  }

  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 3 + ph) * 0.35;
    const turn = TAU * (10 / 60) + env.t * 0.2;
    hands[0].rotation.z = -turn;
    hands[1].rotation.z = -(TAU * (10 / 12) + turn / 12);
  };
  g.userData.tick({ t: 0, since: -1, party: 0 }, 0);
  return g;
}

// ---------------------------------------------------------------- Notre-Dame

/**
 * The cathedral lying west to east, its front toward -x: three portals, the gallery of kings,
 * the rose between the towers and the open gallery over it; a nave with aisles and flying
 * buttresses, a transept with a rose in each gable, the lead spire over the crossing with its
 * copper figures, and the round east end with its ring of buttresses. Kept for the `bellRinger`
 * scene: the towers at x = -0.48, z = +-0.17 with flat tops at 0.89 and nothing between them,
 * the ridge of the nave at 0.51 from the towers to x = 0.36 (the pigeons sit on it), the spire
 * on x = 0.1, and nothing beyond z = 0.31 on the south side, where the ringer swings.
 */
export function cathedral() {
  const g = group();
  const stone = K.stone;
  const shade = K.stoneShade;
  const X = -0.48;
  const AX = 0.36;
  const T = 0.014;
  const BACK = -T - 0.003;
  const roseGlass = glow('#7fd0f0', '#ff7fb0', 0.5);
  const lancet = (x, y, w, h) => [x, y, w, h, 3];
  /** A rose window for a frame: the glass behind the opening and the tracery in it. */
  const rose = (r, y, ring) => [
    P(G.cyl(r + 0.005, r + 0.005, 0.004, 12), roseGlass, 0, y, BACK, { r: [RIGHT, 0, 0], noCast: true }),
    ...[0.26, 1.31, 2.36].map((a) => box(r * 2 + 0.004, 0.006, 0.006, stone, 0, y, -0.007, { r: [0, 0, a], noCast: true })),
    P(G.cyl(r * 0.28, r * 0.28, 0.008, 8), stone, 0, y, -0.006, { r: [RIGHT, 0, 0], noCast: true }),
    ...(ring ? [P(G.tor(r * 0.64, 0.004, 3, 12), stone, 0, y, -0.007, FLAT)] : []),
  ];

  // The west front, one wall across both towers up to the open gallery.
  g.add(blk(0.18, 0.5, 0.5, stone, X + 0.01, 0, 0));
  const west = sideOf(X, 0, 0.1, 3);
  g.add(west);
  west.add(P(holed(0.54, 0.5, T, [
    lancet(0, 0, 0.09, 0.078), lancet(-0.17, 0, 0.074, 0.066), lancet(0.17, 0, 0.074, 0.066),
    [0, 0.174, 0.5, 0.03, 0],
    [0, 0.257, 0.116, 0, 2],
    ...[-0.192, -0.148, 0.148, 0.192].map((x) => lancet(x, 0.245, 0.03, 0.07)),
    ...[-0.212, -0.17, -0.128, -0.042, 0, 0.042, 0.128, 0.17, 0.212].map((x) => lancet(x, 0.408, 0.028, 0.05)),
  ], null, 6), stone, 0, 0, -T));
  west.add(box(0.1, 0.165, 0.004, K.door, 0, 0.0825, BACK, FLAT));
  west.add(box(0.008, 0.08, 0.008, stone, 0, 0.04, -0.008, FLAT));
  for (const sx of [-1, 1]) {
    west.add(box(0.084, 0.14, 0.004, K.door, sx * 0.17, 0.07, BACK, FLAT));
    west.add(box(0.09, 0.11, 0.004, K.window, sx * 0.17, 0.295, BACK, FLAT));
  }
  west.add(box(0.51, 0.04, 0.004, K.stoneDark, 0, 0.189, BACK, FLAT));
  for (let i = 0; i < 11; i++) west.add(box(0.018, 0.026, 0.008, K.carved, (i - 5) * 0.045, 0.188, -0.008, FLAT));
  west.add(...rose(0.058, 0.315, true));
  west.add(box(0.52, 0.09, 0.004, K.window, 0, 0.447, BACK, FLAT));
  for (const [y, h] of [[0.166, 0.008], [0.209, 0.008], [0.395, 0.01]]) west.add(box(0.54, h, 0.012, shade, 0, y, 0));
  for (const x of [-0.259, -0.078, 0.078, 0.259]) west.add(blk(0.022, 0.5, 0.022, stone, x, 0, 0.001));
  // The sides of the front block.
  for (const k of [0, 2]) {
    const s = sideOf(X, 0, 0.27, k);
    s.add(...skin(0.2, 0.5, [lancet(0, 0.04, 0.036, 0.06), lancet(0, 0.245, 0.04, 0.07), ...[-0.05, 0, 0.05].map((x) => lancet(x, 0.408, 0.028, 0.05))], stone));
    for (const [y, h] of [[0.166, 0.008], [0.209, 0.008], [0.395, 0.01]]) s.add(box(0.2, h, 0.012, shade, 0, y, 0));
    g.add(s);
  }
  g.add(blk(0.224, 0.012, 0.564, shade, X, 0.494, 0));

  // The towers above it: two tall openings in every side, a flat top with a parapet on the
  // sides that look outward (the bell frame of the little scene stands on the inner edges).
  for (const sz of [-1, 1]) {
    const tz = sz * 0.17;
    g.add(blk(0.16, 0.36, 0.16, stone, X, 0.5, tz));
    for (let k = 0; k < 4; k++) {
      const s = sideOf(X, tz, 0.1, k, 0.5);
      s.add(...skin(0.2, 0.36, [lancet(-0.043, 0.03, 0.042, 0.21), lancet(0.043, 0.03, 0.042, 0.21)], stone));
      for (const x of [-0.091, 0.091]) s.add(blk(0.018, 0.36, 0.012, stone, x, 0, 0));
      s.add(box(0.2, 0.01, 0.012, shade, 0, 0.305, 0));
      g.add(s);
    }
    g.add(blk(0.23, 0.03, 0.23, shade, X, 0.86, tz));
    g.add(blk(0.196, 0.004, 0.196, K.zinc, X, 0.89, tz, FLAT));
    for (const sx of [-1, 1]) {
      g.add(blk(0.012, 0.022, 0.23, stone, X + sx * 0.109, 0.89, tz));
      for (const c of [-1, 1]) g.add(P(G.cone(0.016, 0.06, 4), shade, X + sx * 0.1, 0.92, tz + c * 0.1, { r: [0, Math.PI / 4, 0] }));
    }
    g.add(blk(0.23, 0.022, 0.012, stone, X, 0.89, tz + sz * 0.109));
    // A chimera on the corner of the gallery, looking out over the square.
    const beast = group(X - 0.106, 0.506, sz * 0.259);
    beast.add(box(0.02, 0.026, 0.018, K.stoneDark, 0.004, 0.013, 0, { r: [0, 0, 0.3] }));
    beast.add(box(0.014, 0.013, 0.013, K.stoneDark, -0.008, 0.03, 0));
    for (const c of [-1, 1]) beast.add(box(0.004, 0.026, 0.016, K.stoneDark, 0.012, 0.03, c * 0.009, { r: [c * 0.5, 0, -0.5], noCast: true }));
    g.add(beast);
  }

  // The nave and its aisles, the choir beyond the transept, and their roofs.
  g.add(blk(0.74, 0.2, 0.2, stone, -0.01, 0, 0));
  g.add(blk(0.74, 0.14, 0.16, stone, -0.01, 0.2, 0));
  g.add(P(frustum(0.74, 0.224, 0.74, 0.02, 0.17), K.slate, -0.01, 0.34, 0));
  /** Buttress `x` along a wall in a frame whose +z points away from the church: the pier, its pinnacle, the flyer. */
  const buttress = (x) => [
    blk(0.032, 0.25, 0.072, stone, x, 0, 0.209),
    blk(0.036, 0.012, 0.076, shade, x, 0.13, 0.209),
    blk(0.026, 0.045, 0.026, stone, x, 0.25, 0.23),
    P(G.cone(0.02, 0.055, 4), shade, x, 0.3225, 0.23, { r: [0, Math.PI / 4, 0] }),
    beam([x, 0.228, 0.196], [x, 0.318, 0.096], 0.02, shade),
  ];
  for (const [cx, length, n, piers] of [[-0.2, 0.36, 3, [-0.06, 0.06]], [0.29, 0.14, 1, []]]) {
    g.add(blk(length, 0.16, 0.29, stone, cx, 0, 0));
    for (const k of [0, 2]) {
      const high = sideOf(cx, 0, 0.1, k, 0.2);
      high.add(...skin(length, 0.14, bays(n, 0.12, (x) => [lancet(x, 0.02, 0.05, 0.05)]), stone));
      g.add(high);
      const low = sideOf(cx, 0, 0.165, k);
      low.add(...skin(length, 0.16, bays(n, 0.12, (x) => [lancet(x, 0.04, 0.04, 0.045)]), stone));
      low.add(P(frustum(length, 0.076, length, 0.004, 0.042, 0, -0.036), K.slate, 0, 0.16, -0.029));
      g.add(low);
      const out = sideOf(cx, 0, 0, k);
      // (One at a time: `add()` with nothing to add, as for the choir, is an error to three.)
      for (const part of piers.flatMap((x) => buttress(x))) out.add(part);
      g.add(out);
    }
  }

  // The transept: a gable at either end with its portal, its rose and a turret on each corner.
  g.add(blk(0.24, 0.34, 0.54, stone, 0.1, 0, 0));
  g.add(P(frustum(0.264, 0.56, 0.02, 0.56, 0.17), K.slate, 0.1, 0.34, 0));
  for (const k of [0, 2]) {
    const s = sideOf(0.1, 0, 0.29, k);
    s.add(P(holed(0.24, 0.34, T, [lancet(0, 0, 0.07, 0.07), [0, 0.185, 0.11, 0, 2], lancet(0, 0.385, 0.03, 0.05)], [[0, 0.53]], 6), stone, 0, 0, -T));
    s.add(box(0.08, 0.14, 0.004, K.door, 0, 0.07, BACK, FLAT));
    s.add(...rose(0.055, 0.24, false));
    s.add(box(0.24, 0.008, 0.012, shade, 0, 0.158, 0));
    for (const x of [-0.118, 0.118]) {
      s.add(blk(0.03, 0.42, 0.03, stone, x, 0, -0.006));
      s.add(P(G.cone(0.022, 0.07, 4), shade, x, 0.455, -0.006, { r: [0, Math.PI / 4, 0] }));
    }
    g.add(s);
  }

  // The east end: ten-sided, an ambulatory round the apse, a window in every side that shows,
  // and the buttresses standing round it like the spokes of a wheel.
  g.add(cyl(0.165, 0.165, 0.16, 10, stone, AX, 0, 0));
  g.add(cyl(0.1, 0.174, 0.042, 10, K.slate, AX, 0.16, 0));
  g.add(cyl(0.1, 0.1, 0.34, 10, stone, AX, 0, 0));
  g.add(P(G.cone(0.112, 0.17, 10), K.slate, AX, 0.425, 0));
  for (let i = 0; i < 5; i++) {
    const a = ((18 + i * 36) / 180) * Math.PI;
    for (const [r, y, w, h, hole] of [[0.1, 0.2, 0.056, 0.14, lancet(0, 0.02, 0.032, 0.055)], [0.165, 0, 0.09, 0.16, lancet(0, 0.04, 0.04, 0.045)]]) {
      const reach = r * Math.cos(Math.PI / 10) + 0.007;
      const s = group(AX + Math.sin(a) * reach, y, Math.cos(a) * reach);
      s.rotation.y = a;
      s.add(...skin(w, h, [hole], stone, { t: 0.008, sunk: 0.004 }));
      g.add(s);
    }
  }
  for (let i = 0; i <= 5; i++) {
    const spoke = group(AX, 0, 0, ...buttress(0));
    spoke.rotation.y = (i * 36 * Math.PI) / 180;
    g.add(spoke);
  }

  // The spire over the crossing: a lead foot, the needle, the cock on its cross, and the
  // copper figures that climb down the four ridges.
  g.add(cyl(0.03, 0.044, 0.1, 8, K.slateDark, 0.1, 0.49, 0));
  g.add(cyl(0.046, 0.046, 0.01, 8, K.zinc, 0.1, 0.59, 0));
  g.add(P(G.cone(0.032, 0.58, 8), K.slateDark, 0.1, 0.89, 0));
  g.add(P(G.sph(0.012, 6, 4), gold(), 0.1, 1.184, 0, FLAT));
  g.add(box(0.006, 0.044, 0.006, gold(), 0.1, 1.208, 0, FLAT));
  g.add(box(0.006, 0.006, 0.026, gold(), 0.1, 1.212, 0, FLAT));
  for (const [dx, dz] of [[0.068, 0], [-0.068, 0], [0, 0.068], [0, -0.068]]) g.add(...figure(0.046, K.copper, 0.1 + dx, 0.508, dz));
  // Somebody who has climbed all the steps of the north tower.
  const climber = group(X - 0.05, 0.894, -0.215, ...personParts(K.red, { head: SKIN[1] }));
  climber.scale.setScalar(0.4);
  g.add(climber);
  return g;
}

// ---------------------------------------------------------------- the Sacré-Coeur

/**
 * The white basilica of the hill: a porch of three arches with a bronze rider on either corner,
 * the gable with its statue in a niche, the tall egg of the great dome on a ring of columns with
 * four small ones round it, and the campanile behind, where the great bell swings. Kept from the
 * plain model: the body 0.26 x 0.2 about the origin, the dome on the axis, the tower at z = -0.13.
 */
export function basilica() {
  const g = group();
  const white = K.white;
  const shade = K.stone;
  const BASE = 0.012;
  const ROOF = 0.172;
  const CZ = -0.13;
  const arch = (x, y, w, h) => [x, y, w, h, 1];

  // The body: a dark heart with a wall of real windows round it.
  g.add(blk(0.29, BASE, 0.225, K.stoneShade, 0, 0, 0));
  g.add(blk(0.2, BASE, 0.045, K.stoneShade, 0, 0, 0.128));
  g.add(blk(0.17, 0.006, 0.02, K.stoneShade, 0, 0, 0.158));
  g.add(blk(0.236, 0.148, 0.176, K.window, 0, BASE, 0));
  const walls = [
    [0.26, 0.1, [arch(-0.105, 0.05, 0.02, 0.045), arch(0.105, 0.05, 0.02, 0.045)]],
    [0.2, 0.13, [-0.06, 0, 0.06].map((x) => arch(x, 0.05, 0.024, 0.05))],
    [0.26, 0.1, [arch(-0.09, 0.05, 0.024, 0.05), arch(0.09, 0.05, 0.024, 0.05)]],
    [0.2, 0.13, [-0.06, 0, 0.06].map((x) => arch(x, 0.05, 0.024, 0.05))],
  ];
  walls.forEach(([w, half, holes], k) => {
    const s = sideOf(0, 0, half, k, BASE);
    s.add(P(holed(w, 0.148, 0.01, holes, null, 4), white, 0, 0, -0.01));
    s.add(box(w, 0.006, 0.008, shade, 0, 0.036, 0, FLAT));
    g.add(s);
  });
  g.add(...cornice(0.26, 0.2, 0.16, shade, { steps: 2, out: 0.008, h: 0.006 }));
  // A pier with a pointed cap on every corner of the body.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(blk(0.022, 0.186, 0.022, white, sx * 0.129, 0, sz * 0.099));
      g.add(P(G.cone(0.014, 0.03, 4), shade, sx * 0.129, 0.201, sz * 0.099, { r: [0, Math.PI / 4, 0] }));
    }
  }

  // The front: the gable wall with its three windows and the niche, the porch before it.
  const f = sideOf(0, 0, 0.1, 0, BASE);
  g.add(f);
  f.add(box(0.11, 0.1, 0.003, K.window, 0, 0.145, 0.0025, FLAT));
  f.add(P(holed(0.15, 0.19, 0.012, [
    arch(-0.036, 0.1, 0.016, 0.04), arch(0, 0.1, 0.016, 0.04), arch(0.036, 0.1, 0.016, 0.04), arch(0, 0.158, 0.024, 0.02),
  ], [[0, 0.232]], 4), white, 0, 0, 0.004));
  f.add(...figure(0.026, K.carved, 0, 0.158, 0.009));
  f.add(box(0.004, 0.022, 0.004, white, 0, 0.241, 0.01, FLAT), box(0.013, 0.004, 0.004, white, 0, 0.244, 0.01, FLAT));
  for (const x of [-0.052, 0, 0.052]) f.add(box(0.03, 0.062, 0.003, K.window, x, 0.031, 0.0175, FLAT));
  f.add(P(archWall(0.17, 0, 0.085, 0.03, [[-0.052, 0.018, 0.05], [0, 0.018, 0.05], [0.052, 0.018, 0.05]]), white, 0, 0, 0.031));
  f.add(blk(0.182, 0.008, 0.04, shade, 0, 0.085, 0.033));
  f.add(blk(0.17, 0.012, 0.005, white, 0, 0.093, 0.047));
  // The two riders in green bronze, each looking out from the building.
  const bronze = K.copperDark;
  for (const dir of [-1, 1]) {
    const rider = group(dir * 0.064, 0.093, 0.03);
    rider.add(blk(0.036, 0.01, 0.018, white));
    rider.add(box(0.03, 0.011, 0.009, bronze, 0, 0.031, 0, FLAT));
    for (const sx of [-1, 1]) rider.add(box(0.004, 0.017, 0.007, bronze, sx * 0.011, 0.018, 0, FLAT));
    rider.add(box(0.007, 0.017, 0.007, bronze, dir * 0.016, 0.041, 0, { r: [0, 0, -dir * 0.5], noCast: true }));
    rider.add(box(0.011, 0.006, 0.006, bronze, dir * 0.023, 0.048, 0, FLAT));
    rider.add(box(0.007, 0.018, 0.007, bronze, -dir * 0.002, 0.045, 0, FLAT));
    rider.add(box(0.006, 0.006, 0.006, bronze, -dir * 0.002, 0.057, 0, FLAT));
    rider.add(box(0.002, 0.034, 0.002, bronze, dir * 0.004, 0.056, 0.005, FLAT));
    f.add(rider);
  }

  // The great dome: a square foot, a ring of columns with the dark of the drum behind, the egg,
  // its lantern and the cross.
  g.add(blk(0.14, 0.018, 0.14, white, 0, ROOF, 0));
  g.add(cyl(0.06, 0.06, 0.01, 12, white, 0, 0.19, 0));
  g.add(cyl(0.05, 0.05, 0.062, 12, K.window, 0, 0.2, 0));
  ringOf(g, 12, 0.055, { y: 0.2 }, () => [blk(0.008, 0.062, 0.008, white)]);
  g.add(cyl(0.06, 0.06, 0.016, 12, white, 0, 0.262, 0));
  g.add(cyl(0.067, 0.067, 0.007, 12, shade, 0, 0.278, 0));
  g.add(P(turned(shaped(EGG, 0.063, 0.15), 10), white, 0, 0.285, 0));
  g.add(cyl(0.011, 0.013, 0.03, 6, white, 0, 0.428, 0));
  g.add(P(turned(shaped(EGG_SMALL, 0.016, 0.032), 6), white, 0, 0.458, 0));
  g.add(box(0.004, 0.03, 0.004, gold(), 0, 0.503, 0, FLAT), box(0.014, 0.004, 0.004, gold(), 0, 0.507, 0, FLAT));
  // The four small domes round it.
  for (const x of [-0.09, 0.09]) {
    for (const z of [-0.06, 0.06]) {
      g.add(cyl(0.03, 0.03, 0.008, 8, white, x, ROOF, z));
      g.add(cyl(0.024, 0.024, 0.024, 8, K.window, x, 0.18, z));
      ringOf(g, 8, 0.027, { cx: x, cz: z, y: 0.18 }, () => [blk(0.006, 0.024, 0.006, white)]);
      g.add(cyl(0.03, 0.03, 0.008, 8, white, x, 0.204, z));
      g.add(cyl(0.034, 0.034, 0.005, 8, shade, x, 0.212, z));
      g.add(P(turned(shaped(EGG_SMALL, 0.031, 0.072), 8), white, x, 0.217, z));
      g.add(P(G.cone(0.005, 0.022, 4), white, x, 0.298, z, FLAT));
    }
  }

  // The campanile: a shaft with slits, the open belfry, a cap like the domes.
  g.add(blk(0.084, 0.02, 0.084, K.stoneShade, 0, 0, CZ));
  g.add(blk(0.05, 0.36, 0.05, K.window, 0, 0, CZ));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, CZ, 0.035, k);
    s.add(P(holed(0.07, 0.36, 0.009, [arch(0, 0.06, 0.012, 0.03), arch(0, 0.15, 0.012, 0.03), arch(0, 0.25, 0.016, 0.05)], null, 3), white, 0, 0, -0.009));
    g.add(s);
    const open = sideOf(0, CZ, 0.036, k, 0.368);
    open.add(P(holed(0.072, 0.08, 0.01, [arch(-0.016, 0.01, 0.02, 0.045), arch(0.016, 0.01, 0.02, 0.045)], null, 4), white, 0, 0, -0.01));
    g.add(open);
  }
  g.add(blk(0.086, 0.008, 0.086, shade, 0, 0.36, CZ));
  g.add(blk(0.088, 0.008, 0.088, shade, 0, 0.448, CZ));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(P(G.cone(0.008, 0.03, 4), white, sx * 0.036, 0.471, CZ + sz * 0.036, FLAT));
  g.add(P(turned(shaped(EGG_SMALL, 0.034, 0.09), 8), white, 0, 0.456, CZ));
  g.add(box(0.004, 0.034, 0.004, gold(), 0, 0.56, CZ, FLAT), box(0.016, 0.004, 0.004, gold(), 0, 0.564, CZ, FLAT));
  // The great bell, which never stops.
  g.add(box(0.054, 0.005, 0.005, K.night, 0, 0.442, CZ, FLAT));
  const bell = live(group(0, 0.44, CZ));
  bell.add(P(turned([[0, -0.032], [0.013, -0.034], [0.01, -0.022], [0.007, -0.008], [0.003, -0.002], [0, -0.002]], 6), gold(), 0, 0, 0, FLAT));
  g.add(bell);
  g.userData.tick = (env, phase) => {
    bell.rotation.x = Math.sin(env.t * 2.4 + phase) * 0.3;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the Dome of the Invalides

/**
 * The church under the gilded dome: a square of two storeys with a frontispiece of columns and
 * a pediment on each side, the drum with its tall windows between columns, the attic with its
 * scrolls, the dome of gold between ribs of lead, the lantern and its spire. Four sides alike,
 * as the plain model had; kept from it: the body 0.6 square, the fronts reaching 0.37 or so.
 */
export function domeChurch() {
  const g = group();
  const wall = K.cream;
  const shade = K.creamShade;
  const BASE = 0.016;
  const TOP = 0.29;
  const H = TOP - BASE;
  const ROOF = 0.328;
  const arch = (x, y, w, h) => [x, y, w, h, 1];

  g.add(blk(0.7, BASE, 0.7, K.stoneShade, 0, 0, 0));
  g.add(blk(0.57, H, 0.57, K.window, 0, BASE, 0));
  g.add(...cornice(0.6, 0.6, TOP, shade, { steps: 2, out: 0.014, h: 0.01 }));
  g.add(blk(0.6, 0.018, 0.6, wall, 0, 0.31, 0));
  fourfold(g, () => {
    const parts = [];
    // The wall of this side: two bays either side of the frontispiece, two storeys of windows.
    const s = group(0, BASE, 0.3);
    parts.push(s);
    s.add(P(holed(0.6, H, 0.012, [-0.245, -0.17, 0.17, 0.245].flatMap((x) => [arch(x, 0.03, 0.036, 0.066), arch(x, 0.16, 0.032, 0.055)]), null, 4), wall, 0, 0, -0.012));
    s.add(box(0.6, 0.012, 0.01, shade, 0, 0.128, 0, FLAT));
    for (const x of [-0.292, -0.2075, 0.2075, 0.292]) s.add(blk(0.016, H, 0.008, wall, x, 0, 0.002, FLAT));
    // The frontispiece: a door under an arch, a window over it, two orders of columns, a pediment.
    parts.push(blk(0.3, BASE, 0.05, K.stoneShade, 0, 0, 0.36));
    parts.push(blk(0.236, H, 0.034, K.window, 0, BASE, 0.319));
    parts.push(P(holed(0.26, H, 0.012, [arch(0, 0, 0.06, 0.08), arch(0, 0.16, 0.05, 0.055)], null, 5), wall, 0, BASE, 0.338));
    parts.push(box(0.06, 0.1, 0.002, K.door, 0, BASE + 0.05, 0.337, FLAT));
    for (const sx of [-1, 1]) parts.push(blk(0.012, H, 0.05, wall, sx * 0.124, BASE, 0.325));
    for (const x of [-0.108, -0.062, 0.062, 0.108]) {
      parts.push(...pillar(0.118, 0.011, wall, x, BASE, 0.358, { seg: 5 }));
      parts.push(...pillar(0.118, 0.01, wall, x, 0.15, 0.358, { seg: 5 }));
    }
    parts.push(blk(0.28, 0.016, 0.074, shade, 0, 0.134, 0.337));
    parts.push(blk(0.28, 0.022, 0.074, shade, 0, 0.268, 0.337));
    parts.push(P(pediment(0.29, 0.062, 0.078), wall, 0, 0.29, 0.298));
    parts.push(P(G.cyl(0.014, 0.014, 0.004, 8), gold(), 0, 0.312, 0.377, { r: [RIGHT, 0, 0], noCast: true }));
    // A carved figure on the corner of the roof.
    parts.push(...figure(0.05, K.carved, 0.272, ROOF, 0.272));
    return parts;
  });
  g.add(blk(0.16, 0.008, 0.02, K.stoneShade, 0, 0, 0.392));

  // The drum: twelve tall windows, a pier and a column between each two.
  const D0 = 0.358;
  g.add(cyl(0.25, 0.262, 0.03, 24, shade, 0, ROOF, 0));
  g.add(cyl(0.192, 0.192, 0.165, 12, K.window, 0, D0, 0));
  ringOf(g, 12, 0, { y: D0 }, () => [
    blk(0.056, 0.165, 0.02, wall, 0, 0, 0.192),
    ...pillar(0.162, 0.012, wall, 0, 0, 0.224, { seg: 5 }),
  ]);
  g.add(cyl(0.24, 0.24, 0.02, 24, wall, 0, 0.52, 0));
  g.add(cyl(0.252, 0.252, 0.01, 24, shade, 0, 0.54, 0));
  // The attic: low windows, and a scroll leaning on it over every column.
  g.add(cyl(0.2, 0.205, 0.022, 24, wall, 0, 0.55, 0));
  g.add(cyl(0.186, 0.186, 0.05, 12, K.window, 0, 0.572, 0));
  ringOf(g, 12, 0, { y: 0.572 }, () => [
    blk(0.062, 0.05, 0.024, wall, 0, 0, 0.188),
    beam([0, -0.02, 0.236], [0, 0.05, 0.2], 0.022, shade),
  ]);
  g.add(cyl(0.2, 0.2, 0.025, 24, wall, 0, 0.622, 0));
  g.add(cyl(0.212, 0.212, 0.01, 24, shade, 0, 0.647, 0));
  // The dome, its lantern and the spire.
  g.add(P(turned(shaped(DOME, 0.2, 0.27), 24), gold(), 0, 0.657, 0));
  ribs(g, DOME, 12, 0.2, 0.27, K.slateDark, { y: 0.657, thick: 0.007, out: 0.001 });
  g.add(cyl(0.05, 0.056, 0.014, 12, shade, 0, 0.927, 0));
  g.add(cyl(0.03, 0.03, 0.07, 8, K.window, 0, 0.941, 0));
  ringOf(g, 8, 0.035, { y: 0.941 }, () => [blk(0.011, 0.07, 0.011, wall)]);
  g.add(cyl(0.046, 0.046, 0.01, 12, shade, 0, 1.011, 0));
  g.add(P(turned(shaped(EGG_SMALL, 0.04, 0.05), 8), gold(), 0, 1.021, 0));
  g.add(P(G.cone(0.013, 0.17, 6), gold(), 0, 1.146, 0));
  g.add(box(0.005, 0.04, 0.005, gold(), 0, 1.245, 0, FLAT), box(0.022, 0.005, 0.005, gold(), 0, 1.25, 0, FLAT));

  // Two visitors at the door, and the flag over the front.
  for (const [x, z, c, i] of [[-0.02, 0.376, K.red, 0], [0.2, 0.328, K.blue, 2]]) {
    const who = group(x, BASE, z, ...personParts(c, { head: SKIN[i] }));
    who.scale.setScalar(0.5);
    g.add(who);
  }
  g.add(cyl(0.003, 0.003, 0.1, 4, K.night, 0, 0.345, 0.337, FLAT));
  const flag = tricolour(0.07, 0.04);
  flag.position.set(0, 0.423, 0.337);
  g.add(flag);
  g.userData.tick = (env, phase) => {
    flag.rotation.y = Math.sin(env.t * 3 + phase) * 0.35;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the Pantheon

/** A low dome that flattens to a crown, for the copper roofs of the Opera. */
const LOW = [[0, 0], [1, 0], [0.98, 0.14], [0.9, 0.36], [0.74, 0.58], [0.5, 0.78], [0.3, 0.9], [0.22, 0.95], [0.2, 1], [0, 1]];

/**
 * The temple on its hill: a Greek cross of blind walls under a carved frieze, the portico of
 * columns with figures in its pediment, the drum inside a ring of columns, the attic, the ribbed
 * dome and its lantern; pigeons wheel round the dome. Kept from the plain model: the arms 0.96
 * long and 0.36 wide, the portico on +z reaching 0.6 or so, the dome on the axis.
 */
export function pantheon() {
  const g = group();
  const stone = K.stone;
  const shade = K.stoneShade;
  const BASE = 0.02;
  const WALL = 0.33;
  const ROOF = 0.374;

  g.add(blk(1.0, BASE, 0.4, K.stoneDark, 0, 0, 0), blk(0.4, BASE, 1.0, K.stoneDark, 0, 0, 0));
  g.add(blk(0.96, WALL - BASE, 0.36, stone, 0, BASE, 0), blk(0.36, WALL - BASE, 0.96, stone, 0, BASE, 0));
  g.add(blk(0.99, 0.014, 0.39, shade, 0, WALL, 0), blk(0.39, 0.014, 0.99, shade, 0, WALL, 0));
  g.add(blk(1.0, 0.01, 0.4, shade, 0, WALL + 0.014, 0), blk(0.4, 0.01, 1.0, shade, 0, WALL + 0.014, 0));
  g.add(blk(0.96, 0.02, 0.36, stone, 0, 0.354, 0), blk(0.36, 0.02, 0.96, stone, 0, 0.354, 0));
  fourfold(g, () => {
    const parts = [];
    // The three walls of one arm: a foot, pilasters, blind windows between them, the frieze.
    for (const [half, cz, k, length, n] of [[0.48, 0, 0, 0.36, 4], [0.18, 0.33, 1, 0.3, 3], [0.18, 0.33, 3, 0.3, 3]]) {
      const s = sideOf(0, cz, half, k, BASE);
      s.add(box(length, 0.03, 0.01, shade, 0, 0.015, 0, FLAT));
      s.add(box(length, 0.03, 0.006, K.carved, 0, 0.275, 0, FLAT));
      const step = (length - 0.024) / (n - 1);
      for (let i = 0; i < n; i++) {
        const x = mm(-length / 2 + 0.012 + i * step);
        s.add(blk(0.02, WALL - BASE, 0.008, stone, x, 0, 0.001, FLAT));
        if (i > 0) s.add(box(mm(step - 0.05), 0.13, 0.003, shade, mm(x - step / 2), 0.15, 0.001, FLAT));
      }
      parts.push(s);
    }
    parts.push(P(frustum(0.3, 0.32, 0.02, 0.32, 0.05), K.zinc, 0, ROOF, 0.32));
    return parts;
  });

  // The portico: six columns and one behind each end, the entablature, the pediment.
  g.add(blk(0.46, BASE, 0.13, K.stoneDark, 0, 0, 0.545));
  g.add(blk(0.42, 0.012, 0.02, K.stoneDark, 0, 0, 0.615));
  for (let i = 0; i < 6; i++) g.add(...pillar(0.29, 0.019, stone, mm((i - 2.5) * 0.074), BASE, 0.575));
  for (const sx of [-1, 1]) g.add(...pillar(0.29, 0.019, stone, sx * 0.185, BASE, 0.515));
  g.add(blk(0.42, 0.04, 0.14, stone, 0, 0.31, 0.53));
  g.add(box(0.4, 0.016, 0.004, K.carved, 0, 0.332, 0.601, FLAT));
  g.add(...dentils(0.42, 0.3445, 0.6045, shade));
  g.add(blk(0.45, 0.012, 0.16, shade, 0, 0.35, 0.535));
  g.add(P(pediment(0.45, 0.1, 0.155), stone, 0, 0.362, 0.458));
  g.add(P(pediment(0.38, 0.078, 0.003), shade, 0, 0.368, 0.6125, FLAT));
  for (const [x, h] of [[0, 0.05], [0.04, 0.04], [0.08, 0.03], [0.12, 0.018]]) {
    for (const sx of x ? [-1, 1] : [1]) g.add(...figure(h, K.carved, sx * x, 0.37, 0.62));
  }
  g.add(box(0.006, 0.03, 0.006, stone, 0, 0.475, 0.6, FLAT), box(0.02, 0.006, 0.006, stone, 0, 0.478, 0.6, FLAT));
  g.add(box(0.07, 0.17, 0.004, K.door, 0, BASE + 0.085, 0.4825, FLAT));
  g.add(box(0.09, 0.012, 0.008, shade, 0, BASE + 0.176, 0.484, FLAT));

  // The drum: tall windows between piers, a ring of columns round it, a balustrade over them.
  const D0 = 0.414;
  g.add(cyl(0.262, 0.262, 0.04, 24, stone, 0, ROOF, 0));
  g.add(cyl(0.188, 0.188, 0.2, 16, K.window, 0, D0, 0));
  ringOf(g, 16, 0, { y: D0 }, () => [
    blk(0.046, 0.2, 0.02, stone, 0, 0, 0.186),
    ...pillar(0.2, 0.013, stone, 0, 0, 0.236, { seg: 5 }),
  ]);
  g.add(cyl(0.252, 0.252, 0.022, 24, stone, 0, 0.614, 0));
  g.add(cyl(0.264, 0.264, 0.01, 24, shade, 0, 0.636, 0));
  g.add(P(G.tor(0.254, 0.004, 4, 24), stone, 0, 0.668, 0, { r: [RIGHT, 0, 0], noCast: true }));
  ringOf(g, 16, 0.254, { y: 0.646, turn: TAU / 32 }, () => [blk(0.009, 0.022, 0.009, stone, 0, 0, 0, FLAT)]);
  // The attic, the dome and the lantern.
  g.add(cyl(0.206, 0.206, 0.03, 24, stone, 0, 0.646, 0));
  g.add(cyl(0.192, 0.192, 0.05, 16, K.window, 0, 0.676, 0));
  ringOf(g, 16, 0, { y: 0.676 }, () => [blk(0.05, 0.05, 0.024, stone, 0, 0, 0.19)]);
  g.add(cyl(0.206, 0.206, 0.026, 24, stone, 0, 0.72, 0));
  g.add(cyl(0.218, 0.218, 0.01, 24, shade, 0, 0.746, 0));
  g.add(P(turned(shaped(DOME, 0.205, 0.26), 24), K.zinc, 0, 0.756, 0));
  ribs(g, DOME, 16, 0.205, 0.26, K.zincDark, { y: 0.756, thick: 0.006, out: 0.001 });
  g.add(cyl(0.05, 0.056, 0.014, 12, stone, 0, 1.016, 0));
  g.add(cyl(0.03, 0.03, 0.075, 8, K.window, 0, 1.03, 0));
  ringOf(g, 8, 0.035, { y: 1.03 }, () => [blk(0.011, 0.075, 0.011, stone)]);
  g.add(cyl(0.047, 0.047, 0.01, 12, shade, 0, 1.105, 0));
  g.add(P(turned(shaped(EGG_SMALL, 0.042, 0.05), 8), K.zinc, 0, 1.115, 0));
  g.add(P(G.sph(0.012, 6, 4), gold(), 0, 1.172, 0, FLAT));
  g.add(box(0.005, 0.05, 0.005, gold(), 0, 1.205, 0, FLAT), box(0.024, 0.005, 0.005, gold(), 0, 1.212, 0, FLAT));

  // Visitors on the steps, and the pigeons that wheel round the dome.
  for (const [x, y, z, c, i] of [[0, 0.012, 0.616, K.red, 0], [0.074, BASE, 0.56, K.blue, 1], [-0.074, BASE, 0.535, K.gold, 2]]) {
    const who = group(x, y, z, ...personParts(c, { head: SKIN[i] }));
    who.scale.setScalar(0.5);
    g.add(who);
  }
  const birds = [0, 1, 2].map((i) => {
    const b = live(group());
    b.add(box(0.024, 0.008, 0.009, K.white, 0, 0, 0, FLAT));
    const wings = [-1, 1].map((s) => {
      const w = group(0, 0.002, 0, box(0.012, 0.003, 0.022, K.white, 0, 0, s * 0.011, FLAT));
      b.add(w);
      return w;
    });
    g.add(b);
    return { b, wings, i };
  });
  g.userData.tick = (env, phase) => {
    for (const { b, wings, i } of birds) {
      const a = env.t * 0.8 + i * 2.2 + phase;
      b.position.set(Math.cos(a) * 0.31, 0.93 + Math.sin(a * 1.7 + i) * 0.035, Math.sin(a) * 0.31);
      b.rotation.y = -a - RIGHT;
      const flap = Math.sin(env.t * 13 + i * 2) * 0.7;
      wings[0].rotation.x = flap;
      wings[1].rotation.x = -flap;
    }
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the Opera

/**
 * The Palais Garnier: seven arches at the top of the steps, the loggia of paired columns with
 * gilded capitals, the attic with its medallions, a gilded winged group on either corner, the
 * copper dome of the auditorium with its crown, the stage house behind with Apollo holding up
 * his lyre on the gable, and a round pavilion on either side. On the roof stand the hives
 * the house really keeps, with their keeper and the bees, and
 * somebody in a mask and a red cape behind the dome. Kept from the plain model: the base 0.96 x 0.6, the front on +z at 0.21,
 * the dome about z = -0.02, the stage house at z = -0.2, the pavilions at (+-0.47, -0.06).
 */
export function operaHouse() {
  const g = group();
  const wall = K.cream;
  const shade = K.creamShade;
  const BASE = 0.04;
  const TOP = 0.43;
  const H = TOP - BASE;
  const ROOF = 0.44;
  const CZ = -0.02;
  const SZ = -0.2;
  const arch = (x, y, w, h) => [x, y, w, h, 1];
  const xs = [-0.24, -0.12, 0, 0.12, 0.24];
  const piers = [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3];
  const lit = glow('#ffe2a0', '#ffb347', 0.55);

  // The steps and the body: a dark heart inside four walls of real openings.
  g.add(blk(0.96, 0.016, 0.6, K.stoneShade, 0, 0, 0));
  g.add(blk(0.92, 0.012, 0.54, K.stoneShade, 0, 0.016, -0.01));
  g.add(blk(0.88, 0.012, 0.5, K.stoneShade, 0, 0.028, -0.015));
  g.add(blk(0.83, H, 0.43, K.window, 0, BASE, CZ));
  g.add(blk(0.88, 0.01, 0.48, shade, 0, TOP, CZ));
  g.add(blk(0.82, 0.004, 0.41, K.zinc, 0, ROOF, CZ, FLAT));

  // The front: the arcade, the loggia behind its columns, the attic.
  const f = sideOf(0, CZ, 0.23, 0, BASE);
  g.add(f);
  f.add(P(holed(0.86, H, 0.014, [
    ...xs.map((x) => arch(x, 0, 0.076, 0.07)), arch(-0.36, 0, 0.056, 0.066), arch(0.36, 0, 0.056, 0.066),
    ...xs.map((x) => [x, 0.162, 0.086, 0.108, 0]), arch(-0.36, 0.17, 0.05, 0.06), arch(0.36, 0.17, 0.05, 0.06),
  ], null, 5), wall, 0, 0, -0.014));
  f.add(box(0.86, 0.008, 0.008, shade, 0, 0.146, 0, FLAT));
  f.add(blk(0.7, 0.012, 0.03, shade, 0, 0.14, 0.012));
  for (const px of piers) {
    for (const d of [-0.014, 0.014]) f.add(...pillar(0.134, 0.008, wall, px + d, 0.152, 0.014, { seg: 5, cap: gold() }));
    f.add(box(0.012, 0.016, 0.006, gold(), px, 0.362, 0.002, FLAT));
  }
  for (const px of [-0.18, -0.06, 0.06, 0.18]) f.add(...figure(0.05, K.carved, px, 0, 0.012));
  for (const x of xs) {
    f.add(blk(0.07, 0.016, 0.005, wall, x, 0.152, 0.022, FLAT));
    f.add(P(G.cyl(0.009, 0.009, 0.004, 8), gold(), x, 0.301, 0.027, { r: [RIGHT, 0, 0], noCast: true }));
    f.add(box(0.07, 0.03, 0.004, K.carved, x, 0.36, 0.001, FLAT));
    // The foyer is lit behind the loggia.
    f.add(box(0.058, 0.084, 0.002, lit, x, 0.214, -0.0145, FLAT));
  }
  f.add(blk(0.74, 0.03, 0.022, wall, 0, 0.286, 0.011));
  f.add(blk(0.88, 0.012, 0.03, shade, 0, 0.316, 0.012));
  f.add(box(0.86, 0.006, 0.006, gold(), 0, 0.403, 0.004, FLAT));
  for (const sx of [-1, 1]) {
    for (const x of [0.322, 0.398]) f.add(blk(0.012, 0.316, 0.01, wall, sx * x, 0, 0.004, FLAT));
    f.add(P(holed(0.1, 0.004, 0.02, [], [[0.035, 0.022], [0, 0.03], [-0.035, 0.022]]), wall, sx * 0.36, 0.328, 0));
    // The gilded group on the corner: a winged figure holding a torch up, two more at its feet.
    const gilt = group(sx * 0.36, 0.4, -0.03);
    gilt.add(blk(0.056, 0.016, 0.04, wall));
    gilt.add(cyl(0.008, 0.014, 0.05, 5, gold(), 0, 0.016, 0));
    gilt.add(box(0.012, 0.012, 0.012, gold(), 0, 0.073, 0, FLAT));
    for (const s of [-1, 1]) {
      gilt.add(box(0.005, 0.055, 0.022, gold(), s * 0.018, 0.075, -0.004, { r: [0, 0, -s * 0.45], noCast: true }));
      gilt.add(box(0.012, 0.022, 0.012, gold(), s * 0.018, 0.027, 0.008, FLAT));
    }
    gilt.add(box(0.004, 0.034, 0.004, gold(), sx * 0.008, 0.09, 0.004, FLAT));
    f.add(gilt);
  }
  // The sides and the back.
  for (const k of [1, 3]) {
    const s = sideOf(0, CZ, 0.43, k, BASE);
    s.add(P(holed(0.46, H, 0.014, [-0.14, 0, 0.14].flatMap((x) => [arch(x, 0.02, 0.05, 0.07), arch(x, 0.17, 0.05, 0.07)]), null, 4), wall, 0, 0, -0.014));
    s.add(box(0.46, 0.008, 0.008, shade, 0, 0.146, 0, FLAT), blk(0.46, 0.012, 0.016, shade, 0, 0.316, 0.004));
    g.add(s);
  }
  const back = sideOf(0, CZ, 0.23, 2, BASE);
  back.add(P(holed(0.86, H, 0.014, bays(5, 0.16, (x) => [[x, 0.03, 0.05, 0.07, 0], arch(x, 0.17, 0.05, 0.07)]), null, 4), wall, 0, 0, -0.014));
  back.add(box(0.86, 0.008, 0.008, shade, 0, 0.146, 0, FLAT), blk(0.86, 0.012, 0.016, shade, 0, 0.316, 0.004));
  g.add(back);

  // The dome of the auditorium: green copper between gilded ribs, a gilded crown.
  g.add(cyl(0.205, 0.205, 0.05, 16, wall, 0, ROOF, CZ));
  g.add(cyl(0.215, 0.215, 0.008, 16, shade, 0, 0.49, CZ));
  g.add(P(turned(shaped(LOW, 0.2, 0.13), 16), K.copper, 0, 0.498, CZ));
  ribs(g, LOW, 8, 0.2, 0.13, gold(), { y: 0.498, cz: CZ, thick: 0.005, out: 0.001 });
  g.add(cyl(0.04, 0.046, 0.02, 10, gold(), 0, 0.628, CZ));
  g.add(P(turned(shaped(EGG_SMALL, 0.032, 0.036), 8), K.copper, 0, 0.648, CZ));
  g.add(P(G.cone(0.006, 0.04, 4), gold(), 0, 0.7, CZ, FLAT));

  // The stage house: windows to the back and the sides, a copper gable, Apollo on its point
  // with the lyre held up, a winged horse at either foot of it.
  g.add(blk(0.56, 0.23, 0.16, wall, 0, ROOF, SZ));
  for (const [k, half, w, n] of [[2, 0.09, 0.56, 5], [1, 0.29, 0.16, 1], [3, 0.29, 0.16, 1]]) {
    const s = sideOf(0, SZ, half, k, ROOF);
    s.add(...skin(w, 0.23, bays(n, 0.1, (x) => [arch(x, 0.05, 0.04, 0.1)]), wall, { t: 0.01, sunk: 0.007, arc: 4 }));
    g.add(s);
  }
  g.add(blk(0.6, 0.012, 0.2, shade, 0, 0.67, SZ));
  g.add(P(ridgeRoof(0.6, 0.2, 0.1), K.copper, 0, 0.682, SZ));
  for (const sx of [-1, 1]) {
    g.add(beam([sx * 0.3, 0.684, SZ + 0.101], [0, 0.784, SZ + 0.101], 0.007, gold(), FLAT));
    const horse = group(sx * 0.27, 0.682, SZ + 0.085);
    horse.add(box(0.03, 0.012, 0.01, gold(), 0, 0.03, 0, FLAT));
    for (const s of [-1, 1]) horse.add(box(0.004, 0.024, 0.008, gold(), s * 0.011, 0.012, 0, FLAT));
    horse.add(box(0.008, 0.02, 0.008, gold(), sx * 0.016, 0.042, 0, { r: [0, 0, -sx * 0.5], noCast: true }));
    horse.add(box(0.012, 0.007, 0.007, gold(), sx * 0.024, 0.05, 0, FLAT));
    horse.add(box(0.02, 0.032, 0.004, gold(), -sx * 0.004, 0.05, 0, { r: [0, 0, sx * 0.6], noCast: true }));
    g.add(horse);
  }
  const apollo = group(0, 0.775, SZ + 0.085);
  apollo.add(blk(0.03, 0.014, 0.03, wall));
  apollo.add(cyl(0.007, 0.013, 0.05, 5, gold(), 0, 0.014, 0));
  apollo.add(box(0.012, 0.012, 0.012, gold(), 0, 0.071, 0, FLAT));
  for (const s of [-1, 1]) {
    apollo.add(box(0.004, 0.036, 0.004, gold(), s * 0.011, 0.082, 0, { r: [0, 0, -s * 0.25], noCast: true }));
    apollo.add(box(0.004, 0.026, 0.004, gold(), s * 0.012, 0.11, 0, FLAT));
  }
  apollo.add(box(0.03, 0.004, 0.004, gold(), 0, 0.098, 0, FLAT), box(0.03, 0.004, 0.004, gold(), 0, 0.122, 0, FLAT));
  g.add(apollo);

  // The round pavilions: two storeys of tall windows between piers, a copper dome.
  for (const sx of [-1, 1]) {
    const cx = sx * 0.47;
    const cz = -0.06;
    g.add(cyl(0.1, 0.1, BASE, 12, K.stoneShade, cx, 0, cz));
    g.add(cyl(0.08, 0.08, 0.27, 8, K.window, cx, BASE, cz));
    ringOf(g, 8, 0, { cx, cz, y: BASE }, () => [blk(0.034, 0.27, 0.022, wall, 0, 0, 0.079)]);
    g.add(cyl(0.092, 0.092, 0.012, 12, shade, cx, 0.18, cz));
    g.add(cyl(0.092, 0.092, 0.03, 12, wall, cx, 0.29, cz));
    g.add(cyl(0.1, 0.1, 0.008, 12, shade, cx, 0.32, cz));
    g.add(P(turned(shaped(LOW, 0.092, 0.07), 12), K.copper, cx, 0.328, cz));
    g.add(P(G.cone(0.008, 0.04, 4), gold(), cx, 0.412, cz, FLAT));
  }

  // The audience arriving.
  for (const [x, y, z, c, i] of [[-0.12, BASE, 0.226, K.red, 0], [0.03, 0.028, 0.248, K.blue, 1], [0.27, 0.016, 0.28, K.gold, 2]]) {
    const who = group(x, y, z, ...personParts(c, { head: SKIN[i] }));
    who.scale.setScalar(0.5);
    g.add(who);
  }
  // The hives the house keeps on its roof: three of them, no two alike, the keeper in white
  // with a veiled hat and a smoker in the hand, and the bees going round overhead.
  const DECK = ROOF + 0.004;
  for (const [x, z, turn, supers] of [[0.262, 0.15, 0.3, [K.gold, K.cream]], [0.3, 0.118, -0.2, [K.cream, K.gold, K.creamDark]], [0.31, 0.07, 0.1, [K.creamDark, K.gold]]]) {
    const hive = group(x, DECK, z);
    hive.rotation.y = turn;
    hive.add(blk(0.034, 0.006, 0.03, K.night, 0, 0, 0, FLAT));
    supers.forEach((c, i) => hive.add(blk(0.032 - i * 0.001, 0.011, 0.03, c, 0, 0.006 + i * 0.011, 0)));
    const top = 0.006 + supers.length * 0.011;
    hive.add(blk(0.038, 0.005, 0.036, K.zincDark, 0, top, 0));
    hive.add(box(0.014, 0.003, 0.002, K.night, 0, 0.01, 0.0155, FLAT));
    g.add(hive);
  }
  const keeper = group(0.215, DECK, 0.17, ...personParts(K.white, { head: SKIN[1] }));
  keeper.add(cyl(0.048, 0.036, 0.032, 8, K.stone, 0, 0.116, 0, FLAT));
  keeper.add(cyl(0.05, 0.05, 0.005, 8, K.cream, 0, 0.148, 0));
  keeper.add(cyl(0.026, 0.03, 0.02, 7, K.cream, 0, 0.153, 0, FLAT));
  keeper.add(box(0.016, 0.02, 0.014, K.zincDark, 0.034, 0.066, 0.012, FLAT));
  keeper.add(P(G.cone(0.007, 0.014, 4), K.zincDark, 0.034, 0.083, 0.012, FLAT));
  keeper.scale.setScalar(0.5);
  keeper.rotation.y = 0.9;
  g.add(keeper);
  const bees = [0, 1, 2, 3, 4].map((i) => {
    const bee = live(box(0.005, 0.004, 0.005, K.gold, 0, 0, 0, FLAT));
    g.add(bee);
    return bee;
  });
  // And the one in the mask and the red cape, keeping to the far side of the dome.
  const phantom = group(-0.25, DECK, 0.06, ...personParts(K.night, { head: K.white }));
  phantom.scale.setScalar(0.5);
  g.add(phantom);
  const cape = live(group(-0.25, DECK + 0.052, 0.047));
  cape.add(box(0.036, 0.05, 0.004, K.red, 0, -0.025, 0, FLAT));
  g.add(cape);
  g.userData.tick = (env, phase) => {
    cape.rotation.x = -0.35 + Math.sin(env.t * 2.3 + phase) * 0.22;
    bees.forEach((bee, i) => {
      const a = env.t * (2.2 + i * 0.5) + i * 1.3 + phase;
      const r = 0.026 + i * 0.006;
      bee.position.set(0.28 + Math.cos(a) * r, 0.505 + i * 0.006 + Math.sin(a * 1.9) * 0.008, 0.115 + Math.sin(a) * r * 0.8);
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}
