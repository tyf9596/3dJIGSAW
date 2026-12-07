// London: South of the River, faces T (Kew Gardens), L (Hampton Court) and R (Crystal Palace).
// Props are built the way docs/modelling.md says; see docs/london.md for what belongs here and
// docs/london-workers.md ("sl") for the brief.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z. A pond's water lies 0.08 below the ground (its surface at y = -0.076 for a prop on the bank).
// The little scenes (sl…Scene) are placed at their face's centre with reach 1 and are written in
// the face's own coordinates: where the face's props stand is in the constants below, which
// tools/city/london_faces/sl.py uses too.
import * as THREE from 'three';
import { G, P, group, geo, glow, mat, turned, bar, ridgeRoof, polySlab, frustum, roundedRect, slab } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, lerp, along, pathLength,
  burst, burstPose, WATER_DROPS, STILL, dice,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A flat facade detail facing +z (a window, a frame, a panel): two triangles where a thin box is twelve. */
const pane = (w, h, c, x = 0, y = 0, z = 0, o = {}) => P(geo(`slPane|${mm(w)}|${mm(h)}`, () => new THREE.PlaneGeometry(mm(w), mm(h))), c, x, y, z, { noCast: true, ...o });
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
/** A cone standing on y. */
const cone = (r, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), seg), c, x, y + h / 2, z, o);
const POND = -0.076;

/** South London's colours. */
const S = {
  // Kew
  glass: '#c4ece2', glassDeep: '#9fd8cc', iron: '#fbfbf4', ironShade: '#dfe6e0', portland: '#f2ead6', portlandShade: '#d9ccb0',
  pagodaRed: '#e2463a', pagodaRedDark: '#a8231f', roofTeal: '#2f7f78', roofTealDark: '#22615c', jade: '#4fb39a',
  brick: '#b9603f', brickDark: '#8f4630', rust: '#b8693a', rustDark: '#8d4b26', deck: '#c89a62',
  pad: '#4cc27c', padDark: '#2f9d5e', padRim: '#c2405a', lily: '#fff4f0', lilyPink: '#ff9cc0', lilyHeart: '#ffd24d',
  // Hampton Court
  tudor: '#c9533b', tudorShade: '#a8412e', tudorDark: '#7f3022', diaper: '#6a2c2a', dressing: '#efe1c0', dressingShade: '#d6c39a',
  lead: '#7d8aa0', leadDark: '#5c6880', clockBlue: '#2a4a9a', wren: '#d77052', wrenStone: '#f4ead2',
  hedge: '#2f8f4a', hedgeDark: '#22713a', hedgeTop: '#3fa65a', yew: '#1f6b45', gravel: '#efe0bf',
  vine: '#5a9a3a', grape: '#5b2a6b', grapeLight: '#7b3f8f',
  // Crystal Palace
  dino: '#7ea86a', dinoDark: '#5d8a4f', dinoBelly: '#c9d79a', iguana: '#8fae7a', saurDark: '#4f6d5a', sphinx: '#e8dcc0', sphinxShade: '#cbbd98',
  mast: '#a8b0bf', mastDark: '#7c8496', rock: '#c9b48e', rockDark: '#a4906d', strata: '#d8a970',
  // people and things
  white: '#fffaf0', black: '#26252e', navy: '#22305a', red: '#d9262c', gold: '#ffc93c', green: '#2f7d4a',
  wood: '#b8784a', woodDark: '#8a5432', water: '#7fd0ee', leaf: '#3fb85a', leafDark: '#2a9a4c', leafLight: '#7ed65a',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const glassMat = () => glow(S.glass, '#c8fff0', 0.22);
const glassDeepMat = () => glow(S.glassDeep, '#9fe8d8', 0.18);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each). */
function beam(a, b, t, color, o = FLAT) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(mm(t), mm(length), mm(t)), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

function rng(seed) {
  let a = (Math.imul((seed | 0) + 131, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

// ================================================================ glasshouse parts

/** The half profile of a glass vault: [reach, y] from the eaves (reach R, y 0) over to the ridge (0, H). */
function vaultProfile(R, H, n = 7, p = 2.5) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * RIGHT;
    out.push([mm(R * Math.cos(a) ** (2 / p)), mm(H * Math.sin(a) ** (2 / p))]);
  }
  return out;
}

/** A barrel of that profile along X, `length` long, centred on the origin. */
function barrel(R, H, length, n = 7) {
  return geo(`slBarrel|${R}|${H}|${length}|${n}`, () => {
    const half = vaultProfile(R, H, n);
    const s = new THREE.Shape();
    s.moveTo(-R, 0);
    for (let i = 0; i < half.length; i++) s.lineTo(-half[i][0], half[i][1]);
    for (let i = half.length - 2; i >= 0; i--) s.lineTo(half[i][0], half[i][1]);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, curveSegments: 2 });
    g.translate(0, 0, -length / 2);
    g.rotateY(RIGHT);
    return g;
  });
}

/**
 * A glass vault with apsed ends: a barrel `length` long along X (the straight part) and half a dome
 * at either end, white iron ribs over the glass every `pitch`, and two purlins. Returns a group.
 */
function glassVault(R, H, length, { pitch = 0.035, glass = glassMat(), rib = S.iron, ribsFrom = 0, apseRibs = 5, ends = [1, 1] } = {}) {
  const g = group();
  const prof = vaultProfile(R, H);
  g.add(P(barrel(R, H, length), glass, 0, 0, 0));
  ends.forEach((on, k) => {
    if (!on) return;
    const side = k ? 1 : -1;
    g.add(P(turned(prof, 8, Math.PI, side > 0 ? 0 : Math.PI), glass, side * length / 2, 0, 0));
  });
  const out = 0.0025;
  const ribAt = (pts) => g.add(P(bar(pts, 0.0026, { sides: 3, seg: pts.length - 1 }), rib, 0, 0, 0, FLAT));
  // Ribs across the barrel.
  const n = Math.max(1, Math.round(length / pitch));
  for (let i = 0; i <= n; i++) {
    const x = mm(-length / 2 + (i / n) * length);
    if (Math.abs(x) < ribsFrom) continue;
    const pts = [];
    for (const [r, y] of prof) pts.push([x, mm(y + out * (y / H)), mm(-(r + out * (r / R)))]);
    for (let j = prof.length - 2; j >= 0; j--) pts.push([x, mm(prof[j][1] + out * (prof[j][1] / H)), mm(prof[j][0] + out * (prof[j][0] / R))]);
    ribAt(pts);
  }
  // Ribs round the apses, meeting at the crown of each end.
  ends.forEach((on, k) => {
    if (!on) return;
    const side = k ? 1 : -1;
    for (let j = 1; j < apseRibs + 1; j++) {
      const a = (j / (apseRibs + 1)) * Math.PI;
      const pts = prof.map(([r, y]) => [mm(side * length / 2 + side * Math.sin(a) * (r + out)), mm(y + out), mm(Math.cos(a) * (r + out))]);
      ribAt(pts);
    }
  });
  // Two purlins along the barrel, low and high.
  for (const j of [2, 5]) {
    const [r, y] = prof[j];
    for (const sz of [-1, 1]) g.add(box(length, 0.004, 0.004, rib, 0, mm(y + out), mm(sz * (r + out)), FLAT));
  }
  return g;
}

// ================================================================ T: Kew Gardens

/**
 * The Palm House: a long glasshouse of curved glass and white iron, like an upturned hull. Two
 * low wings with apsed ends either side of a tall centre, whose second storey stands on a
 * gallery and carries a vault of its own; glass porches front and back, a Portland stone plinth
 * with steps, a few vent panes propped open, and a man on a ladder washing the glass. Along X,
 * about 1.0 x 0.4, 0.42 tall.
 */
export function slPalmHouse() {
  const g = group();
  const PL = 0.035; // the plinth
  // The plinth: a low stone wall following the plan, a step round it.
  const planWing = roundedRect(0.98, 0.29, 0.14);
  const planCentre = roundedRect(0.54, 0.4, 0.19);
  g.add(P(geo('slPalmPlinthW', () => slab(planWing, 0, PL)), S.portland));
  g.add(P(geo('slPalmPlinthC', () => slab(planCentre, 0, PL)), S.portland));
  g.add(P(geo('slPalmStepW', () => slab(roundedRect(1.01, 0.32, 0.155), 0, 0.012)), S.portlandShade));
  g.add(P(geo('slPalmStepC', () => slab(roundedRect(0.57, 0.43, 0.205), 0, 0.012)), S.portlandShade));
  // The wings: one long low vault right through.
  const wings = glassVault(0.135, 0.16, 0.71, { ribsFrom: 0.24 });
  wings.position.y = PL;
  g.add(wings);
  // The centre: a taller, wider vault, apsed, with a clerestory and a second vault on top.
  const low = glassVault(0.19, 0.17, 0.16, { pitch: 0.04, apseRibs: 5 });
  low.position.y = PL;
  g.add(low);
  // The gallery round the foot of the clerestory, with its railing.
  const GY = PL + 0.135;
  g.add(P(geo('slPalmGallery', () => slab(roundedRect(0.4, 0.27, 0.13), 0, 0.008)), S.iron, 0, GY, 0));
  for (const sz of [-1, 1]) {
    for (let i = 0; i <= 12; i++) g.add(box(0.003, 0.02, 0.003, S.iron, mm(-0.14 + i * (0.28 / 12)), GY + 0.018, sz * 0.133, FLAT));
    g.add(box(0.29, 0.003, 0.004, S.iron, 0, GY + 0.028, sz * 0.133, FLAT));
  }
  // The clerestory: upright glass, mullions, then the upper vault.
  const CL = 0.075;
  g.add(P(geo('slPalmClere', () => slab(roundedRect(0.36, 0.22, 0.11), 0, CL)), glassDeepMat(), 0, GY + 0.008, 0));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    // mullions round the rounded-rectangle plan: straight sides and apsed ends
    const x = Math.cos(a);
    const z = Math.sin(a);
    const px = mm(Math.sign(x) * Math.min(0.07, Math.abs(x) * 0.2) + x * 0.11);
    const pz = mm(z * 0.112);
    g.add(box(0.004, CL, 0.004, S.iron, px, GY + 0.008 + CL / 2, pz, FLAT));
  }
  g.add(P(geo('slPalmClereCap', () => slab(roundedRect(0.37, 0.23, 0.115), 0, 0.006)), S.iron, 0, GY + 0.008 + CL, 0));
  const up = glassVault(0.11, 0.15, 0.14, { pitch: 0.035, apseRibs: 4 });
  up.position.y = GY + 0.014 + CL;
  g.add(up);
  // The crown: a ridge vent along the top with a finial at each end.
  const TOP = GY + 0.014 + CL + 0.15;
  g.add(blk(0.16, 0.012, 0.024, S.ironShade, 0, TOP - 0.004, 0));
  g.add(P(ridgeRoof(0.03, 0.18, 0.014), S.iron, 0, TOP + 0.008, 0, { r: [0, RIGHT, 0] }));
  for (const sx of [-1, 1]) {
    g.add(cyl(0.003, 0.004, 0.03, 5, S.iron, sx * 0.085, TOP, 0, FLAT));
    g.add(ball(0.007, gold(), sx * 0.085, TOP + 0.034, 0, FLAT));
  }
  // The porches, front and back: little glass houses of their own with a curved roof.
  for (const sz of [-1, 1]) {
    const p = group(0, 0, sz * 0.2);
    p.rotation.y = sz > 0 ? 0 : Math.PI;
    p.add(blk(0.08, PL, 0.07, S.portland, 0, 0, 0.015));
    p.add(blk(0.07, 0.075, 0.05, glassDeepMat(), 0, PL, 0.02));
    p.add(P(barrel(0.04, 0.03, 0.06), glassMat(), 0, PL + 0.075, 0.02, { r: [0, RIGHT, 0] }));
    for (const x of [-0.035, 0, 0.035]) p.add(box(0.005, 0.075, 0.005, S.iron, x, PL + 0.0375, 0.046, FLAT));
    p.add(box(0.075, 0.005, 0.006, S.iron, 0, PL + 0.075, 0.046, FLAT));
    p.add(P(bar([[-0.04, PL + 0.075, 0.048], [-0.028, PL + 0.095, 0.048], [0, PL + 0.105, 0.048], [0.028, PL + 0.095, 0.048], [0.04, PL + 0.075, 0.048]], 0.003, { sides: 3 }), S.iron, 0, 0, 0, FLAT));
    p.add(box(0.03, 0.05, 0.004, '#3c5a52', 0, PL + 0.025, 0.046, FLAT));
    for (let k = 0; k < 3; k++) p.add(blk(0.07 - k * 0.012, 0.009, 0.012, S.portlandShade, 0, k * 0.009 - 0.0, 0.058 - k * 0.006 + 0.012, FLAT));
    g.add(p);
  }
  // Vent panes propped open along the wing roofs: dark slots with the pane tilted up.
  for (const [x, sz] of [[-0.32, 1], [-0.27, 1], [0.3, 1], [0.35, -1], [-0.3, -1]]) {
    g.add(box(0.03, 0.004, 0.018, '#2f5a52', x, PL + 0.148, sz * 0.05, { r: [sz * 0.5, 0, 0], noCast: true }));
    g.add(box(0.03, 0.003, 0.02, S.glassDeep, x, PL + 0.162, sz * 0.058, { r: [sz * 1.1, 0, 0], noCast: true }));
  }
  // The window cleaner: a ladder against the front of the east wing, a man near its top with
  // his squeegee on the glass, his bucket at the foot.
  const lx = 0.27;
  for (const dx of [-0.018, 0.018]) g.add(beam([lx + dx, 0.0, 0.205], [lx + dx, 0.168, 0.118], 0.004, S.wood, {}));
  for (let i = 1; i < 8; i++) {
    const k = i / 8;
    g.add(box(0.04, 0.003, 0.003, S.wood, lx, mm(0.168 * k), mm(0.205 - 0.087 * k), FLAT));
  }
  const cleaner = group(lx, 0.07, 0.19);
  cleaner.add(...personParts('#2f6fd0', { head: SKIN[1], hat: '#ffcb47' }));
  cleaner.rotation.x = -0.45;
  g.add(cleaner);
  g.add(beam([lx + 0.02, 0.16, 0.17], [lx + 0.05, 0.2, 0.135], 0.004, S.woodDark, {}));
  g.add(box(0.034, 0.008, 0.008, '#ffcb47', lx + 0.052, 0.203, 0.132, { r: [0.8, 0, 0], noCast: true }));
  g.add(cyl(0.012, 0.009, 0.018, 7, '#e4483c', lx + 0.05, 0, 0.215));
  g.add(P(G.tor(0.01, 0.0015, 3, 8, Math.PI), S.black, lx + 0.05, 0.018, 0.215, FLAT));
  // A palm that has outgrown the house: its crown pushes up through the open roof vent.
  const PT = TOP + 0.012;
  g.add(box(0.05, 0.004, 0.03, S.glassDeep, -0.02, PT + 0.03, -0.026, { r: [-1.0, 0, 0], noCast: true }));
  g.add(cyl(0.009, 0.012, 0.09, 6, '#9a6a44', 0.02, PT - 0.02, 0));
  for (let i = 0; i < 4; i++) g.add(cyl(0.0125, 0.0125, 0.004, 6, '#7a4f32', 0.02, PT + 0.005 + i * 0.018, 0, FLAT));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    const len = i % 2 ? 0.07 : 0.085;
    const f = group(0.02, PT + 0.07, 0);
    f.rotation.set(0, a, 0);
    f.add(box(0.026, 0.004, len * 0.55, i % 2 ? S.leaf : S.leafDark, 0, 0.008, len * 0.27, { r: [-0.35, 0, 0] }));
    f.add(box(0.022, 0.004, len * 0.5, i % 2 ? S.leaf : S.leafDark, 0, -0.006, len * 0.72, { r: [0.45, 0, 0] }));
    g.add(f);
  }
  for (const [x, z] of [[0.012, 0.006], [0.026, -0.005], [0.018, -0.01]]) g.add(ball(0.006, '#e0a63a', x, PT + 0.058, z, FLAT));
  return g;
}

/**
 * The Great Pagoda: ten storeys of an octagon, each a little narrower, red walls with arched
 * openings, a balcony rail, teal roofs that flare up at the corners, a gilded dragon at every
 * corner and a gold spire of rings on top. About 0.26 across, 1.05 tall.
 */
export function slPagoda() {
  const g = group();
  // The plinth: two steps of stone.
  g.add(cyl(0.15, 0.155, 0.02, 8, S.portlandShade, 0, 0, 0, { r: [0, Math.PI / 8, 0] }));
  g.add(cyl(0.135, 0.14, 0.016, 8, S.portland, 0, 0.02, 0, { r: [0, Math.PI / 8, 0] }));
  let y = 0.036;
  const N = 10;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const r = mm(0.105 - k * 0.05);
    const h = mm(0.082 - k * 0.022);
    const rot = { r: [0, Math.PI / 8, 0] };
    // The storey: the wall, a lighter band, openings on the eight faces.
    g.add(cyl(r * 0.96, r, h, 8, i % 2 ? S.pagodaRed : S.pagodaRedDark, 0, y, 0, rot));
    g.add(cyl(r * 0.99, r * 0.99, 0.006, 8, S.portland, 0, y + h - 0.012, 0, rot));
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * TAU;
      const d = r * 0.93;
      const win = i === 0 ? [0.03, 0.05] : [mm(0.024 - k * 0.008), mm(h * 0.48)];
      g.add(box(win[0], win[1], 0.006, j % 2 && i > 0 ? S.portland : '#3a2228', mm(Math.sin(a) * d), mm(y + 0.008 + win[1] / 2), mm(Math.cos(a) * d), { r: [0, a, 0], noCast: true }));
      if (i === 0) g.add(ball(win[0] / 2, '#3a2228', mm(Math.sin(a) * d), mm(y + 0.008 + win[1]), mm(Math.cos(a) * d), { s: [1, 0.8, 0.25], r: [0, a, 0], noCast: true }, 6, 3));
    }
    y += h;
    // The roof: flared and turned up at the eaves, eight-sided, teal with a darker underside.
    const R = mm(r + 0.042 - k * 0.012);
    const roofH = mm(0.04 - k * 0.008);
    g.add(P(turned([[r * 0.95, 0], [R * 0.98, -0.003], [R * 1.05, 0.013], [R * 0.86, roofH * 0.42], [r * 0.85, roofH * 0.82], [r * 0.75, roofH]].map(([a, b]) => [mm(a), mm(b)]), 8), i % 2 ? S.roofTeal : S.roofTealDark, 0, y, 0, rot));
    // Gold hips from the ridge down to each up-turned corner.
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * TAU + Math.PI / 8;
      const c = Math.cos(Math.PI / 8);
      g.add(beam([mm(Math.sin(a) * r * 0.78 / c), mm(y + roofH), mm(Math.cos(a) * r * 0.78 / c)], [mm(Math.sin(a) * R * 1.05), mm(y + 0.014), mm(Math.cos(a) * R * 1.05)], 0.004, S.gold));
    }
    // The balcony rail round the next storey's foot.
    if (i < N - 1) g.add(P(G.tor(mm(r * 0.86), 0.0025, 3, 8), S.portland, 0, y + roofH + 0.008, 0, { r: [RIGHT, 0, Math.PI / 8], noCast: true }));
    // The dragons: one at every corner, gold, rearing out with an open jaw and a curled tail.
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * TAU + Math.PI / 8;
      const d = R * 1.04;
      const dr = group(mm(Math.sin(a) * d), y + 0.006, mm(Math.cos(a) * d));
      dr.rotation.y = a;
      const sc = 1 - k * 0.35;
      dr.add(box(0.008 * sc, 0.008 * sc, 0.024 * sc, gold(), 0, 0.006 * sc, -0.004 * sc, { r: [-0.6, 0, 0], noCast: true }));
      dr.add(box(0.009 * sc, 0.008 * sc, 0.012 * sc, gold(), 0, 0.016 * sc, 0.008 * sc, { r: [0.4, 0, 0], noCast: true }));
      g.add(dr);
    }
    y += roofH;
  }
  // The spire: a stack of gold rings on a rod, a ball and a flame.
  g.add(cyl(0.004, 0.006, 0.12, 6, gold(), 0, y, 0));
  for (let i = 0; i < 5; i++) g.add(P(G.tor(mm(0.016 - i * 0.002), 0.003, 3, 8), gold(), 0, y + 0.02 + i * 0.016, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(ball(0.012, gold(), 0, y + 0.115, 0, FLAT));
  g.add(cone(0.006, 0.026, 6, gold(), 0, y + 0.122, 0, FLAT));
  return g;
}

// ================================================================ L: Hampton Court

/** A Tudor window on a wall frame (+z out): a stone surround, dark glass, a mullion and a transom. */
function tudorWindow(f, x, y, w, h, { stone = S.dressing } = {}) {
  f.add(pane(w + 0.008, h + 0.008, stone, x, y + h / 2, mm(0.001 + 0.002), FLAT));
  f.add(pane(w, h, '#2c3550', x, y + h / 2, mm(0.003 + 0.002), FLAT));
  f.add(pane(0.003, h, stone, x, y + h / 2, mm(0.005 + 0.002), FLAT));
}

/** Battlements along X on a frame: a parapet `length` long at height y, merlons every `pitch`. */
function battlements(f, length, y, { pitch = 0.044, color = S.tudor, cap = S.dressing, z = 0, merlons = true } = {}) {
  f.add(box(length, 0.016, 0.012, color, 0, y + 0.008, z));
  f.add(box(length + 0.004, 0.004, 0.016, cap, 0, y + 0.016, z, FLAT));
  if (!merlons) return;
  const n = Math.max(2, Math.round(length / pitch));
  for (let i = 0; i < n; i++) f.add(box(0.012, 0.012, 0.012, color, mm(-length / 2 + (i + 0.5) * (length / n)), y + 0.024, z));
}

/**
 * One Tudor chimney shaft, about 0.075 tall: `kind` 0 twisted, 1 zigzag rings, 2 fluted, 3 a star,
 * 4 honeycomb studs, 5 spiral bands; `seed` tunes its height and twist so that no two are alike.
 */
function chimneyShaft(kind, seed) {
  const Q = rng(seed * 7 + kind);
  const out = [];
  const h = mm(0.06 + Q() * 0.03);
  const dir = Q() < 0.5 ? -1 : 1;
  const r = 0.0085;
  out.push(cyl(r * 1.25, r * 1.25, 0.01, 4, S.tudorShade, 0, 0, 0, { r: [0, Math.PI / 4, 0] }));
  if (kind === 0 || kind === 5) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const c = kind === 5 && i % 2 ? S.tudorDark : S.tudor;
      out.push(P(G.cyl(r, r, mm(h / n + 0.001), kind === 0 ? 4 : 5), c, 0, mm(0.01 + (i + 0.5) * (h / n)), 0, { r: [0, dir * i * 0.32, 0] }));
    }
  } else if (kind === 1) {
    out.push(cyl(r * 0.85, r * 0.85, h, 6, S.tudor, 0, 0.01, 0));
    for (let i = 0; i < 4; i++) out.push(P(G.cyl(mm(r * 1.15), mm(r * 1.15), 0.006, 4), i % 2 ? S.tudorDark : S.tudor, 0, mm(0.02 + i * (h / 4.4)), 0, { r: [0, i % 2 ? Math.PI / 4 : 0, 0], noCast: true }));
  } else if (kind === 2) {
    out.push(cyl(r * 1.0, r * 1.1, h, 5, S.tudor, 0, 0.01, 0));
    out.push(P(G.cyl(mm(r * 1.0), mm(r * 1.1), mm(h * 0.98), 5), S.tudorDark, 0, mm(0.011 + h * 0.49), 0, { r: [0, Math.PI / 5, 0], noCast: true }));
  } else if (kind === 3) {
    out.push(cyl(r * 0.9, r * 0.9, h, 4, S.tudor, 0, 0.01, 0));
    out.push(P(G.cyl(mm(r * 0.9), mm(r * 0.9), mm(h), 4), S.tudorShade, 0, mm(0.01 + h / 2), 0, { r: [0, Math.PI / 4, 0] }));
  } else {
    out.push(cyl(r * 0.95, r * 0.95, h, 6, S.tudor, 0, 0.01, 0));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 1; j++) {
      const a = i * 2.1;
      out.push(box(0.004, 0.004, 0.004, S.tudorDark, mm(Math.sin(a) * r * 0.95), mm(0.022 + i * (h / 3.4)), mm(Math.cos(a) * r * 0.95), FLAT));
    }
  }
  // The cap: a spreading crown of moulded brick.
  out.push(cyl(r * 1.5, r * 1.05, 0.01, 5, S.tudorShade, 0, mm(0.01 + h), 0));
  return out;
}

/** A stack of `n` chimneys on a brick base, along X; seed makes each shaft its own. */
function chimneyStack(n, seed) {
  const g = group();
  const w = n * 0.022 + 0.008;
  g.add(blk(w, 0.03, 0.026, S.tudor, 0, 0, 0));
  g.add(blk(w + 0.006, 0.005, 0.032, S.dressing, 0, 0.03, 0, FLAT));
  for (let i = 0; i < n; i++) {
    const s = group(mm((i - (n - 1) / 2) * 0.022), 0.035, 0);
    s.add(...chimneyShaft((seed + i * 2) % 6, seed * 3 + i));
    g.add(s);
  }
  return g;
}

/** The astronomical clock's face, in a frame's XY plane, centre at (x, y), radius r. */
function astroClock(f, x, y, r) {
  f.add(cyl(r + 0.008, r + 0.008, 0.006, 16, S.dressing, x, y - 0.003, 0.0, { r: [RIGHT, 0, 0] }));
  f.add(cyl(r, r, 0.006, 16, S.clockBlue, x, y - 0.003, 0.002, { r: [RIGHT, 0, 0] }));
  f.add(P(G.tor(mm(r * 0.92), 0.002, 3, 16), gold(), x, y, 0.006, FLAT));
  f.add(P(G.tor(mm(r * 0.6), 0.002, 3, 14), '#d84a3a', x, y, 0.006, FLAT));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    f.add(box(0.004, 0.004, 0.003, gold(), mm(x + Math.sin(a) * r * 0.78), mm(y + Math.cos(a) * r * 0.78), 0.007, FLAT));
  }
  f.add(cyl(r * 0.36, r * 0.36, 0.004, 10, '#f0e8d8', x, y - 0.002, 0.006, { r: [RIGHT, 0, 0] }));
  f.add(ball(r * 0.2, '#4a8ad8', x, y, 0.009, FLAT));
  f.add(beam([x, y, 0.011], [x + r * 0.62, y + r * 0.55, 0.011], 0.003, S.gold));
  f.add(ball(r * 0.14, gold(), x + r * 0.62, y + r * 0.55, 0.012, FLAT));
  f.add(beam([x, y, 0.012], [x - r * 0.3, y - r * 0.75, 0.012], 0.002, S.white));
  f.add(ball(r * 0.1, '#f0f0f0', x - r * 0.3, y - r * 0.75, 0.013, FLAT));
}

/** An octagonal turret with a battlemented top and a lead ogee cap with a gilded vane. */
function turret(g, x, z, h, r, { cap = true, color = S.tudor } = {}) {
  const oct = { r: [0, Math.PI / 8, 0] };
  g.add(cyl(r, r * 1.08, h, 8, color, x, 0, z, oct));
  g.add(cyl(r * 1.2, r * 1.2, 0.014, 8, color, x, h, z, oct));
  for (let j = 0; j < 8; j += 2) {
    const a = (j / 8) * TAU + Math.PI / 8;
    g.add(box(0.01, 0.01, 0.01, color, mm(x + Math.sin(a) * r * 1.1), h + 0.019, mm(z + Math.cos(a) * r * 1.1), { r: [0, a, 0] }));
  }
  if (cap) {
    g.add(P(turned([[r * 0.95, 0], [r * 1.0, 0.012], [r * 0.55, 0.035], [r * 0.15, 0.056], [0, 0.064]].map(([a, b]) => [mm(a), mm(b)]), 8), S.lead, x, h + 0.014, z));
    g.add(cyl(0.0015, 0.0015, 0.03, 3, S.black, x, h + 0.074, z, FLAT));
    g.add(box(0.016, 0.01, 0.002, gold(), x + 0.008, h + 0.096, z, FLAT));
  }
}

/** Hampton Court's sizes, shared with its scene: the court, the ranges, the gatehouse, the bridge. */
const HC = { QW: 0.8, QD: 0.46, RD: 0.085, H: 0.15, gw: 0.2, gd: 0.12, GH: 0.27, BL: 0.18 };

/**
 * Hampton Court's Tudor palace: the Base Court of red brick round a gravelled court, the Great
 * Gatehouse in its south range with four octagonal turrets, an oriel and the royal arms, the moat
 * bridge before it lined with the King's Beasts holding shields; Anne Boleyn's Gateway across the
 * court with the astronomical clock and a bell turret; the Great Hall's steep roof and louvre
 * behind; and on every roof clusters of brick chimneys, no two alike. Front (the gatehouse) to +z.
 * About 0.84 x 0.8 with the bridge, 0.45 tall.
 */
export function slTudorPalace() {
  const g = group();
  const { QW, QD, RD, H, gw, gd, GH, BL } = HC;
  // The court: gravel with a cross of paving.
  g.add(box(QW - RD * 2, 0.004, QD - RD * 2, S.gravel, 0, 0.002, 0, FLAT));
  g.add(box(0.06, 0.005, QD - RD * 2, S.dressing, 0, 0.0025, 0, FLAT));
  g.add(box(QW - RD * 2, 0.005, 0.05, S.dressingShade, 0, 0.0025, 0, FLAT));

  // A range of the court: a brick block along X, windows both sides, battlements, a lead roof.
  const range = (cx, cz, length, k, { windows = 6, gapAt = null, rows = [2, 1] } = {}) => {
    const r = group(cx, 0, cz);
    r.rotation.y = k * RIGHT;
    r.add(blk(length, H, RD, S.tudor, 0, 0, 0));
    r.add(blk(length + 0.006, 0.012, RD + 0.006, S.tudorShade, 0, 0, 0));
    r.add(box(length + 0.004, 0.005, RD + 0.004, S.dressing, 0, H * 0.52, 0, FLAT));
    r.add(P(ridgeRoof(mm(RD - 0.012), mm(length - 0.006), 0.05), S.lead, 0, H, 0, { r: [0, RIGHT, 0] }));
    [1, -1].forEach((side, j) => {
      const f = group(0, 0, side * RD / 2);
      f.rotation.y = side > 0 ? 0 : Math.PI;
      for (let i = 0; i < windows; i++) {
        const x = mm(-length / 2 + (i + 0.5) * (length / windows));
        if (gapAt !== null && Math.abs(x - gapAt) < 0.11) continue;
        if (rows[j] > 1) tudorWindow(f, x, 0.025, 0.026, 0.038);
        if (rows[j] > 0) tudorWindow(f, x, 0.095, 0.026, 0.032);
      }
      battlements(f, length, H - 0.004, { z: -0.004, merlons: rows[j] > 1 });
      r.add(f);
    });
    g.add(r);
    return r;
  };
  range(0, QD / 2 - RD / 2, QW, 0, { windows: 7, gapAt: 0, rows: [2, 1] });
  range(-(QW / 2 - RD / 2), 0, QD - RD * 2, 1, { windows: 3, rows: [1, 2] });
  range(QW / 2 - RD / 2, 0, QD - RD * 2, 1, { windows: 3, rows: [2, 1] });
  range(0, -(QD / 2 - RD / 2), QW, 0, { windows: 7, gapAt: 0, rows: [2, 0] });

  // The Great Gatehouse, in the middle of the south range.
  const GZ = QD / 2 - RD / 2 + 0.01;
  g.add(blk(gw, GH, gd, S.tudor, 0, 0, GZ));
  g.add(P(ridgeRoof(mm(gd - 0.02), mm(gw - 0.02), 0.04), S.lead, 0, GH, GZ, { r: [0, RIGHT, 0] }));
  const gf = group(0, 0, GZ + gd / 2);
  // The gateway: a dark four-centred arch with its stone surround, the doors folded open.
  gf.add(pane(0.074, 0.098, S.dressing, 0, 0.049, mm(0.001 + 0.002)));
  gf.add(box(0.062, 0.078, 0.006, '#2a1a1e', 0, 0.039, 0.002, FLAT));
  gf.add(ball(0.031, '#2a1a1e', 0, 0.076, 0.002, { s: [1, 0.5, 0.2], noCast: true }, 8, 4));
  for (const sx of [-1, 1]) gf.add(box(0.026, 0.07, 0.004, '#6b3a24', sx * 0.04, 0.035, 0.012, { r: [0, sx * 1.1, 0], noCast: true }));
  // The oriel over the gate, and the royal arms above it.
  gf.add(blk(0.09, 0.07, 0.024, S.dressing, 0, 0.115, 0.012));
  for (const x of [-0.03, 0, 0.03]) gf.add(box(0.022, 0.05, 0.004, '#2c3550', x, 0.15, 0.025, FLAT));
  gf.add(box(0.096, 0.008, 0.03, S.dressingShade, 0, 0.19, 0.012));
  gf.add(box(0.06, 0.05, 0.006, S.dressing, 0, 0.222, 0.002));
  gf.add(pane(0.022, 0.03, S.red, -0.011, 0.224, mm(0.006 + 0.002), FLAT));
  gf.add(pane(0.022, 0.03, S.clockBlue, 0.011, 0.224, mm(0.006 + 0.002), FLAT));
  for (const [x, y] of [[-0.011, 0.231], [0.011, 0.217], [-0.011, 0.215], [0.011, 0.233]]) gf.add(ball(0.004, gold(), x, y, 0.009, FLAT));
  gf.add(cone(0.008, 0.012, 5, gold(), 0, 0.243, 0.006, FLAT));
  // Diaper work: diamonds of dark brick either side of the oriel.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const x = mm(0.056 + i * 0.014 + (j % 2) * 0.007);
    if (x > 0.092) continue;
    for (const sx of [-1, 1]) gf.add(pane(0.008, 0.008, S.diaper, sx * x, mm(0.12 + j * 0.03), 0.002, { r: [0, 0, Math.PI / 4], noCast: true }));
  }
  battlements(gf, gw, GH - 0.004, { z: -0.004 });
  g.add(gf);
  // The four turrets of the gatehouse, the front pair taller, and two at the outer corners.
  turret(g, -gw / 2, GZ + gd / 2, 0.33, 0.026);
  turret(g, gw / 2, GZ + gd / 2, 0.33, 0.026);
  turret(g, -gw / 2 + 0.01, GZ - gd / 2, 0.29, 0.02);
  turret(g, gw / 2 - 0.01, GZ - gd / 2, 0.29, 0.02);
  turret(g, -QW / 2, QD / 2, 0.2, 0.024);
  turret(g, QW / 2, QD / 2, 0.2, 0.024);

  // Anne Boleyn's Gateway across the court, the astronomical clock on its face, a bell turret.
  const AZ = -(QD / 2 - RD / 2);
  g.add(blk(0.15, 0.25, 0.11, S.tudor, 0, 0, AZ));
  const af = group(0, 0, AZ + 0.055);
  af.add(pane(0.056, 0.084, S.dressing, 0, 0.042, mm(0.001 + 0.002)));
  af.add(box(0.046, 0.07, 0.006, '#2a1a1e', 0, 0.035, 0.002, FLAT));
  astroClock(af, 0, 0.155, 0.042);
  battlements(af, 0.15, 0.246, { z: -0.004 });
  g.add(af);
  turret(g, -0.075, AZ + 0.055, 0.3, 0.019);
  turret(g, 0.075, AZ + 0.055, 0.3, 0.019);
  // The bell turret on the gateway's roof: an open lead cupola with a bell.
  const BY = 0.25;
  g.add(blk(0.05, 0.02, 0.05, S.lead, 0, BY, AZ));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(blk(0.006, 0.04, 0.006, S.leadDark, x * 0.02, BY + 0.02, AZ + z * 0.02));
  g.add(cyl(0.006, 0.012, 0.014, 7, gold(), 0, BY + 0.026, AZ, FLAT));
  g.add(P(turned([[0.034, 0], [0.03, 0.012], [0.016, 0.026], [0.006, 0.04], [0, 0.046]], 8), S.lead, 0, BY + 0.06, AZ, { r: [0, Math.PI / 8, 0] }));
  g.add(ball(0.005, gold(), 0, BY + 0.11, AZ, FLAT));
  g.add(cyl(0.0015, 0.0015, 0.03, 3, S.black, 0, BY + 0.106, AZ, FLAT));

  // The Great Hall behind: tall walls with pointed windows and buttresses, a steep roof, a louvre.
  const HZ = -QD / 2 - 0.07;
  const HL = 0.42;
  g.add(blk(HL, 0.22, 0.12, S.tudor, 0, 0, HZ));
  for (const side of [1, -1]) {
    const f = group(0, 0, HZ + side * 0.06);
    f.rotation.y = side > 0 ? 0 : Math.PI;
    for (let i = 0; i < 6; i++) {
      const x = mm(-HL / 2 + (i + 0.5) * (HL / 6));
      f.add(pane(0.034, 0.08, S.dressing, x, 0.17, mm(0.001 + 0.002)));
      f.add(pane(0.026, 0.07, '#2c3550', x, 0.168, mm(0.003 + 0.002), FLAT));
      f.add(P(G.cone(0.017, 0.022, 4), '#2c3550', x, 0.214, 0.003, { s: [1, 1, 0.25], r: [0, Math.PI / 4, 0], noCast: true }));
      f.add(pane(0.003, 0.08, S.dressing, x, 0.17, mm(0.005 + 0.002), FLAT));
      if (i < 5) f.add(blk(0.012, 0.21, 0.012, S.tudorShade, mm(x + HL / 12), 0, 0.004));
    }
    battlements(f, HL, 0.216, { z: -0.004, merlons: side > 0 });
    g.add(f);
  }
  g.add(P(ridgeRoof(0.11, mm(HL - 0.006), 0.13), S.lead, 0, 0.22, HZ, { r: [0, RIGHT, 0] }));
  for (const sx of [-1, 1]) {
    g.add(cone(0.008, 0.05, 4, S.dressing, sx * (HL / 2), 0.33, HZ, FLAT));
    g.add(ball(0.006, gold(), sx * (HL / 2), 0.385, HZ, FLAT));
  }
  g.add(cyl(0.022, 0.024, 0.04, 6, S.lead, 0, 0.33, HZ));
  for (let j = 0; j < 6; j++) {
    const a = (j / 6) * TAU;
    g.add(box(0.008, 0.026, 0.002, '#2c3550', mm(Math.sin(a) * 0.022), 0.352, mm(HZ + Math.cos(a) * 0.022), { r: [0, a, 0], noCast: true }));
  }
  g.add(P(turned([[0.03, 0], [0.026, 0.012], [0.012, 0.03], [0.004, 0.05], [0, 0.056]], 6), S.lead, 0, 0.37, HZ));
  g.add(cyl(0.0015, 0.0015, 0.03, 3, S.black, 0, 0.42, HZ, FLAT));
  g.add(box(0.018, 0.012, 0.002, gold(), 0.009, 0.442, HZ, FLAT));

  // Chimneys on every roof: stacks of two to four, each shaft its own.
  const RS = QD / 2 - RD / 2;
  const RX = QW / 2 - RD / 2;
  const stacks = [
    [-0.3, RS, 3, 1, H], [0.24, RS, 3, 2, H],
    [-RX, -0.05, 4, 5, H], [RX, 0.06, 3, 6, H],
    [-0.27, -RS, 3, 7, H], [0.25, -RS, 4, 8, H], [0.12, HZ, 2, 9, 0.22], [-0.13, HZ, 3, 10, 0.22],
  ];
  for (const [x, z, n, seed, y] of stacks) {
    const st = chimneyStack(n, seed);
    st.position.set(x, y + 0.01, z);
    if (Math.abs(x) === RX) st.rotation.y = RIGHT;
    g.add(st);
  }

  // The moat bridge, with the King's Beasts along its parapets holding up their shields.
  const BZ0 = GZ + gd / 2;
  const bz = BZ0 + BL / 2;
  g.add(box(0.1, 0.02, BL, S.dressingShade, 0, -0.01, bz));
  g.add(box(0.08, 0.004, BL, S.gravel, 0, 0.002, bz, FLAT));
  for (const sx of [-1, 1]) {
    g.add(box(0.012, 0.03, BL, S.dressing, sx * 0.046, 0.015, bz));
    g.add(box(0.02, 0.09, 0.03, S.dressingShade, sx * 0.04, -0.065, bz, FLAT));
  }
  for (let i = 0; i < 4; i++) {
    for (const sx of [-1, 1]) {
      const z = mm(BZ0 + 0.03 + i * 0.042);
      const b = group(sx * 0.046, 0.03, z);
      const kind = (i * 2 + (sx > 0 ? 1 : 0)) % 4;
      const body = ['#f1e6c8', '#e9dcb8', '#f4ead0', '#e2d3ad'][kind];
      b.add(blk(0.014, 0.008, 0.014, S.dressingShade, 0, 0, 0));
      b.add(P(G.sph(1, 5, 3), body, 0, 0.022, 0, { s: [0.008, 0.014, 0.008] }));
      b.add(ball(0.007, body, 0, 0.04, 0.002, undefined, 5, 3));
      if (kind === 1) b.add(cone(0.002, 0.012, 4, S.gold, 0, 0.044, 0.008, { r: [0.8, 0, 0], noCast: true }));
      if (kind === 2) for (const s2 of [-1, 1]) b.add(box(0.004, 0.012, 0.01, body, s2 * 0.008, 0.026, -0.004, { r: [0, 0, s2 * 0.4], noCast: true }));
      if (kind === 3) b.add(cone(0.003, 0.008, 4, body, 0, 0.05, 0, FLAT));
      b.add(box(0.003, 0.02, 0.016, i % 2 ? S.red : S.clockBlue, -sx * 0.009, 0.022, 0, { noCast: true }));
      b.add(box(0.0035, 0.006, 0.006, gold(), -sx * 0.0105, 0.024, 0, { noCast: true }));
      g.add(b);
    }
  }
  return g;
}

/**
 * Wren's baroque garden front: three storeys of red brick dressed in Portland stone, tall windows
 * below, pedimented ones above, a row of round windows in carved wreaths, an attic and a balustrade
 * with urns; the middle seven bays stand forward in stone with four columns and a pediment
 * holding the royal arms. Along X, `length` long, front to +z. About 0.9 x 0.16, 0.3 tall.
 */
export function slWrenFront({ length = 0.9 } = {}) {
  const g = group();
  const L = length;
  const D = 0.15;
  const H = 0.24;
  const bays = 15;
  const pitch = L / bays;
  g.add(blk(L, H, D - 0.01, S.wren, 0, 0, -0.005));
  // The plinth and the string courses.
  g.add(blk(L + 0.008, 0.024, D + 0.006, S.wrenStone, 0, 0, 0));
  for (const y of [0.09, 0.168]) g.add(box(L + 0.006, 0.007, D + 0.004, S.wrenStone, 0, y, 0, FLAT));
  // The front: every bay a tall window, a pedimented window, a round window, an attic light.
  const f = group(0, 0, D / 2);
  for (let i = 0; i < bays; i++) {
    const x = mm(-L / 2 + (i + 0.5) * pitch);
    const mid = Math.abs(i - (bays - 1) / 2) <= 3;
    const proud = mid ? 0.012 : 0;
    f.add(pane(0.03, 0.054, S.wrenStone, x, 0.058, mm(proud + 0.001 + 0.002)));
    f.add(pane(0.022, 0.048, '#30344f', x, 0.058, mm(proud + 0.003 + 0.002), FLAT));
    f.add(pane(0.002, 0.048, S.white, x, 0.058, mm(proud + 0.005 + 0.002), FLAT));
    f.add(pane(0.03, 0.05, S.wrenStone, x, 0.124, mm(proud + 0.001 + 0.002)));
    f.add(pane(0.022, 0.044, '#30344f', x, 0.122, mm(proud + 0.003 + 0.002), FLAT));
    f.add(pane(0.002, 0.044, S.white, x, 0.122, mm(proud + 0.005 + 0.002), FLAT));
    if (i % 2 === 0) f.add(P(G.cone(0.02, 0.012, 3), S.wrenStone, x, 0.156, proud + 0.004, { r: [0, 0, 0], s: [1, 1, 0.2], noCast: true }));
    else f.add(box(0.034, 0.005, 0.008, S.wrenStone, x, 0.153, proud + 0.004, FLAT));
    // The round window in its wreath.
    f.add(cyl(0.013, 0.013, 0.004, 10, S.wrenStone, x, 0.19, proud + 0.002, { r: [RIGHT, 0, 0], noCast: true }));
    f.add(cyl(0.008, 0.008, 0.004, 8, '#30344f', x, 0.19, proud + 0.004, { r: [RIGHT, 0, 0], noCast: true }));
    if (!mid) f.add(P(G.tor(0.014, 0.0035, 3, 8), S.leaf, x, 0.19, proud + 0.004, FLAT));
    f.add(pane(0.018, 0.018, '#30344f', x, 0.222, mm(proud + 0.002 + 0.002), FLAT));
  }
  // The stone frontispiece: forward, four columns, a pediment with the arms.
  const MW = pitch * 7;
  f.add(blk(MW, H, 0.012, S.wrenStone, 0, 0, 0.004));
  // re-cut the middle bays' openings onto the stone face
  for (let i = -3; i <= 3; i++) {
    const x = mm(i * pitch);
    f.add(pane(0.022, 0.048, '#30344f', x, 0.058, mm(0.0115 + 0.002), FLAT));
    f.add(pane(0.022, 0.044, '#30344f', x, 0.122, mm(0.0115 + 0.002), FLAT));
    f.add(cyl(0.009, 0.009, 0.004, 8, '#30344f', x, 0.19, 0.0115, { r: [RIGHT, 0, 0], noCast: true }));
    f.add(P(G.tor(0.013, 0.003, 3, 8), '#c9b48a', x, 0.19, 0.012, FLAT));
  }
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    const x = mm(k * pitch * 2);
    f.add(cyl(0.0085, 0.01, 0.16, 8, S.white, x, 0.024, 0.024));
    f.add(blk(0.026, 0.012, 0.026, S.wrenStone, x, 0.18, 0.024));
    f.add(blk(0.024, 0.024, 0.024, S.wrenStone, x, 0.0, 0.024));
  }
  f.add(box(MW + 0.02, 0.014, 0.03, S.wrenStone, 0, H - 0.04, 0.02));
  const ped = [[MW / 2 + 0.01, 0], [0, 0.07], [-MW / 2 - 0.01, 0]];
  f.add(P(geo(`slWrenPed|${mm(MW)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(ped[0][0], ped[0][1]);
    s.lineTo(ped[1][0], ped[1][1]);
    s.lineTo(ped[2][0], ped[2][1]);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
  }), S.wrenStone, 0, H - 0.033, 0.006));
  f.add(cyl(0.02, 0.02, 0.004, 10, S.red, 0, H - 0.005, 0.037, { r: [RIGHT, 0, 0], noCast: true }));
  f.add(pane(0.02, 0.02, S.clockBlue, 0, H - 0.005, mm(0.039 + 0.002), { r: [0, 0, Math.PI / 4], noCast: true }));
  f.add(ball(0.007, gold(), 0, H + 0.016, 0.04, FLAT));
  g.add(f);
  // The attic balustrade with urns over the piers, and the flat leads behind.
  g.add(box(L - 0.004, 0.004, D - 0.02, S.lead, 0, H + 0.002, -0.005, FLAT));
  for (const sz of [1, -1]) {
    g.add(box(L + 0.006, 0.005, 0.014, S.wrenStone, 0, H + 0.0025, sz * (D / 2 - 0.004)));
    g.add(box(L + 0.006, 0.005, 0.014, S.wrenStone, 0, H + 0.027, sz * (D / 2 - 0.004)));
    for (let i = 0; i <= bays * 2; i++) g.add(cyl(0.003, 0.0045, 0.02, 4, S.wrenStone, mm(-L / 2 + i * (pitch / 2)), H + 0.005, sz * (D / 2 - 0.004), FLAT));
  }
  for (let i = 0; i <= bays; i += 3) {
    const x = mm(-L / 2 + i * pitch);
    g.add(P(turned([[0, 0], [0.008, 0], [0.006, 0.006], [0.011, 0.016], [0.007, 0.026], [0.003, 0.03], [0, 0.034]], 7), S.wrenStone, x, H + 0.03, D / 2 - 0.004));
  }
  // A low lead roof behind the balustrade, tall chimneys in pairs on it.
  g.add(P(frustum(mm(L - 0.03), mm(D - 0.04), mm(L - 0.12), 0.03, 0.05), S.lead, 0, H + 0.004, -0.006));
  for (const x of [-0.3, 0.3]) for (const dx of [-0.02, 0.02]) {
    g.add(blk(0.018, 0.075, 0.03, S.wren, x + dx, H, -0.006));
    g.add(blk(0.024, 0.008, 0.036, S.wrenStone, x + dx, H + 0.075, -0.006));
  }
  // The back: plain windows on the court side.
  const back = group(0, 0, -D / 2 - 0.005);
  back.rotation.y = Math.PI;
  for (let i = 0; i < bays; i++) {
    const x = mm(-L / 2 + (i + 0.5) * pitch);
    back.add(box(0.022, 0.044, 0.004, '#30344f', x, 0.058, 0.001, FLAT));
    back.add(box(0.022, 0.04, 0.004, '#30344f', x, 0.124, 0.001, FLAT));
    back.add(box(0.016, 0.016, 0.004, '#30344f', x, 0.2, 0.001, FLAT));
  }
  g.add(back);
  return g;
}

/**
 * A great clipped yew of the Fountain Garden: by seed a tall cone, a cone on a drum, a mushroom or
 * a stack of tiers; leaning a little, one of them with a gardener's ladder against it.
 */
export function slYew({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed);
  const kind = seed % 4;
  const h = 0.1 + Q() * 0.05;
  const lean = (Q() - 0.5) * 0.12;
  const tone = Q() < 0.5 ? S.yew : '#24774b';
  const top = '#2f8f5a';
  const y = group();
  if (kind === 0) {
    y.add(cone(0.05, h, 8, tone, 0, 0, 0));
    y.add(cone(0.026, h * 0.45, 8, top, 0, h * 0.55, 0, FLAT));
  } else if (kind === 1) {
    y.add(cyl(0.05, 0.052, h * 0.35, 9, tone, 0, 0, 0));
    y.add(cone(0.042, h * 0.75, 9, top, 0, h * 0.35, 0));
  } else if (kind === 2) {
    y.add(cyl(0.022, 0.026, h * 0.5, 7, tone, 0, 0, 0));
    y.add(P(G.dome(0.06, 9, 4), top, 0, h * 0.48, 0, { s: [1, 0.85, 1] }));
    y.add(cyl(0.06, 0.06, 0.01, 9, tone, 0, h * 0.46, 0));
  } else {
    for (let i = 0; i < 3; i++) y.add(cyl(0.04 - i * 0.01, 0.05 - i * 0.012, h * 0.3, 8, i % 2 ? top : tone, 0, i * h * 0.32, 0));
    y.add(ball(0.018, top, 0, h + 0.006, 0, null, 7, 5));
  }
  y.rotation.z = lean;
  g.add(y);
  g.add(cyl(0.056, 0.058, 0.006, 10, '#6fae4a', 0, 0, 0, FLAT));
  if (seed % 5 === 3) {
    g.add(beam([0.07, 0, 0.03], [0.03, h * 0.8, 0.03], 0.004, S.wood, {}));
    g.add(beam([0.07, 0, -0.01], [0.03, h * 0.8, -0.01], 0.004, S.wood, {}));
    for (let i = 1; i < 5; i++) g.add(box(0.003, 0.003, 0.044, S.wood, mm(0.07 - 0.04 * (i / 5)), mm(h * 0.8 * (i / 5)), 0.01, FLAT));
    g.add(box(0.03, 0.004, 0.002, '#c9ccd4', 0.03, h * 0.85, 0.05, { r: [0, 0, 0.6], noCast: true }));
  }
  return g;
}

/**
 * A round stone basin with a jet: a rim, the water, a central pedestal with a bowl and the jet
 * playing over it (it rises and falls), and a duck on the rim.
 */
export function slFountain({ r = 0.1 } = {}) {
  const g = group();
  g.add(cyl(r + 0.012, r + 0.016, 0.026, 16, S.wrenStone, 0, 0, 0));
  g.add(cyl(r, r, 0.004, 16, S.water, 0, 0.022, 0, FLAT));
  g.add(cyl(0.012, 0.018, 0.05, 8, S.wrenStone, 0, 0.022, 0));
  g.add(P(turned([[0.004, 0], [0.03, 0.008], [0.036, 0.014], [0.03, 0.016], [0, 0.012]], 10), S.wrenStone, 0, 0.07, 0));
  const jet = live(group(0, 0.084, 0));
  jet.add(cyl(0.004, 0.008, 0.08, 6, '#e8f8ff', 0, 0, 0, FLAT));
  jet.add(ball(0.012, '#ffffff', 0, 0.08, 0, FLAT));
  g.add(jet);
  const fall = live(P(G.cyl(0.03, 0.012, 0.03, 10, Math.PI * 2), '#d8f2ff', 0, 0.07, 0, FLAT));
  g.add(fall);
  g.add(...duckPair(r));
  g.userData.tick = (env) => {
    const k = 0.75 + 0.25 * Math.sin(env.t * 2.2);
    jet.scale.set(1, k, 1);
    fall.scale.set(0.9 + 0.1 * k, 1, 0.9 + 0.1 * k);
  };
  g.userData.tick(STILL);
  return g;
}
function duckPair(r) {
  return [
    P(G.sph(1, 6, 4), S.white, r + 0.004, 0.032, 0.01, { s: [0.012, 0.009, 0.009] }),
    ball(0.006, S.white, r + 0.013, 0.042, 0.01),
    box(0.007, 0.003, 0.005, '#ff9a3c', r + 0.021, 0.041, 0.01, FLAT),
  ];
}

/**
 * The Great Vine in its glasshouse: a long lean-to of glass and white frames against a brick wall,
 * the vine's gnarled trunk at one end spreading its branches right along under the glass, bunches
 * of black grapes hanging, and a keeper on a step with scissors and a basket. Along X, about 0.5 x 0.16.
 */
export function slGreatVine({ length = 0.5 } = {}) {
  const g = group();
  const L = length;
  const D = 0.15;
  // The back wall, the low front wall, the end walls.
  g.add(blk(L + 0.02, 0.15, 0.025, S.tudor, 0, 0, -D / 2));
  g.add(box(L + 0.024, 0.008, 0.03, S.dressing, 0, 0.154, -D / 2, FLAT));
  g.add(blk(L, 0.028, 0.012, S.tudor, 0, 0, D / 2 - 0.006));
  // The glass: an upright front and a sloping roof, white frames, several panes propped open.
  const roofLen = Math.hypot(D - 0.02, 0.15 - 0.075);
  const slope = Math.atan2(0.15 - 0.075, D - 0.02);
  g.add(box(L, 0.047, 0.003, glassMat(), 0, 0.052, D / 2 - 0.004, FLAT));
  const roof = group(0, 0.075, D / 2 - 0.006);
  roof.rotation.x = -slope;
  roof.add(box(L, 0.003, roofLen, glassMat(), 0, 0, -roofLen / 2, FLAT));
  const ribs = 12;
  for (let i = 0; i <= ribs; i++) {
    const x = mm(-L / 2 + (i / ribs) * L);
    roof.add(box(0.005, 0.006, roofLen, S.iron, x, 0.003, -roofLen / 2, FLAT));
    g.add(box(0.005, 0.05, 0.006, S.iron, x, 0.052, D / 2 - 0.004, FLAT));
  }
  roof.add(box(L, 0.006, 0.006, S.iron, 0, 0.003, -roofLen * 0.5, FLAT));
  for (const x of [-0.12, 0.08]) roof.add(box(0.035, 0.003, 0.05, S.glassDeep, x, 0.012, -roofLen * 0.3, { r: [0.35, 0, 0], noCast: true }));
  g.add(roof);
  g.add(box(L + 0.004, 0.008, 0.01, S.iron, 0, 0.076, D / 2 - 0.004, FLAT));
  for (const sx of [-1, 1]) {
    const e = group(sx * L / 2, 0, 0);
    e.add(box(0.004, 0.075, D - 0.02, glassMat(), 0, 0.0375, 0.0, FLAT));
    g.add(e);
  }
  // The vine: a gnarled trunk at the west end, its rods running east just under the glass,
  // leaves and bunches of grapes hanging from them (seen through the open front).
  const tx = -L / 2 + 0.04;
  g.add(P(bar([[tx, 0, 0.0], [tx + 0.01, 0.03, -0.01], [tx - 0.006, 0.06, 0.004], [tx + 0.008, 0.1, -0.02], [tx + 0.03, 0.12, -0.03]], 0.008, { sides: 5 }), '#6b4a30'));
  for (const [dz, y] of [[-0.035, 0.125], [0.0, 0.105], [0.035, 0.088]]) {
    const pts = [[tx + 0.03, 0.12, -0.03], [tx + 0.08, y + 0.004, dz], [0, y, dz + 0.004], [L / 2 - 0.03, y - 0.004, dz]];
    g.add(P(bar(pts, 0.0035, { sides: 3 }), '#7a5634', 0, 0, 0, FLAT));
    for (let i = 0; i < 9; i++) {
      const x = mm(tx + 0.08 + i * ((L - 0.12) / 9));
      g.add(box(0.022, 0.003, 0.02, i % 2 ? S.vine : '#6fae4a', x, y + 0.004, dz, { r: [0.2, i, 0.1], noCast: true }));
      if ((i + Math.round(dz * 100)) % 2 === 0) {
        g.add(P(G.cone(0.008, 0.022, 5), i % 3 ? S.grape : S.grapeLight, x + 0.006, y - 0.014, dz + 0.004, { r: [Math.PI, 0, 0], noCast: true }));
      }
    }
  }
  // The keeper of the vine on a step at the open door, snipping, a basket of grapes at her feet.
  const k = group(L / 2 + 0.035, 0, 0.04);
  k.add(blk(0.03, 0.012, 0.03, S.wood, 0, 0, 0));
  k.add(...personParts('#3f8f5a', { head: SKIN[0], hat: '#f4e1b0', y: 0.012 }));
  k.add(box(0.018, 0.005, 0.004, '#c9ccd4', -0.02, 0.11, 0.01, { r: [0, 0, 0.5], noCast: true }));
  g.add(k);
  g.add(cyl(0.018, 0.014, 0.016, 8, S.wood, L / 2 + 0.035, 0, 0.09));
  for (const [x, z] of [[-0.006, -0.004], [0.006, 0.004], [0, 0.006]]) g.add(P(G.cone(0.007, 0.016, 5), S.grape, L / 2 + 0.035 + x, 0.024, 0.09 + z, { r: [Math.PI, 0, 0], noCast: true }));
  // The door at the east end, open.
  g.add(box(0.004, 0.07, 0.04, '#3f6a5a', L / 2 + 0.004, 0.035, 0.02, { r: [0, 0.8, 0] }));
  return g;
}

// ---------------------------------------------------------------- the maze

/**
 * A maze on a grid of `cols` x `rows` cells, carved by a seeded walk so that it is the same every
 * time; the way in is at the middle of the north side, the way out at the middle of the south.
 * Returns the walls still standing and the cells' links.
 */
function carveMaze(cols, rows, seed) {
  const Q = rng(seed);
  const open = new Set();
  const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const id = (c, r) => r * cols + c;
  const seen = new Set([id(Math.floor(cols / 2), 0)]);
  const stack = [[Math.floor(cols / 2), 0]];
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const next = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && !seen.has(id(a, b)));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [a, b] = next[Math.floor(Q() * next.length)];
    open.add(key(id(c, r), id(a, b)));
    seen.add(id(a, b));
    stack.push([a, b]);
  }
  const linked = (c, r, a, b) => open.has(key(id(c, r), id(a, b)));
  return { open, linked, id };
}

/** The way through: cells from the north door to the south door, by a search over the links. */
function mazeWay(cols, rows, linked) {
  const start = [Math.floor(cols / 2), 0];
  const end = [Math.floor(cols / 2), rows - 1];
  const from = new Map([[start.join(), null]]);
  const queue = [start];
  while (queue.length) {
    const [c, r] = queue.shift();
    if (c === end[0] && r === end[1]) break;
    for (const [a, b] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
      if (a < 0 || b < 0 || a >= cols || b >= rows || from.has(`${a},${b}`) || !linked(c, r, a, b)) continue;
      from.set(`${a},${b}`, [c, r]);
      queue.push([a, b]);
    }
  }
  const way = [];
  for (let at = end; at; at = from.get(at.join())) way.unshift(at);
  return way;
}

const MAZE = { cols: 7, rows: 5, cell: 0.1, wall: 0.024, h: 0.06, seed: 32 };

/** The maze, its way through, and three wrong turns off it, for the hedge maze and its scene. */
function mazePlan({ cols, rows, cell, seed } = MAZE) {
  const { linked } = carveMaze(cols, rows, seed);
  const way = mazeWay(cols, rows, linked);
  const onWay = new Set(way.map((p) => p.join()));
  const at = (c, r) => [mm((c - (cols - 1) / 2) * cell), mm((r - (rows - 1) / 2) * cell)];
  // Wrong turns: from a cell on the way, into a side passage and on to its dead end (at most 3 cells).
  const wrong = [];
  for (let i = 1; i < way.length - 1 && wrong.length < 3; i++) {
    const [c, r] = way[i];
    for (const [a, b] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
      if (a < 0 || b < 0 || a >= cols || b >= rows || onWay.has(`${a},${b}`) || !linked(c, r, a, b)) continue;
      const branch = [[a, b]];
      let prev = [c, r];
      let cur = [a, b];
      while (branch.length < 2) {
        const nxt = [[cur[0] + 1, cur[1]], [cur[0] - 1, cur[1]], [cur[0], cur[1] + 1], [cur[0], cur[1] - 1]]
          .find(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows && !(x === prev[0] && y === prev[1]) && linked(cur[0], cur[1], x, y));
        if (!nxt) break;
        branch.push(nxt);
        prev = cur;
        cur = nxt;
      }
      wrong.push({ i, branch });
      break;
    }
  }
  return { linked, way, wrong, at };
}

/**
 * The hedge maze: walls of clipped hedge a little taller than a child, on a gravel floor, laid out
 * so that its paths read from above; a tree in a gap, a bench at the way out, a raised stand for the
 * maze keeper on the east side. `cols` x `rows` cells of 0.1. About 0.72 x 0.52.
 */
export function slHedgeMaze() {
  const g = group();
  const { cols, rows, cell, wall, h } = MAZE;
  const { linked, at } = mazePlan();
  const W = cols * cell;
  const D = rows * cell;
  g.add(box(W + wall, 0.006, D + wall, S.gravel, 0, 0.003, 0, FLAT));
  const hedge = (x0, z0, x1, z1, k) => {
    const w = Math.abs(x1 - x0) + wall;
    const d = Math.abs(z1 - z0) + wall;
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    g.add(blk(w, h, d, k % 3 ? S.hedge : S.hedgeDark, x, 0, z));
    g.add(box(mm(w - 0.006), 0.006, mm(d - 0.006), S.hedgeTop, x, h + 0.003, z, FLAT));
  };
  const x0 = -W / 2;
  const z0 = -D / 2;
  let k = 0;
  // Outer walls, with the doors at the middle of the north and the south sides.
  const door = Math.floor(cols / 2);
  for (const [zz, open] of [[z0, door], [z0 + D, door]]) {
    hedge(x0, zz, x0 + open * cell, zz, k++);
    hedge(x0 + (open + 1) * cell, zz, x0 + W, zz, k++);
  }
  hedge(x0, z0, x0, z0 + D, k++);
  hedge(x0 + W, z0, x0 + W, z0 + D, k++);
  // Inner walls: between every two cells that are not linked; runs of them merged.
  for (let c = 0; c < cols - 1; c++) {
    let start = null;
    for (let r = 0; r <= rows; r++) {
      const shut = r < rows && !linked(c, r, c + 1, r);
      if (shut && start === null) start = r;
      if (!shut && start !== null) {
        hedge(x0 + (c + 1) * cell, z0 + start * cell, x0 + (c + 1) * cell, z0 + r * cell, k++);
        start = null;
      }
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    let start = null;
    for (let c = 0; c <= cols; c++) {
      const shut = c < cols && !linked(c, r, c, r + 1);
      if (shut && start === null) start = c;
      if (!shut && start !== null) {
        hedge(x0 + start * cell, z0 + (r + 1) * cell, x0 + c * cell, z0 + (r + 1) * cell, k++);
        start = null;
      }
    }
  }
  // The heart of the maze: a tree in the middle cell (nobody's way runs through it), and clipped
  // balls of box on the four outer corners.
  const { way, wrong } = mazePlan();
  const trod = new Set([...way, ...wrong.flatMap((w) => w.branch)].map((p) => p.join()));
  const heart = [[3, 2], [4, 2], [5, 1], [4, 1]].find((p) => !trod.has(p.join()));
  if (heart) {
    const [hx, hz] = at(heart[0], heart[1]);
    g.add(cyl(0.006, 0.009, 0.08, 5, '#7a5a44', hx, 0.006, hz));
    g.add(P(G.ico(0.042, 1), '#3fa65a', hx, 0.115, hz));
    g.add(P(G.ico(0.026, 0), '#5fc06a', hx + 0.018, 0.138, hz - 0.012, FLAT));
    g.add(cyl(0.03, 0.03, 0.008, 8, '#ff8fb0', hx, 0.006, hz, FLAT));
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(ball(0.02, S.hedgeTop, sx * W / 2, h + 0.016, sz * D / 2, null, 7, 5));
  // Gate posts at the doors, with a stone ball each.
  for (const zz of [z0, z0 + D]) {
    for (const sx of [-1, 1]) {
      const x = x0 + (door + 0.5) * cell + sx * (cell / 2);
      g.add(blk(0.026, h + 0.02, 0.026, S.dressing, x, 0, zz));
      g.add(ball(0.012, S.dressing, x, h + 0.032, zz));
    }
  }
  // The keeper's stand on the east side: a little platform on posts with a rail, steps up its
  // east side, a parasol at one corner.
  const kx = x0 + W + 0.06;
  g.add(blk(0.08, 0.006, 0.08, S.wood, kx, 0.075, 0));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(blk(0.006, 0.075, 0.006, S.woodDark, kx + dx * 0.036, 0, dz * 0.036));
  for (const dz of [-0.038, 0.038]) g.add(box(0.08, 0.003, 0.003, S.woodDark, kx, 0.1, dz, FLAT));
  g.add(box(0.003, 0.003, 0.08, S.woodDark, kx - 0.038, 0.1, 0, FLAT));
  for (const dz of [-0.038, 0.038]) for (const dx of [-0.038, 0, 0.038]) g.add(blk(0.003, 0.022, 0.003, S.woodDark, kx + dx, 0.078, dz, FLAT));
  for (let i = 0; i < 5; i++) g.add(box(0.014, 0.004, 0.03, S.wood, mm(kx + 0.1 - i * 0.012), mm(0.012 + i * 0.015), 0, FLAT));
  g.add(cyl(0.002, 0.002, 0.2, 3, S.white, kx + 0.034, 0.08, -0.034, FLAT));
  g.add(P(G.cone(0.045, 0.022, 8), '#e4483c', kx + 0.034, 0.29, -0.034, FLAT));
  // A bench by the south door.
  const bx = at(door, rows - 1)[0] + 0.1;
  g.add(blk(0.06, 0.006, 0.018, S.wood, bx, 0.022, D / 2 + 0.035));
  g.add(blk(0.06, 0.02, 0.004, S.wood, bx, 0.028, D / 2 + 0.045));
  for (const dx of [-0.025, 0.025]) g.add(blk(0.004, 0.022, 0.016, S.woodDark, bx + dx, 0, D / 2 + 0.035));
  return g;
}

// ================================================================ R: Crystal Palace

/** An egg-shaped lump: a sphere scaled to the half-sizes given, standing about (x, y, z). */
const lump = (c, x, y, z, sx, sy, sz, o = {}) => P(G.sph(1, 7, 5), c, x, y, z, { s: [mm(sx), mm(sy), mm(sz)], ...o });

/** A tail of shrinking lumps along points [x, y, z], from the root's thickness `r0` down to a point. */
function tailParts(c, pts, r0, flat = 0.8) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const k = 1 - i / pts.length;
    const r = r0 * (0.25 + 0.75 * k);
    out.push(lump(c, ...pts[i], r * 1.4, r * flat, r));
  }
  return out;
}

/**
 * The Victorian Iguanodon as the sculptor imagined it in 1854: a great scaly quadruped like a
 * rhinoceros crossed with an iguana, pillar legs with clawed feet, a row of spines down its back,
 * a long dragging tail, and the famous horn on its nose (it was a thumb). Nose toward +X. Returns
 * { body, head, tail, legs } groups so that a scene can wake it. About 0.36 long, 0.17 tall.
 */
function iguanodonFigure(key, { skin = S.iguana, dark = S.saurDark, belly = S.dinoBelly, still = false } = {}) {
  const fig = group();
  // A statue that never moves is built of plain parts, merged with the tile; one that wakes is fused.
  const mk = (k, make) => (still ? group(0, 0, 0, ...make()) : fuse(k, make));
  const mv = (o) => (still ? o : live(o));
  const body = mk(`${key}|body`, () => [
    lump(skin, 0, 0.1, 0, 0.1, 0.06, 0.055),
    lump(skin, 0.07, 0.11, 0, 0.055, 0.052, 0.048),
    lump(belly, 0.01, 0.075, 0, 0.085, 0.035, 0.045, FLAT),
    ...Array.from({ length: 9 }, (_, i) => P(G.cone(mm(0.008 - Math.abs(i - 4) * 0.0008), mm(0.022 - Math.abs(i - 4) * 0.0025), 4), dark, mm(0.1 - i * 0.025), mm(0.16 + 0.004 - Math.abs(i - 3) * 0.006 - (i > 5 ? (i - 5) * 0.004 : 0)), 0, FLAT)),
    // blotches down the flanks
    ...[[0.03, 0.12, 0.05], [-0.04, 0.11, 0.05], [0.0, 0.135, -0.048], [-0.05, 0.1, -0.05], [0.08, 0.12, 0.042]].map(([x, y, z]) => lump(dark, x, y, z, 0.016, 0.012, 0.006, FLAT)),
  ]);
  fig.add(body);
  // The legs: thick pillars with clawed feet, the front pair a little shorter.
  const legs = [];
  for (const [x, z, h] of [[0.075, 0.035, 0.075], [0.075, -0.035, 0.075], [-0.055, 0.04, 0.08], [-0.055, -0.04, 0.08]]) {
    const leg = mv(group(x, h, z));
    leg.add(mk(`${key}|leg${h}`, () => [
      P(G.cyl(0.02, 0.017, h, 7), skin, 0, -h / 2, 0),
      lump(skin, 0, -h + 0.006, 0.0, 0.024, 0.008, 0.022),
      ...[-0.012, 0, 0.012].map((dz) => P(G.cone(0.004, 0.012, 4), '#e8dcc0', 0.022, -h + 0.004, dz, { r: [0, 0, -RIGHT], noCast: true })),
    ]));
    fig.add(leg);
    legs.push(leg);
  }
  // The head on a short thick neck: a long iguana's face, a horn on the nose, a heavy jaw.
  const head = mv(group(0.12, 0.125, 0));
  head.add(mk(`${key}|head`, () => [
    lump(skin, 0.025, 0.0, 0, 0.04, 0.034, 0.034),
    P(G.box(0.07, 0.035, 0.042), skin, 0.07, 0.0, 0),
    P(G.box(0.062, 0.014, 0.036), belly, 0.068, -0.022, 0, FLAT),
    P(G.cone(0.011, 0.04, 5), '#efe4c8', 0.095, 0.03, 0, { r: [0, 0, -0.35] }),
    lump(S.white, 0.06, 0.012, 0.02, 0.008, 0.008, 0.004, FLAT),
    lump(S.white, 0.06, 0.012, -0.02, 0.008, 0.008, 0.004, FLAT),
    lump(S.black, 0.064, 0.012, 0.022, 0.0045, 0.0045, 0.003, FLAT),
    lump(S.black, 0.064, 0.012, -0.022, 0.0045, 0.0045, 0.003, FLAT),
    P(G.box(0.05, 0.003, 0.044), dark, 0.075, -0.012, 0, FLAT),
    ...[0, 1, 2].map((i) => P(G.cone(0.005, 0.014, 4), dark, 0.03 - i * 0.02, 0.036 - i * 0.004, 0, FLAT)),
  ]));
  fig.add(head);
  // The tail, in two halves so that it can swing.
  const tail = mv(group(-0.09, 0.1, 0));
  tail.add(mk(`${key}|tail`, () => [
    ...tailParts(skin, [[-0.02, -0.005, 0], [-0.06, -0.025, 0.004], [-0.1, -0.05, 0.012], [-0.14, -0.07, 0.026], [-0.175, -0.085, 0.045], [-0.2, -0.09, 0.07]], 0.042),
    ...[0, 1, 2, 3].map((i) => P(G.cone(0.006 - i * 0.001, 0.016 - i * 0.002, 4), dark, -0.03 - i * 0.04, 0.03 - i * 0.022, 0.003 * i, FLAT)),
  ]));
  fig.add(tail);
  return { fig, body, head, tail, legs };
}

/** A stone plinth such as the statues stand on, with a mossy top. */
function plinth(w, d, h) {
  return [
    blk(w, h, d, S.rockDark, 0, 0, 0),
    blk(w + 0.01, 0.008, d + 0.01, S.rock, 0, h, 0),
    lump('#6fae4a', -w * 0.25, h + 0.008, d * 0.2, w * 0.18, 0.004, d * 0.15, FLAT),
  ];
}

/** The Iguanodon standing still on its plinth (the one that wakes is the scene's). */
export function slIguanodon({ seed = 1 } = {}) {
  const g = group();
  g.add(...plinth(0.3, 0.14, 0.03));
  const { fig, head, tail } = iguanodonFigure(`slIguanodon|${seed}`, seed % 2 ? { still: true } : { skin: '#9ab07a', dark: '#5d7a55', still: true });
  fig.position.y = 0.038;
  head.rotation.z = seed % 2 ? 0.1 : -0.25;
  tail.rotation.y = seed % 2 ? 0.3 : -0.2;
  g.add(fig);
  return g;
}

/** The Victorian Megalosaurus: a heavy beast on four legs, its back humped, a crocodile's head. Nose to +X. */
function megalosaurusParts() {
  const c = '#a88a58';
  const d = '#6f5a38';
  return [
    lump(c, 0, 0.1, 0, 0.11, 0.065, 0.06),
    lump(c, 0.06, 0.13, 0, 0.06, 0.06, 0.055),
    lump('#c9ae86', 0, 0.072, 0, 0.09, 0.03, 0.05, FLAT),
    ...[[0.07, 0.035], [0.07, -0.035], [-0.06, 0.04], [-0.06, -0.04]].map(([x, z]) => P(G.cyl(0.02, 0.016, 0.08, 6), c, x, 0.04, z)),
    ...[[0.07, 0.035], [0.07, -0.035], [-0.06, 0.04], [-0.06, -0.04]].map(([x, z]) => lump(d, x + 0.01, 0.006, z, 0.024, 0.008, 0.02, FLAT)),
    // the head: long jaws with teeth showing, the mouth a little open
    P(G.box(0.1, 0.03, 0.05), c, 0.165, 0.15, 0, { r: [0, 0, -0.15] }),
    P(G.box(0.09, 0.016, 0.044), '#c9ae86', 0.16, 0.122, 0, { r: [0, 0, 0.05] }),
    P(G.box(0.08, 0.006, 0.04), '#d84a4a', 0.165, 0.134, 0, FLAT),
    ...[0.13, 0.15, 0.17, 0.19].flatMap((x) => [-1, 1].map((sz) => P(G.cone(0.003, 0.008, 3), S.white, x, 0.14, sz * 0.02, { r: [Math.PI, 0, 0], noCast: true }))),
    ...[0, 1, 2, 3].map((i) => P(G.box(0.006, 0.05, 0.122), d, 0.03 - i * 0.03, 0.1, 0, { s: [1, 1, 1], noCast: true })),
    lump(S.white, 0.15, 0.17, 0.022, 0.007, 0.007, 0.004, FLAT),
    lump(S.black, 0.153, 0.17, 0.025, 0.004, 0.004, 0.002, FLAT),
    lump(S.white, 0.15, 0.17, -0.022, 0.007, 0.007, 0.004, FLAT),
    ...tailParts(c, [[-0.11, 0.09, 0], [-0.15, 0.07, -0.01], [-0.19, 0.05, -0.03], [-0.22, 0.035, -0.055]], 0.035),
    ...[0, 1, 2, 3, 4].map((i) => P(G.cone(0.006, 0.014, 4), d, 0.06 - i * 0.03, 0.188 - Math.abs(i - 1) * 0.01, 0, FLAT)),
  ];
}

/** The Hylaeosaurus: a low armoured lizard with two rows of spikes down its back. Nose to +X. */
function hylaeosaurusParts() {
  const c = '#6f9aa0';
  const d = '#e0a640';
  const out = [
    lump(c, 0, 0.055, 0, 0.1, 0.04, 0.05),
    lump('#c9d0a6', 0, 0.035, 0, 0.085, 0.022, 0.042, FLAT),
    P(G.box(0.06, 0.03, 0.036), c, 0.12, 0.06, 0, { r: [0, 0, -0.1] }),
    lump(S.white, 0.13, 0.07, 0.017, 0.006, 0.006, 0.003, FLAT),
    lump(S.black, 0.133, 0.07, 0.019, 0.0035, 0.0035, 0.002, FLAT),
    ...tailParts(c, [[-0.1, 0.05, 0], [-0.14, 0.04, 0.012], [-0.18, 0.03, 0.03], [-0.21, 0.022, 0.055]], 0.03),
    ...[[0.06, 0.04], [0.06, -0.04], [-0.06, 0.045], [-0.06, -0.045]].map(([x, z]) => P(G.cyl(0.014, 0.012, 0.035, 5), c, x, 0.0175, z)),
  ];
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) out.push(P(G.cone(0.007, 0.03 - Math.abs(i - 2) * 0.003, 4), d, mm(0.07 - i * 0.03), 0.095 - Math.abs(i - 2) * 0.006, s * 0.022, { r: [s * 0.45, 0, 0], noCast: true }));
  }
  return out;
}

/** A pterodactyl perched with its wings spread, a long beak and a crest. Facing +X. */
function pterodactylParts(x = 0, y = 0, z = 0, ry = 0) {
  const g = group(x, y, z);
  g.rotation.y = ry;
  const c = '#8a6a8a';
  g.add(lump(c, 0, 0.03, 0, 0.018, 0.022, 0.014));
  g.add(ball(0.012, c, 0.012, 0.058, 0));
  g.add(P(G.cone(0.006, 0.04, 4), '#e8c870', 0.035, 0.058, 0, { r: [0, 0, -RIGHT], noCast: true }));
  g.add(P(G.cone(0.005, 0.02, 4), c, -0.008, 0.07, 0, { r: [0, 0, 1.0], noCast: true }));
  for (const s of [-1, 1]) {
    g.add(P(geo('slPteroWing', () => polySlab([[0, 0], [0.012, 0.075], [-0.01, 0.06], [-0.03, 0.03]], 0, 0.002)), '#b07aa8', 0, 0.04, 0, { r: [s * 0.55, s > 0 ? 0 : Math.PI, 0], s: [1, 1, s], noCast: true }));
    g.add(P(G.cyl(0.003, 0.003, 0.02, 3), c, 0, 0.01, s * 0.008, FLAT));
  }
  return g;
}

/** A tree fern or a monkey puzzle on the island, by kind. */
function islandPlant(kind, x, y, z, k = 1) {
  const g = group(x, y, z);
  g.scale.setScalar(k);
  if (kind === 0) {
    // a monkey puzzle: a straight trunk, whorls of up-curved arms, dark scale-leaved ends
    g.add(cyl(0.007, 0.012, 0.22, 6, '#7a5a44', 0, 0, 0));
    for (let i = 0; i < 4; i++) {
      const y0 = 0.1 + i * 0.035;
      const len = 0.07 - i * 0.013;
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * TAU + i * 0.6;
        const tip = [mm(Math.sin(a) * len), mm(y0 + 0.03), mm(Math.cos(a) * len)];
        g.add(P(bar([[0, y0, 0], [tip[0] * 0.6, y0 - 0.004, tip[2] * 0.6], tip], 0.006, { sides: 4 }), '#2f6a44', 0, 0, 0, FLAT));
      }
    }
    g.add(cone(0.016, 0.04, 6, '#2f6a44', 0, 0.21, 0, FLAT));
  } else {
    // a tree fern: a hairy stem and a crown of long arching fronds
    g.add(cyl(0.012, 0.016, 0.07, 6, '#6b4a30', 0, 0, 0));
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * TAU;
      const f = group(0, 0.07, 0);
      f.rotation.y = a;
      f.add(box(0.016, 0.003, 0.05, '#4fae4a', 0, 0.012, 0.022, { r: [-0.5, 0, 0], noCast: true }));
      f.add(box(0.012, 0.003, 0.04, '#3f9a44', 0, 0.012, 0.06, { r: [0.5, 0, 0], noCast: true }));
      g.add(f);
    }
  }
  return g;
}

/**
 * The dinosaur island: a rock rising out of the lake in bands of coloured strata as the Victorians
 * laid them out to teach geology (sandstone, limestone, a black seam of coal, chalk), ferns and a
 * monkey puzzle on top, the Megalosaurus prowling, the spiny Hylaeosaurus, two pterodactyls on a crag,
 * and the second Iguanodon lying down. About 0.6 x 0.36; its foot is under the water.
 */
export function slDinoIsland() {
  const g = group();
  const outline = [[-0.3, 0.02], [-0.24, -0.13], [-0.08, -0.18], [0.1, -0.16], [0.26, -0.1], [0.31, 0.04], [0.22, 0.15], [0.02, 0.18], [-0.18, 0.15]];
  const bands = [
    [-0.095, 0.03, 1.0, S.rockDark], [-0.065, 0.022, 0.97, '#d98a5a'], [-0.043, 0.012, 0.95, '#2f2a30'], [-0.031, 0.02, 0.93, S.strata],
    [-0.011, 0.016, 0.9, '#f2ead8'], [0.005, 0.014, 0.86, '#c9b48e'],
  ];
  for (const [y0, h, k, c] of bands) {
    g.add(P(geo(`slIsle|${k}`, () => polySlab(outline.map(([x, z]) => [mm(x * k), mm(z * k)]), 0, 1, true)), c, 0, y0, 0, { s: [1, h, 1] }));
  }
  // The grassy top in two greens, and a crag at the west end.
  g.add(P(geo('slIsleTop', () => polySlab(outline.map(([x, z]) => [mm(x * 0.82), mm(z * 0.82)]), 0, 1, true)), '#7cc95a', 0, 0.019, 0, { s: [1, 0.008, 1] }));
  g.add(P(geo('slIsleTop2', () => polySlab([[0.0, -0.06], [0.14, -0.08], [0.2, 0.02], [0.08, 0.1], [-0.04, 0.06]], 0, 1, true)), '#5fb85a', 0, 0.027, 0, { s: [1, 0.004, 1] }));
  const crag = [[-0.22, 0.0, 0.07, 0.11], [-0.18, -0.05, 0.05, 0.08], [-0.25, 0.06, 0.04, 0.06]];
  crag.forEach(([x, z, r, h], i) => g.add(P(G.dod(r), i % 2 ? S.rock : S.rockDark, x, 0.02 + h * 0.35, z, { s: [1, h / r, 1], r: [0, i, 0] })));
  g.add(pterodactylParts(-0.22, 0.02 + 0.11 * 0.85, 0.0, 0.6));
  g.add(pterodactylParts(-0.18, 0.02 + 0.08 * 0.85, -0.05, -0.8));
  // The beasts: the Megalosaurus prowling to the east, jaws open; the spiny Hylaeosaurus by the shore.
  const meg = group(0.03, 0.025, -0.04);
  meg.add(...megalosaurusParts());
  meg.rotation.y = 0.35;
  meg.scale.setScalar(0.78);
  g.add(meg);
  const hyl = group(0.17, 0.025, 0.09);
  hyl.add(...hylaeosaurusParts());
  hyl.rotation.y = 2.8;
  hyl.scale.setScalar(0.8);
  g.add(hyl);
  // Ferns and a monkey puzzle.
  g.add(islandPlant(0, -0.08, 0.02, 0.1, 1.1));
  g.add(islandPlant(1, -0.1, 0.02, -0.08, 1));
  g.add(islandPlant(1, 0.26, 0.02, 0.06, 0.8));
  g.add(islandPlant(1, -0.02, 0.02, 0.13, 0.7));
  return g;
}

/** A plesiosaur's long neck and little head, rising out of the water by `up` (0 to 1). Faces +X. */
function plesioNeckParts(c = '#6f9a8a') {
  return [
    ...[[0, 0, 0], [0.01, 0.03, 0], [0.025, 0.06, 0], [0.045, 0.085, 0], [0.07, 0.1, 0], [0.095, 0.104, 0]].map(([x, y, z], i) => lump(c, x, y, z, 0.016 - i * 0.0012, 0.018 - i * 0.0012, 0.015 - i * 0.0012)),
    lump(c, 0.115, 0.1, 0, 0.022, 0.013, 0.013),
    lump(S.white, 0.118, 0.108, 0.01, 0.005, 0.005, 0.003, FLAT),
    lump(S.black, 0.12, 0.108, 0.012, 0.003, 0.003, 0.002, FLAT),
    P(G.box(0.02, 0.002, 0.016), '#3f5a50', 0.128, 0.094, 0, FLAT),
  ];
}

/** Two plesiosaurs in the shallows, necks up, backs and flippers just breaking the water. Floats. */
export function slPlesiosaurs({ seed = 1 } = {}) {
  const g = group();
  for (const [x, z, ry, c] of [[0, 0, 0.3, '#6f9a8a'], [-0.09, 0.06, 2.5, '#7aa07a']]) {
    const p = group(x, 0, z);
    p.rotation.y = ry + seed;
    p.add(lump(c, -0.05, 0.0, 0, 0.06, 0.016, 0.035));
    for (const s of [-1, 1]) p.add(P(G.box(0.03, 0.004, 0.02), c, -0.03, 0.002, s * 0.04, { r: [0, s * 0.5, 0], noCast: true }));
    p.add(...plesioNeckParts(c));
    g.add(p);
  }
  return g;
}
slPlesiosaurs.level = 'water';

/**
 * The Megaloceros, the giant deer, as it stands on the bank: a stag with antlers broader than it
 * is long, palmate and tined, a doe at its side. Facing +X.
 */
export function slGiantDeer({ seed = 1 } = {}) {
  const g = group();
  g.add(...plinth(0.2, 0.12, 0.02));
  const deer = (x, z, stag, ry) => {
    const d = group(x, 0.028, z);
    d.rotation.y = ry;
    const c = stag ? '#a8703f' : '#c08a52';
    d.add(lump(c, 0, 0.1, 0, 0.055, 0.03, 0.026));
    d.add(lump('#efe0c0', -0.05, 0.1, 0, 0.008, 0.012, 0.012, FLAT));
    for (const [lx, lz] of [[0.04, 0.015], [0.04, -0.015], [-0.035, 0.015], [-0.035, -0.015]]) d.add(cyl(0.006, 0.004, 0.08, 4, c, lx, 0, lz));
    d.add(beam([0.04, 0.11, 0], [0.065, 0.155, 0], 0.016, c, {}));
    d.add(lump(c, 0.08, 0.16, 0, 0.022, 0.012, 0.011));
    d.add(lump(S.black, 0.1, 0.158, 0, 0.004, 0.004, 0.006, FLAT));
    if (stag) {
      for (const s of [-1, 1]) {
        const a = group(0.07, 0.172, s * 0.01);
        a.rotation.set(s * 0.5, 0, 0.1);
        a.add(beam([0, 0, 0], [0, 0.03, s * 0.05], 0.006, '#efe0c0'));
        a.add(P(geo('slAntlerPalm', () => polySlab([[0, 0], [0.04, -0.01], [0.06, 0.02], [0.03, 0.05], [-0.02, 0.06], [-0.04, 0.03]], 0, 0.004)), '#efe0c0', -0.005, 0.03, s * 0.05, { r: [s * 0.3, 0, 0], noCast: true }));
        for (let i = 0; i < 4; i++) a.add(P(G.cone(0.003, 0.022, 3), '#efe0c0', mm(-0.03 + i * 0.022), 0.05, mm(s * (0.07 + (i % 2) * 0.01)), { r: [s * 0.6, 0, 0], noCast: true }));
        d.add(a);
      }
    } else {
      for (const s of [-1, 1]) d.add(P(G.cone(0.006, 0.016, 3), c, 0.075, 0.178, s * 0.01, { r: [s * 0.4, 0, 0], noCast: true }));
    }
    g.add(d);
  };
  deer(-0.02, -0.02, true, seed * 0.3);
  deer(0.05, 0.035, false, 0.4 + seed * 0.2);
  return g;
}

// ================================================================ Kew: the smaller things

/** One heraldic beast sitting up on its plinth with a shield, by kind (lion, unicorn, griffin, bull, falcon). */
function beastParts(kind, shieldA, shieldB) {
  const stone = '#f4ecd8';
  const shade = '#ddd0b4';
  const out = [
    blk(0.034, 0.03, 0.034, shade, 0, 0, 0),
    blk(0.04, 0.006, 0.04, stone, 0, 0.03, 0, FLAT),
    lump(stone, 0, 0.056, -0.004, 0.012, 0.02, 0.012),
    lump(stone, 0, 0.044, 0.006, 0.014, 0.01, 0.012, FLAT),
  ];
  const headY = 0.084;
  if (kind === 4) {
    // the falcon: a hooked beak and folded wings
    out.push(ball(0.01, stone, 0, headY, 0.002));
    out.push(P(G.cone(0.004, 0.012, 4), '#e0b84a', 0, headY - 0.002, 0.012, { r: [RIGHT + 0.4, 0, 0], noCast: true }));
    for (const s of [-1, 1]) out.push(box(0.004, 0.03, 0.016, shade, s * 0.012, 0.06, -0.008, { r: [0.3, 0, s * 0.15] }));
  } else {
    out.push(ball(0.012, stone, 0, headY, 0.004));
    out.push(box(0.012, 0.009, 0.012, stone, 0, headY - 0.004, 0.014));
    if (kind === 0) out.push(P(G.ico(0.015, 0), '#f0d890', 0, headY, 0.0, { noCast: true }));
    if (kind === 1) out.push(P(G.cone(0.003, 0.022, 4), S.gold, 0, headY + 0.012, 0.012, { r: [0.6, 0, 0], noCast: true }));
    if (kind === 2) for (const s of [-1, 1]) out.push(box(0.004, 0.028, 0.014, shade, s * 0.012, 0.075, -0.012, { r: [-0.4, 0, s * 0.3] }));
    if (kind === 3) for (const s of [-1, 1]) out.push(P(G.cone(0.003, 0.014, 4), '#efe4c8', s * 0.012, headY + 0.008, 0.004, { r: [0, 0, -s * 1.0], noCast: true }));
    if (kind !== 2) for (const s of [-1, 1]) out.push(P(G.cone(0.003, 0.008, 3), stone, s * 0.007, headY + 0.012, 0.0, FLAT));
  }
  // The shield, held before the chest, quartered in two colours with a gold boss.
  out.push(box(0.022, 0.026, 0.004, shieldA, 0, 0.056, 0.016));
  out.push(box(0.011, 0.013, 0.005, shieldB, -0.0055, 0.0625, 0.016, FLAT));
  out.push(box(0.011, 0.013, 0.005, shieldB, 0.0055, 0.0495, 0.016, FLAT));
  out.push(P(G.cone(0.011, 0.01, 3), shieldA, 0, 0.039, 0.016, { r: [Math.PI, 0, 0], s: [1, 1, 0.35], noCast: true }));
  out.push(ball(0.003, S.gold, 0, 0.056, 0.019, FLAT));
  return out;
}

/** The Queen's Beasts: a row of heraldic beasts in white stone, each with its shield, along X. */
export function slQueensBeasts({ n = 6, length = 0.6, seed = 1 } = {}) {
  const g = group();
  const shields = [[S.red, S.gold], [S.clockBlue, S.white], [S.green, S.gold], [S.gold, S.red], [S.white, S.red], [S.clockBlue, S.gold]];
  for (let i = 0; i < n; i++) {
    const b = group(mm(-length / 2 + (i + 0.5) * (length / n)), 0, 0);
    const [a, c] = shields[(i + seed) % shields.length];
    b.add(...beastParts((i + seed) % 5, a, c));
    g.add(b);
  }
  return g;
}

/**
 * The treetop walkway: a deck of rusted steel high among the crowns, carried on three-legged
 * towers, along `path` ([x, z] points from its origin); a stair tower at its start and people on it.
 */
export function slTreetopWalkway({ path = [[0, 0], [0.3, 0.2]], h = 0.24, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed);
  const W = 0.05;
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i];
    const [x1, z1] = path[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const seg = group((x0 + x1) / 2, h, (z0 + z1) / 2);
    seg.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    seg.add(box(W, 0.008, mm(len + W * 0.6), S.deck, 0, 0, 0));
    seg.add(box(W * 0.7, 0.012, mm(len), S.rustDark, 0, -0.01, 0, FLAT));
    for (const s of [-1, 1]) {
      seg.add(box(0.004, 0.004, mm(len), S.rust, s * W / 2, 0.034, 0, FLAT));
      const n = Math.max(2, Math.round(len / 0.03));
      for (let j = 0; j <= n; j++) seg.add(box(0.003, 0.03, 0.003, S.rustDark, s * W / 2, 0.019, mm(-len / 2 + (j / n) * len), FLAT));
      // the truss under the deck: a zigzag of rusty bars
      for (let j = 0; j < n; j++) {
        const za = -len / 2 + (j / n) * len;
        const zb = -len / 2 + ((j + 1) / n) * len;
        seg.add(beam([s * W * 0.35, -0.012, za], [s * W * 0.35, -0.04, (za + zb) / 2], 0.003, S.rust));
        seg.add(beam([s * W * 0.35, -0.04, (za + zb) / 2], [s * W * 0.35, -0.012, zb], 0.003, S.rust));
      }
    }
    g.add(seg);
  }
  // The towers: three rusted legs splayed out under each corner of the walk.
  path.forEach(([x, z], i) => {
    const r = 0.04;
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * TAU + i;
      g.add(beam([x + Math.sin(a) * r, 0, z + Math.cos(a) * r], [x + Math.sin(a) * 0.012, h - 0.01, z + Math.cos(a) * 0.012], 0.006, S.rustDark));
    }
    g.add(cyl(0.02, 0.02, 0.008, 6, S.rust, x, h - 0.02, z, FLAT));
    g.add(cyl(0.032, 0.036, 0.008, 6, '#cfc6b4', x, 0, z, FLAT));
  });
  // The stair tower at the start: a square cage with flights zigzagging up.
  const [sx, sz] = path[0];
  const st = group(sx - 0.06, 0, sz);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) st.add(blk(0.005, h + 0.03, 0.005, S.rustDark, dx * 0.03, 0, dz * 0.03));
  for (let k = 0; k < 6; k++) st.add(box(0.06, 0.004, 0.024, S.deck, 0, mm((k + 1) * (h / 6)), k % 2 ? 0.015 : -0.015, { r: [0, 0, k % 2 ? 0.35 : -0.35], noCast: true }));
  g.add(st);
  // People on the walk, looking over the rail, one with binoculars.
  const coats = ['#ff8fb0', '#2f6fd0', '#ffcb47', '#7a5cc9'];
  for (let i = 0; i < 3; i++) {
    const k = (i + 0.5 + Q() * 0.3) / 3;
    const L = path.length - 1;
    const u = k * L;
    const j = Math.min(L - 1, Math.floor(u));
    const f = u - j;
    const [x0, z0] = path[j];
    const [x1, z1] = path[j + 1];
    const p = group(lerp(x0, x1, f), h + 0.004, lerp(z0, z1, f));
    p.add(...personParts(coats[(i + seed) % 4], { head: SKIN[i % 3] }));
    p.scale.setScalar(0.8);
    g.add(p);
    if (i === 1) g.add(box(0.014, 0.008, 0.01, S.black, lerp(x0, x1, f), h + 0.1, lerp(z0, z1, f) + 0.02, FLAT));
  }
  return g;
}

/** A giant waterlily pad: a green disc with its rim turned up, red underneath, a notch in it. */
function padParts(r, x = 0, z = 0, ry = 0) {
  const g = group(x, 0, z);
  g.rotation.y = ry;
  g.add(P(turned([[0, 0.0], [mm(r * 0.92), 0.0], [mm(r * 0.98), 0.004], [mm(r), mm(Math.max(0.01, r * 0.12))], [mm(r * 0.97), mm(Math.max(0.011, r * 0.13))], [mm(r * 0.9), 0.004], [0, 0.004]], 12), S.pad));
  g.add(P(G.tor(mm(r * 0.99), 0.003, 3, 12), S.padRim, 0, mm(Math.max(0.006, r * 0.07)), 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.add(box(0.002, 0.002, mm(r * 0.8), S.padDark, mm(Math.sin(a) * r * 0.42), 0.005, mm(Math.cos(a) * r * 0.42), { r: [0, a, 0], noCast: true }));
  }
  return g;
}

/** A waterlily flower: white petals round a gold heart, open by `k` (0 a bud, 1 wide). */
function lilyParts(open = 1, pink = false) {
  const out = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const tilt = lerp(0.15, 1.15, open) + (i % 2) * 0.12;
    const p = group(0, 0, 0);
    p.rotation.y = a;
    const petal = box(0.014, 0.003, 0.034, i % 2 && pink ? S.lilyPink : S.lily, 0, 0.0, 0.017);
    const hinge = group(0, 0, 0);
    hinge.rotation.x = -tilt;
    hinge.add(petal);
    p.add(hinge);
    out.push(p);
  }
  out.push(ball(0.012, S.lilyHeart, 0, 0.008, 0, FLAT));
  return out;
}

/** Giant waterlily pads afloat, of several sizes, with a flower or two. Floats. */
export function slLilyPads({ n = 6, spread = 0.2, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Q();
    const d = spread * (0.3 + Q() * 0.7);
    const r = mm(0.035 + Q() * 0.03);
    g.add(padParts(r, mm(Math.sin(a) * d), mm(Math.cos(a) * d), Q() * TAU));
    if (i % 3 === 1) {
      const f = group(mm(Math.sin(a) * d + 0.02), 0.006, mm(Math.cos(a) * d - 0.02));
      f.add(...lilyParts(0.4 + Q() * 0.6, i % 2 === 0));
      g.add(f);
    }
  }
  return g;
}
slLilyPads.level = 'water';

/**
 * A herbaceous border along X, `length` long and about 0.1 deep, edged with low box: by seed one of
 * several plantings (lupins, alliums and grasses; red-hot pokers and sunflowers; lavender and roses;
 * foxgloves and ferns), the tall ones at the back, a fork stuck in the soil, a robin on its handle.
 */
export function slBorder({ length = 0.5, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed);
  const D = 0.1;
  g.add(blk(length, 0.01, D, '#7a5a3e', 0, 0, 0));
  for (const s of [-1, 1]) g.add(blk(length, 0.016, 0.014, '#2f8f4a', 0, 0, s * (D / 2 - 0.004)));
  const kind = seed % 4;
  const n = Math.round(length / 0.028);
  for (let i = 0; i < n; i++) {
    const x = mm(-length / 2 + (i + 0.5) * (length / n));
    const back = mm(-0.022 + (Q() - 0.5) * 0.01);
    const front = mm(0.02 + (Q() - 0.5) * 0.01);
    if (kind === 0) {
      const c = pick(Q, ['#8f6fd0', '#ff8fb0', '#ffcb47', '#5f7ae8']);
      g.add(cyl(0.012, 0.012, 0.012, 6, S.leafDark, x, 0.01, back, FLAT));
      g.add(cone(0.009, 0.06 + Q() * 0.02, 5, c, x, 0.02, back));
      if (i % 2) {
        g.add(cyl(0.0015, 0.0015, 0.04, 3, S.leafDark, x, 0.01, front, FLAT));
        g.add(ball(0.011, '#b48cff', x, 0.055, front, FLAT));
      } else g.add(cone(0.012, 0.03, 4, '#c9d77a', x, 0.01, front, FLAT));
    } else if (kind === 1) {
      if (i % 3 === 0) {
        g.add(cyl(0.002, 0.003, 0.09, 4, S.leafDark, x, 0.01, back, FLAT));
        g.add(cyl(0.018, 0.018, 0.005, 8, '#ffcb47', x, 0.1, back, { r: [0.5, 0, 0], noCast: true }));
        g.add(cyl(0.008, 0.008, 0.007, 6, '#6b4a30', x, 0.101, back + 0.002, { r: [0.5, 0, 0], noCast: true }));
      } else {
        g.add(cyl(0.0015, 0.0015, 0.045, 3, S.leafDark, x, 0.01, back, FLAT));
        g.add(cone(0.007, 0.03, 5, '#ff7a2f', x, 0.05, back));
        g.add(cyl(0.006, 0.007, 0.006, 5, '#ffd24d', x, 0.048, back, FLAT));
      }
      g.add(ball(0.013, i % 2 ? '#ff5d6c' : '#ffa34d', x, 0.02, front, null, 5, 3));
    } else if (kind === 2) {
      g.add(P(G.sph(1, 6, 3), '#9a7ad8', x, 0.018, back, { s: [0.016, 0.022, 0.016] }));
      for (let j = 0; j < 3; j++) g.add(cyl(0.0012, 0.0012, 0.02, 3, '#7a5ac0', x + (j - 1) * 0.006, 0.03, back, FLAT));
      g.add(ball(0.012, '#5fae58', x, 0.018, front, null, 5, 3));
      if (i % 2) g.add(ball(0.007, i % 4 === 1 ? '#ff6f8f' : S.white, x + 0.004, 0.03, front, FLAT));
    } else {
      g.add(cyl(0.002, 0.002, 0.06, 3, S.leafDark, x, 0.01, back, FLAT));
      for (let j = 0; j < 4; j++) g.add(P(G.cone(0.005, 0.01, 4), i % 2 ? '#d86fc0' : '#f4b0e0', x, mm(0.03 + j * 0.01), back + 0.004, { r: [Math.PI, 0, 0], noCast: true }));
      g.add(cone(0.016, 0.02, 5, '#4fae4a', x, 0.01, front, FLAT));
    }
  }
  // A fork left in the soil, a robin on its handle.
  const fx = mm(length * (Q() - 0.5) * 0.6);
  g.add(cyl(0.002, 0.002, 0.07, 3, S.wood, fx, 0.0, 0, FLAT));
  g.add(box(0.016, 0.004, 0.004, S.wood, fx, 0.07, 0, FLAT));
  g.add(lump('#8a5a3a', fx, 0.08, 0, 0.007, 0.007, 0.006, FLAT));
  g.add(lump('#ff6a3a', fx + 0.003, 0.078, 0.0, 0.004, 0.005, 0.005, FLAT));
  return g;
}

/**
 * Kew's gate on its green: two stone piers with lions on top, wrought-iron gates folded open with
 * gilded scrolls, a lamp over the middle, a ticket hut. Along X, about 0.4 wide.
 */
export function slKewGate() {
  const g = group();
  for (const s of [-1, 1]) {
    const x = s * 0.1;
    g.add(blk(0.04, 0.12, 0.04, S.portland, x, 0, 0));
    g.add(blk(0.048, 0.01, 0.048, S.portlandShade, x, 0.12, 0));
    g.add(lump('#f0d890', x, 0.145, 0, 0.012, 0.014, 0.018));
    g.add(ball(0.01, '#f0d890', x, 0.162, 0.012));
    g.add(P(G.ico(0.014, 0), '#e0b84a', x, 0.162, 0.006, FLAT));
    // the railing out to either side
    for (let i = 0; i < 6; i++) {
      const rx = mm(x + s * (0.035 + i * 0.016));
      g.add(blk(0.003, 0.07, 0.003, S.black, rx, 0, 0, FLAT));
      g.add(cone(0.004, 0.01, 4, gold(), rx, 0.07, 0, FLAT));
    }
    g.add(box(0.1, 0.004, 0.004, S.black, x + s * 0.075, 0.055, 0, FLAT));
    // the gate leaf, folded open inward
    const leaf = group(s * 0.08, 0, 0);
    leaf.rotation.y = s * 1.3;
    leaf.add(box(0.075, 0.004, 0.004, S.black, -s * 0.0375, 0.1, 0, FLAT));
    leaf.add(box(0.075, 0.004, 0.004, S.black, -s * 0.0375, 0.01, 0, FLAT));
    for (let i = 0; i < 5; i++) leaf.add(box(0.003, 0.09, 0.003, S.black, -s * mm(0.008 + i * 0.016), 0.055, 0, FLAT));
    leaf.add(P(G.tor(0.014, 0.002, 3, 8), gold(), -s * 0.0375, 0.07, 0, FLAT));
    g.add(leaf);
  }
  // The overthrow: an iron arch between the piers with a gilded crown and the lamp.
  g.add(P(bar([[-0.08, 0.12, 0], [-0.04, 0.16, 0], [0, 0.17, 0], [0.04, 0.16, 0], [0.08, 0.12, 0]], 0.003, { sides: 3 }), S.black, 0, 0, 0, FLAT));
  g.add(P(G.tor(0.016, 0.0025, 3, 10), gold(), 0, 0.15, 0, FLAT));
  g.add(cyl(0.012, 0.008, 0.016, 5, gold(), 0, 0.172, 0));
  for (let i = 0; i < 5; i++) g.add(ball(0.003, gold(), mm((i - 2) * 0.005), 0.19, 0, FLAT));
  g.add(cyl(0.008, 0.01, 0.022, 6, lit(), 0, 0.105, 0, FLAT));
  // The ticket hut beside it.
  const hut = group(0.27, 0, 0.02);
  hut.add(blk(0.07, 0.07, 0.06, '#2f7d4a', 0, 0, 0));
  hut.add(P(ridgeRoof(0.08, 0.07, 0.03), '#f4ead6', 0, 0.07, 0));
  hut.add(box(0.04, 0.025, 0.004, lit(), 0, 0.045, 0.031, FLAT));
  hut.add(ball(0.012, SKIN[2], 0, 0.046, 0.024), cyl(0.013, 0.013, 0.005, 7, '#2f7d4a', 0, 0.057, 0.024, FLAT));
  g.add(hut);
  return g;
}

// ================================================================ Crystal Palace: the smaller things

/** A sphinx lying on its pedestal, a lion's body and a pharaoh's headcloth. Facing +z. */
function sphinxParts(x, z, ry = 0) {
  const g = group(x, 0, z);
  g.rotation.y = ry;
  g.add(blk(0.05, 0.03, 0.08, S.sphinxShade, 0, 0, 0));
  g.add(blk(0.056, 0.006, 0.086, S.sphinx, 0, 0.03, 0, FLAT));
  g.add(lump(S.sphinx, 0, 0.05, -0.012, 0.018, 0.016, 0.03));
  for (const s of [-1, 1]) g.add(box(0.01, 0.01, 0.04, S.sphinx, s * 0.01, 0.041, 0.024));
  g.add(lump(S.sphinx, 0, 0.07, 0.014, 0.013, 0.018, 0.012));
  g.add(P(G.cone(0.02, 0.026, 4), S.sphinxShade, 0, 0.078, 0.01, { r: [0, Math.PI / 4, 0], s: [1, 1, 0.8] }));
  g.add(ball(0.009, S.sphinx, 0, 0.074, 0.022, FLAT));
  g.add(lump(S.sphinx, 0, 0.044, -0.05, 0.004, 0.004, 0.018, FLAT));
  return g;
}

/**
 * The ghost of the Crystal Palace: its Italian terrace still there, a long retaining wall with a
 * balustrade (broken here and there), a grand stair down the middle, sphinxes guarding the steps,
 * headless statues on their pedestals, Paxton's great bust; and over it, drawn in thin white
 * iron as if remembered, the outline of the glass palace: columns, the long roof line and the
 * great round transept arch. Along X, `length` long, about 0.24 deep; the arch 0.46 tall.
 */
export function slPalaceTerrace({ length = 1.9 } = {}) {
  const g = group();
  const L = length;
  const TH = 0.05;
  const D = 0.2;
  const ghost = '#f2f6ff';
  // The upper terrace, its paving and the front wall with its piers.
  g.add(blk(L, TH, D, S.sphinxShade, 0, 0, -D / 2));
  g.add(box(L - 0.01, 0.004, D - 0.02, '#efe6d0', 0, TH + 0.002, -D / 2, FLAT));
  for (let i = 0; i < 12; i++) g.add(box(0.004, 0.0045, D - 0.03, '#d9cdb0', mm(-L / 2 + (i + 0.5) * (L / 12)), TH + 0.002, -D / 2, FLAT));
  const SW = 0.22;
  for (let i = 0; i <= 16; i++) {
    const x = mm(-L / 2 + i * (L / 16));
    if (Math.abs(x) < SW / 2) continue;
    g.add(blk(0.024, TH + 0.008, 0.016, S.sphinx, x, 0, 0.0));
  }
  // The balustrade along the front, with gaps where it has fallen, a few balusters lying about.
  const gaps = [[-0.62, 0.08], [0.45, 0.06], [0.82, 0.05]];
  const fallen = (x) => gaps.some(([c, w]) => Math.abs(x - c) < w / 2);
  for (const s of [-1, 1]) {
    const x0 = s * SW / 2;
    const x1 = s * L / 2;
    const n = Math.round(Math.abs(x1 - x0) / 0.014);
    for (let i = 0; i <= n; i++) {
      const x = mm(x0 + (x1 - x0) * (i / n));
      if (fallen(x)) continue;
      g.add(cyl(0.003, 0.0045, 0.022, 4, S.sphinx, x, TH, -0.004, FLAT));
    }
  }
  for (const [c, w] of gaps) {
    g.add(cyl(0.003, 0.0045, 0.022, 4, S.sphinx, c, 0.004, 0.03, { r: [0, 0, RIGHT], noCast: true }));
  }
  // The rail on top, in runs between the gaps and the stair.
  const runs = [];
  const cuts = [[-SW / 2, SW / 2], ...gaps.map(([c, w]) => [c - w / 2, c + w / 2])].sort((a, b) => a[0] - b[0]);
  let at = -L / 2;
  for (const [a, b] of cuts) {
    if (a > at) runs.push([at, a]);
    at = Math.max(at, b);
  }
  if (at < L / 2) runs.push([at, L / 2]);
  for (const [a, b] of runs) g.add(box(mm(b - a), 0.006, 0.014, S.sphinx, mm((a + b) / 2), TH + 0.025, -0.004));
  // The grand stair down the middle, and its side walls.
  for (let k = 0; k < 6; k++) g.add(blk(SW, mm(TH - k * (TH / 6)), 0.018, k % 2 ? S.sphinx : '#e0d4b8', 0, 0, mm(0.009 + k * 0.018)));
  for (const s of [-1, 1]) g.add(blk(0.016, TH + 0.02, 0.11, S.sphinxShade, s * (SW / 2 + 0.008), 0, 0.05));
  // Sphinxes: a pair at the foot of the stair, another pair at the ends of the terrace.
  g.add(sphinxParts(-SW / 2 - 0.045, 0.08, 0), sphinxParts(SW / 2 + 0.045, 0.08, 0));
  const top = group(0, TH, 0);
  top.add(sphinxParts(-L / 2 + 0.07, -0.05, 0), sphinxParts(L / 2 - 0.07, -0.05, 0));
  // Headless statues on pedestals along the terrace, and Paxton's great bust.
  for (const [x, z, k] of [[-0.48, -0.06, 0], [-0.3, -0.07, 1], [0.3, -0.07, 2], [0.58, -0.06, 0]]) {
    top.add(blk(0.03, 0.05, 0.03, S.sphinxShade, x, 0, z));
    top.add(blk(0.036, 0.006, 0.036, S.sphinx, x, 0.05, z, FLAT));
    if (k === 2) {
      top.add(box(0.016, 0.004, 0.034, S.sphinx, x + 0.024, 0.002, z + 0.012, { r: [0, 0.4, 0] }));
    } else {
      top.add(cyl(0.01, 0.014, 0.05, 6, S.sphinx, x, 0.056, z));
      if (k === 1) top.add(box(0.03, 0.006, 0.006, S.sphinx, x + 0.01, 0.09, z, { r: [0, 0, 0.6], noCast: true }));
    }
  }
  top.add(blk(0.05, 0.09, 0.05, S.sphinxShade, 0.12, 0, -0.13));
  top.add(lump(S.sphinx, 0.12, 0.11, -0.13, 0.03, 0.02, 0.024));
  top.add(ball(0.034, S.sphinx, 0.12, 0.15, -0.128, null, 8, 6));
  top.add(lump(S.sphinx, 0.12, 0.13, -0.1, 0.018, 0.014, 0.008, FLAT));
  g.add(top);
  // The ghost: thin white iron, the columns of the nave, the eaves line, the transept arch.
  const GZ = -0.1;
  const colH = 0.2;
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const x = mm(-L / 2 + 0.05 + i * ((L - 0.1) / n));
    for (const dz of [-0.06, 0.06]) top.add(blk(0.005, colH, 0.005, ghost, x, 0, GZ + dz, FLAT));
  }
  for (const dz of [-0.06, 0.06]) top.add(box(L - 0.1, 0.005, 0.005, ghost, 0, colH, GZ + dz, FLAT));
  for (let i = 0; i <= n; i += 2) {
    const x = mm(-L / 2 + 0.05 + i * ((L - 0.1) / n));
    top.add(P(bar([[x, colH, GZ - 0.06], [x, colH + 0.04, GZ - 0.03], [x, colH + 0.05, GZ], [x, colH + 0.04, GZ + 0.03], [x, colH, GZ + 0.06]], 0.0025, { sides: 3 }), ghost, 0, 0, 0, FLAT));
  }
  const R = 0.2;
  const arch = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    arch.push([mm(Math.cos(a) * R), mm(colH + Math.sin(a) * R * 1.25), 0]);
  }
  for (const dz of [-0.07, 0.07]) top.add(P(bar(arch, 0.004, { sides: 3 }), ghost, 0, 0, GZ + dz, FLAT));
  for (let i = 1; i < 10; i += 2) top.add(box(0.004, 0.004, 0.14, ghost, arch[i][0], arch[i][1], GZ, FLAT));
  for (const sx of [-1, 1]) top.add(blk(0.006, colH, 0.006, ghost, sx * R, 0, GZ - 0.07, FLAT), blk(0.006, colH, 0.006, ghost, sx * R, 0, GZ + 0.07, FLAT));
  // A flag on the arch's crown.
  top.add(blk(0.003, 0.05, 0.003, ghost, 0, colH + R * 1.25, GZ, FLAT));
  top.add(box(0.03, 0.018, 0.002, S.red, 0.016, colH + R * 1.25 + 0.04, GZ, FLAT));
  return g;
}

/**
 * The transmitter mast on the hill: a tall tapering lattice of grey steel on four splayed legs,
 * cross-braced all the way up, two galleries, aerials at the top and red warning lamps. About 0.22
 * across at the foot and 1.25 tall.
 */
export function slMast() {
  const g = group();
  const H = 1.08;
  const B = 0.1;
  const T = 0.016;
  const halfAt = (y) => {
    const k = y / H;
    return B * (1 - k) ** 1.6 + T * k;
  };
  const levels = [0, 0.1, 0.2, 0.31, 0.42, 0.53, 0.64, 0.75, 0.86, 0.97, H];
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i];
    const y1 = levels[i + 1];
    const a = halfAt(y0);
    const b = halfAt(y1);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(beam([sx * a, y0, sz * a], [sx * b, y1, sz * b], 0.008, S.mastDark, {}));
    // the four sides: an X of bracing and a ring at the top of the panel
    for (let k = 0; k < 4; k++) {
      const c0 = [[-1, 1], [1, 1], [1, -1], [-1, -1]][k];
      const c1 = [[-1, 1], [1, 1], [1, -1], [-1, -1]][(k + 1) % 4];
      g.add(beam([c0[0] * a, y0, c0[1] * a], [c1[0] * b, y1, c1[1] * b], 0.004, S.mast));
      g.add(beam([c1[0] * a, y0, c1[1] * a], [c0[0] * b, y1, c0[1] * b], 0.004, S.mast));
      g.add(beam([c0[0] * b, y1, c0[1] * b], [c1[0] * b, y1, c1[1] * b], 0.004, S.mast));
    }
  }
  // Galleries, the feet, the aerials, the lamps.
  for (const y of [0.42, 0.86]) {
    const r = halfAt(y) + 0.02;
    g.add(box(r * 2, 0.004, r * 2, S.mastDark, 0, y, 0, FLAT));
    for (const s of [-1, 1]) {
      g.add(box(r * 2, 0.003, 0.003, S.mast, 0, y + 0.018, s * r, FLAT));
      g.add(box(0.003, 0.003, r * 2, S.mast, s * r, y + 0.018, 0, FLAT));
    }
    g.add(ball(0.007, glow('#ff4a3a', '#ff2a1a', 0.9), halfAt(y) + 0.01, y + 0.01, 0, FLAT));
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(blk(0.03, 0.016, 0.03, '#cfc6b4', sx * B, 0, sz * B));
  g.add(cyl(0.006, 0.008, 0.16, 6, S.mast, 0, H, 0));
  for (const y of [H + 0.04, H + 0.09]) for (const s of [-1, 1]) g.add(box(0.05, 0.004, 0.004, S.mastDark, s * 0.02, y, 0, { r: [0, s * 0.6, 0], noCast: true }));
  g.add(ball(0.009, glow('#ff4a3a', '#ff2a1a', 0.9), 0, H + 0.165, 0, FLAT));
  // A hut at its foot and a pigeon pair on the lowest gallery rail.
  g.add(blk(0.06, 0.05, 0.05, '#c9c2b0', 0.0, 0, 0.0));
  g.add(blk(0.066, 0.006, 0.056, '#8a8a96', 0.0, 0.05, 0.0));
  return g;
}

/** A round hedge maze: rings of hedge with a gap in each, cross walls, a gravel floor, a seat at the heart. */
export function slRoundMaze({ r = 0.2, seed = 1 } = {}) {
  const g = group();
  const h = 0.045;
  const w = 0.018;
  g.add(cyl(r + 0.01, r + 0.01, 0.005, 20, S.gravel, 0, 0, 0, FLAT));
  const rings = [r, r * 0.72, r * 0.44];
  rings.forEach((R, i) => {
    const gap = 0.5 / (i + 1.4);
    const start = (seed + i * 2.3) % TAU;
    const prof = [[R - w / 2, 0], [R + w / 2, 0], [R + w / 2, h], [R - w / 2, h], [R - w / 2, 0]].map(([a, b]) => [mm(a), mm(b)]);
    g.add(P(turned(prof, 20, TAU - gap, start), i % 2 ? S.hedgeDark : S.hedge));
    g.add(P(turned([[mm(R - w / 2 + 0.002), h], [mm(R + w / 2 - 0.002), h]], 20, TAU - gap, start), S.hedgeTop, 0, 0.001, 0, FLAT));
    for (const a of [start, start + TAU - gap]) g.add(blk(w, h, w, S.hedge, mm(Math.sin(a) * R), 0, mm(Math.cos(a) * R)));
    // a cross wall between this ring and the next, off to one side of the gap
    if (i < rings.length - 1) {
      const a = start + Math.PI;
      const R2 = rings[i + 1];
      const m = (R + R2) / 2;
      const p = blk(w, h, mm(R - R2), S.hedgeDark, mm(Math.sin(a) * m), 0, mm(Math.cos(a) * m));
      p.rotation.y = a;
      g.add(p);
    }
  });
  // The heart: a stone seat round a little tree.
  g.add(cyl(0.04, 0.042, 0.012, 10, S.sphinx, 0, 0, 0));
  g.add(cyl(0.004, 0.006, 0.05, 5, '#7a5a44', 0, 0.012, 0));
  g.add(P(G.ico(0.03, 1), '#ff9cc0', 0, 0.075, 0));
  return g;
}

// ================================================================ T: the waterlily scene

/** Where things stand on Kew's face (sl.py KEW_POND and the props round it). */
const KEW = {
  padStart: [-0.18, 0.6], padEnd: [0.04, 0.44], padHome: [0.16, 0.48], child0: [-0.18, 0.765], parent: [-0.31, 0.775],
  childOff: [0.29, 0.57], parentRun: [[-0.31, 0.775], [0.1, 0.775], [0.37, 0.61]],
  gardenerPath: [[0.5, 0.2], [0.42, 0.35], [0.345, 0.47]],
};

/** A peg person with arms that the scene can move: { g, arms: [left, right] }, feet on its origin. */
function armedPerson(key, body, { head = SKIN[0], hat = null, brim = null, scale = 1 } = {}) {
  const g = live(group());
  const fig = fuse(`${key}|body`, () => {
    const parts = personParts(body, { head, hat });
    if (brim) parts.push(P(G.cyl(0.05, 0.05, 0.005, 9), brim, 0, 0.148, 0, FLAT));
    return parts;
  });
  g.add(fig);
  const arms = [-1, 1].map((s) => {
    const a = live(group(s * 0.026, 0.085, 0));
    a.add(fuse(`${key}|arm`, () => [P(G.box(0.012, 0.05, 0.012), body, 0, -0.022, 0), P(G.sph(0.008, 5, 4), head, 0, -0.05, 0, FLAT)]));
    g.add(a);
    return a;
  });
  g.scale.setScalar(scale);
  return { g, arms };
}

/**
 * Kew's little scene: the giant waterlily by the shore opens its flower; a child hops onto the pad
 * for a photograph, the flash goes, and the pad drifts off across the pond with the child waving;
 * the gardener comes down the vista, reaches out with his long rake, hooks the rim and draws it
 * back to the bank, and the child hops off into a hug. Then the pad rocks gently in the calm.
 */
export function slKewScene() {
  const g = group();
  // The pad and its flower: one figure that drifts, the petals of the flower opening on it.
  const pad = live(group());
  pad.add(padParts(0.075));
  const flower = live(group(0.03, 0.006, -0.03));
  const petals = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const p = group(0, 0, 0);
    p.rotation.y = a;
    const hinge = live(group(0, 0, 0.004));
    hinge.add(P(G.box(0.016, 0.003, 0.036), i % 2 ? S.lilyPink : S.lily, 0, 0, 0.018, FLAT));
    p.add(hinge);
    flower.add(p);
    petals.push(hinge);
  }
  flower.add(ball(0.011, S.lilyHeart, 0, 0.008, 0, FLAT));
  pad.add(flower);
  g.add(pad);
  // The child, the parent with a camera, the flash, the gardener and his rake.
  const child = armedPerson('slKewChild', '#ff8fb0', { head: SKIN[1], scale: 0.62 });
  g.add(child.g);
  const parent = armedPerson('slKewParent', '#2f6fd0', { head: SKIN[0] });
  g.add(parent.g);
  const camera = live(P(G.box(0.02, 0.014, 0.012), S.black, 0, 0, 0, FLAT));
  g.add(camera);
  const flash = ghost(live(ball(0.02, glow('#ffffff', '#fffbe0', 1.2), 0, 0, 0, FLAT)));
  g.add(flash);
  const gardener = armedPerson('slKewGardener', '#3f7d4a', { head: SKIN[2], hat: '#e8c870', brim: '#e8c870' });
  g.add(gardener.g);
  const rake = live(group());
  const RL = 0.29;
  rake.add(fuse('slKewRake', () => [
    P(G.box(0.005, 0.005, RL), S.wood, 0, 0, RL / 2),
    P(G.box(0.05, 0.006, 0.006), S.black, 0, -0.004, RL),
    ...[-0.02, -0.01, 0, 0.01, 0.02].map((x) => P(G.box(0.003, 0.012, 0.003), S.black, x, -0.01, RL)),
  ]));
  rake.rotation.order = 'YXZ';
  g.add(rake);
  const ripple = ghost(live(P(G.tor(0.09, 0.004, 3, 16), '#dff4ff', 0, POND + 0.002, 0, { r: [RIGHT, 0, 0], noCast: true })));
  g.add(ripple);
  span(g, [[-0.3, 0.2, 0.3], [0.55, 0.2, 0.85]]);

  const [PX0, PZ0] = KEW.padStart;
  const [PX1, PZ1] = KEW.padEnd;
  const [CX, CZ] = KEW.child0;
  const [MX, MZ] = KEW.parent;
  const GP = KEW.gardenerPath;
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const face = (o, dx, dz) => {
    o.rotation.y = Math.atan2(dx, dz);
  };
  const PADY = POND + 0.003;

  const [HX, HZ] = KEW.padHome;
  const [OX, OZ] = KEW.childOff;
  const RUN = KEW.parentRun;
  const RUNL = pathLength(RUN);

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- the pad: out (3.0 to 5.6), hooked, drawn in to the east bank (6.3 to 8.3), rocking always
    let px = PX0;
    let pz = PZ0;
    let spin = 0;
    if (s >= 3.0 && s < 6.3) {
      const k = smooth((s - 3.0) / 2.6);
      px = lerp(PX0, PX1, k);
      pz = lerp(PZ0, PZ1, k);
      spin = k * 1.6;
    } else if (s >= 6.3) {
      const k = smooth((s - 6.3) / 2.0);
      px = lerp(PX1, HX, k);
      pz = lerp(PZ1, HZ, k);
      spin = 1.6 + k * 0.4;
    }
    pad.position.set(px, PADY + Math.sin(t * 1.6) * 0.0015, pz);
    pad.rotation.set(Math.sin(t * 1.3) * 0.02, spin + Math.sin(t * 0.4) * 0.05, Math.cos(t * 1.1) * 0.02);
    // ---- the flower: a bud until the face is done, open by 1.5 s
    const open = s < 0 ? 0 : smooth(s / 1.5);
    for (const p of petals) p.rotation.x = -lerp(0.2, 1.25, open);
    flower.scale.setScalar(lerp(0.7, 1, open));
    // ---- the child: waits, hops on (1.5 to 2.1), sits and waves, hops off to the east bank (8.4 to 9.0)
    const c = child.g;
    c.rotation.set(0, 0, 0);
    c.scale.set(0.62, 0.62, 0.62);
    for (const arm of child.arms) arm.rotation.set(0, 0, 0);
    if (s < 1.5) {
      c.position.set(CX, 0, CZ);
      face(c, 0, -1);
    } else if (s < 2.1) {
      const h = (s - 1.5) / 0.6;
      c.position.set(lerp(CX, PX0, h), lerp(0, PADY + 0.006, h) + Math.sin(h * Math.PI) * 0.06, lerp(CZ, PZ0, h));
      face(c, 0, -1);
      child.arms[0].rotation.z = -h * 2.4;
      child.arms[1].rotation.z = h * 2.4;
    } else if (s < 8.4) {
      c.position.set(px, PADY + 0.006, pz);
      c.scale.set(0.62, 0.5, 0.62);
      c.rotation.y = Math.PI * 0.75 + (spin - 1.0) * 0.4;
      if (s > 3.2 && s < 7.8) child.arms[1].rotation.z = 2.4 + Math.sin(t * 12) * 0.5;
      else if (s < 3.0) child.arms[0].rotation.z = -2.2 * hump(s, 2.1, 3.0);
    } else if (s < 9.0) {
      const h = (s - 8.4) / 0.6;
      c.position.set(lerp(px, OX, h), lerp(PADY + 0.006, 0, h) + Math.sin(h * Math.PI) * 0.06, lerp(pz, OZ, h));
      face(c, OX - px, OZ - pz);
    } else {
      c.position.set(OX, 0, OZ);
      face(c, 0, 1);
      const hug = hump(s, 9.0, 11.0);
      child.arms[0].rotation.x = -hug * 1.4;
      child.arms[1].rotation.x = -hug * 1.4;
    }
    // ---- the parent: the photograph (2.2 to 3.2), alarm, a run round the pond (6.0 to 8.6), a hug
    const p = parent.g;
    for (const arm of parent.arms) arm.rotation.set(0, 0, 0);
    p.position.set(MX, 0, MZ);
    face(p, PX0 - MX, PZ0 - MZ);
    const snap = hump(s, 2.1, 3.4);
    parent.arms[0].rotation.x = -snap * 1.5;
    parent.arms[1].rotation.x = -snap * 1.5;
    if (s > 3.4 && s < 6.0) {
      const alarm = hump(s, 3.4, 6.4);
      parent.arms[0].rotation.z = -alarm * 2.6;
      parent.arms[1].rotation.z = alarm * 2.6;
      p.position.y = Math.abs(Math.sin(t * 7)) * 0.012 * alarm;
    } else if (s >= 6.0 && s < 8.6) {
      along(RUN, smooth((s - 6.0) / 2.6) * RUNL, at);
      p.position.set(at.x, Math.abs(Math.sin(s * 24)) * 0.014, at.z);
      p.rotation.set(0.15, at.heading, 0);
    } else if (s >= 8.6) {
      const [ex, ez] = RUN[RUN.length - 1];
      p.position.set(ex, 0, ez);
      face(p, 0, -1);
      const hug = hump(s, 9.0, 11.0);
      parent.arms[0].rotation.x = -hug * 1.2;
      parent.arms[1].rotation.x = -hug * 1.2;
    }
    const a = p.rotation.y;
    camera.visible = snap > 0.2;
    camera.position.set(p.position.x + Math.sin(a) * 0.035, 0.115, p.position.z + Math.cos(a) * 0.035);
    camera.rotation.set(0, a, 0);
    flash.visible = s > 2.75 && s < 2.95;
    flash.position.set(camera.position.x, camera.position.y + 0.012, camera.position.z);
    // ---- the gardener: down the vista (4.0 to 5.4), rake out (5.4 to 6.1), draw in (6.3 to 8.3), up
    const gd = gardener.g;
    const L = pathLength(GP);
    const walk = s < 4.0 ? 0 : clamp01((s - 4.0) / 1.4);
    along(GP, walk * L, at);
    gd.position.set(at.x, walk > 0 && walk < 1 ? Math.abs(Math.sin(s * 22)) * 0.01 : 0, at.z);
    const gx = at.x;
    const gz = at.z;
    const toPad = Math.atan2(px - gx, pz - gz);
    if (walk < 1) gd.rotation.set(0, at.heading, 0);
    else gd.rotation.set(0, toPad, 0);
    const yaw = gd.rotation.y;
    const reach = s < 5.4 ? 0 : s < 6.1 ? smooth((s - 5.4) / 0.7) : s < 8.3 ? 1 : 1 - smooth((s - 8.3) / 0.7);
    // His hands, a little to his right; the rake's head set inside the pad's near rim.
    const sideX = Math.cos(yaw) * -0.03;
    const sideZ = -Math.sin(yaw) * -0.03;
    const hx = gx + Math.sin(yaw) * 0.03 + sideX;
    const hz = gz + Math.cos(yaw) * 0.03 + sideZ;
    const tx = px - Math.sin(toPad) * 0.035;
    const tz = pz - Math.cos(toPad) * 0.035;
    const dy = 0.075 - (PADY + 0.014);
    const pitch = Math.asin(Math.min(1, dy / RL));
    const flat = RL * Math.cos(pitch);
    const dir = Math.atan2(tx - hx, tz - hz);
    const ox = tx - Math.sin(dir) * flat;
    const oz = tz - Math.cos(dir) * flat;
    rake.position.set(lerp(hx, ox, reach), 0.075, lerp(hz, oz, reach));
    rake.rotation.set(lerp(-1.25, pitch, reach), reach > 0 ? dir : yaw, 0);
    gardener.arms[0].rotation.set(-lerp(0.4, 1.3, reach), 0, 0);
    gardener.arms[1].rotation.set(-lerp(0.4, 1.3, reach), 0, 0);
    // ---- a ring of ripples round the pad while it moves
    const moving = (s > 3.0 && s < 5.6) || (s > 6.3 && s < 8.3);
    ripple.visible = moving;
    ripple.position.set(px, POND + 0.002, pz);
    ripple.scale.setScalar(1 + ((t * 0.8) % 1) * 0.4);
  };
  g.userData.tick(STILL);
  return g;
}

// ================================================================ L: the king in the maze

/** Where things stand on Hampton Court's face (sl.py HC_PALACE, HC_MAZE). */
const HCF = { palace: [-0.34, -0.12], maze: [-0.34, 0.64] };

/** A little crown: a gold band with five points and a red cap, upright, about 0.04 across. */
function crownParts() {
  const out = [
    P(G.cyl(0.018, 0.016, 0.014, 10), S.gold, 0, 0.007, 0),
    P(G.sph(0.014, 7, 4), '#c0262c', 0, 0.012, 0, { s: [1, 0.8, 1] }),
    P(G.tor(0.017, 0.0025, 3, 10), S.white, 0, 0.002, 0, { r: [RIGHT, 0, 0] }),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    out.push(P(G.cone(0.005, 0.012, 4), S.gold, mm(Math.sin(a) * 0.016), 0.019, mm(Math.cos(a) * 0.016)));
    out.push(P(G.sph(0.0035, 5, 3), i % 2 ? '#2f6fd0' : '#2fb85a', mm(Math.sin(a) * 0.0175), 0.007, mm(Math.cos(a) * 0.0175), FLAT));
  }
  out.push(P(G.sph(0.004, 5, 3), S.gold, 0, 0.024, 0, FLAT));
  return out;
}

/**
 * Hampton Court's little scene: the king stands in his gateway; he sneezes, his crown flies off and
 * rolls away over the moat bridge and into the maze, threading every turn as if it knew the way,
 * and out at the far side. He runs after it, takes three wrong turns into dead ends (and stops
 * each time, baffled), until the maze keeper on his stand points the way; out he comes, picks the
 * crown up off the gravel and puts it back on, and stands there pleased with himself.
 */
export function slMazeScene() {
  const g = group();
  const [MX, MZ] = HCF.maze;
  const { cols, rows, cell } = MAZE;
  const { way, wrong, at } = mazePlan();
  const W = cols * cell;
  const D = rows * cell;
  const cellAt = ([c, r]) => {
    const [x, z] = at(c, r);
    return [mm(MX + x), mm(MZ + z)];
  };
  const doorX = MX + at(Math.floor(cols / 2), 0)[0];
  const north = MZ - D / 2;
  const south = MZ + D / 2;
  const gate = [doorX, 0.165];
  // The crown's road: off the king's head onto the bridge, in at the north door, the way through, out.
  const crownRoad = [[doorX, 0.24], [doorX, north - 0.04], ...way.map(cellAt), [doorX, south + 0.035], [doorX + 0.02, south + 0.06]];
  // The king's road: the same, with three wrong turns, a stop to scratch his head at each dead end,
  // and a longer one at the last, when the keeper points.
  const legs = [];
  let prev = gate;
  const push = (p, hold = 0, tag = null) => {
    legs.push({ from: prev, to: p, hold, tag });
    prev = p;
  };
  push([doorX, north - 0.04]);
  way.forEach((cellIJ, i) => {
    push(cellAt(cellIJ));
    const turn = wrong.findIndex((w) => w.i === i);
    if (turn >= 0) {
      const branch = wrong[turn].branch;
      branch.forEach((b, j) => push(cellAt(b), j === branch.length - 1 ? 0.45 : 0, j === branch.length - 1 ? `dead${turn}` : null));
      for (let j = branch.length - 2; j >= 0; j--) push(cellAt(branch[j]));
      push(cellAt(cellIJ), turn === wrong.length - 1 ? 0.7 : 0, turn === wrong.length - 1 ? 'told' : null);
    }
  });
  push([doorX, south + 0.03]);
  push([doorX + 0.005, south + 0.05], 0);
  const SPEED = 0.5;
  const RUN0 = 1.25;
  let clock = RUN0;
  for (const leg of legs) {
    leg.t0 = clock;
    leg.len = Math.hypot(leg.to[0] - leg.from[0], leg.to[1] - leg.from[1]);
    leg.t1 = clock + leg.len / SPEED;
    clock = leg.t1 + leg.hold;
    leg.t2 = clock;
  }
  const OUT = clock;
  const told = legs.find((l) => l.tag === 'told');
  const crownLen = pathLength(crownRoad);
  const CROWN_SPEED = 0.62;
  const crownStop = 1.1 + crownLen / CROWN_SPEED;
  // The moments worth a look, for stills.
  g.userData.moments = { dead: legs.filter((l) => /^dead/.test(l.tag || '')).map((l) => +l.t1.toFixed(2)), told: +told.t1.toFixed(2), out: +OUT.toFixed(2), crownStop: +crownStop.toFixed(2) };

  // The king: a short man in a wide black bonnet with a white feather, a red and gold robe.
  const king = live(group());
  const kingBody = fuse('slKing', () => [
    P(G.cyl(0.024, 0.036, 0.092, 7), '#c0262c', 0, 0.046, 0),
    P(G.cyl(0.03, 0.03, 0.02, 7), '#ffcb47', 0, 0.082, 0),
    P(G.sph(0.016, 6, 4), '#f4ead6', -0.022, 0.09, 0, FLAT),
    P(G.sph(0.016, 6, 4), '#f4ead6', 0.022, 0.09, 0, FLAT),
    P(G.tor(0.022, 0.003, 3, 10), S.gold, 0, 0.096, 0.004, { r: [1.3, 0, 0], noCast: true }),
    P(G.sph(0.031, 7, 5), SKIN[0], 0, 0.122, 0),
    P(G.box(0.03, 0.016, 0.012), '#b06a3a', 0, 0.105, 0.022, FLAT),
  ]);
  king.add(kingBody);
  const bonnet = live(group(0, 0.15, 0));
  bonnet.add(fuse('slKingBonnet', () => [
    P(G.cyl(0.05, 0.05, 0.006, 10), S.black, 0, 0, 0),
    P(G.cyl(0.03, 0.032, 0.016, 9), S.black, 0, 0.01, 0),
    P(G.box(0.008, 0.004, 0.05), S.white, 0.03, 0.02, -0.01, { r: [0.4, 0.3, 0.3], noCast: true }),
  ]));
  king.add(bonnet);
  const kingArms = [-1, 1].map((s) => {
    const a = live(group(s * 0.03, 0.086, 0));
    a.add(fuse('slKingArm', () => [P(G.box(0.014, 0.05, 0.014), '#c0262c', 0, -0.022, 0), P(G.sph(0.008, 5, 4), SKIN[0], 0, -0.05, 0, FLAT)]));
    king.add(a);
    return a;
  });
  king.scale.setScalar(0.78);
  g.add(king);
  // The crown in a holder whose origin is the crown's middle, so that it can roll on its rim.
  const crown = live(group());
  const crownInner = fuse('slCrown', crownParts);
  crownInner.position.y = -0.012;
  crown.add(crownInner);
  g.add(crown);
  const sneeze = burst('slSneeze', ['#ffffff', '#eef8ff', '#ffffff', '#e8f4ff'], 0.12);
  g.add(sneeze);
  // The maze keeper on his stand (slHedgeMaze puts it at the east side, 0.06 out).
  const keeper = armedPerson('slMazeKeeper', '#2f7d4a', { head: SKIN[1], hat: '#e8c870', brim: '#e8c870' });
  const KX = MX + W / 2 + 0.06;
  keeper.g.position.set(KX, 0.081, MZ);
  g.add(keeper.g);
  span(g, [[MX - W / 2, 0.2, 0.1], [MX + W / 2 + 0.1, 0.2, south + 0.08]]);

  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- the king
    for (const a of kingArms) a.rotation.set(0, 0, 0);
    king.rotation.set(0, 0, 0);
    bonnet.rotation.set(0, 0, 0);
    let kx = gate[0];
    let kz = gate[1];
    let heading = 0;
    let running = false;
    let puzzled = false;
    if (s >= RUN0 && s < OUT) {
      const leg = legs.find((l) => s < l.t2) || legs[legs.length - 1];
      const k = clamp01((s - leg.t0) / Math.max(0.001, leg.t1 - leg.t0));
      kx = lerp(leg.from[0], leg.to[0], k);
      kz = lerp(leg.from[1], leg.to[1], k);
      heading = Math.atan2(leg.to[0] - leg.from[0], leg.to[1] - leg.from[1]);
      running = s < leg.t1;
      puzzled = !running && leg.hold > 0;
      if (puzzled && leg.tag === 'told') heading = Math.atan2(KX - kx, MZ - kz);
    } else if (s >= OUT) {
      const last = legs[legs.length - 1].to;
      kx = last[0];
      kz = last[1];
      heading = Math.PI * 0.1;
    }
    king.position.set(kx, running ? Math.abs(Math.sin(s * 26)) * 0.012 : 0, kz);
    king.rotation.y = heading;
    if (running) {
      king.rotation.x = 0.18;
      kingArms[0].rotation.x = Math.sin(s * 26) * 0.9;
      kingArms[1].rotation.x = -Math.sin(s * 26) * 0.9;
    }
    if (puzzled) {
      // a hand to his head, a look left and right
      kingArms[1].rotation.set(-2.6, 0, 0.3);
      king.rotation.y = heading + Math.sin(s * 7) * 0.6;
    }
    // the sneeze: a jerk forward and a puff
    const ah = hump(s, 0.45, 0.95);
    if (s < RUN0) {
      king.rotation.x = s > 0.75 && s < 0.95 ? 0.35 : -ah * 0.2;
      bonnet.rotation.x = -ah * 0.3;
      if (s > 0.95) kingArms[0].rotation.set(-1.4 * hump(s, 0.95, RUN0 + 0.2), 0, 0);
    }
    burstPose(sneeze, s > 0.78 && s < 1.3 ? (s - 0.78) / 0.52 : 0, kx, 0.11, kz + 0.04, { size: 0.05, height: 0.02 });
    // ---- the crown: on his head, flying off (0.8 to 1.1), rolling, toppling, picked up
    // The crown sits on top of the bonnet: its middle 0.012 over the bonnet's crown.
    const onHead = 0.168 * 0.78 + 0.012;
    crownInner.rotation.set(0, 0, 0);
    if (s < 0.8) {
      crown.position.set(kx, onHead, kz);
      crown.rotation.set(0, 0, 0, 'YZX');
    } else if (s < 1.1) {
      const k = (s - 0.8) / 0.3;
      crown.position.set(kx, lerp(onHead, 0.018, k) + Math.sin(k * Math.PI) * 0.06, lerp(kz, crownRoad[0][1], k));
      crown.rotation.set(0, 0, k * RIGHT, 'YZX');
      crownInner.rotation.y = k * 4;
    } else if (s < crownStop) {
      const d = (s - 1.1) * CROWN_SPEED;
      along(crownRoad, d, spot);
      crown.position.set(spot.x, 0.018, spot.z);
      crown.rotation.set(0, spot.heading, RIGHT, 'YZX');
      crownInner.rotation.y = -d / 0.018;
    } else if (s < OUT + 0.2) {
      const end = crownRoad[crownRoad.length - 1];
      const k = smooth((s - crownStop) / 0.4);
      crown.position.set(end[0], lerp(0.018, 0.012, k), end[1]);
      crown.rotation.set(0, 0.6, lerp(RIGHT, 0.0, k) + Math.sin(clamp01((s - crownStop) / 0.4) * 9) * 0.1 * (1 - k), 'YZX');
    } else {
      // picked up and set back on his head
      const k = smooth((s - OUT - 0.2) / 0.7);
      const end = crownRoad[crownRoad.length - 1];
      crown.position.set(lerp(end[0], kx, k), lerp(0.012, onHead, k) + Math.sin(k * Math.PI) * 0.05, lerp(end[1], kz, k));
      crown.rotation.set(0, 0, 0, 'YZX');
      if (k < 1) {
        kingArms[0].rotation.x = -lerp(0.6, 2.8, k);
        kingArms[1].rotation.x = -lerp(0.6, 2.8, k);
      } else {
        const cheer = hump(s, OUT + 0.9, OUT + 2.2);
        kingArms[0].rotation.z = -cheer * 2.4;
        kingArms[1].rotation.z = cheer * 2.4;
        king.position.y = cheer * Math.abs(Math.sin(s * 9)) * 0.02;
      }
    }
    // ---- the keeper: watches, then points the way out (the last wrong turn), then claps
    keeper.g.rotation.y = Math.atan2(kx - KX, kz - MZ);
    keeper.arms[0].rotation.set(0, 0, 0);
    keeper.arms[1].rotation.set(0, 0, 0);
    if (told && s > told.t1 - 0.1 && s < told.t2 + 0.6) {
      keeper.g.rotation.y = Math.atan2(doorX - KX, south - MZ);
      keeper.arms[1].rotation.x = -1.5;
      keeper.arms[1].rotation.z = 0.2 * Math.sin(s * 10);
    } else if (s > OUT && s < OUT + 2.5) {
      const clap = Math.abs(Math.sin(s * 14)) * 0.3;
      keeper.arms[0].rotation.set(-1.2, 0, -clap);
      keeper.arms[1].rotation.set(-1.2, 0, clap);
    }
  };
  g.userData.tick(STILL);
  return g;
}

// ================================================================ R: the dinosaurs wake

/** Where things stand on Crystal Palace's face (sl.py CP_LAKE, the scene's own spots). */
const CPF = {
  dino: [0.7, 0.5], cart: [0.5, -0.01], childPath: [[0.5, 0.07], [0.62, 0.19], [0.6, 0.28]],
  boats: [[[0.38, 0.32], [0.24, 0.22], [0.08, 0.2]], [[0.42, 0.55], [0.26, 0.67], [0.02, 0.705]], [[0.29, 0.44], [0.25, 0.32], [0.2, 0.26]]],
  lamps: [[0.93, 0.64], [0.9, 0.34]],
};

/** A swan pedalo: a white hull, the swan's neck curling up at the bow, two riders. Nose to +X. */
function swanPedaloParts(coatA, coatB) {
  return [
    P(G.box(0.07, 0.022, 0.044), S.white, 0, 0.011, 0),
    P(G.sph(1, 7, 4), S.white, -0.03, 0.02, 0, { s: [0.02, 0.016, 0.024] }),
    P(bar([[0.03, 0.02, 0], [0.042, 0.045, 0], [0.036, 0.07, 0], [0.046, 0.08, 0]], 0.006, { sides: 5 }), S.white),
    P(G.sph(0.009, 6, 4), S.white, 0.05, 0.08, 0),
    P(G.cone(0.004, 0.012, 4), '#ff9a3c', 0.06, 0.078, 0, { r: [0, 0, -RIGHT], noCast: true }),
    P(G.sph(0.003, 4, 3), S.black, 0.054, 0.084, 0.006, FLAT),
    P(G.box(0.03, 0.004, 0.04), '#2f6fd0', -0.008, 0.024, 0, FLAT),
    ...personParts(coatA, { x: -0.008, y: 0.016, z: 0.011, head: SKIN[0] }).map((m) => { m.scale.setScalar(0.55); m.position.y = 0.016 + (m.position.y - 0.016) * 0.55; return m; }),
    ...personParts(coatB, { x: -0.008, y: 0.016, z: -0.011, head: SKIN[1] }).map((m) => { m.scale.setScalar(0.55); m.position.y = 0.016 + (m.position.y - 0.016) * 0.55; return m; }),
  ];
}

/**
 * Crystal Palace's little scene, at dusk: the lamps by the lake come on and the Iguanodon on its
 * plinth opens glowing eyes, swings its tail, leans down and drinks from the lake; the swan
 * pedalos pedal off as fast as they can. A child walks up from the ice-cream cart and holds up a
 * cone; the beast turns, eats it in one bite, turns back, settles, and is a statue again. The
 * pedalos creep back.
 */
export function slDinoScene() {
  const g = group();
  const [DX, DZ] = CPF.dino;
  const PL = 0.038;
  // The plinth at the water's edge, its foot in the lake, moss on top.
  g.add(blk(0.3, PL + 0.09, 0.15, S.rockDark, DX, -0.09, DZ));
  g.add(blk(0.31, 0.008, 0.16, S.rock, DX, PL - 0.008, DZ, FLAT));
  g.add(lump('#6fae4a', DX + 0.08, PL, DZ + 0.04, 0.04, 0.004, 0.03, FLAT));
  // The ice-cream cart: a striped awning, a box on wheels, its man with a scoop.
  const [CX, CZ] = CPF.cart;
  g.add(blk(0.09, 0.05, 0.05, '#fff1d6', CX, 0.012, CZ));
  g.add(blk(0.092, 0.012, 0.052, '#ff8fb0', CX, 0.05, CZ, FLAT));
  for (const sx of [-1, 1]) g.add(cyl(0.012, 0.012, 0.006, 8, S.black, CX + sx * 0.03, 0.012, CZ + 0.028, { r: [RIGHT, 0, 0] }));
  g.add(cyl(0.002, 0.002, 0.13, 3, S.white, CX, 0.062, CZ, FLAT));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(P(G.cyl(0.004, 0.065, 0.03, 2, Math.PI / 4), i % 2 ? '#ff8fb0' : S.white, CX, 0.205, CZ, { r: [0, a, 0], noCast: true }));
  }
  for (const [x, c] of [[-0.02, '#ff8fb0'], [0, '#fff1d6'], [0.02, '#8a5a3a']]) g.add(ball(0.009, c, CX + x, 0.07, CZ + 0.012, FLAT));
  g.add(...personParts('#ffffff', { x: CX + 0.01, z: CZ - 0.05, head: SKIN[1], hat: '#ff8fb0' }));
  // The lamps by the lake: posts and dark lanterns; their light is the scene's.
  const lights = CPF.lamps.map(([x, z]) => {
    g.add(cyl(0.005, 0.008, 0.2, 6, '#2f4a3a', x, 0, z));
    g.add(blk(0.016, 0.01, 0.016, '#2f4a3a', x, 0, z));
    g.add(cyl(0.012, 0.008, 0.026, 6, '#3a4a5a', x, 0.2, z));
    g.add(cone(0.014, 0.014, 6, '#2f4a3a', x, 0.226, z));
    const l = ghost(live(cyl(0.013, 0.009, 0.026, 6, lit(), x, 0.2, z, FLAT)));
    g.add(l);
    return l;
  });

  // The Iguanodon that wakes, its glowing eyes, the ripples where it drinks.
  const dino = iguanodonFigure('slWaking');
  const fig = live(group());
  fig.add(dino.fig);
  dino.fig.scale.setScalar(0.85);
  g.add(fig);
  const eyes = ghost(live(group()));
  for (const sz of [-1, 1]) eyes.add(ball(0.007, glow('#ffe14a', '#ffcf2a', 1.2), 0.065, 0.013, sz * 0.022, FLAT));
  dino.head.add(eyes);
  const ripples = [0, 1].map(() => {
    const r = ghost(live(P(G.tor(0.03, 0.003, 3, 14), '#dff4ff', 0, POND + 0.002, 0, { r: [RIGHT, 0, 0], noCast: true })));
    g.add(r);
    return r;
  });
  const crumbs = burst('slIceCrumbs', ['#ff8fb0', '#fff1d6', '#ffcb47', '#ff8fb0', '#8a5a3a'], 0.12);
  g.add(crumbs);
  // The pedalos.
  const boats = CPF.boats.map((route, i) => {
    const b = live(fuse(`slSwanPedalo|${i}`, () => swanPedaloParts(['#ffcb47', '#2fb85a', '#7a5cc9'][i], ['#e4483c', '#2f6fd0', '#ff8fb0'][i])));
    g.add(b);
    return { b, route, L: pathLength(route) };
  });
  // The child and the cone.
  const child = armedPerson('slDinoChild', '#2fb8a8', { head: SKIN[2], scale: 0.62 });
  g.add(child.g);
  const iceCone = live(group(0, -0.06, 0.012));
  iceCone.add(fuse('slIceCone', () => [P(G.cone(0.01, 0.03, 6), '#e0a85a', 0, -0.012, 0, { r: [Math.PI, 0, 0] }), P(G.sph(0.012, 6, 4), '#ff8fb0', 0, 0.006, 0)]));
  child.arms[1].add(iceCone);
  span(g, [[0.0, 0.25, 0.15], [0.95, 0.25, 0.75]]);

  const CP = CPF.childPath;
  const CL = pathLength(CP);
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- dusk: the lamps
    for (const l of lights) l.visible = s > 0.3;
    // ---- the beast: awake from 0.8 to 8.6
    const awake = s > 0.8 && s < 8.6;
    eyes.visible = awake;
    const lean = hump(s, 1.9, 4.8) > 0 ? smooth(Math.min((s - 1.9) / 0.6, (4.8 - s) / 0.6)) : 0;
    const turn = s > 6.4 && s < 8.4 ? smooth(Math.min((s - 6.4) / 0.6, (8.4 - s) / 0.6)) : 0;
    fig.position.set(DX - lean * 0.05, PL - lean * 0.01, DZ);
    fig.rotation.set(0, Math.PI - turn * 0.95, -lean * 0.22);
    dino.head.rotation.set(0, 0, 0);
    dino.tail.rotation.set(0, 0, 0);
    if (awake) {
      const stir = smooth((s - 0.8) / 0.6) * (1 - smooth((s - 8.0) / 0.6));
      dino.tail.rotation.y = Math.sin(t * 2.2) * 0.35 * stir;
      dino.head.rotation.z = 0.25 * hump(s, 0.8, 1.9) - lean * 0.9 - turn * 0.5;
      dino.head.rotation.y = Math.sin(t * 1.3) * 0.15 * stir * (1 - lean);
      // drinking: the head dips again and again
      if (lean > 0.9) dino.head.rotation.z -= Math.abs(Math.sin(t * 5)) * 0.12;
      // the legs step while it leans out and while it turns
      const stepping = (s > 1.9 && s < 2.5) || (s > 4.2 && s < 4.8) || (s > 6.4 && s < 7.0) || (s > 7.8 && s < 8.4);
      dino.legs.forEach((leg, i) => {
        leg.rotation.z = stepping ? Math.sin(t * 12 + i * 1.6) * 0.25 : 0;
      });
    } else {
      for (const leg of dino.legs) leg.rotation.z = 0;
    }
    // ripples where it drinks
    const sip = s > 2.4 && s < 4.6;
    ripples.forEach((r, i) => {
      r.visible = sip;
      const k = ((t * 0.9 + i * 0.5) % 1);
      r.position.set(DX - 0.2, POND + 0.002, DZ);
      r.scale.setScalar(0.6 + k * 1.6);
    });
    // ---- the pedalos: off as the beast wakes (1.2 to 3.0), back slowly (8.8 to 12.5)
    boats.forEach(({ b, route, L }, i) => {
      let k = 0;
      if (s > 1.2 + i * 0.2 && s < 8.8) k = smooth((s - 1.2 - i * 0.2) / 1.8);
      else if (s >= 8.8) k = 1 - smooth((s - 8.8 - i * 0.4) / 3.5);
      along(route, k * L, at);
      const fleeing = s > 1.2 && s < 3.4;
      b.position.set(at.x + Math.sin(t * 0.5 + i) * 0.004, POND + Math.sin(t * 2.4 + i) * 0.002, at.z + Math.cos(t * 0.4 + i) * 0.004);
      const away = route.length > 1 ? Math.atan2(route[1][0] - route[0][0], route[1][1] - route[0][1]) : 0;
      b.rotation.set(fleeing ? Math.sin(t * 20) * 0.05 : 0, (s >= 8.8 ? away + Math.PI : at.heading) - RIGHT + Math.sin(t * 0.3 + i) * 0.1, 0);
    });
    // ---- the child: waits by the cart, walks to the beast (4.6 to 6.4), holds the cone up, jumps
    const c = child.g;
    for (const a of child.arms) a.rotation.set(0, 0, 0);
    const walk = s < 4.6 ? 0 : clamp01((s - 4.6) / 1.8);
    along(CP, walk * CL, at);
    c.position.set(at.x, walk > 0 && walk < 1 ? Math.abs(Math.sin(s * 22)) * 0.01 : 0, at.z);
    c.rotation.set(0, walk < 1 ? at.heading : Math.atan2(DX - 0.12 - at.x, DZ - at.z), 0);
    iceCone.visible = s < 7.25;
    if (walk > 0 && s < 7.3) child.arms[1].rotation.x = -lerp(0.3, 2.2, smooth((s - 5.6) / 0.8));
    if (s >= 7.3) {
      const joy = hump(s, 7.4, 9.4);
      c.position.y = joy * Math.abs(Math.sin(s * 9)) * 0.03;
      child.arms[0].rotation.z = -joy * 2.5;
      child.arms[1].rotation.z = joy * 2.5;
    }
    const cx = c.position.x;
    const cz = c.position.z;
    burstPose(crumbs, s > 7.2 && s < 7.9 ? (s - 7.2) / 0.7 : 0, cx + 0.01, 0.12, cz + 0.05, { size: 0.06, height: 0.04 });
  };
  g.userData.tick(STILL);
  return g;
}
