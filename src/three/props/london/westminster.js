// London: Westminster, faces T (Big Ben & Parliament), B (Buckingham Palace, the Mall, St James's
// Park) and L (Westminster Abbey). Props are built the way docs/modelling.md says; see
// docs/london.md for what belongs here and docs/london-workers.md ("wm") for the brief.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z; a bridge runs along X with its roadway at bank level (the river's surface is 0.08 below).
// The little scenes are written in their face's own coordinates (placed at the face centre).
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, archWall, turned, squareDome, bar, ridgeRoof, polySlab } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, cycle, lerp, along, pathLength,
  flight, perched, burst, burstPose, dogParts, duckParts, WATER_DROPS, STILL, dice,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 5, h = 3) => P(G.sph(mm(r), w, h), c, x, y, z, o);
/** A four-sided spike standing on y. */
const spike = (r, h, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), 4), c, x, y + h / 2, z, { r: [0, Math.PI / 4, 0], ...o });

/** Westminster's colours. */
const W = {
  // the Palace of Westminster: honey limestone, dark iron roofs, gilding
  gothic: '#ecd29a', gothicShade: '#d6b679', gothicDark: '#b4925a', ironRoof: '#4f6a86', ironRoofDark: '#3c5470',
  // Portland stone and the Abbey's paler stone
  portland: '#f6eedc', portlandShade: '#e2d5ba', portlandDark: '#c5b493', abbey: '#efe3c8', abbeyShade: '#d8c8a6', abbeyDark: '#b9a581',
  lead: '#7d8eaa', leadDark: '#62728f',
  window: '#3b4f7c', door: '#7a3f2c', night: '#2b2838', dial: '#fff6dc',
  green: '#3f9a6e', greenDark: '#2c7a55', greenLight: '#62bb8a',
  red: '#d9262c', redDark: '#a91c24', blue: '#1f3f9a', white: '#fffaf0', black: '#26252e',
  bronze: '#3f8a72', bronzeDark: '#2d6b58', marble: '#fbf7ee', marbleShade: '#e7e0d0',
  lawn: '#5fc95f', leaf: '#3fb85a', leafDark: '#2a9a4c', water: '#7fd0ee',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const dialGlass = () => glow(W.dial, '#ffe9b0', 0.35);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each). */
function beam(a, b, t, color, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(t, mm(length), t), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/**
 * A wall front in XY with openings: `w` wide about x = 0, from y = 0 up to `h`, `depth` thick
 * toward +z. Holes are [x, y, width, height, kind]: 0 square, 1 round arch, 2 round (y its lowest
 * point), 3 pointed (gothic), 4 a four-centred Tudor head (flat point). `crown` is the top edge as
 * [x, y] points from right to left.
 */
function holed(w, h, depth, holes = [], crown = null, arc = 5) {
  return geo(`wmHoled|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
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
        } else if (kind === 4) {
          p.lineTo(x - r * 0.7, y + tall + r * 0.42);
          p.lineTo(x, y + tall + r * 0.62);
          p.lineTo(x + r * 0.7, y + tall + r * 0.42);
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
 * A wall skin with its openings and the dark behind them, for a frame whose z = 0 is the face of
 * the wall and whose +z points out of it (see `sideOf`).
 */
function skin(w, h, holes, color, { t = 0.01, dark = W.window, crown = null, x = 0, y = 0, arc = 5, back = null, sunk = t + 0.003 } = {}) {
  const [bw, bh, by] = back || [w - 0.008, h - 0.008, h / 2];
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

/** A Union flag `w` by `h` on its hoist at the origin, flying toward +x: one moving figure. */
function unionFlag(w, h) {
  return fuse(`wmUnion|${w}|${h}`, () => {
    const parts = [];
    const cx = w / 2 + 0.003;
    parts.push(box(w, h, 0.003, W.blue, cx, 0, 0, FLAT));
    const diag = Math.hypot(w, h) * 0.96;
    const a = Math.atan2(h, w);
    for (const s of [-1, 1]) {
      parts.push(box(diag, h * 0.17, 0.004, W.white, cx, 0, 0, { r: [0, 0, s * a], noCast: true }));
      parts.push(box(diag * 0.98, h * 0.06, 0.005, W.red, cx, s * h * 0.03, 0, { r: [0, 0, s * a], noCast: true }));
    }
    parts.push(box(w, h * 0.32, 0.006, W.white, cx, 0, 0, FLAT), box(w * 0.2, h, 0.006, W.white, cx, 0, 0, FLAT));
    parts.push(box(w, h * 0.17, 0.007, W.red, cx, 0, 0, FLAT), box(w * 0.11, h, 0.007, W.red, cx, 0, 0, FLAT));
    return parts;
  });
}

/** A flag of plain bands (a list of colours, top to bottom) flying toward +x: a moving part. */
function bandFlag(w, h, colors) {
  const flag = live(group());
  const n = colors.length;
  colors.forEach((c, i) => flag.add(box(w, h / n, 0.004, c, w / 2 + 0.003, h / 2 - (i + 0.5) * (h / n), 0, FLAT)));
  return flag;
}

/** A crocketed pinnacle standing on y: a shaft, a spike and (if `tip`) a gilt knob. */
function pinnacle(x, y, z, r, h, color, tip = null) {
  const parts = [blk(r * 2, h * 0.38, r * 2, color, x, y, z), spike(r * 1.25, h * 0.62, color, x, y + h * 0.38, z)];
  if (tip) parts.push(ball(r * 0.55, tip, x, y + h + r * 0.3, z, FLAT));
  return parts;
}

/** Rings of sound: three tori that grow out from a point, for a bell. Returns [meshes, pose(k)]. */
function soundRings(g, x, y, z, r0 = 0.08) {
  const rings = [0, 1, 2].map(() => {
    const ring = ghost(live(P(G.tor(r0, 0.007, 4, 24), glow('#ffe27a', '#ffb300', 0.9), x, y, z, { r: [RIGHT, 0, 0], noCast: true })));
    ring.receiveShadow = false;
    ring.visible = false;
    g.add(ring);
    return ring;
  });
  /** `u` 0..1 through one stroke of the bell, `amp` how loud. */
  return (u, amp) => {
    rings.forEach((ring, k) => {
      const v = u - k * 0.18;
      ring.visible = amp > 0.05 && v > 0 && v < 1;
      if (!ring.visible) return;
      ring.scale.setScalar(0.4 + v * 3.2);
      ring.position.y = y + v * 0.05;
    });
  };
}

// ---------------------------------------------------------------- the Elizabeth Tower

/** Where the hands of the great clock point, as turns (0 at twelve), for a clock time in seconds. */
const clockTurns = (t) => {
  const minutes = 9 * 60 + 41 + t * 0.35;
  return { minute: (minutes % 60) / 60, hour: ((minutes / 60) % 12) / 12 };
};

/**
 * The clock tower at the north end of the Palace, pushed tall: a panelled shaft, the clock stage
 * with a gilt dial on each side, the belfry with the great bell in it, the iron spire with its
 * gilded gables, the lantern and the cross. When its face is finished the hands sweep round to
 * twelve, the bell strikes four times (rings of sound) and the pigeons on the dial ledges burst
 * off, circle the spire and settle again. Footprint 0.15 square; the top at about 1.45.
 */
export function wmElizabethTower() {
  const g = group();
  const stone = W.gothic;
  const shade = W.gothicShade;
  const dark = W.gothicDark;
  const S = 0.12; // the shaft
  const TOP = 0.74; // the foot of the clock stage
  const C = 0.146; // the clock stage
  const CY = 0.835; // the middle of the dials
  const BELL = 0.95; // the foot of the belfry
  const ROOF = 1.08;

  // The foot: a plinth, a moulded base.
  g.add(blk(0.18, 0.02, 0.18, W.gothicDark, 0, 0, 0));
  g.add(blk(0.156, 0.03, 0.156, shade, 0, 0.02, 0));
  g.add(P(frustum(0.156, 0.156, S + 0.02, S + 0.02, 0.03), shade, 0, 0.05, 0));
  g.add(blk(S, TOP, S, W.window, 0, 0.05, 0));
  // The shaft: each side panelled in tiers of tall lancets, string courses between them, and the
  // buttress strips up the corners.
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, S / 2, k, 0.05);
    const tiers = [];
    for (let i = 0; i < 7; i++) {
      const y = 0.018 + i * 0.094;
      const wide = i === 0 ? 0.024 : 0.019;
      for (const x of i === 0 ? [0] : [-0.017, 0.017]) tiers.push([x, y, wide, i === 0 ? 0.045 : 0.054, 3]);
    }
    s.add(...skin(S, TOP - 0.05, tiers, stone, { t: 0.008 }));
    for (let i = 1; i < 7; i++) s.add(box(S + 0.004, 0.006, 0.006, shade, 0, 0.004 + i * 0.094, 0.001, FLAT));
    if (k === 0) s.add(box(0.03, 0.05, 0.004, W.door, 0, 0.025, -0.008, FLAT));
    g.add(s);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(blk(0.018, TOP - 0.05, 0.018, shade, sx * (S / 2), 0.05, sz * (S / 2)));

  // The clock stage, a little wider, with the corner turrets that carry pinnacles.
  g.add(blk(C + 0.01, 0.012, C + 0.01, dark, 0, TOP, 0));
  g.add(blk(C, BELL - TOP - 0.012, C, stone, 0, TOP + 0.012, 0));
  g.add(blk(C + 0.014, 0.01, C + 0.014, dark, 0, BELL - 0.01, 0));
  const hands = [];
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, C / 2, k, 0);
    // The gilt square that frames the dial, the dial itself, its ring, the twelve marks.
    s.add(box(0.13, 0.13, 0.004, gold(), 0, CY, 0.002, FLAT));
    s.add(box(0.118, 0.118, 0.004, W.night, 0, CY, 0.003, FLAT));
    s.add(P(G.cyl(0.053, 0.053, 0.005, 20), dialGlass(), 0, CY, 0.005, { r: [RIGHT, 0, 0], noCast: true }));
    s.add(P(G.tor(0.053, 0.0035, 3, 20), gold(), 0, CY, 0.008, FLAT));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const long = i % 3 === 0;
      s.add(box(0.004, long ? 0.012 : 0.007, 0.002, W.black, Math.sin(a) * 0.043, CY + Math.cos(a) * 0.043, 0.0085, { r: [0, 0, -a], noCast: true }));
    }
    // The gilt band of lettering under the dial (shown as a gilt strip with a dark rule).
    s.add(box(C - 0.004, 0.014, 0.004, gold(), 0, TOP + 0.02, 0.002, FLAT));
    s.add(box(C - 0.02, 0.003, 0.002, W.night, 0, TOP + 0.02, 0.0045, FLAT));
    // The gilt spandrels in the corners of the frame.
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.add(ball(0.007, gold(), sx * 0.052, CY + sy * 0.052, 0.006, FLAT, 5, 3));
    s.add(ball(0.005, gold(), 0, CY, 0.011, FLAT, 6, 4));
    // A little gable over the dial with a gilt tip.
    s.add(P(holed(0.1, 0.004, 0.008, [], [[0, 0.034]]), stone, 0, BELL - 0.012, 0.0));
    s.add(ball(0.006, gold(), 0, BELL + 0.026, 0.004, FLAT));
    // The hands: a long minute hand with a spade tip, a short broad hour hand.
    const hour = live(group(0, CY, 0.013));
    hour.add(box(0.008, 0.03, 0.002, W.black, 0, 0.012, 0, FLAT), box(0.012, 0.008, 0.002, W.black, 0, 0.026, 0, FLAT));
    const minute = live(group(0, CY, 0.016));
    minute.add(box(0.005, 0.046, 0.002, W.black, 0, 0.018, 0, FLAT), box(0.009, 0.006, 0.002, W.black, 0, 0.039, 0, { r: [0, 0, Math.PI / 4], noCast: true }));
    s.add(hour, minute);
    hands.push({ hour, minute });
    g.add(s);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.add(...pinnacle(sx * (C / 2 + 0.002), BELL, sz * (C / 2 + 0.002), 0.011, 0.07, shade, gold()));
  }

  // The belfry: open arches on every side, the great bell hanging in the dark of it.
  const B = 0.126;
  g.add(blk(B - 0.016, ROOF - BELL, B - 0.016, W.night, 0, BELL, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, B / 2, k, BELL);
    s.add(P(holed(B, ROOF - BELL, 0.01, [-0.034, 0, 0.034].map((x) => [x, 0.016, 0.022, 0.07, 3])), stone, 0, 0, -0.01));
    for (const x of [-0.017, 0.017]) s.add(box(0.004, 0.09, 0.004, shade, x, 0.055, -0.002, FLAT));
    g.add(s);
  }
  g.add(cyl(0.016, 0.04, 0.055, 10, gold(), 0, BELL + 0.03, 0));
  g.add(blk(B + 0.012, 0.012, B + 0.012, dark, 0, ROOF, 0));
  // A parapet of little gables round the foot of the roof, and the corner pinnacles.
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, B / 2 + 0.004, k, ROOF + 0.012);
    for (const x of [-0.03, 0.03]) s.add(P(holed(0.034, 0.004, 0.006, [], [[x > 0 ? 0 : 0, 0.022]]), shade, x, 0, -0.003));
    g.add(s);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(...pinnacle(sx * 0.064, ROOF + 0.012, sz * 0.064, 0.01, 0.08, shade, gold()));

  // The iron spire: a steep pyramid with a gabled lucarne on each side, gilt bands, the lantern
  // and the needle with its cross and orb.
  const R1 = ROOF + 0.012;
  g.add(P(frustum(0.118, 0.118, 0.05, 0.05, 0.2), W.ironRoof, 0, R1, 0));
  for (const y of [0.06, 0.13]) {
    const w = mm(0.118 - (0.068 * y) / 0.2);
    g.add(blk(w + 0.006, 0.006, w + 0.006, gold(), 0, R1 + y, 0, FLAT));
  }
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.05, k, R1 + 0.02);
    s.add(blk(0.034, 0.04, 0.03, W.ironRoofDark, 0, 0, -0.008));
    s.add(box(0.016, 0.024, 0.004, dialGlass(), 0, 0.02, 0.008, FLAT));
    s.add(P(holed(0.04, 0.004, 0.03, [], [[0, 0.03]]), W.ironRoof, 0, 0.04, -0.023));
    s.add(ball(0.004, gold(), 0, 0.074, 0.0, FLAT));
    g.add(s);
  }
  const L1 = R1 + 0.2;
  g.add(blk(0.054, 0.008, 0.054, gold(), 0, L1, 0, FLAT));
  g.add(blk(0.036, 0.04, 0.036, lit(), 0, L1 + 0.008, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(blk(0.008, 0.04, 0.008, W.ironRoofDark, sx * 0.02, L1 + 0.008, sz * 0.02));
  g.add(P(frustum(0.05, 0.05, 0.006, 0.006, 0.12), W.ironRoof, 0, L1 + 0.048, 0));
  g.add(ball(0.009, gold(), 0, L1 + 0.172, 0, FLAT));
  g.add(box(0.004, 0.05, 0.004, gold(), 0, L1 + 0.2, 0, FLAT));
  g.add(box(0.022, 0.004, 0.004, gold(), 0, L1 + 0.21, 0, FLAT));

  // The pigeons on the dial ledges, and where they go when the bell strikes.
  // Small birds (the figure at 0.7), in a line along the ledge over the front dial and round the corner.
  const roost = perched('wmBigBenLedge2', [[-0.045, 0, 0.079], [-0.016, 0, 0.08], [0.034, 0, 0.079], [0.079, 0, 0.034], [0.08, 0, -0.022]].map(([x, y, z]) => [mm(x / 0.7), y, mm(z / 0.7)]));
  roost.scale.setScalar(0.7);
  roost.position.y = BELL + 0.002;
  g.add(roost);
  const flocks = [0, 1].map(() => {
    const f = flight({ key: 'wmPigeons', n: 3, spread: 0.06, size: 1.3 });
    f.visible = false;
    g.add(f);
    return f;
  });
  const rings = soundRings(g, 0, BELL + 0.06, 0, 0.09);
  span(g, [[-0.45, 1.5, -0.45], [0.45, 1.5, 0.45]]);

  // Before the face is done the clock keeps time; when it is finished the hands sweep on to twelve
  // in two seconds, and the hour is struck at 2.2, 3.6, 5.0 and 6.4.
  const STRIKES = [2.2, 3.6, 5.0, 6.4];
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    let minute;
    let hour;
    if (s < 0) {
      ({ minute, hour } = clockTurns(env.t));
    } else {
      const t0 = env.t - s;
      const from = clockTurns(t0);
      const k = smooth(s / 2);
      const after = Math.max(0, s - 2) * 0.35 / 60;
      minute = lerp(from.minute, 1, k) + after;
      hour = lerp(from.hour, 1, k) + after / 12;
    }
    for (const h of hands) {
      h.minute.rotation.z = -minute * TAU;
      h.hour.rotation.z = -hour * TAU;
    }
    let u = -1;
    for (const at of STRIKES) if (s >= at && s < at + 1.4) u = (s - at) / 1.4;
    rings(u, u >= 0 ? 1 : 0);
    const away = s >= 2.2 && s < 9.5;
    roost.visible = !away;
    flocks.forEach((f, i) => {
      f.visible = away;
      if (!away) return;
      const v = (s - 2.2) / 7.3;
      const rise = Math.sin(v * Math.PI);
      const a = v * TAU * 1.8 + i * 2.9 + ph * 0;
      const r = 0.1 + 0.26 * Math.min(1, rise * 1.8);
      f.position.set(Math.sin(a) * r, BELL + 0.02 + rise * (0.32 + i * 0.12), Math.cos(a) * r);
      f.rotation.set(0, a + RIGHT, 0.3);
      f.userData.flap(env.t + i * 0.07);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Palace of Westminster

/**
 * The Houses of Parliament along the river, the river front toward +z: the long Gothic front of
 * three storeys between its pavilions, every other buttress run up into a pinnacle; the steep iron
 * roofs with their cresting and louvres; the Victoria Tower at the west end with the Sovereign's
 * Entrance and the Union flag; the octagonal Central Tower with its spire; and Westminster Hall
 * running north from the east end, its great window toward the north. Spans x -0.39..0.37,
 * z -0.5..0.27; the Elizabeth Tower (a prop of its own) stands just past the east end.
 */
export function wmParliament() {
  const g = group();
  const stone = W.gothic;
  const shade = W.gothicShade;
  const dark = W.gothicDark;
  const roof = W.ironRoof;
  const tudor = (x, y, w, h) => [x, y, w, h, 4];
  const point = (x, y, w, h) => [x, y, w, h, 3];

  // ---- the river front: x -0.21..0.36, its face at z = 0.25
  const FX0 = -0.21;
  const FX1 = 0.36;
  const FL = mm(FX1 - FX0);
  const FC = mm((FX0 + FX1) / 2);
  const FH = 0.155;
  const FZ = 0.25;
  const FD = 0.15;
  g.add(blk(FL, 0.012, FD + 0.012, dark, FC, 0, FZ - FD / 2));
  g.add(blk(FL - 0.01, FH, FD - 0.01, W.window, FC, 0.012, FZ - FD / 2));
  // The front: three storeys of windows in bays 0.032 apart, string courses, a crenellated top.
  const nBays = 17;
  const pitch = 0.032;
  const crenel = [];
  const NC = 30;
  for (let i = 0; i < NC; i++) {
    const x0 = FL / 2 - (i / NC) * FL;
    const x1 = FL / 2 - ((i + 1) / NC) * FL;
    const y = FH + 0.012 + (i % 2 === 0 ? 0.01 : 0);
    crenel.push([mm(x0), mm(y)], [mm(x1), mm(y)]);
  }
  const front = sideOf(FC, FZ - FD / 2, FD / 2, 0, 0.012);
  front.add(...skin(FL, FH + 0.012, bays(nBays, pitch, (x) => [tudor(x, 0.012, 0.014, 0.028), tudor(x, 0.06, 0.016, 0.034), point(x, 0.112, 0.012, 0.02)]), stone, { t: 0.01, crown: crenel, back: [FL - 0.01, FH - 0.01, FH / 2] }));
  for (const y of [0.05, 0.102]) front.add(box(FL, 0.005, 0.008, shade, 0, y, 0.002, FLAT));
  // Buttress strips between every other bay, carried up as pinnacles.
  for (let i = 0; i <= nBays; i += 2) {
    const x = mm((i - nBays / 2) * pitch);
    front.add(blk(0.008, FH + 0.008, 0.008, shade, x, 0, 0.002));
    front.add(spike(0.006, 0.03, shade, x, FH + 0.008, 0.002));
  }
  g.add(front);
  // The east end of the range (its back is hidden by the ranges behind).
  const east = sideOf(FC, FZ - FD / 2, FL / 2, 1, 0.012);
  east.add(...skin(FD, FH, bays(3, 0.04, (x) => [tudor(x, 0.012, 0.014, 0.028), tudor(x, 0.06, 0.016, 0.034), point(x, 0.112, 0.012, 0.02)]), stone, { t: 0.008 }));
  for (const y of [0.05, 0.102]) east.add(box(FD, 0.005, 0.007, shade, 0, y, 0.002, FLAT));
  g.add(east);
  // The iron roof of the front range, with cresting along the ridge and its louvres.
  const RY = FH + 0.012;
  const ridge = P(ridgeRoof(FD - 0.02, mm(FL - 0.03), 0.07, 0.03), roof, FC, RY, FZ - FD / 2);
  ridge.rotation.y = RIGHT;
  g.add(ridge);
  g.add(box(FL - 0.1, 0.008, 0.003, W.ironRoofDark, FC, RY + 0.073, FZ - FD / 2, FLAT));
  for (let i = 0; i < 6; i++) {
    const x = FX0 + 0.06 + i * 0.095;
    g.add(blk(0.016, 0.022, 0.016, W.ironRoofDark, x, RY + 0.05, FZ - FD / 2));
    g.add(spike(0.012, 0.02, roof, x, RY + 0.072, FZ - FD / 2));
  }
  // The pavilions that stand forward of the front, taller, with pyramid caps and gilt vanes.
  for (const [x, w, h] of [[FX0 + 0.03, 0.06, 0.215], [0.05, 0.05, 0.2], [0.2, 0.05, 0.2], [FX1 - 0.03, 0.06, 0.215]]) {
    const pz = FZ + 0.012;
    g.add(blk(w, h, 0.05, stone, x, 0, pz - 0.025));
    const s = sideOf(x, pz - 0.025, 0.025, 0, 0);
    s.add(...skin(w, h, [tudor(0, 0.016, 0.02, 0.03), tudor(0, 0.066, 0.022, 0.034), point(-0.011, 0.118, 0.012, 0.03), point(0.011, 0.118, 0.012, 0.03), [0, 0.172, 0.014, 0, 2]], stone, { t: 0.008 }));
    for (const y of [0.054, 0.108, 0.16]) s.add(box(w + 0.004, 0.005, 0.006, shade, 0, y, 0.002, FLAT));
    g.add(s);
    for (const sx of [-1, 1]) g.add(...pinnacle(x + sx * (w / 2 - 0.006), h, pz, 0.007, 0.05, shade, gold()));
    g.add(P(frustum(w, 0.05, 0.01, 0.01, 0.07), roof, x, h, pz - 0.025));
    g.add(ball(0.006, gold(), x, h + 0.078, pz - 0.025, FLAT));
    g.add(box(0.002, 0.03, 0.002, gold(), x, h + 0.095, pz - 0.025, FLAT));
  }

  // ---- the ranges behind, round their courts: x -0.2..0.3, z -0.1..0.1
  g.add(blk(0.484, 0.13, 0.184, W.window, 0.05, 0, 0));
  const backFront = sideOf(0.05, 0, 0.1, 2, 0);
  backFront.add(...skin(0.5, 0.13, bays(9, 0.052, (x) => [point(x, 0.03, 0.02, 0.06)]), stone, { t: 0.008 }));
  backFront.add(box(0.5, 0.005, 0.007, shade, 0, 0.064, 0.002, FLAT));
  g.add(backFront);
  // Its two ends: the east end looks out past the Hall, the west end beside the Victoria Tower.
  for (const k of [1, 3]) {
    const s = sideOf(0.05, 0, 0.25, k, 0);
    s.add(...skin(0.2, 0.13, bays(3, 0.056, (x) => [point(x, 0.03, 0.02, 0.06)]), stone, { t: 0.008 }));
    s.add(box(0.2, 0.005, 0.007, shade, 0, 0.064, 0.002, FLAT));
    g.add(s);
  }
  for (const z of [-0.055, 0.045]) {
    const r = P(ridgeRoof(0.09, 0.5, 0.055, 0.02), roof, 0.05, 0.13, z);
    r.rotation.y = RIGHT;
    g.add(r);
  }

  // ---- the Victoria Tower: 0.17 square at the west end, to 0.94, then its flag
  const VX = -0.29;
  const VZ = 0.1;
  const V = 0.17;
  const VH = 0.92;
  g.add(blk(V + 0.016, 0.02, V + 0.016, dark, VX, 0, VZ));
  g.add(blk(V - 0.02, VH, V - 0.02, W.window, VX, 0.02, VZ));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(VX, VZ, V / 2 - 0.006, k, 0.02);
    const holes = [[0, 0, 0.07, 0.11, 3]];
    for (let i = 0; i < 4; i++) {
      const y = 0.25 + i * 0.15;
      for (const x of [-0.026, 0.026]) holes.push(point(x, y, 0.03, i === 3 ? 0.07 : 0.085));
    }
    s.add(...skin(V - 0.024, VH, holes, stone, { t: 0.01 }));
    for (let i = 0; i < 5; i++) s.add(box(V - 0.02, 0.008, 0.008, shade, 0, 0.21 + i * 0.15, 0.002, FLAT));
    // Over the arch of the Sovereign's Entrance, the royal arms (a plain gilt shield).
    s.add(box(0.03, 0.034, 0.004, gold(), 0, 0.175, 0.004, FLAT));
    for (const x of [-0.05, 0.05]) s.add(box(0.006, 0.6, 0.006, shade, x, 0.54, 0.001, FLAT));
    g.add(s);
  }
  // Octagonal turrets up the four corners, past the parapet, with gilt caps.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = VX + sx * (V / 2 - 0.008);
    const z = VZ + sz * (V / 2 - 0.008);
    g.add(cyl(0.018, 0.021, VH + 0.08, 8, shade, x, 0.02, z));
    for (const y of [0.32, 0.62]) g.add(cyl(0.023, 0.023, 0.008, 8, dark, x, y, z, FLAT));
    g.add(P(G.cone(0.022, 0.07, 8), roof, x, 0.02 + VH + 0.08 + 0.035, z));
    g.add(ball(0.007, gold(), x, 0.02 + VH + 0.155, z, FLAT));
  }
  // The parapet: open tracery between the turrets, with little pinnacles on it.
  for (let k = 0; k < 4; k++) {
    const s = sideOf(VX, VZ, V / 2 - 0.006, k, 0.02 + VH);
    s.add(P(holed(V - 0.03, 0.03, 0.008, bays(5, 0.025, (x) => [point(x, 0.004, 0.012, 0.01)])), shade, 0, 0, -0.008));
    for (const x of [-0.04, 0, 0.04]) s.add(...pinnacle(x, 0.03, -0.004, 0.005, 0.04, shade, null));
    g.add(s);
  }
  g.add(blk(V - 0.03, 0.01, V - 0.03, roof, VX, 0.02 + VH, VZ, FLAT));
  // The flagstaff, and the flag that flies from it.
  g.add(cyl(0.0035, 0.004, 0.22, 5, W.white, VX, 0.02 + VH, VZ));
  g.add(ball(0.006, gold(), VX, 0.02 + VH + 0.225, VZ, FLAT));
  const flag = unionFlag(0.11, 0.065);
  flag.position.set(VX, 0.02 + VH + 0.18, VZ);
  g.add(flag);

  // ---- the Central Tower over the lobby: an octagon of tall windows, its spire and pinnacles
  const CX = 0.02;
  const CZ = 0.0;
  const OCT = 0.055;
  g.add(cyl(OCT, OCT + 0.004, 0.27, 8, W.window, CX, 0.13, CZ, { r: [0, Math.PI / 8, 0] }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const reach = OCT * Math.cos(Math.PI / 8) + 0.002;
    const s = group(CX + Math.sin(a) * reach, 0.13, CZ + Math.cos(a) * reach);
    s.rotation.y = a;
    s.add(...skin(0.044, 0.27, [point(0, 0.12, 0.018, 0.08)], stone, { t: 0.006 }));
    s.add(box(0.046, 0.006, 0.006, shade, 0, 0.09, 0.001, FLAT));
    g.add(s);
    const ca = a + Math.PI / 8;
    g.add(...pinnacle(CX + Math.sin(ca) * (OCT + 0.004), 0.4, CZ + Math.cos(ca) * (OCT + 0.004), 0.006, 0.06, shade, null));
  }
  g.add(cyl(OCT + 0.008, OCT + 0.008, 0.01, 8, shade, CX, 0.4, CZ, { r: [0, Math.PI / 8, 0] }));
  g.add(P(G.cone(OCT, 0.27, 8), roof, CX, 0.41 + 0.135, CZ, { r: [0, Math.PI / 8, 0] }));
  for (const y of [0.47, 0.55]) {
    const r = mm(OCT * (1 - (y - 0.41) / 0.27) + 0.003);
    g.add(cyl(r, r, 0.006, 8, gold(), CX, y, CZ, { r: [0, Math.PI / 8, 0], noCast: true }));
  }
  g.add(ball(0.007, gold(), CX, 0.69, CZ, FLAT));

  // ---- Westminster Hall: north from the back range to z -0.47, buttressed, its steep lead roof
  // with a louvre on the ridge, the great north window between two square turrets.
  const HX = 0.2;
  const HZ0 = -0.47;
  const HZ1 = -0.1;
  const HL = mm(HZ1 - HZ0);
  const HW = 0.13;
  const HZ = mm((HZ0 + HZ1) / 2);
  g.add(blk(HW - 0.016, 0.13, HL - 0.02, W.window, HX, 0, HZ));
  for (const k of [1, 3]) {
    const s = sideOf(HX, HZ, HW / 2, k, 0);
    s.add(...skin(HL, 0.13, bays(5, 0.066, (x) => [point(x, 0.05, 0.018, 0.04)]), stone, { t: 0.006, sunk: 0.004 }));
    for (let i = 0; i < 6; i++) {
      const x = mm(-HL / 2 + 0.02 + i * 0.066);
      s.add(blk(0.014, 0.11, 0.022, shade, x, 0, 0.011));
      s.add(P(frustum(0.014, 0.022, 0.014, 0.004, 0.025, 0, -0.009), shade, x, 0.11, 0.011));
    }
    g.add(s);
  }
  g.add(P(ridgeRoof(HW + 0.02, HL - 0.012, 0.13, 0), W.lead, HX, 0.13, HZ + 0.006));
  g.add(blk(0.03, 0.035, 0.03, W.leadDark, HX, 0.235, HZ + 0.03));
  g.add(spike(0.024, 0.05, W.lead, HX, 0.27, HZ + 0.03));
  g.add(ball(0.005, gold(), HX, 0.325, HZ + 0.03, FLAT));
  // The north end: a gable with the great window, a door under it, the turrets either side.
  const north = sideOf(HX, HZ, HL / 2, 2, 0);
  north.add(...skin(HW, 0.13, [point(0, 0.0, 0.036, 0.04), point(0, 0.075, 0.07, 0.09)], stone, { t: 0.01, crown: [[0, 0.26]], back: [HW - 0.01, 0.24, 0.12] }));
  for (const x of [-0.012, 0.012]) north.add(box(0.003, 0.1, 0.003, shade, x, 0.13, -0.004, FLAT));
  north.add(box(0.07, 0.003, 0.003, shade, 0, 0.12, -0.004, FLAT));
  north.add(box(0.03, 0.05, 0.004, W.door, 0, 0.025, -0.012, FLAT));
  g.add(north);
  for (const sx of [-1, 1]) {
    const x = HX + sx * (HW / 2 + 0.008);
    g.add(blk(0.04, 0.24, 0.04, stone, x, 0, HZ0 + 0.012));
    for (const y of [0.08, 0.16]) g.add(blk(0.044, 0.006, 0.044, shade, x, y, HZ0 + 0.012));
    g.add(box(0.012, 0.03, 0.002, W.window, x, 0.19, HZ0 - 0.009, FLAT));
    g.add(P(frustum(0.044, 0.044, 0.006, 0.006, 0.06), roof, x, 0.24, HZ0 + 0.012));
    g.add(ball(0.005, gold(), x, 0.305, HZ0 + 0.012, FLAT));
  }

  // ---- a policeman at the gate by the Hall, and a ginger cat asleep by the Victoria Tower
  const pc = group(0.31, 0, -0.14, ...personParts(W.night, { head: SKIN[1] }));
  pc.add(P(turned([[0, 0], [0.032, 0], [0.026, 0.014], [0.02, 0.04], [0.008, 0.05], [0, 0.052]], 7), W.night, 0, 0.14, 0, FLAT));
  pc.add(ball(0.006, gold(), 0, 0.176, 0.02, FLAT));
  pc.scale.setScalar(0.7);
  g.add(pc);
  const cat = group(VX + 0.06, 0.02, VZ + V / 2 + 0.03);
  cat.add(P(G.sph(1, 6, 4), '#f08a3c', 0, 0.01, 0, { s: [0.022, 0.012, 0.014] }));
  cat.add(ball(0.01, '#f08a3c', 0.018, 0.014, 0.004));
  for (const s of [-1, 1]) cat.add(spike(0.003, 0.007, '#f08a3c', 0.02, 0.022, 0.004 + s * 0.005));
  cat.add(P(G.tor(0.012, 0.003, 3, 8, Math.PI), '#d96a2b', -0.01, 0.006, 0.006, { r: [RIGHT, 0, 0.5], noCast: true }));
  g.add(cat);

  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 2.6 + ph) * 0.3 - 0.15;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the bridges

/** A gothic lamp standard of the bridges: a post with three lanterns on a crown of iron. */
function bridgeLamp(x, y, z, iron) {
  const parts = [
    cyl(0.009, 0.012, 0.012, 6, iron, x, y, z),
    cyl(0.004, 0.006, 0.056, 6, iron, x, y + 0.012, z),
    box(0.04, 0.004, 0.004, iron, x, y + 0.06, z, FLAT),
  ];
  for (const [dx, dy, dz] of [[0.018, 0.06, 0], [-0.018, 0.06, 0], [0, 0.074, 0]]) {
    parts.push(blk(0.01, 0.014, 0.01, lit(), x + dx, y + dy, z + dz, FLAT));
    parts.push(spike(0.008, 0.01, iron, x + dx, y + dy + 0.014, z + dz, FLAT));
  }
  parts.push(ball(0.004, gold(), x, y + 0.1, z, FLAT));
  return parts;
}

/**
 * A bridge of iron arches on granite piers, along X, its roadway at bank level (0.24 wide with
 * its pavements) and its piers standing on the river bed. `color` paints the iron: the green of
 * Westminster Bridge (the green of the Commons' benches) or the red of Lambeth Bridge. `ends`
 * puts an obelisk with a stone pineapple at each corner, as on Lambeth Bridge.
 */
function archBridge({ length = 0.44, arches = 7, color = W.green, dark = W.greenDark, ends = false, lampsEvery = 2 }) {
  const g = group();
  const len = length;
  const bay = len / arches;
  const PIER = 0.016;
  const r = mm((bay - PIER) / 2);
  const SPRING = -0.072;
  const stone = '#e3d6bb';
  const stoneDark = '#c4b494';
  // The deck: the carriageway, the pavements, the kerbs.
  g.add(box(len, 0.016, 0.24, stoneDark, 0, -0.008, 0));
  g.add(box(len, 0.003, 0.17, '#b9b1c9', 0, 0.0015, 0, FLAT));
  for (const s of [-1, 1]) g.add(box(len, 0.007, 0.03, '#f6ecd9', 0, 0.0035, s * 0.1, FLAT));
  // The iron faces: arches cut out of a painted plate, a darker soffit behind, a moulded fascia.
  const ribs = [];
  for (let i = 0; i < arches; i++) ribs.push([mm(-len / 2 + (i + 0.5) * bay), r, SPRING]);
  for (const s of [-1, 1]) {
    g.add(P(archWall(mm(len), -0.085, -0.004, 0.006, ribs), color, 0, 0, s * 0.121));
    g.add(box(len, 0.008, 0.012, dark, 0, -0.006, s * 0.123, FLAT));
    // A ring on the face of every arch, and a gilt boss over each pier.
    for (const [cx] of ribs) g.add(P(G.tor(r + 0.002, 0.0025, 3, 6, Math.PI), dark, cx, SPRING, s * 0.125, FLAT));
  }
  g.add(P(archWall(mm(len), -0.085, -0.016, 0.2, ribs), '#5d6b78', 0, 0, 0));
  // The piers: granite, with a cutwater up and down stream and a refuge over each.
  for (let i = 0; i <= arches; i++) {
    const x = mm(-len / 2 + i * bay);
    const end = i === 0 || i === arches;
    const w = end ? PIER : PIER + 0.004;
    const px = end ? x + (i ? -w / 2 : w / 2) : x;
    g.add(box(w, 0.09, 0.24, stone, px, -0.055, 0));
    for (const s of [-1, 1]) {
      g.add(cyl(mm(w * 0.62), mm(w * 0.62), 0.07, 3, stone, px, -0.1, s * 0.124, { r: [0, s > 0 ? 0 : Math.PI, 0], s: [1, 1, 1.6] }));
      g.add(box(w + 0.006, 0.006, 0.02, stoneDark, px, -0.028, s * 0.13, FLAT));
      g.add(cyl(0.005, 0.005, 0.003, 8, gold(), px, -0.032, s * 0.1255, { r: [RIGHT, 0, 0], noCast: true }));
      // The parapet over the pier is a stone block; lamps stand on every other one.
      g.add(blk(0.018, 0.038, 0.016, stone, px, 0, s * 0.113));
      g.add(blk(0.022, 0.005, 0.02, stoneDark, px, 0.038, s * 0.113, FLAT));
      if (i % lampsEvery === 0 && !end) g.add(...bridgeLamp(px, 0.043, s * 0.113, dark));
    }
  }
  // The parapets: an iron balustrade of little openings between the piers.
  for (let i = 0; i < arches; i++) {
    const cx = mm(-len / 2 + (i + 0.5) * bay);
    const run = mm(bay - 0.018);
    const holes = bays(3, mm(run / 3), (x) => [[x, 0.006, mm(run / 3 - 0.006), 0.018, 1]]);
    for (const s of [-1, 1]) {
      g.add(P(holed(run, 0.032, 0.004, holes, null, 3), color, cx, 0, s * 0.113 - 0.002));
      g.add(box(run, 0.004, 0.008, dark, cx, 0.034, s * 0.113, FLAT));
    }
  }
  if (ends) {
    for (const sx of [-1, 1]) {
      for (const s of [-1, 1]) {
        const x = sx * (len / 2 - 0.014);
        const z = s * 0.135;
        g.add(blk(0.032, 0.02, 0.032, stoneDark, x, 0, z));
        g.add(P(frustum(0.024, 0.024, 0.012, 0.012, 0.11), stone, x, 0.02, z));
        g.add(blk(0.016, 0.006, 0.016, stoneDark, x, 0.13, z));
        // The pineapple: a ribbed egg on a little cup, its crown of leaves.
        g.add(P(turned([[0, 0], [0.008, 0.002], [0.011, 0.01], [0.01, 0.02], [0.006, 0.027], [0, 0.029]], 6), '#d9b25a', x, 0.136, z));
        g.add(spike(0.005, 0.016, W.greenDark, x, 0.163, z));
      }
    }
  }
  return g;
}

/**
 * Westminster Bridge: seven low iron arches painted green, on granite piers, gothic lamp
 * standards over the piers. Along X, 0.44 long, the roadway at bank level; stand it across the
 * river with `regent` running onto it.
 */
export function wmWestminsterBridge({ length = 0.44 } = {}) {
  return archBridge({ length, arches: 7, color: W.green, dark: W.greenDark });
}

/**
 * Lambeth Bridge: five arches of red iron, and at each corner an obelisk carrying a stone
 * pineapple. Along X, 0.44 long, the roadway at bank level.
 */
export function wmLambethBridge({ length = 0.44 } = {}) {
  return archBridge({ length, arches: 5, color: '#d2453f', dark: '#9e2f2c', ends: true, lampsEvery: 1 });
}

// ---------------------------------------------------------------- Buckingham Palace

/** A guard in a red tunic and a tall bearskin, as parts at x, z (about 0.19 tall to the top of the fur). */
function guardParts(x = 0, z = 0, { y = 0, rifle = true, tunic = W.red } = {}) {
  const parts = [
    box(0.016, 0.04, 0.014, W.night, x - 0.009, y + 0.02, z),
    box(0.016, 0.04, 0.014, W.night, x + 0.009, y + 0.02, z),
    P(G.cyl(0.02, 0.024, 0.056, 6), tunic, x, y + 0.068, z),
    box(0.044, 0.006, 0.03, W.white, x, y + 0.045, z, FLAT),
    ball(0.019, SKIN[0], x, y + 0.11, z, null, 6, 4),
    P(turned([[0, 0], [0.022, 0], [0.026, 0.02], [0.024, 0.045], [0.014, 0.06], [0, 0.063]], 7), W.night, x, y + 0.112, z),
  ];
  if (rifle) parts.push(box(0.006, 0.07, 0.006, W.black, x + 0.026, y + 0.095, z + 0.004, FLAT), box(0.003, 0.02, 0.003, '#d9dde6', x + 0.026, y + 0.14, z + 0.004, FLAT));
  return parts;
}

/** A pigeon sitting at x, y, z, looking toward `ry` (0 is +z), as parts. */
function pigeonParts(x, y, z, ry = 0) {
  const fx = Math.sin(ry);
  const fz = Math.cos(ry);
  return [
    P(G.sph(1, 6, 4), '#8d93a8', x, y + 0.012, z, { s: [0.012, 0.011, 0.017], r: [0, ry, 0] }),
    ball(0.008, '#a9afc2', x + fx * 0.012, y + 0.024, z + fz * 0.012, FLAT),
    box(0.004, 0.003, 0.006, '#ff9a3c', x + fx * 0.021, y + 0.023, z + fz * 0.021, { r: [0, ry, 0], noCast: true }),
  ];
}

/** The Royal Standard, quartered, flying toward +x: one moving figure. */
function royalStandard(w, h) {
  return fuse(`wmStandard|${w}|${h}`, () => {
    const parts = [];
    for (const [c, fx, fy] of [[W.red, 0.25, 0.25], ['#ffcb47', 0.75, 0.25], [W.blue, 0.25, 0.75], [W.red, 0.75, 0.75]]) parts.push(box(w / 2, h / 2, 0.004, c, w * fx + 0.003, h * (0.5 - fy), 0, FLAT));
    // The beasts and the harp, as marks in their quarters.
    for (const [fx, fy, c] of [[0.25, 0.25, '#ffcb47'], [0.75, 0.25, W.red], [0.25, 0.75, '#ffcb47'], [0.75, 0.75, '#ffcb47']]) parts.push(box(w * 0.18, h * 0.16, 0.006, c, w * fx + 0.003, h * (0.5 - fy), 0, FLAT));
    return parts;
  });
}

/**
 * Buckingham Palace, its east front toward +z: a long front of Portland stone in three storeys
 * with pilasters, a pediment over the middle and over each end, the balcony (draped in crimson,
 * the family waving from it), the balustrade along the top with its urns, the Royal Standard;
 * before it the forecourt with its black-and-gilt railings, the gilded gates and two sentry
 * boxes with their guards. The palace spans x -0.39..0.39, z -0.16..0.08; the railings run at
 * z 0.25 and the middle gate is at x 0.
 */
export function wmPalace() {
  const g = group();
  const stone = W.portland;
  const shade = W.portlandShade;
  const dark = W.portlandDark;
  const L = 0.78;
  const D = 0.24;
  const H = 0.2;
  const FZ = 0.08;
  const CZ = FZ - D / 2;
  const arch = (x, y, w, h) => [x, y, w, h, 1];
  const sq = (x, y, w, h) => [x, y, w, h, 0];
  // The bulk, its plinth, its roof behind the balustrade.
  g.add(blk(L + 0.012, 0.012, D + 0.012, dark, 0, 0, CZ));
  g.add(blk(L - 0.032, H, D - 0.032, shade, 0, 0.012, CZ));
  g.add(P(frustum(L - 0.02, D - 0.02, L - 0.07, D - 0.07, 0.03), W.lead, 0, H + 0.012, CZ));
  // Chimney stacks along the roof.
  for (const x of [-0.3, -0.18, 0.18, 0.3]) {
    for (const z of [CZ - 0.06, CZ + 0.04]) {
      g.add(blk(0.026, 0.04, 0.014, stone, x, H + 0.012, z));
      g.add(blk(0.03, 0.005, 0.018, shade, x, H + 0.052, z, FLAT));
    }
  }
  // The back: plain stone with its storeys marked, pilasters, the cornice.
  const rear = sideOf(0, CZ, D / 2 - 0.016, 2, 0.012);
  rear.add(box(L - 0.03, 0.008, 0.01, stone, 0, 0.068, 0.002, FLAT), box(L - 0.02, 0.01, 0.016, stone, 0, H - 0.006, 0.004));
  for (let i = 0; i < 9; i++) rear.add(box(0.03, 0.05, 0.004, W.window, -0.32 + i * 0.08, 0.11, 0.0, FLAT));
  g.add(rear);
  // The front: three storeys of windows, twenty-one bays.
  const n = 21;
  const pitch = mm((L - 0.04) / n);
  const front = sideOf(0, CZ, D / 2, 0, 0.012);
  const holes = bays(n, pitch, (x, i) => (i === 10 ? [] : [arch(x, 0.016, 0.017, 0.03), sq(x, 0.082, 0.017, 0.044), sq(x, 0.152, 0.015, 0.026)]));
  front.add(...skin(L, H, holes, stone, { t: 0.01 }));
  // The rusticated ground storey, the string course, the cornice.
  for (const y of [0.012, 0.026, 0.04]) front.add(box(L, 0.002, 0.004, shade, 0, y, 0.001, FLAT));
  front.add(box(L + 0.004, 0.008, 0.012, shade, 0, 0.068, 0.002, FLAT));
  front.add(box(L + 0.01, 0.01, 0.018, shade, 0, H - 0.006, 0.004));
  // Pediments over the piano nobile windows, and pilasters between the bays.
  for (let i = 0; i < n; i++) {
    if (i === 10) continue;
    const x = mm((i - (n - 1) / 2) * pitch);
    front.add(box(0.022, 0.004, 0.006, shade, x, 0.13, 0.002, FLAT));
    if (i % 2 === 1) front.add(blk(0.008, H - 0.076, 0.006, shade, x + pitch / 2, 0.07, 0.001));
  }
  g.add(front);
  // The two ends and the back, plainer.
  for (const k of [1, 3]) {
    const s = sideOf(0, CZ, L / 2, k, 0.012);
    s.add(...skin(D, H, bays(5, 0.042, (x) => [arch(x, 0.016, 0.017, 0.03), sq(x, 0.082, 0.017, 0.044), sq(x, 0.152, 0.015, 0.026)]), stone, { t: 0.008 }));
    s.add(box(D, 0.008, 0.012, shade, 0, 0.068, 0.002, FLAT));
    s.add(box(D + 0.01, 0.01, 0.018, shade, 0, H - 0.006, 0.004));
    g.add(s);
  }
  // The middle and the two ends stand forward, each with columns and a pediment.
  for (const [x, w, cols] of [[0, 0.2, 8], [-0.33, 0.11, 4], [0.33, 0.11, 4]]) {
    const z = FZ + 0.012;
    g.add(blk(w, H - 0.068, 0.024, stone, x, 0.08, z - 0.012));
    g.add(blk(w + 0.01, 0.068, 0.024, shade, x, 0.012, z - 0.012));
    for (let i = 0; i < cols; i++) {
      const cx = mm(x - w / 2 + 0.012 + (i * (w - 0.024)) / (cols - 1));
      g.add(cyl(0.0055, 0.0065, H - 0.096, 6, stone, cx, 0.08, z + 0.006));
      g.add(blk(0.016, 0.008, 0.016, shade, cx, H - 0.016, z + 0.006));
    }
    g.add(box(w + 0.014, 0.012, 0.034, shade, x, H - 0.004, z - 0.004));
    g.add(P(holed(mm(w + 0.012), 0.004, 0.026, [], [[0, w > 0.15 ? 0.05 : 0.036]]), stone, x, H + 0.002, z - 0.022));
    if (w > 0.15) g.add(P(holed(0.12, 0.004, 0.004, [], [[0, 0.03]]), gold(), x, H + 0.008, z + 0.005, FLAT));
  }
  // The balustrade with its urns, and the statues over the middle.
  for (const [x0, x1] of [[-L / 2, -0.11], [0.11, L / 2]]) {
    const run = mm(x1 - x0);
    const cx = mm((x0 + x1) / 2);
    g.add(P(holed(run, 0.024, 0.006, bays(Math.round(run / 0.012), 0.012, (x) => [[x, 0.005, 0.006, 0.012, 1]]), null, 3), stone, cx, H + 0.012, FZ - 0.006));
    g.add(box(run, 0.004, 0.012, shade, cx, H + 0.038, FZ - 0.003, FLAT));
  }
  for (const x of [-0.37, -0.25, -0.15, 0.15, 0.25, 0.37]) {
    g.add(P(turned([[0, 0], [0.008, 0], [0.004, 0.006], [0.01, 0.016], [0.009, 0.024], [0.004, 0.028], [0, 0.03]], 6), stone, x, H + 0.04, FZ - 0.003));
  }
  for (const x of [-0.06, 0.06]) g.add(...[cyl(0.007, 0.009, 0.028, 5, stone, x, H + 0.03, FZ), ball(0.007, stone, x, H + 0.064, FZ)]);
  // The flagstaff over the middle, and the Standard.
  g.add(cyl(0.003, 0.004, 0.2, 5, W.white, 0, H + 0.04, CZ + 0.04));
  g.add(ball(0.006, gold(), 0, H + 0.245, CZ + 0.04, FLAT));
  const flag = royalStandard(0.1, 0.06);
  flag.position.set(0, H + 0.205, CZ + 0.04);
  g.add(flag);

  // The balcony: its floor and crimson drape, and the family on it.
  const BY = 0.08;
  g.add(box(0.13, 0.008, 0.04, shade, 0, BY, FZ + 0.034));
  g.add(box(0.13, 0.024, 0.004, '#b0213a', 0, BY + 0.016, FZ + 0.054, FLAT));
  g.add(box(0.134, 0.004, 0.006, gold(), 0, BY + 0.03, FZ + 0.054, FLAT));
  for (let i = 0; i < 5; i++) g.add(box(0.012, 0.012, 0.003, '#ffcb47', -0.052 + i * 0.026, BY + 0.016, FZ + 0.0565, FLAT));
  g.add(box(0.11, 0.07, 0.004, W.window, 0, BY + 0.045, FZ + 0.013, FLAT));
  const family = [];
  [['#5a8fd6', '#5a8fd6', -0.036], ['#8a1f3a', null, -0.012], ['#ffcb47', '#ffcb47', 0.012], ['#3c4a7a', null, 0.036]].forEach(([coat, hat, x], i) => {
    const who = group(x, BY + 0.004, FZ + 0.032, ...personParts(coat, { head: SKIN[0], hat }));
    who.scale.setScalar(0.5);
    g.add(who);
    const arm = live(group(x + 0.012, BY + 0.06, FZ + 0.032));
    arm.add(box(0.005, 0.03, 0.005, coat, 0, 0.015, 0, FLAT));
    g.add(arm);
    family.push(arm);
  });

  // The forecourt: gravel, the railings with gilt tips, the gates, the gate piers.
  const RZ = 0.25;
  g.add(box(L + 0.06, 0.004, RZ - FZ - 0.01, '#eadfcb', 0, 0.002, (RZ + FZ) / 2, FLAT));
  const iron = W.black;
  for (const [x0, x1] of [[-0.42, -0.21], [-0.15, -0.06], [0.06, 0.15], [0.21, 0.42]]) {
    const run = mm(x1 - x0);
    const cx = mm((x0 + x1) / 2);
    const nb = Math.round(run / 0.016);
    g.add(box(run, 0.004, 0.004, iron, cx, 0.06, RZ, FLAT), box(run, 0.004, 0.004, iron, cx, 0.012, RZ, FLAT));
    for (let i = 0; i <= nb; i++) {
      const x = mm(x0 + (i * run) / nb);
      g.add(box(0.003, 0.068, 0.003, iron, x, 0.034, RZ, FLAT));
      g.add(spike(0.003, 0.008, gold(), x, 0.068, RZ, FLAT));
    }
  }
  const gates = [];
  // The gates, gilded, the middle one the grandest, with stone piers carrying lamps and urns.
  for (const [x, w, grand] of [[0, 0.12, true], [-0.18, 0.06, false], [0.18, 0.06, false]]) {
    for (const sx of [-1, 1]) {
      const px = x + sx * (w / 2 + 0.008);
      g.add(blk(0.018, 0.1, 0.018, stone, px, 0, RZ));
      g.add(blk(0.022, 0.006, 0.022, shade, px, 0.1, RZ));
      if (grand) {
        g.add(cyl(0.003, 0.004, 0.024, 5, iron, px, 0.106, RZ), blk(0.014, 0.018, 0.014, lit(), px, 0.13, RZ, FLAT));
        g.add(spike(0.011, 0.014, iron, px, 0.148, RZ), ball(0.004, gold(), px, 0.166, RZ, FLAT));
      } else g.add(P(turned([[0, 0], [0.008, 0], [0.004, 0.006], [0.01, 0.016], [0.004, 0.026], [0, 0.028]], 6), stone, px, 0.106, RZ));
    }
    const leaf = mm(w / 2);
    for (const sx of [-1, 1]) {
      // Each leaf hangs on its pier; the middle pair are moving parts (they open for the corgi).
      const hinge = grand ? live(group(x + sx * leaf, 0, RZ)) : group(x + sx * leaf, 0, RZ);
      hinge.add(P(holed(leaf, grand ? 0.1 : 0.08, 0.003, bays(3, mm(leaf / 3), (hx) => [[hx, 0.012, mm(leaf / 3 - 0.006), grand ? 0.06 : 0.048, 1]]), [[0, grand ? 0.11 : 0.085]], 3), iron, (-sx * leaf) / 2, 0, -0.0015));
      hinge.add(box(leaf - 0.004, 0.006, 0.005, gold(), (-sx * leaf) / 2, grand ? 0.08 : 0.065, 0, FLAT));
      g.add(hinge);
      if (grand) gates.push([hinge, sx]);
    }
    if (grand) {
      g.add(P(G.cyl(0.016, 0.016, 0.005, 10), gold(), x, 0.118, RZ, { r: [RIGHT, 0, 0], noCast: true }));
      g.add(box(0.012, 0.012, 0.006, gold(), x, 0.14, RZ, FLAT));
    }
  }
  // The sentry boxes inside the railings, a guard in each.
  // Each guard stands in front of his box; one box has a pigeon on its roof.
  for (const x of [-0.25, 0.25]) {
    const z = FZ + 0.045;
    g.add(blk(0.042, 0.095, 0.036, W.white, x, 0, z));
    g.add(box(0.03, 0.078, 0.004, '#3b4f7c', x, 0.044, z + 0.017, FLAT));
    g.add(P(frustum(0.05, 0.044, 0.014, 0.014, 0.024), W.red, x, 0.095, z));
    g.add(ball(0.006, gold(), x, 0.122, z, FLAT));
    const guard = group(x, 0.004, z + 0.05, ...guardParts(0, 0));
    guard.scale.setScalar(0.8);
    g.add(guard);
  }
  g.add(...pigeonParts(0.257, 0.118, FZ + 0.05, 0.4));

  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 2.3 + ph) * 0.3 - 0.15;
    // The middle gates open for a while during the Changing of the Guard (see wmGuardScene).
    const c = sinceOf(env) - 0.5;
    const open = c < 0 ? 0 : smooth((c - 6.6) / 0.8) * (1 - smooth((c - 14) / 1));
    for (const [hinge, sx] of gates) hinge.rotation.y = -sx * open * 1.45;
    family.forEach((arm, i) => {
      arm.rotation.z = -0.4 - Math.abs(Math.sin(env.t * 3 + i * 1.3 + ph)) * 0.9;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Victoria Memorial

/** A seated or standing figure of a statue group, as parts. */
const statue = (x, y, z, h, c, { seated = false, ry = 0 } = {}) => {
  const p = [];
  if (seated) {
    p.push(box(h * 0.5, h * 0.3, h * 0.45, c, x, y + h * 0.15, z, { r: [0, ry, 0] }));
    p.push(P(G.cyl(h * 0.14, h * 0.2, h * 0.4, 6), c, x, y + h * 0.5, z));
  } else {
    p.push(P(G.cyl(h * 0.12, h * 0.2, h * 0.78, 6), c, x, y + h * 0.39, z));
  }
  p.push(ball(h * 0.12, c, x, y + (seated ? h * 0.8 : h * 0.88), z));
  return p;
};

/**
 * The Victoria Memorial in front of the palace: a round marble podium with steps, a ring of
 * basins with water round it, the white pylon with the seated Queen looking east, figures on its
 * other sides, two bronze lions on the east side, and on top the gilded Victory with her wings
 * open on a globe. Round, 0.36 across; the basin's rim stands 0.03 high at radius 0.17 (the guard
 * who loses his way in the little scene walks into it on the east side).
 */
export function wmVictoriaMemorial() {
  const g = group();
  const m = W.marble;
  const ms = W.marbleShade;
  // The basins: a low rim with water inside, the podium rising from it.
  g.add(cyl(0.18, 0.182, 0.012, 24, ms, 0, 0, 0));
  g.add(P(turned([[0.162, 0], [0.178, 0], [0.178, 0.028], [0.172, 0.032], [0.162, 0.03], [0.162, 0]], 28), m, 0, 0.004, 0));
  g.add(cyl(0.163, 0.163, 0.02, 24, glow(W.water, '#59b8e0', 0.25), 0, 0.004, 0, FLAT));
  // Steps up on the four sides through the basin.
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.13, k, 0);
    for (let i = 0; i < 3; i++) s.add(blk(0.07, 0.014 * (i + 1), 0.02, ms, 0, 0, 0.04 - i * 0.02));
    g.add(s);
  }
  g.add(cyl(0.12, 0.124, 0.03, 16, ms, 0, 0, 0));
  g.add(cyl(0.104, 0.108, 0.028, 16, m, 0, 0.03, 0));
  // The pylon: a block with figures on each side, then a slender shaft with its cornice, a drum,
  // and the gilded group on top.
  g.add(blk(0.11, 0.12, 0.11, m, 0, 0.058, 0));
  g.add(blk(0.124, 0.012, 0.124, ms, 0, 0.178, 0));
  g.add(P(frustum(0.1, 0.1, 0.074, 0.074, 0.03), m, 0, 0.19, 0));
  g.add(blk(0.07, 0.13, 0.07, m, 0, 0.22, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(blk(0.012, 0.13, 0.012, ms, sx * 0.035, 0.22, sz * 0.035));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.035, k, 0.22);
    s.add(box(0.03, 0.05, 0.004, ms, 0, 0.075, 0.001, FLAT));
    s.add(P(G.tor(0.011, 0.0025, 3, 10), gold(), 0, 0.075, 0.004, FLAT));
    g.add(s);
  }
  g.add(blk(0.086, 0.01, 0.086, ms, 0, 0.35, 0));
  g.add(blk(0.078, 0.008, 0.078, m, 0, 0.36, 0));
  g.add(cyl(0.026, 0.032, 0.04, 10, m, 0, 0.368, 0));
  // The Queen enthroned on the east side; Truth, Justice and Motherhood on the others.
  g.add(...statue(0.068, 0.06, 0, 0.1, m, { seated: true }));
  g.add(box(0.012, 0.09, 0.07, ms, 0.058, 0.105, 0, FLAT));
  g.add(P(holed(0.07, 0.004, 0.012, [], [[0, 0.03]]), ms, 0.058, 0.15, 0, { r: [0, RIGHT, 0] }));
  for (const [x, z] of [[-0.068, 0], [0, 0.068], [0, -0.068]]) g.add(...statue(x, 0.06, z, 0.075, m, { seated: true }));
  // Two seated gilt figures under the Victory, and the Victory on her globe with wings spread.
  for (const [x, z] of [[0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]]) g.add(...statue(x, 0.36, z, 0.04, gold(), { seated: true }));
  g.add(ball(0.02, gold(), 0, 0.425, 0, null, 8, 6));
  const vy = 0.44;
  g.add(P(G.cyl(0.009, 0.017, 0.06, 6), gold(), 0, vy + 0.03, 0));
  g.add(ball(0.01, gold(), 0, vy + 0.07, 0));
  for (const s of [-1, 1]) {
    const wing = group(s * 0.006, vy + 0.055, -0.008);
    wing.rotation.set(-0.25, s * 0.35, s * -0.75);
    wing.add(P(holed(0.024, 0.004, 0.003, [], [[0.012, 0.07], [-0.004, 0.06]]), gold(), 0, 0, 0, FLAT));
    for (const y of [0.025, 0.045]) wing.add(box(0.026, 0.003, 0.004, '#f0b43a', 0, y, 0.002, FLAT));
    g.add(wing);
  }
  // She holds a wreath up toward the Mall.
  g.add(box(0.005, 0.035, 0.005, gold(), 0.014, vy + 0.085, 0.004, { r: [0, 0, -0.45], noCast: true }));
  g.add(P(G.tor(0.009, 0.002, 3, 8), gold(), 0.024, vy + 0.108, 0.004, FLAT));
  // The bronze lions, each couchant on its plinth on the east side, looking down the Mall.
  for (const sz of [-1, 1]) {
    const x = 0.128;
    const z = sz * 0.09;
    g.add(blk(0.06, 0.06, 0.036, ms, x, 0, z));
    g.add(blk(0.066, 0.006, 0.042, m, x, 0.06, z));
    const lion = group(x - 0.004, 0.066, z);
    lion.add(P(G.sph(1, 7, 4), W.bronze, -0.006, 0.014, 0, { s: [0.026, 0.013, 0.013] }));
    lion.add(P(G.ico(0.015, 0), W.bronzeDark, 0.016, 0.024, 0));
    lion.add(box(0.012, 0.01, 0.012, W.bronze, 0.03, 0.022, 0, FLAT));
    lion.add(ball(0.0025, W.night, 0.036, 0.024, 0, FLAT));
    for (const pz of [-0.006, 0.006]) lion.add(box(0.026, 0.006, 0.006, W.bronze, 0.022, 0.003, pz, FLAT));
    lion.add(P(bar([[-0.03, 0.01, 0], [-0.04, 0.004, 0.008], [-0.03, 0.002, 0.016]], 0.002), W.bronze, 0, 0, 0, FLAT));
    g.add(lion);
  }
  return g;
}

// ---------------------------------------------------------------- Westminster Abbey

/** A rose window for a frame whose z = 0 is the wall face: glass behind, tracery in front. */
function roseParts(r, y, stone) {
  const glass = glow('#7fb8f0', '#ff6f9a', 0.5);
  const parts = [P(G.cyl(r + 0.004, r + 0.004, 0.004, 12), glass, 0, y, -0.012, { r: [RIGHT, 0, 0], noCast: true })];
  for (const a of [0, 0.785, 1.571, 2.356]) parts.push(box(r * 2 + 0.002, 0.004, 0.004, stone, 0, y, -0.004, { r: [0, 0, a], noCast: true }));
  parts.push(P(G.tor(r * 0.55, 0.003, 3, 12), stone, 0, y, -0.004, FLAT));
  parts.push(P(G.cyl(r * 0.2, r * 0.2, 0.006, 8), stone, 0, y, -0.004, { r: [RIGHT, 0, 0], noCast: true }));
  return parts;
}

/**
 * Westminster Abbey, its west front toward +z: the twin west towers with their pinnacles, the
 * great west window over a deep portal; the high nave with its aisles and flying buttresses; the
 * transept with a rose window in each gable; the low lantern over the crossing; the choir, and
 * beyond it the Lady Chapel with its octagonal turrets and their ogee caps. The front is at
 * z 0.4, the towers at x +-0.075; the belfry openings are left open (the bells of the little
 * scene swing in them, at y 0.53); spans x -0.27..0.27, z -0.49..0.41.
 */
export function wmAbbey() {
  const g = group();
  const stone = W.abbey;
  const shade = W.abbeyShade;
  const dark = W.abbeyDark;
  const lead = W.lead;
  const point = (x, y, w, h) => [x, y, w, h, 3];
  const FZ = 0.4;

  // ---- the west front: a block between the towers to 0.34 with its gable, the towers to 0.62
  g.add(blk(0.24, 0.012, 0.11, dark, 0, 0, FZ - 0.05));
  g.add(blk(0.08, 0.34, 0.056, W.window, 0, 0.012, FZ - 0.045));
  const west = sideOf(0, FZ - 0.045, 0.04, 0, 0.012);
  west.add(...skin(0.08, 0.33, [point(0, 0, 0.044, 0.07), point(0, 0.13, 0.054, 0.1)], stone, { t: 0.012, crown: [[0, 0.4]], back: [0.07, 0.3, 0.15] }));
  // The portal's mouldings, the mullions of the window, a row of niches over the door.
  for (const r of [0.028, 0.034]) west.add(P(G.tor(r, 0.003, 3, 8, Math.PI), shade, 0, 0.07, 0.002, FLAT));
  for (const x of [-0.014, 0, 0.014]) west.add(box(0.003, 0.12, 0.003, shade, x, 0.19, -0.006, FLAT));
  west.add(box(0.054, 0.003, 0.003, shade, 0, 0.2, -0.006, FLAT));
  west.add(box(0.036, 0.062, 0.004, W.door, 0, 0.031, -0.014, FLAT));
  for (let i = 0; i < 5; i++) west.add(box(0.008, 0.016, 0.004, dark, -0.032 + i * 0.016, 0.105, 0.001, FLAT));
  g.add(west);
  for (const sx of [-1, 1]) {
    const tx = sx * 0.075;
    const tz = FZ - 0.045;
    g.add(blk(0.074, 0.42, 0.074, W.night, tx, 0.012, tz));
    // Above the belfry floor the tower is open: the bells of the little scene hang in it.
    g.add(blk(0.06, 0.004, 0.06, W.abbeyDark, tx, 0.432, tz, FLAT));
    for (let k = 0; k < 4; k++) {
      const s = sideOf(tx, tz, 0.039, k, 0.012);
      const holes = [point(0, 0.05, 0.022, 0.06), point(0, 0.2, 0.026, 0.08)];
      // The belfry: tall open lancets near the top.
      holes.push(point(-0.014, 0.44, 0.016, 0.08), point(0.014, 0.44, 0.016, 0.08));
      s.add(...skin(0.078, 0.6, holes, stone, { t: 0.01, back: [0.07, 0.36, 0.18] }));
      for (const y of [0.12, 0.33, 0.42]) s.add(box(0.08, 0.006, 0.006, shade, 0, y, 0.002, FLAT));
      g.add(s);
    }
    // Buttresses up the corners, each ending in a pinnacle.
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = tx + cx * 0.037;
      const z = tz + cz * 0.037;
      g.add(blk(0.016, 0.6, 0.016, shade, x, 0.012, z));
      g.add(...pinnacle(x, 0.612, z, 0.009, 0.1, stone, null));
    }
    // The parapet of open tracery.
    for (let k = 0; k < 4; k++) {
      const s = sideOf(tx, tz, 0.039, k, 0.612);
      s.add(P(holed(0.06, 0.026, 0.006, bays(3, 0.018, (x) => [point(x, 0.004, 0.01, 0.006)])), stone, 0, 0, -0.006));
      g.add(s);
    }
    g.add(blk(0.066, 0.006, 0.066, lead, tx, 0.612, tz, FLAT));
  }
  // A little gilt clock on the north-west tower.
  g.add(P(G.cyl(0.014, 0.014, 0.004, 12), dialGlass(), -0.075, 0.36, FZ - 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.tor(0.014, 0.002, 3, 12), gold(), -0.075, 0.36, FZ - 0.004, FLAT));

  // ---- the nave: clerestory and roof from the front to the crossing, aisles, flying buttresses
  const NZ0 = 0.06;
  const NZ1 = FZ - 0.09;
  const NL = mm(NZ1 - NZ0);
  const NC = mm((NZ0 + NZ1) / 2);
  g.add(blk(0.1, 0.32, NL, W.window, 0, 0.012, NC));
  g.add(P(ridgeRoof(0.13, NL, 0.08, 0), lead, 0, 0.332, NC));
  for (const k of [1, 3]) {
    const high = sideOf(0, NC, 0.06, k, 0.18);
    high.add(...skin(NL, 0.152, bays(4, 0.06, (x) => [point(x, 0.03, 0.026, 0.07)]), stone, { t: 0.008 }));
    g.add(high);
    // The aisle: a low wall with windows and a lean-to roof.
    g.add(blk(0.034, 0.16, NL, W.window, (k === 1 ? 1 : -1) * 0.083, 0.012, NC));
    const low = sideOf(0, NC, 0.11, k, 0.012);
    low.add(...skin(NL, 0.16, bays(4, 0.06, (x) => [point(x, 0.04, 0.022, 0.06)]), stone, { t: 0.008 }));
    low.add(P(frustum(NL, 0.06, NL, 0.006, 0.04, 0, -0.027), lead, 0, 0.16, -0.026));
    // Buttresses at the aisle wall, and the flyers over the aisle roof to the clerestory.
    for (let i = 0; i < 5; i++) {
      const x = mm(-NL / 2 + 0.005 + i * 0.06);
      low.add(blk(0.016, 0.22, 0.03, shade, x, 0, 0.01));
      low.add(...pinnacle(x, 0.22, 0.012, 0.008, 0.06, stone, null));
      low.add(beam([x, 0.2, 0.0], [x, 0.29, -0.05], 0.012, shade));
    }
    g.add(low);
  }

  // ---- the transept: arms to x +-0.26 with a rose in each gable and turrets on the corners
  const TZ = 0.0;
  const TW = 0.12;
  g.add(blk(0.5, 0.32, TW - 0.02, W.window, 0, 0.012, TZ));
  const arm = P(ridgeRoof(TW + 0.01, 0.52, 0.08, 0), lead, 0, 0.332, TZ);
  arm.rotation.y = RIGHT;
  g.add(arm);
  for (const k of [1, 3]) {
    const end = sideOf(0, TZ, 0.26, k, 0.012);
    end.add(...skin(TW, 0.32, [point(0, 0.02, 0.03, 0.06), [0, 0.15, 0.082, 0, 2], point(0, 0.33, 0.012, 0.02)], stone, { t: 0.012, crown: [[0, 0.4]] }));
    end.add(...roseParts(0.041, 0.191, stone));
    end.add(box(0.026, 0.05, 0.004, W.door, 0, 0.037, -0.014, FLAT));
    for (const x of [-0.064, 0.064]) {
      end.add(blk(0.022, 0.4, 0.022, shade, x, 0, -0.006));
      end.add(...pinnacle(x, 0.4, -0.006, 0.012, 0.09, stone, null));
    }
    g.add(end);
    for (const k2 of [0, 2]) {
      const s = sideOf((k === 1 ? 1 : -1) * 0.19, TZ, TW / 2, k2, 0.012);
      s.add(...skin(0.12, 0.32, [point(-0.03, 0.06, 0.022, 0.07), point(0.03, 0.06, 0.022, 0.07), point(-0.03, 0.2, 0.022, 0.06), point(0.03, 0.2, 0.022, 0.06)], stone, { t: 0.008 }));
      g.add(s);
    }
  }
  // The lantern over the crossing: low and square, with pinnacles.
  g.add(blk(0.12, 0.1, 0.12, W.night, 0, 0.33, TZ));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, TZ, 0.066, k, 0.33);
    s.add(...skin(0.13, 0.1, [point(-0.03, 0.02, 0.018, 0.04), point(0.03, 0.02, 0.018, 0.04)], stone, { t: 0.006, sunk: 0.004 }));
    g.add(s);
  }
  g.add(P(frustum(0.13, 0.13, 0.09, 0.09, 0.03), lead, 0, 0.43, TZ));
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(...pinnacle(cx * 0.062, 0.43, TZ + cz * 0.062, 0.01, 0.08, stone, gold()));

  // ---- the choir to z -0.22 and the Lady Chapel beyond, lower, with its octagonal turrets
  const CZ0 = -0.22;
  const CZ1 = -0.06;
  const CL = mm(CZ1 - CZ0);
  const CC = mm((CZ0 + CZ1) / 2);
  g.add(blk(0.1, 0.32, CL, W.window, 0, 0.012, CC));
  g.add(P(ridgeRoof(0.13, CL, 0.08, 0), lead, 0, 0.332, CC));
  for (const k of [1, 3]) {
    const s = sideOf(0, CC, 0.06, k, 0.012);
    s.add(...skin(CL, 0.32, bays(3, 0.05, (x) => [point(x, 0.04, 0.02, 0.06), point(x, 0.19, 0.024, 0.07)]), stone, { t: 0.008 }));
    for (let i = 0; i < 4; i++) {
      const x = mm(-CL / 2 + i * (CL / 3));
      s.add(blk(0.016, 0.2, 0.05, shade, x, 0, 0.025));
      s.add(...pinnacle(x, 0.2, 0.04, 0.008, 0.06, stone, null));
      s.add(beam([x, 0.19, 0.035], [x, 0.29, 0.0], 0.012, shade));
    }
    g.add(s);
  }
  const choirEnd = sideOf(0, CC, CL / 2, 2, 0.012);
  choirEnd.add(...skin(0.12, 0.32, [point(0, 0.26, 0.03, 0.03)], stone, { t: 0.008, crown: [[0, 0.4]] }));
  g.add(choirEnd);
  const LZ = -0.35;
  const LL = 0.22;
  g.add(blk(0.14, 0.24, LL - 0.02, W.window, 0, 0.012, LZ));
  g.add(P(ridgeRoof(0.15, LL - 0.02, 0.05, 0.03), lead, 0, 0.252, LZ));
  for (const k of [1, 2, 3]) {
    const s = sideOf(0, LZ, k === 2 ? LL / 2 : 0.08, k, 0.012);
    const len = k === 2 ? 0.16 : LL;
    s.add(...skin(len, 0.24, bays(k === 2 ? 2 : 4, 0.05, (x) => [point(x, 0.06, 0.03, 0.09)]), stone, { t: 0.008 }));
    g.add(s);
  }
  // The octagonal turrets with ogee caps round the chapel.
  for (const [x, z] of [[-0.09, -0.26], [0.09, -0.26], [-0.09, -0.36], [0.09, -0.36], [-0.06, -0.465], [0.06, -0.465]]) {
    g.add(cyl(0.017, 0.019, 0.28, 8, stone, x, 0.012, z));
    g.add(cyl(0.021, 0.021, 0.008, 8, shade, x, 0.2, z, FLAT));
    g.add(P(turned([[0, 0], [0.02, 0], [0.022, 0.01], [0.016, 0.024], [0.006, 0.036], [0.003, 0.046], [0, 0.05]], 8), lead, x, 0.292, z));
    g.add(ball(0.004, gold(), x, 0.346, z, FLAT));
  }
  return g;
}

// ---------------------------------------------------------------- face T: the smaller things

/** A round marquee roof of `n` slices in two colours, standing on y: cone and its valance. */
function stripedTop(r, h, a, b, x, y, z, n = 8) {
  const arc = TAU / n;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? b : a;
    parts.push(P(G.cyl(0, mm(r), mm(h), 1, arc), c, x, y + h / 2 + 0.016, z, { r: [0, i * arc, 0] }));
    parts.push(P(G.cyl(mm(r), mm(r), 0.016, 1, arc), c, x, y + 0.008, z, { r: [0, i * arc, 0], noCast: true }));
  }
  return parts;
}

/**
 * The terrace of the Palace on the river, along X (0.56 long), the river side toward +z: its
 * paving and balustrade, three striped tea marquees with Members at their tea, a waiter going
 * from table to table with his tray, and a pigeon helping itself to a scone.
 */
export function wmPavilions({ length = 0.56 } = {}) {
  const g = group();
  const len = length;
  g.add(box(len, 0.008, 0.08, '#f1e6cf', 0, 0.004, 0));
  // The balustrade along the river edge, with piers.
  const n = Math.round(len / 0.08);
  for (let i = 0; i < n; i++) {
    const run = mm(len / n - 0.012);
    const cx = mm(-len / 2 + (i + 0.5) * (len / n));
    g.add(P(holed(run, 0.028, 0.006, bays(5, mm(run / 5), (x) => [[x, 0.004, mm(run / 5 - 0.006), 0.016, 1]]), null, 3), W.gothic, cx, 0.008, 0.034));
  }
  for (let i = 0; i <= n; i++) {
    const x = mm(-len / 2 + i * (len / n));
    g.add(blk(0.014, 0.036, 0.014, W.gothicShade, Math.max(-len / 2 + 0.007, Math.min(len / 2 - 0.007, x)), 0.008, 0.037));
  }
  g.add(box(len, 0.004, 0.012, W.gothicShade, 0, 0.038, 0.037, FLAT));
  // The marquees, each its own colours, a table under each.
  const tops = [[-0.19, W.red, W.white], [0.0, W.greenDark, W.white], [0.19, '#2f6fd0', W.white]];
  const guests = [];
  tops.forEach(([x, a, b], i) => {
    for (const [px, pz] of [[-0.04, -0.03], [0.04, -0.03], [0.04, 0.025], [-0.04, 0.025]]) g.add(cyl(0.002, 0.002, 0.07, 4, W.white, x + px, 0.008, pz, FLAT));
    g.add(...stripedTop(0.058, 0.042, a, b, x, 0.07, 0));
    g.add(ball(0.004, gold(), x, 0.135, 0, FLAT));
    g.add(cyl(0.022, 0.022, 0.004, 10, W.white, x, 0.035, 0));
    g.add(cyl(0.003, 0.003, 0.027, 4, W.white, x, 0.008, 0, FLAT));
    // The tea things: a pot, two cups, a stand of cakes.
    g.add(ball(0.006, i === 1 ? '#3a6fd4' : W.white, x - 0.006, 0.044, 0, FLAT));
    g.add(cyl(0.003, 0.003, 0.004, 5, W.white, x + 0.01, 0.039, 0.008, FLAT));
    g.add(cyl(0.002, 0.002, 0.014, 4, gold(), x + 0.004, 0.039, -0.01, FLAT), cyl(0.006, 0.006, 0.002, 6, '#ffb6c8', x + 0.004, 0.05, -0.01, FLAT));
    for (const [sx, coat, hat] of [[-1, i === 2 ? '#7a5cc9' : W.night, i === 0 ? '#ffcb47' : null], [1, i === 1 ? '#ff8fb0' : '#8a6a4a', null]]) {
      const who = group(x + sx * 0.03, 0.008, 0, ...personParts(coat, { head: SKIN[(i + sx + 2) % 3], hat }));
      who.scale.setScalar(0.55);
      g.add(who);
      guests.push(who);
    }
  });
  // The pigeon on the end table, with a scone.
  const thief = live(group(0.205, 0.039, 0.006, ...pigeonParts(0, 0, 0, -0.8)));
  thief.scale.setScalar(0.7);
  g.add(thief);
  g.add(cyl(0.004, 0.005, 0.004, 6, '#e8b26a', 0.214, 0.039, -0.006, FLAT));
  // The waiter, in his white jacket, with a tray held high.
  const waiter = fuse('wmWaiter', () => [
    ...personParts(W.white, { head: SKIN[2] }),
    box(0.008, 0.05, 0.008, W.white, 0.026, 0.12, 0, FLAT),
    cyl(0.022, 0.022, 0.003, 8, '#d9dde6', 0.026, 0.148, 0),
    ball(0.008, W.white, 0.02, 0.157, 0, FLAT),
    box(0.03, 0.03, 0.002, W.black, 0, 0.07, 0.022, FLAT),
  ]);
  waiter.scale.setScalar(0.6);
  g.add(waiter);
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t * 0.12 + ph) % 1;
    const x = -0.26 + 0.52 * (u < 0.5 ? u * 2 : 2 - u * 2);
    waiter.position.set(x, 0.008 + Math.abs(Math.sin(env.t * 9)) * 0.002, -0.006 + Math.sin(env.t * 0.7) * 0.004);
    waiter.rotation.y = u < 0.5 ? RIGHT : -RIGHT;
    thief.rotation.x = Math.max(0, Math.sin(env.t * 3 + ph)) * 0.5;
    guests.forEach((who, i) => {
      who.rotation.y = Math.sin(env.t * 0.8 + i * 1.7 + ph) * 0.4 + (i % 2 ? -RIGHT : RIGHT);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A horse standing, nose toward +x, about 0.16 long, as parts; `rear` lifts its forequarters. */
function horseParts(coat, mane, { x = 0, y = 0, z = 0, rear = 0, ry = 0 } = {}) {
  const g = group(x, y, z);
  g.rotation.y = ry;
  const body = group(0, 0.08, 0);
  body.rotation.z = rear;
  body.add(P(G.sph(1, 7, 5), coat, 0, 0, 0, { s: [0.06, 0.03, 0.026] }));
  body.add(P(G.cyl(0.014, 0.018, 0.06, 6), coat, 0.05, 0.03, 0, { r: [0, 0, -0.75] }));
  body.add(box(0.044, 0.018, 0.018, coat, 0.078, 0.058, 0, { r: [0, 0, -0.35] }));
  body.add(box(0.04, 0.008, 0.006, mane, 0.04, 0.05, 0, { r: [0, 0, -0.75], noCast: true }));
  for (const s of [-1, 1]) body.add(spike(0.004, 0.012, coat, 0.064, 0.07, s * 0.006, FLAT));
  // Legs: the hind pair stand, the fore pair stand or kick when it rears.
  for (const s of [-1, 1]) {
    body.add(box(0.012, 0.07, 0.012, coat, -0.04, -0.045, s * 0.012));
    body.add(box(0.012, 0.07, 0.012, coat, 0.04, -0.045 + rear * 0.02, s * 0.012, { r: [0, 0, rear * 1.4] }));
  }
  body.add(P(G.cyl(0.004, 0.009, 0.05, 5), mane, -0.066, -0.01, 0, { r: [0, 0, -0.5] }));
  g.add(body);
  return g;
}

/**
 * Boudicca's chariot on its granite plinth by the bridge: the queen standing with her spear
 * raised, her two daughters crouched behind her, the chariot with scythes on its wheels, two
 * horses rearing. Facing +x; 0.2 long, 0.3 tall.
 */
export function wmBoudicca() {
  const g = group();
  const b = W.bronze;
  const bd = W.bronzeDark;
  g.add(blk(0.2, 0.016, 0.1, '#b9b1a6', 0, 0, 0));
  g.add(blk(0.18, 0.09, 0.08, '#cfc8bc', 0, 0.016, 0));
  g.add(blk(0.19, 0.01, 0.09, '#b9b1a6', 0, 0.106, 0));
  const Y = 0.116;
  // The chariot: its body, wheels with scythes, the pole to the horses.
  g.add(P(frustum(0.06, 0.05, 0.05, 0.05, 0.035), b, -0.04, Y + 0.012, 0));
  for (const s of [-1, 1]) {
    g.add(P(G.tor(0.024, 0.004, 4, 10), bd, -0.045, Y + 0.026, s * 0.031));
    g.add(box(0.006, 0.042, 0.004, bd, -0.045, Y + 0.026, s * 0.031, { r: [0, 0, 0.6], noCast: true }));
    g.add(box(0.045, 0.004, 0.003, '#d9dde6', -0.045, Y + 0.024, s * 0.038, { r: [0, 0, -0.3], noCast: true }));
  }
  g.add(box(0.08, 0.006, 0.006, bd, 0.02, Y + 0.03, 0, FLAT));
  // The queen, her cloak flying, her spear up; the daughters behind.
  g.add(P(G.cyl(0.01, 0.022, 0.07, 6), b, -0.04, Y + 0.08, 0));
  g.add(ball(0.012, b, -0.04, Y + 0.124, 0));
  g.add(P(frustum(0.006, 0.02, 0.006, 0.004, 0.06, -0.03, 0), bd, -0.05, Y + 0.06, -0.012, { r: [0.3, 0, 0] }));
  g.add(box(0.005, 0.1, 0.005, bd, -0.025, Y + 0.13, 0.012, { r: [0, 0, -0.25], noCast: true }));
  g.add(spike(0.005, 0.016, '#d9dde6', -0.013, Y + 0.178, 0.012, FLAT));
  g.add(P(G.cyl(0.002, 0.012, 0.012, 6), gold(), -0.04, Y + 0.135, 0, FLAT));
  for (const s of [-1, 1]) {
    g.add(P(G.cyl(0.008, 0.014, 0.04, 6), b, -0.062, Y + 0.06, s * 0.014));
    g.add(ball(0.009, b, -0.062, Y + 0.086, s * 0.014));
  }
  // The horses, rearing.
  for (const s of [-1, 1]) g.add(horseParts(b, bd, { x: 0.06, y: Y, z: s * 0.022, rear: 0.45 + s * 0.08 }));
  return g;
}

/**
 * A Household Cavalry sentry in Whitehall: a stone sentry arch with its pediment, and in it a
 * trooper on a black horse, red tunic, steel breastplate and helmet with its white plume; a
 * tourist poses beside him with a phone held up. The horse swishes its tail. Front toward +z.
 */
export function wmHorseGuard({ seed = 1 } = {}) {
  const g = group();
  const stone = W.portland;
  g.add(blk(0.12, 0.012, 0.1, W.portlandDark, 0, 0, 0));
  for (const sx of [-1, 1]) g.add(blk(0.016, 0.15, 0.09, stone, sx * 0.052, 0.012, -0.004));
  g.add(blk(0.12, 0.012, 0.096, W.portlandShade, 0, 0.162, -0.004));
  g.add(box(0.088, 0.003, 0.08, '#d8c9a8', 0, 0.0135, -0.004, FLAT));
  g.add(P(holed(0.12, 0.004, 0.02, [], [[0, 0.035]]), stone, 0, 0.174, 0.024));
  g.add(blk(0.088, 0.15, 0.01, '#3b4f7c', 0, 0.012, -0.044));
  g.add(P(frustum(0.12, 0.096, 0.03, 0.096, 0.03), W.lead, 0, 0.174, -0.004));
  // The horse facing out of the arch, its head past the front; the trooper on it.
  const HZ = 0.03;
  g.add(horseParts('#2b2430', '#15121a', { x: 0, y: 0.012, z: HZ, ry: -RIGHT }));
  const R = 0.12;
  const rz = HZ - 0.004;
  g.add(box(0.032, 0.006, 0.03, '#d9dde6', 0, 0.012 + R - 0.004, rz, FLAT));
  g.add(P(G.cyl(0.013, 0.016, 0.04, 6), W.red, 0, 0.012 + R + 0.02, rz));
  g.add(P(G.cyl(0.015, 0.016, 0.018, 6), '#e6ebf2', 0, 0.012 + R + 0.03, rz));
  g.add(ball(0.011, SKIN[0], 0, 0.012 + R + 0.052, rz));
  g.add(P(G.dome(0.012, 7, 3), '#e6ebf2', 0, 0.012 + R + 0.056, rz));
  g.add(P(G.cone(0.007, 0.03, 5), W.white, 0, 0.012 + R + 0.082, rz - 0.004, { r: [-0.3, 0, 0] }));
  for (const s of [-1, 1]) g.add(box(0.008, 0.03, 0.008, W.white, s * 0.02, 0.012 + R - 0.02, rz + 0.01, FLAT));
  const tail = live(group(0, 0.012 + 0.074, HZ - 0.066));
  tail.add(P(G.cyl(0.004, 0.008, 0.05, 5), '#15121a', 0, -0.025, 0));
  g.add(tail);
  // The tourist and her phone.
  const coat = ['#ffcb47', '#2fb8a8', '#ff8fb0'][seed % 3];
  const tourist = group(0.09, 0, 0.06, ...personParts(coat, { head: SKIN[seed % 3], hat: seed % 2 ? '#2f6fd0' : null }));
  tourist.add(box(0.008, 0.04, 0.008, coat, -0.02, 0.13, 0.01, { r: [0, 0, 0.6], noCast: true }));
  tourist.add(box(0.012, 0.02, 0.003, W.black, -0.04, 0.155, 0.012, FLAT));
  tourist.scale.setScalar(0.8);
  tourist.rotation.y = -0.5;
  g.add(tourist);
  g.userData.tick = (env, ph = 0) => {
    tail.rotation.x = 0.45 + Math.sin(env.t * 1.7 + ph) * 0.15;
    tail.rotation.z = Math.sin(env.t * 2.4 + ph) * 0.45;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A statesman in Parliament Square: a bronze figure in a greatcoat leaning on his stick, scowling
 * across at the Palace, on a granite plinth; a pigeon sits on his head. Front toward +z.
 */
export function wmStatesman() {
  const g = group();
  g.add(blk(0.09, 0.014, 0.09, '#b9b1a6', 0, 0, 0));
  g.add(blk(0.07, 0.1, 0.07, '#d7d0c4', 0, 0.014, 0));
  g.add(blk(0.08, 0.01, 0.08, '#b9b1a6', 0, 0.114, 0));
  const b = W.bronze;
  const Y = 0.124;
  g.add(P(frustum(0.05, 0.036, 0.034, 0.03, 0.08), b, 0, Y, 0, { r: [0.12, 0, 0] }));
  g.add(P(G.cyl(0.02, 0.024, 0.02, 6), W.bronzeDark, 0, Y + 0.088, 0.004));
  g.add(ball(0.016, b, 0, Y + 0.108, 0.01, null, 6, 5));
  g.add(box(0.006, 0.07, 0.006, W.bronzeDark, 0.022, Y + 0.035, 0.022, { r: [0.25, 0, -0.1], noCast: true }));
  g.add(box(0.012, 0.04, 0.012, b, 0.02, Y + 0.06, 0.012, { r: [0.4, 0, -0.2] }));
  g.add(...pigeonParts(0.002, Y + 0.118, 0.008, 0.6));
  return g;
}

// ---------------------------------------------------------------- face B: the smaller things

/**
 * The flags of the Mall: a row of `n` white staffs with gilt crowns along X, `length` long, a
 * Union flag on each, every one a beat behind the one before as the wind runs down the row.
 */
export function wmMallFlags({ length = 0.8, n = 6, seed = 0 } = {}) {
  const g = group();
  const flags = [];
  for (let i = 0; i < n; i++) {
    const x = mm(n > 1 ? -length / 2 + (i * length) / (n - 1) : 0);
    g.add(cyl(0.006, 0.008, 0.008, 6, W.portlandShade, x, 0, 0));
    g.add(cyl(0.0025, 0.0035, 0.21, 5, W.white, x, 0.008, 0));
    g.add(ball(0.006, gold(), x, 0.222, 0, FLAT));
    const f = unionFlag(0.07, 0.042);
    f.position.set(x, 0.19, 0);
    g.add(f);
    flags.push(f);
  }
  g.userData.tick = (env, ph = 0) => {
    flags.forEach((f, i) => {
      f.rotation.y = Math.sin(env.t * 2.4 - i * 0.7 + ph + seed) * 0.35 - 0.2;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Blue Bridge of St James's Park: a low flat bridge on slender piers with pale-blue rails,
 * along X, `length` long, its deck at bank level; a couple stop in the middle to look at the
 * palace, one of them with a camera.
 */
export function wmBlueBridge({ length = 0.42 } = {}) {
  const g = group();
  const blue = '#6fb4e6';
  const deck = '#ece6da';
  g.add(box(length, 0.01, 0.07, deck, 0, -0.005, 0));
  g.add(box(length, 0.006, 0.074, '#cfc8bc', 0, -0.013, 0, FLAT));
  const n = 4;
  for (let i = 1; i < n; i++) {
    const x = mm(-length / 2 + (i * length) / n);
    for (const s of [-1, 1]) g.add(cyl(0.005, 0.006, 0.08, 6, '#cfc8bc', x, -0.095, s * 0.022));
    g.add(box(0.012, 0.008, 0.06, '#cfc8bc', x, -0.019, 0, FLAT));
  }
  for (const s of [-1, 1]) {
    g.add(box(length, 0.004, 0.005, blue, 0, 0.04, s * 0.034, FLAT));
    g.add(box(length, 0.003, 0.004, blue, 0, 0.02, s * 0.034, FLAT));
    const posts = Math.round(length / 0.03);
    for (let i = 0; i <= posts; i++) g.add(box(0.004, 0.04, 0.004, blue, mm(-length / 2 + (i * length) / posts), 0.02, s * 0.034, FLAT));
  }
  const a = group(0.02, 0, -0.018, ...personParts('#ff8fb0', { head: SKIN[0], hat: '#fff1d6' }));
  a.scale.setScalar(0.7);
  a.rotation.y = Math.PI;
  const b = group(-0.02, 0, -0.016, ...personParts('#3a6fd4', { head: SKIN[2] }));
  b.add(box(0.02, 0.014, 0.012, W.black, 0, 0.12, -0.026, FLAT));
  b.scale.setScalar(0.7);
  b.rotation.y = Math.PI;
  g.add(a, b);
  return g;
}

/**
 * The pelicans of St James's Park on their rock in the lake: three of them, white with a blush of
 * pink, long orange bills with their pouches; one stretches its wings, one is swallowing a fish
 * (its head goes up and down). Stands in the water.
 */
export function wmPelicans({ seed = 0 } = {}) {
  const g = group();
  g.add(P(G.dod(0.06), '#b4ada6', 0, 0.0, 0, { s: [1.3, 0.55, 1] }));
  g.add(P(G.dod(0.04), '#9c958e', 0.05, 0.0, 0.03, { s: [1, 0.5, 1] }));
  g.add(P(G.dod(0.03), '#c9c2b9', -0.05, 0.004, -0.02, { s: [1, 0.6, 1] }));
  const body = '#fbf4f0';
  const blush = '#f7d4d8';
  const bill = '#ffa04a';
  const pelican = (x, y, z, ry, wings) => {
    const p = group(x, y, z);
    p.rotation.y = ry;
    p.add(P(G.sph(1, 7, 5), body, 0, 0.03, 0, { s: [0.034, 0.024, 0.022] }));
    p.add(P(G.sph(1, 6, 4), blush, -0.012, 0.038, 0, { s: [0.024, 0.016, 0.02] }));
    p.add(box(0.01, 0.03, 0.01, body, 0.022, 0.055, 0, { r: [0, 0, -0.25] }));
    p.add(ball(0.01, body, 0.026, 0.074, 0));
    p.add(box(0.046, 0.006, 0.008, bill, 0.05, 0.072, 0, { r: [0, 0, -0.25] }));
    p.add(P(G.sph(1, 6, 4), '#ffc58a', 0.046, 0.064, 0, { s: [0.016, 0.007, 0.006], r: [0, 0, -0.25], noCast: true }));
    for (const s of [-1, 1]) p.add(box(0.004, 0.022, 0.004, bill, 0, 0.01, s * 0.008, FLAT));
    if (wings) {
      for (const s of [-1, 1]) p.add(box(0.03, 0.004, 0.05, body, -0.006, 0.05, s * 0.04, { r: [s * 0.5, 0, 0] }));
    }
    return p;
  };
  g.add(pelican(-0.03, 0.02, 0.0, 0.4 + seed, false));
  g.add(pelican(0.045, 0.012, 0.02, -2.3, true));
  // The one with the fish: its head and neck move as one part.
  const eater = group(0.0, 0.026, -0.04);
  eater.rotation.y = 1.6;
  eater.add(P(G.sph(1, 7, 5), body, 0, 0.03, 0, { s: [0.034, 0.024, 0.022] }));
  for (const s of [-1, 1]) eater.add(box(0.004, 0.022, 0.004, bill, 0, 0.01, s * 0.008, FLAT));
  const head = live(group(0.02, 0.045, 0));
  head.add(box(0.01, 0.03, 0.01, body, 0, 0.012, 0), ball(0.01, body, 0.004, 0.03, 0));
  head.add(box(0.046, 0.006, 0.008, bill, 0.028, 0.028, 0), P(G.sph(1, 6, 4), '#ffc58a', 0.024, 0.019, 0, { s: [0.018, 0.009, 0.007], noCast: true }));
  head.add(box(0.012, 0.004, 0.003, '#9fb6c8', 0.054, 0.028, 0, { r: [0, 0, 0.4], noCast: true }));
  eater.add(head);
  g.add(eater);
  g.userData.tick = (env, ph = 0) => {
    const k = Math.max(0, Math.sin(env.t * 1.3 + ph));
    head.rotation.z = 0.2 + k * 0.9;
  };
  g.userData.tick(STILL, 0);
  return g;
}
wmPelicans.level = 'water';

/** Puffs of smoke from a chimney: `n` balls that rise and fade by turns. Returns [meshes, pose(t)]. */
function smokePuffs(g, x, y, z, n = 3) {
  const puff = mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false });
  const balls = Array.from({ length: n }, () => {
    const b = ghost(live(P(G.ico(0.012, 0), puff, x, y, z, FLAT)));
    g.add(b);
    return b;
  });
  return (t) => {
    balls.forEach((b, i) => {
      const u = (t * 0.35 + i / n) % 1;
      b.position.set(x + u * 0.03, y + u * 0.08, z);
      b.scale.setScalar(0.6 + u * 1.2);
    });
  };
}

/**
 * Duck Island Cottage on the lake shore: a rustic keeper's cottage, cream walls with dark
 * timbers, a steep tiled roof with a gable over the door, a tall chimney smoking, a rustic
 * porch, a picket fence and a duck at the door. Front toward +z, 0.2 wide.
 */
export function wmDuckCottage() {
  const g = group();
  const wall = '#f4ead3';
  const timber = '#5a3b2a';
  const tile = '#b5573a';
  g.add(blk(0.16, 0.08, 0.1, wall, 0, 0, 0));
  for (const x of [-0.08, -0.03, 0.03, 0.08]) g.add(box(0.006, 0.08, 0.104, timber, x, 0.04, 0, FLAT));
  g.add(box(0.164, 0.006, 0.104, timber, 0, 0.04, 0, FLAT));
  for (const x of [-0.055, 0.055]) {
    g.add(box(0.022, 0.024, 0.004, '#3b4f7c', x, 0.058, 0.051, FLAT));
    g.add(box(0.028, 0.004, 0.008, W.white, x, 0.044, 0.053, FLAT));
    g.add(box(0.026, 0.008, 0.01, '#ff7fb0', x, 0.042, 0.056, FLAT));
  }
  const roof = P(ridgeRoof(0.12, 0.18, 0.08, 0.0), tile, 0, 0.08, 0);
  roof.rotation.y = RIGHT;
  g.add(roof);
  // The gabled porch over the door.
  g.add(blk(0.05, 0.07, 0.04, wall, 0, 0, 0.06));
  g.add(box(0.026, 0.05, 0.004, timber, 0, 0.025, 0.081, FLAT));
  g.add(P(ridgeRoof(0.07, 0.05, 0.04, 0), tile, 0, 0.07, 0.065));
  g.add(P(holed(0.05, 0.004, 0.004, [], [[0, 0.036]]), timber, 0, 0.068, 0.082, FLAT));
  // The chimney, tall and twisted, and its smoke.
  g.add(blk(0.026, 0.13, 0.026, '#c0703c', 0.05, 0.06, -0.02));
  g.add(blk(0.032, 0.008, 0.032, '#9e5a30', 0.05, 0.19, -0.02));
  g.add(cyl(0.006, 0.006, 0.02, 6, '#9e5a30', 0.05, 0.198, -0.02));
  const smoke = smokePuffs(g, 0.05, 0.22, -0.02);
  // A picket fence round the little garden, flowers, the duck at the door.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) g.add(box(0.005, 0.026, 0.004, W.white, s * (0.04 + i * 0.012), 0.013, 0.1, FLAT));
    g.add(box(0.072, 0.004, 0.004, W.white, s * 0.07, 0.018, 0.1, FLAT));
    for (let i = 0; i < 3; i++) g.add(ball(0.008, ['#ff5d6c', '#ffd24d', '#b594ff'][i], s * (0.05 + i * 0.02), 0.008, 0.088, FLAT));
  }
  const duck = group(0.024, 0, 0.1, ...duckParts('#fffaf0', 0, 0, 0.6));
  duck.rotation.y = -0.6;
  g.add(duck);
  g.userData.tick = (env) => smoke(env.t);
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A small nod to a famous bear from Peru: sitting on his battered suitcase by the palace gates in
 * his blue duffle coat and red bucket hat, a marmalade sandwich in his paw and a jar beside him.
 * Every so often he raises his hat politely. Front toward +z.
 */
export function wmPaddington() {
  const g = group();
  const fur = '#b0743c';
  g.add(blk(0.07, 0.04, 0.036, '#8a5a34', 0, 0, 0));
  g.add(box(0.072, 0.004, 0.038, '#5e3a20', 0, 0.026, 0, FLAT));
  for (const x of [-0.02, 0.02]) g.add(box(0.004, 0.042, 0.038, '#3d2a1c', x, 0.021, 0, FLAT));
  g.add(box(0.016, 0.012, 0.002, '#fff1d6', 0.026, 0.018, 0.019, FLAT));
  // The bear: coat, toggles, paws and boots, head, ears, snout.
  const Y = 0.04;
  g.add(P(frustum(0.05, 0.04, 0.036, 0.03, 0.05), '#2f6fd0', 0, Y, 0));
  for (const y of [0.016, 0.03]) g.add(box(0.004, 0.008, 0.003, '#e8b26a', 0, Y + y, 0.021, FLAT));
  for (const s of [-1, 1]) g.add(box(0.014, 0.012, 0.03, '#ff4f4f', s * 0.014, Y + 0.004, 0.026));
  g.add(box(0.014, 0.01, 0.004, W.white, -0.012, Y + 0.04, 0.019, FLAT));
  g.add(ball(0.024, fur, 0, Y + 0.068, 0, null, 7, 5));
  g.add(ball(0.011, '#d9a273', 0, Y + 0.062, 0.02, null, 6, 4));
  g.add(ball(0.004, W.black, 0, Y + 0.066, 0.03, FLAT));
  for (const s of [-1, 1]) {
    g.add(ball(0.009, fur, s * 0.02, Y + 0.088, 0, null, 5, 4));
    g.add(ball(0.003, W.black, s * 0.009, Y + 0.074, 0.021, FLAT));
  }
  // The paw with the sandwich, held out.
  g.add(box(0.012, 0.012, 0.03, '#2f6fd0', 0.022, Y + 0.03, 0.016, { r: [0.4, 0, 0] }));
  g.add(box(0.022, 0.006, 0.016, '#f6d79a', 0.022, Y + 0.038, 0.036, FLAT));
  g.add(box(0.02, 0.003, 0.014, '#ff9a3c', 0.022, Y + 0.0385, 0.036, FLAT));
  g.add(cyl(0.008, 0.008, 0.016, 6, '#ff9a3c', -0.05, 0, 0.012));
  g.add(cyl(0.009, 0.009, 0.004, 6, W.white, -0.05, 0.016, 0.012, FLAT));
  // The hat, a moving part.
  const hat = live(group(0, Y + 0.088, 0));
  hat.add(cyl(0.02, 0.022, 0.018, 8, W.red, 0, 0.008, 0));
  hat.add(cyl(0.032, 0.032, 0.004, 10, W.redDark, 0, 0.002, 0, FLAT));
  g.add(hat);
  g.userData.tick = (env, ph = 0) => {
    const k = hump((env.t + ph * 3) % 9, 0, 1.6);
    hat.position.y = Y + 0.088 + k * 0.03;
    hat.rotation.x = -k * 0.5;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- face L: the smaller things

/**
 * The cloister of the Abbey: a square garth of lawn mown in stripes with a little tree, round it
 * four arcaded walks with lean-to lead roofs, the outer walls plain. A gardener mows the lawn,
 * up and down. Square, 0.3 across; front toward +z.
 */
export function wmCloister({ size = 0.3 } = {}) {
  const g = group();
  const stone = W.abbey;
  const shade = W.abbeyShade;
  const half = size / 2;
  const inner = size - 0.1;
  // The garth: stripes of two greens.
  const n = 6;
  for (let i = 0; i < n; i++) g.add(box(mm(inner / n), 0.006, inner, i % 2 ? '#5fc95f' : '#78d46a', mm(-inner / 2 + (i + 0.5) * (inner / n)), 0.003, 0, FLAT));
  g.add(cyl(0.006, 0.008, 0.05, 5, '#7c4a2e', 0.03, 0, -0.03));
  g.add(P(G.ico(0.03, 1), '#3fb85a', 0.03, 0.065, -0.03));
  g.add(P(G.ico(0.02, 0), '#7ed65a', 0.045, 0.08, -0.02));
  // The four walks: outer wall, arcade toward the garth, lean-to roof.
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, half, k, 0);
    s.add(blk(size, 0.08, 0.012, stone, 0, 0, -0.006));
    s.add(blk(size - 0.1, 0.004, 0.05, '#e6dcc7', 0, 0, -0.037, FLAT));
    s.add(P(holed(mm(size - 0.1), 0.06, 0.008, bays(6, mm((size - 0.1) / 6), (x) => [[x, 0.0, 0.018, 0.026, 3]])), stone, 0, 0, -0.064));
    s.add(P(frustum(size, 0.054, size - 0.1, 0.004, 0.03, 0, -0.025), W.lead, 0, 0.08, -0.03));
    s.add(box(size + 0.004, 0.006, 0.016, shade, 0, 0.08, -0.004, FLAT));
    g.add(s);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(blk(0.02, 0.1, 0.02, shade, sx * (half - 0.01), 0, sz * (half - 0.01)));
  // The gardener and his mower.
  const mower = fuse('wmMower', () => [
    ...personParts('#2fb85a', { head: SKIN[1], hat: '#fff1d6' }),
    box(0.04, 0.014, 0.03, '#e4483c', 0, 0.01, 0.05),
    box(0.004, 0.05, 0.004, W.black, 0, 0.04, 0.03, { r: [0.7, 0, 0], noCast: true }),
  ]);
  mower.scale.setScalar(0.6);
  g.add(mower);
  g.userData.tick = (env, ph = 0) => {
    const lanes = n;
    const u = (env.t * 0.08 + ph) % lanes;
    const lane = Math.floor(u);
    const f = u - lane;
    const up = lane % 2 === 0;
    const x = -inner / 2 + (lane + 0.5) * (inner / lanes);
    const z = (up ? 1 - f : f) * (inner - 0.06) - (inner - 0.06) / 2;
    mower.position.set(x, 0.006, z);
    mower.rotation.y = up ? Math.PI : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Chapter House: an octagon of tall windows under a steep lead roof, with flying buttresses
 * leaning in on every corner from piers that stand out round it. About 0.26 across.
 */
export function wmChapterHouse() {
  const g = group();
  const stone = W.abbey;
  const shade = W.abbeyShade;
  const R = 0.068;
  g.add(cyl(R + 0.008, R + 0.01, 0.012, 8, W.abbeyDark, 0, 0, 0, { r: [0, Math.PI / 8, 0] }));
  g.add(cyl(R - 0.008, R - 0.008, 0.18, 8, W.window, 0, 0.012, 0, { r: [0, Math.PI / 8, 0] }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const reach = R * Math.cos(Math.PI / 8);
    const s = group(Math.sin(a) * reach, 0.012, Math.cos(a) * reach);
    s.rotation.y = a;
    s.add(...skin(mm(2 * R * Math.sin(Math.PI / 8) + 0.002), 0.18, [[0, 0.03, 0.036, 0.09, 3]], stone, { t: 0.008 }));
    s.add(box(0.003, 0.1, 0.003, shade, 0, 0.09, -0.004, FLAT));
    g.add(s);
    // The buttress on the corner and its flyer.
    const ca = a + Math.PI / 8;
    const cx = Math.sin(ca);
    const cz = Math.cos(ca);
    g.add(blk(0.014, 0.15, 0.014, shade, cx * (R + 0.05), 0, cz * (R + 0.05), { r: [0, ca, 0] }));
    g.add(...pinnacle(cx * (R + 0.05), 0.15, cz * (R + 0.05), 0.007, 0.05, stone, null));
    g.add(beam([cx * (R + 0.048), 0.14, cz * (R + 0.048)], [cx * (R + 0.004), 0.18, cz * (R + 0.004)], 0.01, shade));
  }
  g.add(cyl(R + 0.006, R + 0.006, 0.01, 8, shade, 0, 0.19, 0, { r: [0, Math.PI / 8, 0] }));
  g.add(P(G.cone(R + 0.006, 0.12, 8), W.lead, 0, 0.26, 0, { r: [0, Math.PI / 8, 0] }));
  g.add(ball(0.006, gold(), 0, 0.324, 0, FLAT));
  return g;
}

/**
 * St Margaret's, the parish church beside the Abbey: a nave with aisles and big windows under a
 * crenellated parapet, a square west tower toward +z with pinnacles, a blue clock and a gilt
 * vane; a sundial on the churchyard grass. About 0.14 x 0.3.
 */
export function wmStMargaret() {
  const g = group();
  const stone = '#eadcc0';
  const shade = '#d2c09d';
  const point = (x, y, w, h) => [x, y, w, h, 3];
  const crenels = (w, h) => {
    const c = [];
    const n = Math.max(4, Math.round(w / 0.014));
    for (let i = 0; i < n; i++) {
      const x0 = w / 2 - (i / n) * w;
      const x1 = w / 2 - ((i + 1) / n) * w;
      const y = h + (i % 2 === 0 ? 0.008 : 0);
      c.push([mm(x0), mm(y)], [mm(x1), mm(y)]);
    }
    return c;
  };
  // The body: nave and aisles as one block under a low roof.
  g.add(blk(0.104, 0.11, 0.204, W.window, 0, 0, -0.04));
  for (const k of [1, 3]) {
    const s = sideOf(0, -0.04, 0.06, k, 0);
    s.add(...skin(0.21, 0.11, bays(4, 0.05, (x) => [point(x, 0.025, 0.03, 0.05)]), stone, { t: 0.008, crown: crenels(0.21, 0.11) }));
    g.add(s);
  }
  const east = sideOf(0, -0.04, 0.105, 2, 0);
  east.add(...skin(0.12, 0.11, [point(0, 0.03, 0.05, 0.05)], stone, { t: 0.008, crown: [[0, 0.15]] }));
  g.add(east);
  g.add(P(ridgeRoof(0.11, 0.2, 0.035, 0), W.lead, 0, 0.11, -0.04));
  // The tower.
  const TZ = 0.1;
  g.add(blk(0.058, 0.24, 0.058, W.night, 0, 0, TZ));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, TZ, 0.032, k, 0);
    s.add(...skin(0.064, 0.24, [point(0, 0.02, 0.02, 0.04), point(0, 0.17, 0.018, 0.03)], stone, { t: 0.008, crown: crenels(0.064, 0.24) }));
    s.add(box(0.064, 0.005, 0.005, shade, 0, 0.12, 0.001, FLAT));
    if (k === 0) {
      s.add(P(G.cyl(0.013, 0.013, 0.004, 12), '#2f5fb0', 0, 0.14, 0.002, { r: [RIGHT, 0, 0], noCast: true }));
      s.add(box(0.003, 0.01, 0.002, gold(), 0, 0.144, 0.005, FLAT), box(0.008, 0.003, 0.002, gold(), 0.003, 0.14, 0.005, FLAT));
    }
    g.add(s);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(...pinnacle(sx * 0.03, 0.24, TZ + sz * 0.03, 0.006, 0.05, shade, gold()));
  g.add(box(0.002, 0.04, 0.002, W.black, 0, 0.27, TZ, FLAT));
  g.add(box(0.02, 0.008, 0.002, gold(), 0.006, 0.285, TZ, FLAT));
  // The sundial in the churchyard.
  g.add(cyl(0.012, 0.014, 0.04, 6, stone, 0.08, 0, 0.12));
  g.add(cyl(0.016, 0.016, 0.004, 10, '#e0a83a', 0.08, 0.04, 0.12, FLAT));
  g.add(P(holed(0.014, 0.002, 0.002, [], [[-0.007, 0.012]]), '#3d2a1c', 0.08, 0.044, 0.12, FLAT));
  return g;
}

/**
 * The Buxton Memorial Fountain in Victoria Tower Gardens: a little Gothic canopy on slender
 * columns over a granite basin, its spire roof bright with patterned enamel in bands of red,
 * green, blue and gold, a cross on top; a dog drinks at the basin. About 0.16 across, 0.36 tall.
 */
export function wmBuxtonFountain() {
  const g = group();
  const granite = '#c9a9a0';
  const stone = '#efe3c8';
  g.add(cyl(0.085, 0.09, 0.014, 8, '#b4928a', 0, 0, 0, { r: [0, Math.PI / 8, 0] }));
  g.add(cyl(0.07, 0.074, 0.03, 8, granite, 0, 0.014, 0, { r: [0, Math.PI / 8, 0] }));
  g.add(cyl(0.06, 0.06, 0.004, 8, glow(W.water, '#59b8e0', 0.25), 0, 0.042, 0, { r: [0, Math.PI / 8, 0], noCast: true }));
  g.add(cyl(0.022, 0.026, 0.06, 8, granite, 0, 0.044, 0));
  g.add(cyl(0.014, 0.014, 0.01, 6, W.bronze, 0, 0.104, 0));
  // Columns round the basin, pointed arches between them, a cornice.
  const R = 0.058;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(cyl(0.005, 0.005, 0.12, 6, '#7a6a72', Math.sin(a) * R, 0.044, Math.cos(a) * R));
    const s = group(Math.sin(a + Math.PI / 8) * R * 0.94, 0.15, Math.cos(a + Math.PI / 8) * R * 0.94);
    s.rotation.y = a + Math.PI / 8;
    s.add(P(holed(0.05, 0.05, 0.006, [[0, -0.01, 0.034, 0.018, 3]], [[0, 0.075]]), stone, 0, 0, -0.003));
    g.add(s);
  }
  g.add(cyl(R + 0.008, R + 0.008, 0.012, 8, '#d8c8a6', 0, 0.16, 0, { r: [0, Math.PI / 8, 0] }));
  // The spire, in bands of colour, each band in two tones by turns.
  const bands = [['#d9262c', '#ffcb47'], ['#2fa86a', '#fff1d6'], ['#2f6fd0', '#d9262c'], ['#ffcb47', '#2fa86a']];
  const H = 0.17;
  bands.forEach(([a, b], i) => {
    const r0 = mm((R + 0.012) * (1 - i / 4));
    const r1 = mm((R + 0.012) * (1 - (i + 1) / 4));
    const h = mm(H / 4);
    for (let j = 0; j < 8; j++) g.add(P(G.cyl(r1, r0, h, 1, TAU / 8), j % 2 ? a : b, 0, 0.172 + h * (i + 0.5), 0, { r: [0, (j * TAU) / 8, 0] }));
  });
  g.add(box(0.004, 0.04, 0.004, gold(), 0, 0.362, 0, FLAT));
  g.add(box(0.018, 0.004, 0.004, gold(), 0, 0.37, 0, FLAT));
  // The dog with its nose in the water.
  const dog = group(0.09, 0, 0.04, ...dogParts('#e8c38a', '#8e5a36'));
  dog.rotation.y = Math.PI * 0.85;
  dog.scale.setScalar(0.7);
  g.add(dog);
  return g;
}

/**
 * The Jewel Tower: a stout little medieval tower of rag-stone, three storeys with a crenellated
 * top and a stair turret, standing in its own square moat with a duck on it and a little bridge
 * to the door. About 0.24 across.
 */
export function wmJewelTower() {
  const g = group();
  const rag = '#d9cdb4';
  const shade = '#bfae8e';
  const point = (x, y, w, h) => [x, y, w, h, 4];
  // The moat: a stone kerb round a sheet of water.
  g.add(box(0.24, 0.006, 0.24, '#bfae8e', 0, 0.003, 0, FLAT));
  g.add(box(0.22, 0.006, 0.22, glow(W.water, '#59b8e0', 0.25), 0, 0.005, 0, FLAT));
  g.add(blk(0.13, 0.012, 0.12, shade, 0, 0, 0));
  g.add(blk(0.104, 0.2, 0.094, W.night, 0, 0.012, 0));
  for (let k = 0; k < 4; k++) {
    const w = k % 2 ? 0.1 : 0.11;
    const s = sideOf(0, 0, k % 2 ? 0.055 : 0.05, k, 0.012);
    const c = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const y = 0.2 + (i % 2 === 0 ? 0.012 : 0);
      c.push([mm(w / 2 - (i / n) * w), y], [mm(w / 2 - ((i + 1) / n) * w), y]);
    }
    s.add(...skin(w, 0.2, [point(-0.022, 0.03, 0.016, 0.026), point(0.022, 0.03, 0.016, 0.026), point(-0.022, 0.1, 0.018, 0.03), point(0.022, 0.1, 0.018, 0.03)], rag, { t: 0.008, crown: c }));
    for (const y of [0.08, 0.15]) s.add(box(w, 0.004, 0.005, shade, 0, y, 0.001, FLAT));
    g.add(s);
  }
  // The stair turret on the north-east corner, a bit taller.
  g.add(cyl(0.022, 0.024, 0.25, 8, rag, 0.05, 0.012, -0.045));
  g.add(cyl(0.026, 0.026, 0.01, 8, shade, 0.05, 0.262, -0.045));
  g.add(P(G.cone(0.02, 0.03, 8), W.lead, 0.05, 0.287, -0.045));
  // The bridge to the door, and the duck.
  g.add(box(0.03, 0.008, 0.06, '#8e5a36', 0, 0.012, 0.085));
  g.add(box(0.026, 0.04, 0.004, W.door, 0, 0.032, 0.049, FLAT));
  const duck = group(-0.08, 0.006, 0.07, ...duckParts('#fffaf0', 0, 0, 0.55));
  duck.rotation.y = 0.8;
  g.add(duck);
  const duck2 = group(0.09, 0.006, -0.06, ...duckParts('#8a6a4a', 0, 0, 0.5));
  duck2.rotation.y = 2.5;
  g.add(duck2);
  return g;
}

// ---------------------------------------------------------------- the little scenes

/** The river's surface under a scene placed on land (a scene stands at the land's level). */
const WY = -0.076;
const at = { x: 0, y: 0, z: 0, heading: 0 };

/** A rowing boat with its boatman seated, nose toward +x, as parts (the boatman's right arm apart). */
function rowboatParts() {
  return [
    P(frustum(0.08, 0.036, 0.096, 0.044, 0.022), '#3f8a72', 0, -0.01, 0),
    box(0.094, 0.004, 0.046, '#e9d6b0', 0, 0.012, 0, FLAT),
    P(G.cone(0.022, 0.03, 4), '#3f8a72', 0.058, 0.001, 0, { r: [0, 0, -RIGHT], s: [1, 1, 1.05] }),
    box(0.012, 0.006, 0.04, '#8e5a36', 0.02, 0.016, 0, FLAT),
    box(0.012, 0.006, 0.04, '#8e5a36', -0.03, 0.016, 0, FLAT),
  ];
}

/**
 * Big Ben & Parliament, the little scene (stand it at the face centre). The clock tower keeps its
 * own part (the hands sweep to twelve, the bell strikes at 2.2, 3.6, 5.0 and 6.4, the pigeons go
 * up). Here: a tourist on the east pavement of Westminster Bridge is photographing the tower when
 * the second stroke lifts her sun hat off; it flutters over the parapet and down toward the river,
 * where a boatman rowing up from downstream stands up in his boat and catches it, puts it on and
 * doffs it to her; she waves. Then he rows lazily about below the bridge, wearing it.
 */
export function wmBigBenScene() {
  const g = group();
  const HX = 0.088;
  const HZ = 0.69;
  const S = 0.8;
  // The tourist and her camera; her arm moves.
  const tourist = fuse('wmTourist', () => [
    ...personParts('#ff8fb0', { head: SKIN[0] }),
    box(0.022, 0.016, 0.012, W.black, 0, 0.1, 0.03, FLAT),
    box(0.008, 0.008, 0.006, '#9fb6c8', 0, 0.1, 0.038, FLAT),
  ]);
  tourist.scale.setScalar(S);
  tourist.position.set(HX, 0.006, HZ);
  g.add(tourist);
  const arm = live(group(0.026, 0.09, 0));
  arm.add(box(0.008, 0.045, 0.008, '#ff8fb0', 0, -0.0225, 0, FLAT));
  tourist.add(arm);
  // The sun hat: a moving part on its own.
  const hat = ghost(fuse('wmSunHat', () => [
    cyl(0.017, 0.019, 0.016, 8, '#ffe27a', 0, 0, 0),
    cyl(0.032, 0.032, 0.003, 12, '#ffe27a', 0, 0, 0, FLAT),
    cyl(0.0195, 0.0195, 0.005, 8, W.red, 0, 0.003, 0, FLAT),
  ]));
  hat.scale.setScalar(S);
  g.add(hat);
  // The boat and the boatman, with his oars and the arm that catches.
  const boat = live(group());
  boat.add(fuse('wmRowboat', rowboatParts));
  const crew = fuse('wmBoatman', () => [
    ...personParts('#2f6fd0', { head: SKIN[1] }),
    box(0.064, 0.008, 0.005, W.white, 0, 0.07, 0.0, FLAT),
  ]);
  crew.scale.setScalar(0.7);
  crew.rotation.y = -RIGHT;
  boat.add(crew);
  const reach = live(group(0.024, 0.09, 0));
  reach.add(box(0.008, 0.045, 0.008, '#2f6fd0', 0, -0.0225, 0, FLAT));
  crew.add(reach);
  const oars = [-1, 1].map((s) => {
    const oar = live(group(-0.005, 0.02, s * 0.024));
    oar.add(box(0.09, 0.004, 0.004, '#c9925e', 0, 0, s * 0.03, { r: [0, s * 0.3, 0], noCast: true }));
    oar.add(box(0.016, 0.003, 0.01, '#c9925e', -0.004, 0, s * 0.072, { r: [0, s * 0.3, 0], noCast: true }));
    boat.add(oar);
    return [oar, s];
  });
  g.add(ghost(boat));
  span(g, [[0.0, 0.3, 0.6], [1.0, 0.3, 1.0]]);

  const CATCH = [0.34, 0.82];
  const DECK = WY + 0.012;
  // Where his raised hand is, in the boat's frame, and how high above the water when he stands.
  const HAND = [-0.0116, 0.0168];
  const HANDY = 0.0935;
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    // ---- the boat: rows in from downstream, stops to catch, then drifts about below the bridge
    let bx;
    let bz;
    let rowing = 0;
    let heading = Math.PI;
    if (s < 1) {
      boat.visible = false;
    } else {
      if (s < 4) {
        const k = smooth((s - 1) / 3);
        bx = lerp(1.1, CATCH[0], k);
        bz = lerp(0.88, CATCH[1], k);
        rowing = s < 3.7 ? 1 : 0;
      } else if (s < 6.4) {
        bx = CATCH[0];
        bz = CATCH[1];
      } else {
        const w = (s - 6.4) * 0.22;
        bx = 0.6 - 0.26 * Math.cos(w);
        bz = 0.85 - 0.03 * Math.cos(w * 2);
        const vx = 0.26 * Math.sin(w);
        const vz = 0.06 * Math.sin(w * 2);
        heading = Math.atan2(-vz, vx);
        rowing = 0.6;
      }
      boat.visible = bx < 1.0;
      boat.position.set(bx, WY + Math.sin(env.t * 2.1) * 0.003, bz);
      boat.rotation.set(Math.sin(env.t * 1.7) * 0.04, heading, 0);
      oars.forEach(([oar, sd]) => {
        oar.rotation.y = sd * (rowing ? Math.sin(env.t * 5) * 0.5 : 0.2);
        oar.rotation.x = sd * (rowing ? 0.1 + Math.cos(env.t * 5) * 0.12 : 0.15);
      });
    }
    // ---- the boatman: stands at 3.9 to catch at 4.4, sits at 5.0, doffs the hat at 5.8
    const stand = s < 0 ? 0 : hump(s, 3.7, 5.3) > 0 ? Math.min(1, hump(s, 3.7, 5.3) * 2) : 0;
    crew.position.set(-0.004, stand * 0.03 - 0.018, 0);
    const doff = hump(s, 5.7, 6.5);
    reach.rotation.x = -Math.max(stand * 2.9, doff * 2.7, 0.9);
    // ---- the hat
    const onHead = (x, y, z) => hat.position.set(x, y, z);
    const headTop = DECK - 0.03 + stand * 0.03 + 0.153 * 0.7 + 0.004;
    if (s < 2.9) {
      onHead(HX, 0.006 + 0.153 * S + 0.002, HZ);
      hat.rotation.set(0, 0, 0);
    } else if (s < 4.4) {
      const k = (s - 2.9) / 1.5;
      const e = easeOut(k);
      const hand = WY + HANDY;
      hat.position.set(lerp(HX, CATCH[0] - HAND[0], e), lerp(0.13, hand, k) + Math.sin(k * Math.PI) * 0.14, lerp(HZ, CATCH[1] - HAND[1], e));
      hat.rotation.set(Math.sin(k * 9) * 0.8, k * 7, Math.cos(k * 7) * 0.6);
    } else {
      // In his hand, then on his head; it goes where the boat goes.
      const k = smooth((s - 4.9) / 0.5);
      const lift = doff * 0.04;
      const ox = -0.004;
      const ca = Math.cos(heading);
      const sa = Math.sin(heading);
      const lx = lerp(HAND[0], ox, k);
      const lz = lerp(HAND[1], 0, k);
      hat.position.set(boat.position.x + lx * ca + lz * sa, lerp(WY + HANDY + (stand - 1) * 0.03, headTop, k) + lift, boat.position.z - lx * sa + lz * ca);
      hat.rotation.set(-doff * 0.5, heading, 0);
    }
    // ---- the tourist: snaps away; grabs after her hat; waves to the boatman
    const grab = hump(s, 2.9, 3.8);
    const wave = s > 5.8 && s < 8.5 ? 1 : 0;
    arm.rotation.x = -Math.max(1.4 + grab * 1.5, wave * 2.8);
    arm.rotation.z = wave * Math.sin(env.t * 10) * 0.35;
    tourist.rotation.y = -RIGHT + (s > 3 && s < 8.5 ? smooth((s - 3) / 0.8) * 1.2 : 0) + Math.sin(env.t * 0.6 + ph) * 0.08;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A man of the column, as parts: a guard, or a bandsman with his drum or horn, or the drum major. */
function columnParts(kind, withBearskin = true) {
  const parts = guardParts(0, 0, { rifle: kind === 'guard' });
  if (!withBearskin) parts.splice(5, 1);
  if (kind === 'drum') parts.push(P(G.cyl(0.024, 0.024, 0.024, 10), W.white, 0, 0.065, 0.026, { r: [RIGHT, 0, 0] }), P(G.cyl(0.025, 0.025, 0.006, 10), W.red, 0, 0.065, 0.026, { r: [RIGHT, 0, 0], noCast: true }));
  if (kind === 'horn') parts.push(P(G.cone(0.014, 0.03, 8), gold(), 0, 0.1, 0.03, { r: [-RIGHT, 0, 0] }), box(0.004, 0.004, 0.03, gold(), 0, 0.1, 0.01, FLAT));
  if (kind === 'major') parts.push(box(0.004, 0.13, 0.004, W.black, 0.026, 0.09, 0.01, FLAT), ball(0.008, gold(), 0.026, 0.16, 0.01, FLAT), box(0.046, 0.008, 0.032, gold(), 0, 0.08, 0, { r: [0, 0, 0.5], noCast: true }));
  return parts;
}

/** A corgi, nose toward +X: long, low, ginger with a white front. */
function corgiParts() {
  return [
    P(G.sph(1, 7, 5), '#e8893c', 0, 0.034, 0, { s: [0.05, 0.022, 0.024] }),
    P(G.sph(1, 6, 4), '#fff3e0', 0.022, 0.03, 0, { s: [0.026, 0.018, 0.02], noCast: true }),
    ball(0.019, '#e8893c', 0.05, 0.05, 0, null, 6, 5),
    box(0.02, 0.014, 0.016, '#fff3e0', 0.066, 0.044, 0, FLAT),
    ball(0.005, W.black, 0.077, 0.048, 0, FLAT),
    ...[-1, 1].map((s) => spike(0.008, 0.02, '#e8893c', 0.046, 0.064, s * 0.011)),
    ...[[-0.03, 0.012], [-0.03, -0.012], [0.03, 0.012], [0.03, -0.012]].map(([x, z]) => box(0.01, 0.018, 0.01, '#e8893c', x, 0.009, z)),
    ball(0.008, '#fff3e0', -0.05, 0.042, 0, FLAT),
  ];
}

/**
 * Buckingham Palace, the little scene (stand it at the face centre). The Changing of the Guard: a
 * drum major, a band of three and six guards march in single file down the Mall from the east,
 * wheel up in front of the palace and halt in a line facing the gates. The last guard's bearskin
 * slips over his eyes; he marches straight on into the rim of the Victoria Memorial's basin, and
 * stands there tottering. The middle gates open and a corgi runs out, round the end of the line,
 * and yaps at him until he pushes his bearskin up, finds his place in the line, and the corgi
 * trots home through the gates before they close. Then the band plays on.
 */
export function wmGuardScene() {
  const g = group();
  const KINDS = ['major', 'drum', 'horn', 'horn', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'];
  const LAST = KINDS.length - 1;
  const V = 0.3;
  const GAP = 0.075;
  const LINE = -0.25;
  const men = KINDS.map((kind, i) => {
    const man = ghost(fuse(`wmColumn|${kind}|${i === LAST ? 'bare' : 'full'}`, () => columnParts(kind, i !== LAST)));
    man.visible = false;
    g.add(man);
    const halt = -0.92 + i * GAP;
    const path = [[1.06, 0], [-0.18, 0], [-0.24, LINE], [halt, LINE]];
    return { man, path, length: pathLength(path), offset: i * GAP, halt };
  });
  // The last guard's bearskin, apart, so that it can slip.
  const lost = men[LAST];
  const bearskin = live(P(turned([[0, 0], [0.022, 0], [0.026, 0.02], [0.024, 0.045], [0.014, 0.06], [0, 0.063]], 7), W.night, 0, 0.112, 0));
  lost.man.add(bearskin);
  const astray = [[1.06, 0], [0.22, 0], [-0.333, 0.075]];
  const astrayLength = pathLength(astray);
  const BUMP = (astrayLength + lost.offset) / V;
  const back = [[-0.318, 0.075], [-0.245, LINE]];
  // The corgi.
  const corgi = ghost(fuse('wmCorgi', corgiParts));
  corgi.scale.setScalar(0.75);
  g.add(corgi);
  const HOME = [-0.52, -0.47];
  const OUT = [HOME, [-0.52, -0.31], [-0.17, -0.31], [-0.17, -0.05], [-0.27, 0.03]];
  const IN = [[-0.27, 0.03], [-0.17, -0.05], [-0.17, -0.31], [-0.52, -0.31], HOME];
  const tumble = burst('wmStars', ['#ffe27a', '#ffffff', '#ffe27a', '#ffffff', '#ffe27a'], 0.012);
  g.add(tumble);
  span(g, [[-1, 0.3, -0.5], [1, 0.3, 0.12]]);

  g.userData.tick = (env, ph = 0) => {
    const c = sinceOf(env) - 0.5;
    const beat = Math.abs(Math.sin(env.t * 7));
    men.forEach((m, i) => {
      const d = c * V - m.offset;
      m.man.visible = c >= 0 && d > 0;
      if (!m.man.visible) return;
      if (i !== LAST) {
        const moving = d < m.length;
        along(m.path, Math.min(d, m.length), at);
        m.man.position.set(at.x, moving ? beat * 0.008 : 0, at.z);
        m.man.rotation.set(0, moving ? at.heading : Math.PI, 0);
        // The band keeps playing once halted.
        if (!moving && i > 0 && i < 4) m.man.position.y = Math.abs(Math.sin(env.t * 4 + i)) * 0.004;
        if (!moving && i === 0) m.man.rotation.y = Math.PI + Math.sin(env.t * 2) * 0.15;
        return;
      }
      // ---- the guard who loses his way
      if (c < BUMP) {
        along(astray, d, at);
        m.man.position.set(at.x, beat * 0.008, at.z);
        m.man.rotation.set(0, at.heading, 0);
      } else if (c < BUMP + 3.6) {
        const k = c - BUMP;
        const bounce = smooth(k / 0.3) * 0.015;
        m.man.position.set(-0.333 + bounce, 0, 0.075);
        m.man.rotation.set(Math.sin(k * 6) * 0.12 * (1 - smooth((k - 2.6) / 1)), -RIGHT + Math.sin(k * 3.1) * 0.5, Math.cos(k * 5) * 0.1 * (1 - smooth((k - 2.6) / 1)));
      } else {
        const k = c - BUMP - 3.6;
        const len = pathLength(back);
        along(back, Math.min(k * V, len), at);
        const moving = k * V < len;
        m.man.position.set(at.x, moving ? beat * 0.008 : 0, at.z);
        m.man.rotation.set(0, moving ? at.heading : Math.PI, 0);
      }
      // The bearskin slips at 4.6 and is pushed back up at BUMP + 3.1.
      const slip = smooth((c - 4.6) / 0.3) * (1 - smooth((c - BUMP - 3.1) / 0.4));
      bearskin.position.set(0, 0.112 - slip * 0.016, slip * 0.006);
      bearskin.rotation.x = slip * 0.35;
    });
    burstPose(tumble, c < BUMP ? -1 : ((c - BUMP) % 1.2) / 1.2 * (c < BUMP + 3 ? 1 : 0), -0.33, 0.2, 0.075, { size: 0.05, height: 0.02 });
    // ---- the corgi: waits behind the gate, runs out at 7.4, yaps, goes home at 11.0
    const RUN = 0.4;
    let pathNow = null;
    let d = 0;
    const HOMEWARD = BUMP + 3.3;
    if (c >= 7.4 && c < HOMEWARD) {
      pathNow = OUT;
      d = (c - 7.4) * RUN;
    } else if (c >= HOMEWARD) {
      pathNow = IN;
      d = (c - HOMEWARD) * RUN;
    }
    if (!pathNow) {
      corgi.position.set(HOME[0], 0, HOME[1]);
      corgi.rotation.set(0, -RIGHT + Math.sin(env.t * 0.8 + ph) * 0.4, 0);
    } else {
      const len = pathLength(pathNow);
      if (d < len) {
        along(pathNow, d, at);
        corgi.position.set(at.x, Math.abs(Math.sin(d * 50)) * 0.012, at.z);
        corgi.rotation.set(0, at.heading - RIGHT, 0);
      } else {
        const end = pathNow[pathNow.length - 1];
        const yap = pathNow === OUT ? Math.abs(Math.sin(env.t * 11)) * 0.015 : 0;
        corgi.position.set(end[0], yap, end[1]);
        corgi.rotation.set(0, pathNow === OUT ? Math.PI * 0.85 : -RIGHT, 0);
      }
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A horse walking, nose toward +x, as flat parts at x, z (for a fused team). */
function teamHorse(coat, mane, x, z) {
  return [
    P(G.sph(1, 7, 5), coat, x, 0.08, z, { s: [0.06, 0.03, 0.026] }),
    P(G.cyl(0.014, 0.018, 0.06, 6), coat, x + 0.05, 0.11, z, { r: [0, 0, -0.75] }),
    box(0.044, 0.018, 0.018, coat, x + 0.078, 0.138, z, { r: [0, 0, -0.35] }),
    box(0.04, 0.008, 0.006, mane, x + 0.04, 0.13, z, { r: [0, 0, -0.75], noCast: true }),
    P(G.cone(0.006, 0.03, 5), '#ff5d8a', x + 0.06, 0.17, z, FLAT),
    ...[-1, 1].flatMap((s) => [box(0.012, 0.07, 0.012, coat, x - 0.04, 0.035, z + s * 0.012), box(0.012, 0.07, 0.012, coat, x + 0.04, 0.035, z + s * 0.012)]),
    P(G.cyl(0.004, 0.009, 0.05, 5), mane, x - 0.068, 0.07, z, { r: [0, 0, -0.5] }),
  ];
}

/**
 * Westminster Abbey, the little scene (stand it at the face centre). A wedding: the bells swing
 * in both west towers; bride and groom come out of the west door between their guests, who
 * throw confetti; they climb into the open carriage drawn by two white horses, which pulls away
 * round onto Lambeth Bridge and off over the river. Meanwhile a gust takes the ruff off a
 * choirboy at the door; it bowls away across the square and he runs after it, catches it, puts it
 * back on and goes back to his place.
 */
export function wmWeddingScene() {
  const g = group();
  // ---- the bells, in the open belfries of the west towers
  const bells = [-0.575, -0.425].map((x) => {
    const bell = live(group(x, 0.53, -0.045));
    bell.add(cyl(0.008, 0.016, 0.024, 8, glow('#ffcb47', '#ffab00', 0.45), 0, -0.036, 0));
    bell.add(box(0.004, 0.012, 0.004, W.black, 0, -0.006, 0, FLAT));
    g.add(bell);
    return bell;
  });
  const rings = soundRings(g, -0.5, 0.56, -0.045, 0.05);
  // ---- the guests, the choirboy, the couple
  const guests = [[-0.61, 0.06, '#7a5cc9', '#ff8fb0'], [-0.6, 0.14, '#2fb8a8', null], [-0.4, 0.06, '#ffcb47', '#2f6fd0'], [-0.62, 0.22, '#f08a3c', '#fff1d6']].map(([x, z, coat, hat], i) => {
    const who = group(x, 0, z, ...personParts(coat, { head: SKIN[i % 3], hat }));
    who.scale.setScalar(0.72);
    who.rotation.y = x < -0.5 ? RIGHT : -RIGHT;
    g.add(who);
    const arm = live(group(x, 0.065, z + 0.019));
    arm.add(box(0.006, 0.032, 0.006, coat, 0, -0.016, 0, FLAT));
    g.add(arm);
    arm.userData.side = x < -0.5 ? 1 : -1;
    return arm;
  });
  const groom = ghost(fuse('wmGroom', () => [...personParts('#2b2838', { head: SKIN[1] }), box(0.012, 0.012, 0.004, W.white, 0, 0.085, 0.022, FLAT), cyl(0.018, 0.018, 0.03, 8, '#2b2838', 0, 0.165, 0)]));
  const bride = ghost(fuse('wmBride', () => [
    P(G.cyl(0.016, 0.04, 0.1, 8), W.white, 0, 0.05, 0),
    ball(0.029, SKIN[0], 0, 0.122, 0),
    P(G.cone(0.034, 0.1, 8), '#fbf7ff', 0, 0.11, -0.006, { r: [0.15, 0, 0] }),
    ball(0.012, '#ff8fb0', 0.014, 0.07, 0.03, FLAT),
  ]));
  for (const p of [groom, bride]) {
    p.scale.setScalar(0.75);
    p.visible = false;
    g.add(p);
  }
  const confetti = [0, 1].map((i) => {
    const b = burst(`wmConfetti${i}`, ['#ff8fb0', '#ffe27a', '#ffffff', '#b594ff', '#7fd0ee', '#ff8fb0', '#ffffff', '#ffe27a'], 0.1);
    g.add(b);
    return b;
  });
  const boy = ghost(fuse('wmChoirboy', () => [
    P(G.cyl(0.02, 0.03, 0.092, 6), '#c0283a', 0, 0.046, 0),
    P(G.cyl(0.024, 0.032, 0.05, 6), W.white, 0, 0.06, 0),
    ball(0.031, SKIN[0], 0, 0.122, 0),
    P(G.dome(0.032, 7, 3), '#8a5a34', 0, 0.128, -0.002, FLAT),
  ]));
  boy.scale.setScalar(0.66);
  g.add(boy);
  const ruff = ghost(live(P(G.tor(0.022, 0.008, 4, 12), W.white, 0, 0, 0)));
  ruff.scale.setScalar(0.66);
  g.add(ruff);
  // ---- the carriage and its team
  const coach = live(group());
  coach.add(fuse('wmLandau', () => [
    P(frustum(0.1, 0.06, 0.11, 0.07, 0.04), '#22305a', 0, 0.035, 0),
    box(0.11, 0.006, 0.07, gold(), 0, 0.075, 0, FLAT),
    box(0.026, 0.04, 0.06, '#22305a', -0.05, 0.095, 0),
    ...[[-0.035, -1], [-0.035, 1], [0.035, -1], [0.035, 1]].map(([x, s]) => P(G.tor(0.024, 0.004, 4, 10), '#c0283a', x, 0.028, s * 0.04)),
    box(0.02, 0.02, 0.05, '#22305a', 0.055, 0.06, 0),
    ...personParts('#c0283a', { head: SKIN[0], hat: W.black, x: 0.058, y: 0.065 }).map((m) => {
      m.scale.setScalar(0.65);
      m.position.set(0.058, 0.065 + (m.position.y - 0.065) * 0.65, 0);
      return m;
    }),
    box(0.1, 0.004, 0.004, W.black, 0.1, 0.06, 0, FLAT),
  ]));
  const inside = fuse('wmCoupleSeated', () => [
    ...personParts('#2b2838', { head: SKIN[1], x: -0.02, z: -0.032 }),
    ...personParts(W.white, { head: SKIN[0], x: -0.02, z: 0.032 }),
  ]);
  inside.scale.setScalar(0.6);
  inside.position.y = 0.05;
  coach.add(inside);
  const team = fuse('wmTeam', () => [...teamHorse(W.white, '#e6dcc6', 0, -0.03), ...teamHorse('#f6f1e6', '#e6dcc6', 0, 0.03)]);
  team.scale.setScalar(0.8);
  g.add(ghost(coach), ghost(team));
  const DRIVE = [[-0.33, 0.3], [-0.18, 0.3], [-0.15, 0.26], [-0.15, -1.3]];
  const DLEN = pathLength(DRIVE);
  span(g, [[-0.95, 0.6, -1.0], [0.05, 0.6, 0.45]]);

  const COUPLE_OUT = [[-0.5, 0.03], [-0.5, 0.17], [-0.37, 0.265]];
  const BOY = [-0.36, 0.035];
  const RUFF_AT = [-0.29, 0.18];
  const PICK = [RUFF_AT[0], RUFF_AT[1] - 0.032];
  g.userData.tick = (env, ph = 0) => {
    const c = sinceOf(env) - 0.5;
    // ---- bells
    const ringing = c >= 0 && c < 9;
    const amp = ringing ? smooth(c / 0.8) * (1 - smooth((c - 7.5) / 1.5)) : 0;
    bells.forEach((bell, i) => {
      bell.rotation.x = amp * 0.34 * Math.sin(env.t * 4.4 + i * 1.6);
    });
    rings(ringing ? (c * 0.8) % 1 : -1, amp);
    // ---- the couple: out at 0.8, pause and wave, into the carriage by 4.0
    const walk = c - 0.8;
    const coupleLen = pathLength(COUPLE_OUT);
    const show = walk >= 0 && walk < 4.4;
    groom.visible = show;
    bride.visible = show;
    if (show) {
      let d;
      if (walk < 1.4) d = walk * 0.1;
      else if (walk < 2.4) d = 0.14;
      else d = Math.min(coupleLen, 0.14 + (walk - 2.4) * 0.11);
      along(COUPLE_OUT, d, at);
      const facing = walk >= 1.4 && walk < 2.4 ? 0 : at.heading;
      const bob = walk < 2.4 && walk >= 1.4 ? 0 : Math.abs(Math.sin(walk * 9)) * 0.004;
      const side = 0.026;
      groom.position.set(at.x - Math.cos(facing) * side, bob, at.z + Math.sin(facing) * side);
      bride.position.set(at.x + Math.cos(facing) * side, bob, at.z - Math.sin(facing) * side);
      groom.rotation.y = facing;
      bride.rotation.y = facing;
      if (d >= coupleLen) {
        groom.visible = false;
        bride.visible = false;
      }
    }
    inside.visible = c >= 4.6;
    burstPose(confetti[0], c < 0 ? -1 : (c - 1.5) / 0.9, -0.5, 0.004, 0.1, { size: 0.14, height: 0.13, stay: true });
    burstPose(confetti[1], c < 0 ? -1 : (c - 2.4) / 0.9, -0.5, 0.004, 0.2, { size: 0.16, height: 0.13, stay: true });
    guests.forEach((arm, i) => {
      const toss = hump(c, 1.3 + i * 0.15, 2.9 + i * 0.1);
      arm.rotation.z = arm.userData.side * (0.15 + toss * 2.5 + Math.sin(env.t * 8 + i) * toss * 0.25);
    });
    // ---- the carriage: waits, pulls away at 4.8
    const dc = c < 4.8 ? 0 : Math.min(DLEN, (c - 4.8) * 0.19 * smooth((c - 4.8) / 1.2 + 0.3));
    along(DRIVE, dc, at);
    coach.position.set(at.x, dc > 0 ? Math.abs(Math.sin(dc * 40)) * 0.003 : 0, at.z);
    coach.rotation.y = at.heading - RIGHT;
    along(DRIVE, dc + 0.14, at);
    team.position.set(at.x, dc > 0 ? Math.abs(Math.sin(dc * 30)) * 0.006 : 0, at.z);
    team.rotation.y = at.heading - RIGHT;
    coach.visible = coach.position.z > -1.0;
    team.visible = team.position.z > -0.98;
    // ---- the choirboy and his ruff
    const neck = (x, z) => ruff.position.set(x, boy.position.y + 0.06, z);
    let bx = BOY[0];
    let bz = BOY[1];
    let face = 0;
    let running = false;
    if (c >= 2.6 && c < 4.8) {
      const k = smooth((c - 2.6) / 2.2);
      bx = lerp(BOY[0], PICK[0], k);
      bz = lerp(BOY[1], PICK[1], k);
      face = Math.atan2(RUFF_AT[0] - BOY[0], RUFF_AT[1] - BOY[1]);
      running = true;
    } else if (c >= 4.8 && c < 5.6) {
      bx = PICK[0];
      bz = PICK[1];
      face = 0;
    } else if (c >= 5.6 && c < 7.4) {
      const k = smooth((c - 5.6) / 1.8);
      bx = lerp(PICK[0], BOY[0], k);
      bz = lerp(PICK[1], BOY[1], k);
      face = Math.atan2(BOY[0] - RUFF_AT[0], BOY[1] - RUFF_AT[1]);
      running = true;
    }
    boy.position.set(bx, running ? Math.abs(Math.sin(c * 14)) * 0.008 : 0, bz);
    boy.rotation.set(running ? 0.15 : 0, face + (running ? 0 : Math.sin(env.t * 0.7 + ph) * 0.2), 0);
    if (c < 2.0 || c >= 5.4) {
      neck(bx, bz);
      ruff.rotation.set(RIGHT, 0, 0);
    } else if (c < 3.4) {
      const k = (c - 2.0) / 1.4;
      ruff.position.set(lerp(BOY[0], -0.23, k), lerp(0.06, 0.02, k) + Math.sin(k * Math.PI) * 0.08, lerp(BOY[1], 0.1, k));
      ruff.rotation.set(RIGHT + k * 5, k * 3, 0);
    } else if (c < 4.8) {
      const k = smooth((c - 3.4) / 1.4);
      ruff.position.set(lerp(-0.23, RUFF_AT[0], k), 0.02, lerp(0.1, RUFF_AT[1], k));
      ruff.rotation.set(0, Math.atan2(RUFF_AT[0] + 0.23, RUFF_AT[1] - 0.1) + RIGHT, -k * 9);
    } else {
      // He picks it up and puts it back on.
      const k = smooth((c - 4.8) / 0.6);
      ruff.position.set(lerp(RUFF_AT[0], bx, k), lerp(0.02, 0.06, k), lerp(RUFF_AT[1], bz, k));
      ruff.rotation.set(RIGHT, 0, 0);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- more small things of the place

/**
 * A plain stone memorial in the middle of Whitehall, after the Cenotaph: a tall pylon of Portland
 * stone stepping in as it rises, an empty tomb on top, wreaths of red poppies leaned against the
 * foot, a low kerb round it. A pigeon on the tomb bobs its head. About 0.12 across, 0.36 high.
 */
export function wmCenotaph() {
  const g = group();
  const st = W.portland;
  const shade = W.portlandShade;
  g.add(blk(0.13, 0.008, 0.1, shade, 0, 0, 0));
  g.add(blk(0.11, 0.012, 0.08, st, 0, 0.008, 0));
  g.add(blk(0.07, 0.03, 0.05, st, 0, 0.02, 0));
  g.add(P(frustum(0.06, 0.04, 0.044, 0.028, 0.24), st, 0, 0.05, 0));
  g.add(blk(0.05, 0.006, 0.034, shade, 0, 0.29, 0));
  g.add(P(frustum(0.046, 0.03, 0.04, 0.024, 0.018), st, 0, 0.296, 0));
  g.add(blk(0.036, 0.012, 0.02, st, 0, 0.314, 0));
  g.add(P(G.cyl(0.01, 0.01, 0.036, 6, Math.PI), shade, 0, 0.326, 0, { r: [0, 0, RIGHT] }));
  // A carved wreath on each long face.
  for (const s of [-1, 1]) g.add(P(G.tor(0.011, 0.003, 4, 10), '#3f9a6e', 0, 0.25, s * 0.0185, { noCast: true }));
  // Poppy wreaths at the foot: red rings with a black heart and a green bow, leaned at angles.
  [[-0.028, 0.032, 0.25], [0.004, 0.034, -0.1], [0.032, 0.03, 0.3], [-0.014, -0.032, Math.PI - 0.2], [0.022, -0.03, Math.PI + 0.15]].forEach(([x, z, ry]) => {
    const w = group(x, 0.04, z);
    w.rotation.set(-0.35, ry, 0);
    w.add(P(G.tor(0.011, 0.004, 4, 10), '#e02a2a', 0, 0, 0));
    w.add(ball(0.004, W.black, 0, 0, 0, FLAT));
    w.add(box(0.008, 0.008, 0.002, '#2fa86a', 0, -0.012, 0.003, FLAT));
    g.add(w);
  });
  // The kerb posts round it.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    g.add(blk(0.008, 0.024, 0.008, W.black, Math.sin(a) * 0.085, 0, Math.cos(a) * 0.072));
  }
  const pigeon = live(group(0.01, 0.338, 0, ...pigeonParts(0, 0, 0, RIGHT)));
  g.add(pigeon);
  g.userData.tick = (env, ph = 0) => {
    const peck = Math.max(0, Math.sin(env.t * 2.3 + ph)) ** 6;
    pigeon.rotation.z = -peck * 0.5;
    pigeon.rotation.y = Math.sin(env.t * 0.4 + ph) * 0.6;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A scholar of the school in the Abbey's precinct, as parts: black gown, white bands, square cap. */
function scholarParts(head = SKIN[0], x = 0, z = 0) {
  return [
    P(G.cyl(0.018, 0.034, 0.096, 7), W.black, x, 0.048, z),
    box(0.012, 0.016, 0.004, W.white, x, 0.086, z + 0.019, FLAT),
    ball(0.028, head, x, 0.12, z, null, 7, 5),
    P(G.cyl(0.022, 0.022, 0.008, 7), W.black, x, 0.146, z, FLAT),
    box(0.05, 0.004, 0.05, W.black, x, 0.152, z, { r: [0, Math.PI / 4, 0], noCast: true }),
    box(0.003, 0.02, 0.003, '#ffcb47', x + 0.02, 0.143, z, FLAT),
  ];
}

/**
 * Dean's Yard: a green in iron railings with a gate, a plane-tree-shaded bench, a lantern of the
 * precinct's own pattern (a square lantern on a bracket), and scholars in gowns: two walk round
 * the green arguing (one waves his book), one sits on the bench reading and nods off.
 * `w` by `d` is the green; the railings stand just inside it.
 */
export function wmDeansYard({ w = 0.4, d = 0.24 } = {}) {
  const g = group();
  g.add(blk(w, 0.008, d, '#62c25e', 0, 0, 0, FLAT));
  // Mown stripes on the grass, two greens by turns.
  const n = 6;
  for (let i = 0; i < n; i += 2) g.add(blk(w * 0.92 / n, 0.002, d * 0.9, '#79d273', -w * 0.46 + (i + 0.5) * (w * 0.92 / n), 0.008, 0, FLAT));
  // The railings, with a gate gap on the south side.
  const rail = '#2b2838';
  const rx = w / 2 - 0.012;
  const rz = d / 2 - 0.012;
  const sides = [[[-rx, -rz], [rx, -rz]], [[rx, -rz], [rx, rz]], [[rx, rz], [0.03, rz]], [[-0.03, rz], [-rx, rz]], [[-rx, rz], [-rx, -rz]]];
  for (const [[x0, z0], [x1, z1]] of sides) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const k = Math.max(2, Math.round(len / 0.03));
    for (let i = 0; i <= k; i++) {
      const x = x0 + ((x1 - x0) * i) / k;
      const z = z0 + ((z1 - z0) * i) / k;
      g.add(blk(0.004, 0.034, 0.004, rail, x, 0.008, z, FLAT));
      g.add(spike(0.004, 0.008, '#ffcb47', x, 0.042, z, FLAT));
    }
    g.add(box(Math.abs(x1 - x0) + 0.004, 0.004, Math.abs(z1 - z0) + 0.004, rail, (x0 + x1) / 2, 0.036, (z0 + z1) / 2, FLAT));
    g.add(box(Math.abs(x1 - x0) + 0.004, 0.003, Math.abs(z1 - z0) + 0.004, rail, (x0 + x1) / 2, 0.016, (z0 + z1) / 2, FLAT));
  }
  for (const s of [-1, 1]) g.add(blk(0.012, 0.05, 0.012, W.portland, s * 0.036, 0.008, rz), ball(0.008, W.portland, s * 0.036, 0.064, rz, FLAT));
  // A flower border along the north railing, in clumps of three colours.
  for (let i = 0; i < 7; i++) g.add(ball(0.014, ['#ff5d8a', '#ffd24d', '#b594ff'][i % 3], -w * 0.36 + i * (w * 0.72 / 6), 0.016, -rz + 0.02, FLAT, 6, 3));
  // The bench under its tree (the tree is placed beside the green), and the reader on it.
  g.add(blk(0.07, 0.004, 0.022, '#8e5a36', w * 0.2, 0.026, rz - 0.04));
  g.add(blk(0.07, 0.024, 0.004, '#8e5a36', w * 0.2, 0.03, rz - 0.052));
  for (const s of [-1, 1]) g.add(blk(0.004, 0.026, 0.02, rail, w * 0.2 + s * 0.03, 0.008, rz - 0.04));
  const reader = fuse('wmScholarSitting', () => {
    const p = scholarParts(SKIN[1]);
    p[0] = P(G.cyl(0.018, 0.03, 0.07, 7), W.black, 0, 0.035, 0);
    return [...p.map((m) => { m.position.y -= 0.02; return m; }), box(0.026, 0.004, 0.02, '#c0283a', 0, 0.062, 0.03, FLAT)];
  });
  reader.position.set(w * 0.2, 0.024, rz - 0.04);
  g.add(reader);
  // The lantern of the precinct: a black post, a bracket, a square lantern.
  const lx = -rx - 0.0;
  g.add(cyl(0.006, 0.008, 0.16, 6, rail, lx, 0.008, rz + 0.0));
  g.add(box(0.03, 0.004, 0.004, rail, lx + 0.015, 0.16, rz, FLAT));
  g.add(P(frustum(0.018, 0.018, 0.026, 0.026, 0.03), lit(), lx + 0.03, 0.128, rz));
  g.add(P(frustum(0.028, 0.028, 0.004, 0.004, 0.012), rail, lx + 0.03, 0.158, rz));
  // The two walking scholars, round the green just outside the railings.
  const walkers = [0, 1].map((i) => {
    const s = fuse(`wmScholar|${i}`, () => scholarParts(SKIN[i ? 2 : 0]));
    g.add(ghost(s));
    return s;
  });
  const book = live(group());
  book.add(box(0.022, 0.004, 0.03, '#2f6fd0', 0, 0, 0, FLAT));
  walkers[0].add(book);
  const loop = [[-rx - 0.03, -rz - 0.03], [rx + 0.03, -rz - 0.03], [rx + 0.03, rz + 0.03], [-rx - 0.03, rz + 0.03], [-rx - 0.03, -rz - 0.03]];
  const L = pathLength(loop);
  span(g, [[-w / 2 - 0.05, 0.2, -d / 2 - 0.05], [w / 2 + 0.05, 0.2, d / 2 + 0.05]]);
  g.userData.tick = (env, ph = 0) => {
    const d0 = ((env.t * 0.035 + ph) % L + L) % L;
    walkers.forEach((s, i) => {
      along(loop, (d0 + L - i * 0.05) % L, at);
      s.position.set(at.x, Math.abs(Math.sin(env.t * 6 + i)) * 0.004, at.z);
      s.rotation.y = at.heading;
    });
    const wave = Math.max(0, Math.sin(env.t * 1.3 + ph));
    book.position.set(0.03, 0.09 + wave * 0.05, 0.01);
    book.rotation.set(wave * 0.8, 0, Math.sin(env.t * 7) * wave * 0.4);
    const nod = Math.max(0, Math.sin(env.t * 0.35 + ph)) ** 4;
    reader.rotation.x = nod * 0.35;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A souvenir cart: a little barrow on two spoked wheels under a striped awning, its shelves stacked
 * with toy red buses, guardsmen, mugs and folded flags, bunting along the front, a seller behind it
 * and a tourist choosing. A toy guardsman on the top shelf nods his bearskin; the seller holds up a
 * toy bus to the tourist and puts it back. About 0.13 long.
 */
export function wmSouvenirCart() {
  const g = group();
  const wood = '#2f6fd0';
  g.add(blk(0.11, 0.05, 0.05, wood, 0, 0.026, 0));
  g.add(blk(0.114, 0.006, 0.054, W.white, 0, 0.076, 0, FLAT));
  for (const s of [-1, 1]) {
    g.add(P(G.tor(0.022, 0.004, 4, 12), '#c0283a', s * 0.034, 0.024, 0.029));
    g.add(P(G.cyl(0.004, 0.004, 0.06, 4), '#c0283a', s * 0.034, 0.024, 0, { r: [RIGHT, 0, 0], noCast: true }));
    g.add(blk(0.004, 0.14, 0.004, '#c0283a', s * 0.052, 0.076, -0.022, FLAT));
    g.add(blk(0.004, 0.14, 0.004, '#c0283a', s * 0.052, 0.076, 0.022, FLAT));
  }
  g.add(box(0.06, 0.004, 0.004, '#8e5a36', -0.09, 0.05, 0, FLAT));
  // The striped awning.
  for (let i = 0; i < 8; i++) g.add(box(0.125 / 8, 0.004, 0.07, i % 2 ? W.white : '#d9262c', -0.0625 + (i + 0.5) * (0.125 / 8), 0.222, 0.004, { r: [0.2, 0, 0] }));
  for (let i = 0; i < 8; i++) g.add(P(G.cone(0.0078, 0.014, 3), i % 2 ? W.white : '#d9262c', -0.0625 + (i + 0.5) * (0.125 / 8), 0.211, 0.04, { r: [Math.PI, 0, 0], noCast: true }));
  // The wares: toy buses, guardsmen, mugs, flags.
  for (let i = 0; i < 4; i++) g.add(box(0.016, 0.014, 0.008, W.red, -0.038 + i * 0.025, 0.086, 0.012, FLAT));
  for (let i = 0; i < 4; i++) g.add(box(0.012, 0.004, 0.009, '#ffe9a8', -0.038 + i * 0.025, 0.09, 0.012, FLAT));
  for (let i = 0; i < 5; i++) g.add(cyl(0.005, 0.005, 0.01, 6, ['#ffffff', '#2f6fd0', '#ffcb47', '#ffffff', '#ff8fb0'][i], -0.04 + i * 0.02, 0.079, -0.012, FLAT));
  g.add(blk(0.1, 0.004, 0.02, wood, 0, 0.12, -0.016, FLAT));
  for (let i = 0; i < 3; i++) g.add(...guardParts(-0.03 + i * 0.03, -0.016, { y: 0.124, rifle: false }).map((m) => { m.scale.setScalar(0.35); m.position.x = -0.03 + i * 0.03 + (m.position.x - (-0.03 + i * 0.03)) * 0.35; m.position.y = 0.124 + (m.position.y - 0.124) * 0.35; m.position.z = -0.016 + (m.position.z + 0.016) * 0.35; return m; }));
  const nodder = live(group(0.04, 0.124, -0.016));
  nodder.add(...guardParts(0, 0, { rifle: false }).map((m) => { m.scale.setScalar(0.35); m.position.multiplyScalar(0.35); return m; }));
  g.add(nodder);
  // Bunting along the front of the awning.
  for (let i = 0; i < 7; i++) g.add(P(G.cone(0.006, 0.012, 3), ['#d9262c', '#ffffff', '#1f3f9a'][i % 3], -0.05 + i * (0.1 / 6), 0.196, 0.046, { r: [Math.PI, 0, 0], noCast: true }));
  // The seller behind, the tourist in front.
  const seller = group(0, 0, -0.05, ...personParts('#2fa86a', { head: SKIN[2], hat: '#ffcb47' }));
  seller.scale.setScalar(0.8);
  g.add(seller);
  const arm = live(group(0.02, 0.075, -0.04));
  arm.add(box(0.007, 0.036, 0.007, '#2fa86a', 0, -0.018, 0, FLAT));
  const toy = box(0.016, 0.014, 0.008, W.red, 0, -0.038, 0, FLAT);
  arm.add(toy);
  g.add(arm);
  const tourist = group(0.03, 0, 0.075, ...personParts('#ff8fb0', { head: SKIN[0] }), box(0.022, 0.03, 0.012, '#7a5cc9', 0, 0.07, -0.026, FLAT));
  tourist.scale.setScalar(0.8);
  tourist.rotation.y = Math.PI + 0.3;
  g.add(tourist);
  g.userData.tick = (env, ph = 0) => {
    nodder.rotation.x = Math.sin(env.t * 5 + ph) * 0.25;
    const show = Math.max(0, Math.sin(env.t * 0.7 + ph));
    arm.rotation.x = -(0.3 + show * 1.9);
    toy.visible = show > 0.2;
  };
  g.userData.tick(STILL, 0);
  return g;
}
