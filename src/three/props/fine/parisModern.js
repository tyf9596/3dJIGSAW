// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// This file: the modern city (the towers of La Défense and its arch, the Centre Pompidou, the
// Tour Montparnasse, La Villette, a stadium, a cable bridge, a market hall, a weather mast) and
// three small things of Montmartre and the Invalides (the stairs, the vines, the cannons).
// Each keeps the name, the arguments, the footprint and the origin of the builder it replaces.
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, pierced, openings, turned, bar, railing, polySlab, ridgeRoof } from '../../kit.js';
import { live, ghost, fuse, personParts, duckParts, dice, SKIN } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const K = {
  cream: '#f8ead0', shade: '#e9d6b0', dark: '#cdb68c', stone: '#e7dcc8',
  slate: '#5b7fb5', slateDark: '#40608f', zinc: '#8fa3bd', white: '#fffaf0', snow: '#f6f6fb',
  glass: '#9fdff0', glassDeep: '#57bfd9', night: '#4b4038', iron: '#3d8f6a', ironDark: '#2c6f52',
  red: '#e4483c', redDark: '#b3332d', blue: '#3a6fd4', yellow: '#ffcb47', green: '#2fb85a', orange: '#ff9a3c',
  wood: '#c9925e', woodDark: '#8e5632', concrete: '#dcd8e4', concreteDark: '#b9b1c9',
  leaf: '#2fc257', leafDark: '#1c9c48', leafLight: '#84e04f', pink: '#ffa3c4', rail: '#4b3f52',
};
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
const pane = (c = K.glass, k = 0.28) => mat(c, { emissive: K.glassDeep, emissiveIntensity: k });
const lit = () => glow('#fff1b8', '#ffb347', 0.9);
const beacon = () => glow('#ff5a4f', '#ff2a1a', 1.1);
const water = () => mat('#4cc3ee', { emissive: '#4cc3ee', emissiveIntensity: 0.3 });

const tones = new Map();
/** A colour made lighter or darker. */
function tone(hex, lightness) {
  const key = `${hex}|${lightness}`;
  if (!tones.has(key)) {
    const c = new THREE.Color(hex);
    c.offsetHSL(0, 0, lightness);
    tones.set(key, `#${c.getHexString()}`);
  }
  return tones.get(key);
}

const UP = new THREE.Vector3(0, 1, 0);
const way = new THREE.Vector3();

/** A straight round rod from a to b ([x, y, z] each): cables, braces, hangers. */
function strut(a, b, r, color, sides = 4, cast = false) {
  way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const m = P(G.cyl(r, r, mm(way.length()), sides), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, cast ? undefined : FLAT);
  m.quaternion.setFromUnitVectors(UP, way.normalize());
  return m;
}

/** A square beam from a to b, `w` wide and `t` thick. */
function beam(a, b, w, t, color, cast = true) {
  way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const m = P(G.box(mm(w), mm(way.length()), mm(t)), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, cast ? undefined : FLAT);
  m.quaternion.setFromUnitVectors(UP, way.normalize());
  return m;
}

/** An outline of [x, y] points in the XY plane, made `depth` thick about z = 0. */
function prism(points, depth) {
  const pts = points.map(([x, y]) => [mm(x), mm(y)]);
  return geo(`prism|${JSON.stringify(pts)}|${mm(depth)}`, () => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/** A closed solid from four-cornered faces, each given counter-clockwise as seen from outside. */
function hull(key, faces) {
  return geo(`hull|${key}`, () => {
    const out = [];
    for (const [p, q, r, s] of faces) out.push(...p, ...q, ...r, ...p, ...r, ...s);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** A peg person standing at x, y, z, `s` of full size. */
function peg(body, x, y, z, s = 0.5, o = {}) {
  const who = group(x, y, z, ...personParts(body, o));
  who.scale.setScalar(s);
  return who;
}

/** A small round tree or bush: a stem and two or three lumps of leaf. */
function bush(x, y, z, r, tints = [K.leaf, K.leafLight, K.leafDark], stem = 0) {
  const parts = [];
  if (stem) parts.push(cyl(r * 0.16, r * 0.22, stem, 5, '#9b7b5c', x, y + stem / 2, z));
  parts.push(P(G.ico(mm(r), 1), tints[0], x, y + stem + r * 0.8, z));
  parts.push(P(G.ico(mm(r * 0.66), 0), tints[1], x + r * 0.55, y + stem + r * 0.6, z + r * 0.25));
  parts.push(P(G.ico(mm(r * 0.6), 0), tints[2], x - r * 0.5, y + stem + r * 0.7, z - r * 0.3));
  return parts;
}

// ---------------------------------------------------------------- the towers of La Défense

/**
 * The foot of a tower: a low podium, a glass hall set back behind white columns, a canopy over
 * the door on the front. Returns the height at which the floors begin.
 */
function lobby(g, w, d, color, { h = 0.09, x = 0, z = 0, awning = K.red } = {}) {
  const hall = h - 0.012;
  const mid = 0.012 + hall / 2;
  g.add(box(w + 0.02, 0.012, d + 0.02, K.concrete, x, 0.006, z));
  g.add(box(w - 0.04, hall, d - 0.04, pane(tone(color, -0.2), 0.2), x, mid, z));
  const nx = Math.max(1, Math.round(w / 0.09));
  const nz = Math.max(1, Math.round(d / 0.09));
  for (const s of [-1, 1]) {
    for (let i = 0; i <= nx; i++) g.add(box(0.016, hall, 0.016, K.snow, x - w / 2 + 0.008 + (i * (w - 0.016)) / nx, mid, z + s * (d / 2 - 0.008)));
    for (let i = 1; i < nz; i++) g.add(box(0.016, hall, 0.016, K.snow, x + s * (w / 2 - 0.008), mid, z - d / 2 + 0.008 + (i * (d - 0.016)) / nz));
  }
  g.add(box(w + 0.012, 0.016, d + 0.012, K.snow, x, h + 0.008, z));
  // The way in: lit doors under a canopy, between two columns of the front.
  const door = Math.min(0.07, w * 0.3);
  const dx = x + (nx % 2 ? 0 : (w - 0.016) / nx / 2);
  g.add(box(door, hall * 0.72, 0.004, lit(), dx, 0.012 + hall * 0.36, z + d / 2 - 0.019, FLAT));
  g.add(box(0.004, hall * 0.72, 0.006, K.snow, dx, 0.012 + hall * 0.36, z + d / 2 - 0.018, FLAT));
  g.add(box(door + 0.03, 0.008, 0.036, awning, dx, 0.012 + hall * 0.8, z + d / 2 - 0.002));
  return h + 0.016;
}

/**
 * A glazed shaft from y0 to y1: the glass, a band at every floor and mullions up every side.
 * look: 'grid' both, 'h' bands and corner posts, 'v' piers and a band every fourth floor.
 * `band(i)` may give floor i's band a colour of its own.
 */
function shaft(g, { w, d, y0, y1, glass, x = 0, z = 0, floor = 0.075, bay = 0.06, frame = K.snow, look = 'grid', band = null }) {
  const h = y1 - y0;
  g.add(box(w, h, d, glass, x, y0 + h / 2, z));
  const floors = Math.max(1, Math.round(h / floor));
  const fh = h / floors;
  for (let i = 1; i < floors; i++) {
    if (look === 'v' && i % 4) continue;
    g.add(box(w + 0.01, look === 'v' ? 0.02 : 0.014, d + 0.01, band ? band(i) : frame, x, y0 + i * fh, z, FLAT));
  }
  const deep = look === 'v' ? 0.014 : 0.006;
  const wide = look === 'v' ? 0.014 : 0.007;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.014, h, 0.014, frame, x + sx * (w / 2 + deep / 2 - 0.004), y0 + h / 2, z + sz * (d / 2 + deep / 2 - 0.004)));
  if (look === 'h') return;
  const nx = Math.max(2, Math.round(w / bay));
  const nz = Math.max(2, Math.round(d / bay));
  for (const s of [-1, 1]) {
    for (let i = 1; i < nx; i++) g.add(box(wide, h, deep, frame, x - w / 2 + (i * w) / nx, y0 + h / 2, z + s * (d / 2 + deep / 2), FLAT));
    for (let i = 1; i < nz; i++) g.add(box(deep, h, wide, frame, x + s * (w / 2 + deep / 2), y0 + h / 2, z - d / 2 + (i * d) / nz, FLAT));
  }
}

/** A low wall round the edge of a flat roof at height y. */
function parapet(g, w, d, y, color = K.snow, x = 0, z = 0, high = 0.016) {
  for (const s of [-1, 1]) {
    g.add(box(w + 0.01, high, 0.008, color, x, y + high / 2, z + s * (d / 2 + 0.001)));
    g.add(box(0.008, high, d - 0.006, color, x + s * (w / 2 + 0.001), y + high / 2, z));
  }
  g.add(box(w - 0.006, 0.004, d - 0.006, K.concreteDark, x, y + 0.002, z, FLAT));
}

/** A thin mast with a red light on its tip. */
function mast(g, x, y, z, h, r = 0.004) {
  g.add(cyl(r * 0.5, r, h, 4, K.snow, x, y + h / 2, z, FLAT));
  g.add(P(G.sph(mm(r * 1.9), 6, 4), beacon(), x, y + h + r, z, FLAT));
}

/** What stands on an office roof: a plant room with louvres, fans, and the aerial. */
function roofPlant(g, w, d, y, { x = 0, z = 0, aerial = 0.1 } = {}) {
  const pw = mm(Math.max(0.05, w * 0.44));
  const pd = mm(Math.max(0.05, d * 0.44));
  const px = x - w * 0.2;
  const pz = z - d * 0.16;
  g.add(box(pw, 0.046, pd, K.zinc, px, y + 0.023, pz));
  g.add(box(pw + 0.008, 0.006, pd + 0.008, K.snow, px, y + 0.049, pz, FLAT));
  for (const dy of [0.012, 0.022, 0.032]) g.add(box(pw * 0.7, 0.004, 0.004, K.slateDark, px, y + dy, pz + pd / 2 + 0.001, FLAT));
  // Two cooling fans beside it.
  const fans = Math.max(1, Math.min(4, Math.round(w / 0.16)));
  for (let i = 0; i < fans; i++) {
    const fx = x + w * 0.24 - (fans > 1 ? (i * w * 0.2) / fans : 0);
    const fz = z + d * 0.2 - (i % 2) * d * 0.42;
    g.add(cyl(0.017, 0.02, 0.02, 8, K.snow, fx, y + 0.01, fz));
    g.add(cyl(0.012, 0.012, 0.004, 8, K.slateDark, fx, y + 0.021, fz, FLAT));
  }
  if (aerial) mast(g, px + pw * 0.3, y + 0.052, pz - pd * 0.2, aerial);
}

const lobbyHeight = (h) => mm(Math.min(0.09, Math.max(0.06, h * 0.16)));

/** 0: the plain glass tower, a grid of white on the glass. */
function towerPlain(g, { w, d, h, color }) {
  const y0 = lobby(g, w, d, color, { h: lobbyHeight(h) });
  shaft(g, { w, d, y0, y1: h, glass: pane(color) });
  parapet(g, w, d, h);
  roofPlant(g, w, d, h, { aerial: Math.min(0.1, h * 0.14) });
  // A wide roof has a row of skylights along its front half.
  if (w > 0.45) {
    const n = Math.round(w / 0.17);
    for (let i = 0; i < n; i++) {
      const sx = -w / 2 + ((i + 0.5) * w) / n;
      g.add(box(0.07, 0.008, 0.05, K.snow, sx, h + 0.008, d * 0.26));
      g.add(P(frustum(0.06, 0.04, 0.03, 0.012, 0.016), pane('#dff4ff', 0.2), sx, h + 0.012, d * 0.26));
    }
  }
  // The cradle that cleans the windows, hung over the edge from its little crane.
  if (h > 0.5) {
    const cx = w * 0.3;
    const cz = d / 2;
    g.add(box(0.03, 0.014, 0.03, K.yellow, cx, h + 0.011, cz - 0.03));
    g.add(beam([cx, h + 0.018, cz - 0.03], [cx, h + 0.05, cz + 0.022], 0.006, 0.006, K.yellow, false));
    for (const s of [-1, 1]) g.add(strut([cx + s * 0.016, h + 0.05, cz + 0.022], [cx + s * 0.016, h - 0.1, cz + 0.022], 0.0015, K.rail, 3));
    g.add(box(0.05, 0.004, 0.006, K.rail, cx, h + 0.05, cz + 0.022, FLAT));
    g.add(box(0.05, 0.018, 0.018, K.yellow, cx, h - 0.109, cz + 0.022));
    g.add(peg(K.blue, cx, h - 0.1, cz + 0.022, 0.3));
  }
}

/** 1: three tiers stepped back like a wedding cake, piers running up them, a terrace on each. */
function towerStepped(g, { w, d, h, color }) {
  const glass = pane(color);
  let y = lobby(g, w, d, color, { h: lobbyHeight(h), awning: K.yellow });
  const tiers = [[1, 0.52], [0.74, 0.8], [0.48, 0.95]];
  tiers.forEach(([k, upTo], i) => {
    const tw = mm(w * k);
    const td = mm(d * k);
    const y1 = mm(h * upTo);
    shaft(g, { w: tw, d: td, y0: y, y1, glass, look: 'v', bay: 0.05 });
    g.add(box(tw + 0.024, 0.012, td + 0.024, K.snow, 0, y1 + 0.006, 0));
    g.add(box(tw + 0.012, 0.012, td + 0.012, K.shade, 0, y1 - 0.006, 0, FLAT));
    y = y1 + 0.012;
    // A terrace on the step: clipped bushes at its corners, and somebody taking the air.
    if (i < 2) {
      const [nk] = tiers[i + 1];
      const ex = (tw + w * nk) / 4;
      const ez = (td + d * nk) / 4;
      for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]].slice(0, i ? 2 : 4)) {
        g.add(box(0.02, 0.012, 0.02, K.dark, sx * ex, y + 0.006, sz * ez));
        g.add(P(G.ico(0.014, 0), i ? K.leafLight : K.leaf, sx * ex, y + 0.022, sz * ez));
      }
      if (!i) g.add(peg(K.red, 0, y, ez, 0.32));
    }
  });
  // The crown: a stepped cap of zinc and a tall finial.
  const cw = mm(w * 0.48);
  const cd = mm(d * 0.48);
  g.add(P(frustum(cw, cd, mm(cw * 0.4), mm(cd * 0.4), mm(h * 0.05)), K.zinc, 0, y, 0));
  g.add(box(cw * 0.4, 0.02, cd * 0.4, K.snow, 0, y + h * 0.05 + 0.01, 0));
  mast(g, 0, y + h * 0.05 + 0.02, 0, Math.max(0.06, h * 0.07), 0.005);
}

/** 2: a round tower: rings and fins, a wider belt of dark glass near the top, a shallow dome. */
function towerRound(g, { w, d, h, color }) {
  const rx = w / 2;
  const rz = d / 2;
  const L = lobbyHeight(h);
  const SEG = 16;
  const ring = (kx, hh, c, y, o) => P(G.cyl(1, 1, 1, SEG), c, 0, y, 0, { s: [mm(rx * kx), mm(hh), mm(rz * kx)], ...o });
  g.add(ring(1.06, 0.012, K.concrete, 0.006));
  g.add(ring(0.8, L - 0.012, pane(tone(color, -0.2), 0.2), 0.012 + (L - 0.012) / 2));
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU;
    g.add(cyl(0.008, 0.008, L - 0.012, 6, K.snow, Math.sin(a) * (rx - 0.01), 0.012 + (L - 0.012) / 2, Math.cos(a) * (rz - 0.01)));
  }
  g.add(box(Math.min(0.06, w * 0.3), (L - 0.012) * 0.7, 0.004, lit(), 0, 0.012 + (L - 0.012) * 0.35, rz * 0.8 + 0.001, FLAT));
  g.add(box(Math.min(0.09, w * 0.4), 0.008, 0.03, K.blue, 0, L * 0.8, rz * 0.9));
  g.add(ring(1.03, 0.016, K.snow, L + 0.008));
  const y0 = L + 0.016;
  const belt = mm(h * 0.8);
  const top = mm(h * 0.9);
  g.add(ring(1, belt - y0, pane(color), (y0 + belt) / 2));
  const floors = Math.max(2, Math.round((belt - y0) / 0.075));
  for (let i = 1; i < floors; i++) g.add(ring(1.035, 0.012, K.snow, y0 + (i * (belt - y0)) / floors, FLAT));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.add(box(0.007, belt - y0, 0.008, K.snow, Math.sin(a) * (rx + 0.002), (y0 + belt) / 2, Math.cos(a) * (rz + 0.002), { r: [0, Math.atan2(Math.sin(a) * rz, Math.cos(a) * rx), 0], noCast: true }));
  }
  // The belt: a deck that stands out all the way round, dark glass and a white rim over and under.
  g.add(ring(1.09, 0.012, K.snow, belt + 0.006));
  g.add(ring(1.06, top - belt - 0.024, pane(tone(color, -0.22), 0.2), (belt + top) / 2));
  g.add(ring(1.1, 0.012, K.snow, top - 0.006));
  g.add(P(G.dome(1, SEG, 4), pane(tone(color, 0.08)), 0, top, 0, { s: [mm(rx * 0.96), mm(h * 0.085), mm(rz * 0.96)] }));
  g.add(ring(0.2, 0.014, K.snow, top + h * 0.085));
  mast(g, 0, top + h * 0.085, 0, Math.max(0.05, h * 0.06), 0.005);
}

/** 3: two slabs of unequal height on one podium, joined by a bridge of glass high up. */
function towerTwin(g, { w, d, h, color }) {
  // The pair stands along the longer side of the plot.
  const turn = d > w * 1.15;
  const s = turn ? group() : g;
  const [L, D] = turn ? [d, w] : [w, d];
  const y0 = lobby(s, L, D, color, { h: lobbyHeight(h), awning: K.orange });
  const tw = mm(L * 0.4);
  const ax = -(L - tw) / 2;
  const bx = (L - tw) / 2;
  const hb = mm(h * 0.8);
  const pale = tone(color, 0.09);
  shaft(s, { w: tw, d: D, y0, y1: h, glass: pane(color), x: ax, bay: 0.055 });
  shaft(s, { w: tw, d: mm(D * 0.86), y0, y1: hb, glass: pane(pale), x: bx, look: 'h' });
  parapet(s, tw, D, h, K.snow, ax);
  roofPlant(s, tw, D, h, { x: ax, aerial: Math.max(0.07, h * 0.08) });
  parapet(s, tw, mm(D * 0.86), hb, K.snow, bx);
  // The lower one has a garden on its roof.
  s.add(box(tw - 0.02, 0.006, D * 0.86 - 0.02, K.leaf, bx, hb + 0.007, 0, FLAT));
  s.add(...bush(bx - tw * 0.2, hb + 0.008, -D * 0.2, 0.024, [K.leafDark, K.leaf, K.leafLight], 0.012));
  s.add(...bush(bx + tw * 0.22, hb + 0.008, D * 0.18, 0.018, [K.pink, '#ffc4d8', K.leaf], 0.01));
  // The bridge, two floors deep, with a brace under each end.
  const by = mm(h * 0.56);
  const gap = L - tw * 2;
  s.add(box(gap + 0.012, 0.085, D * 0.42, pane(tone(color, -0.14), 0.22), 0, by, 0));
  for (const dy of [-0.046, 0, 0.046]) s.add(box(gap + 0.014, 0.01, D * 0.42 + 0.012, K.snow, 0, by + dy, 0, FLAT));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) s.add(beam([sx * gap / 2, by - 0.11, sz * D * 0.2], [0, by - 0.046, sz * D * 0.2], 0.007, 0.007, K.snow, false));
  }
  if (turn) {
    s.rotation.y = RIGHT;
    g.add(s);
  }
}

/** 4: a wedge: the roof is one long slope laid with solar panels, a white blade on its high edge. */
function towerWedge(g, { w, d, h, color }) {
  const y0 = lobby(g, w, d, color, { h: lobbyHeight(h), awning: K.green });
  // The high side is to the west, so that the slope faces whoever looks from the front right.
  const low = mm(h - Math.min((h - y0) * 0.45, w * 1.15));
  const slope = (h - low) / w;
  const roofAt = (x) => low + slope * (w / 2 - x);
  g.add(P(prism([[-w / 2, y0], [w / 2, y0], [w / 2, low], [-w / 2, h]], d), pane(color)));
  const floors = Math.max(2, Math.round((h - y0) / 0.075));
  for (let i = 1; i < floors; i++) {
    const y = y0 + (i * (h - y0)) / floors;
    const x1 = y <= low ? w / 2 : w / 2 - (y - low) / slope;
    const len = x1 + w / 2;
    if (len < 0.035) continue;
    g.add(box(len + 0.01, 0.014, d + 0.01, K.snow, -w / 2 + len / 2, y, 0, FLAT));
  }
  const nx = Math.max(2, Math.round(w / 0.06));
  const nz = Math.max(2, Math.round(d / 0.06));
  for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + (i * w) / nx;
    const up = roofAt(x) - y0;
    for (const s of [-1, 1]) g.add(box(i % nx ? 0.007 : 0.014, up, i % nx ? 0.006 : 0.014, K.snow, x, y0 + up / 2, s * (d / 2 + (i % nx ? 0.003 : 0)), FLAT));
  }
  for (let i = 1; i < nz; i++) {
    const z = -d / 2 + (i * d) / nz;
    g.add(box(0.006, h - y0, 0.007, K.snow, -w / 2 - 0.003, (y0 + h) / 2, z, FLAT));
    g.add(box(0.006, low - y0, 0.007, K.snow, w / 2 + 0.003, (y0 + low) / 2, z, FLAT));
  }
  // The roof: a white slab along the slope, rows of dark panels on it.
  const e = 0.01;
  g.add(P(prism([[-w / 2 - e, h + slope * e], [w / 2 + e, low - slope * e], [w / 2 + e, low - slope * e + 0.014], [-w / 2 - e, h + slope * e + 0.014]], d + 0.02), K.snow));
  const run = Math.hypot(w, h - low);
  const tilt = Math.atan(slope);
  const rows = Math.max(2, Math.floor((run - 0.03) / 0.06));
  for (let i = 0; i < rows; i++) {
    const k = (i + 0.6) / (rows + 0.4);
    const x = -w / 2 + k * w;
    g.add(box(0.044, 0.005, d * 0.74, '#2f4f8f', x + Math.sin(tilt) * 0.016, roofAt(x) + Math.cos(tilt) * 0.016, 0, { r: [0, 0, -tilt], noCast: true }));
  }
  // The blade on the high edge, and the aerial on top of it.
  const fin = Math.max(0.05, h * 0.07);
  g.add(P(prism([[-w / 2 + 0.004, h - 0.02], [-w / 2 - 0.01, h - 0.02], [-w / 2 - 0.01, h + fin], [-w / 2 + 0.004, h + fin * 0.55]], d * 0.5), K.snow));
  mast(g, -w / 2 - 0.003, h + fin, 0, fin * 0.8, 0.004);
}

/** 5: piers all the way up, the corners cut back twice, a tapering crown, a needle and its aerials. */
function towerSpire(g, { w, d, h, color }) {
  const glass = pane(color);
  let y = lobby(g, w, d, color, { h: lobbyHeight(h), awning: K.blue });
  const body = mm(h * 0.62);
  shaft(g, { w, d, y0: y, y1: body, glass, look: 'v', bay: 0.045 });
  g.add(box(w + 0.02, 0.012, d + 0.02, K.snow, 0, body + 0.006, 0));
  y = body + 0.012;
  // Two shoulders, each with small pinnacles on the corners of the one below.
  for (const [k, upTo] of [[0.76, 0.72], [0.54, 0.79]]) {
    const tw = mm(w * k);
    const td = mm(d * k);
    const y1 = mm(h * upTo);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(P(G.cone(0.011, 0.04, 4), K.snow, sx * (tw / 2 + w * 0.07), y + 0.02, sz * (td / 2 + d * 0.07), { r: [0, Math.PI / 4, 0] }));
    shaft(g, { w: tw, d: td, y0: y, y1, glass, look: 'v', bay: 0.045 });
    g.add(box(tw + 0.014, 0.01, td + 0.014, K.snow, 0, y1 + 0.005, 0));
    y = y1 + 0.01;
  }
  // The crown: lit glass tapering to a lantern, then the needle.
  const cw = mm(w * 0.54);
  const cd = mm(d * 0.54);
  const crown = mm(h * 0.085);
  g.add(P(frustum(cw, cd, mm(cw * 0.3), mm(cd * 0.3), crown), lit(), 0, y, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(beam([sx * cw / 2, y, sz * cd / 2], [sx * cw * 0.15, y + crown, sz * cd * 0.15], 0.008, 0.008, K.snow, false));
  y += crown;
  g.add(box(cw * 0.34, 0.016, cd * 0.34, K.snow, 0, y + 0.008, 0));
  const needle = h * 1.04 - y;
  g.add(P(G.cone(mm(Math.min(cw, cd) * 0.13), mm(needle), 6), K.zinc, 0, y + 0.016 + needle / 2, 0));
  for (const [dy, len] of [[0.35, 0.05], [0.5, 0.036]]) {
    g.add(box(len, 0.003, 0.003, K.snow, 0, y + needle * dy, 0, FLAT));
    g.add(box(0.003, 0.003, len, K.snow, 0, y + needle * dy + 0.008, 0, FLAT));
  }
  g.add(P(G.sph(0.007, 6, 4), beacon(), 0, y + 0.016 + needle + 0.004, 0, FLAT));
}

/** 6: a garden on the roof and another in a notch half-way up, planters on the balconies. */
function towerGarden(g, { w, d, h, color }) {
  const y0 = lobby(g, w, d, color, { h: lobbyHeight(h), awning: K.green });
  const top = mm(h * 0.9);
  const notch = mm(y0 + (top - y0) * 0.5);
  const nh = Math.min(0.11, (top - y0) * 0.14);
  shaft(g, { w, d, y0, y1: notch, glass: pane(color), look: 'h' });
  shaft(g, { w, d, y0: notch + nh, y1: top, glass: pane(color), look: 'h' });
  // The notch: two floors left open to the air, columns at the corners, trees in it.
  g.add(box(w * 0.5, nh, d * 0.5, K.concrete, 0, notch + nh / 2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.016, nh, 0.016, K.snow, sx * (w / 2 - 0.008), notch + nh / 2, sz * (d / 2 - 0.008)));
  g.add(box(w, 0.006, d, K.leaf, 0, notch + 0.003, 0, FLAT));
  for (const [sx, sz, r] of [[-1, 1, 0.026], [1, 1, 0.02], [1, -1, 0.026], [-1, -1, 0.02]]) g.add(...bush(sx * w * 0.36, notch + 0.005, sz * d * 0.36, Math.min(r, nh * 0.3), sx * sz > 0 ? [K.leaf, K.leafLight, K.leafDark] : [K.leafDark, K.leaf, K.leafLight], 0.01));
  // Planters at the balconies of one corner, floor after floor.
  const floors = Math.max(2, Math.round((notch - y0) / 0.075));
  for (let i = 1; i < floors; i += 1) {
    const y = y0 + (i * (notch - y0)) / floors;
    const side = i % 2 ? 1 : -1;
    g.add(box(w * 0.3, 0.012, 0.016, K.snow, side * w * 0.3, y + 0.012, d / 2 + 0.01));
    g.add(box(w * 0.26, 0.012, 0.012, i % 3 ? K.leaf : K.leafLight, side * w * 0.3, y + 0.022, d / 2 + 0.01, FLAT));
  }
  // The roof: a lawn behind glass, trees of three sizes, a pergola, a parasol and two deck chairs.
  g.add(box(w + 0.012, 0.012, d + 0.012, K.snow, 0, top + 0.006, 0));
  const deck = top + 0.012;
  g.add(box(w - 0.012, 0.006, d - 0.012, K.leafLight, 0, deck + 0.003, 0, FLAT));
  for (const s of [-1, 1]) {
    g.add(box(w, 0.022, 0.003, pane('#dff4ff', 0.2), 0, deck + 0.011, s * (d / 2 + 0.002), FLAT));
    g.add(box(0.003, 0.022, d, pane('#dff4ff', 0.2), s * (w / 2 + 0.002), deck + 0.011, 0, FLAT));
  }
  const R = Math.min(w, d);
  g.add(...bush(-w * 0.26, deck + 0.004, -d * 0.24, R * 0.2, [K.leaf, K.leafLight, K.leafDark], R * 0.14));
  g.add(...bush(w * 0.28, deck + 0.004, -d * 0.28, R * 0.13, [K.pink, '#ffc4d8', '#f58bb0'], R * 0.1));
  g.add(...bush(-w * 0.32, deck + 0.004, d * 0.3, R * 0.1, [K.leafDark, K.leaf, K.leafLight], R * 0.06));
  // the pergola
  const px = w * 0.2;
  const pz = d * 0.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.005, 0.04, 0.005, K.wood, px + sx * w * 0.14, deck + 0.026, pz + sz * d * 0.14, FLAT));
  for (let i = 0; i < 4; i++) g.add(box(w * 0.34, 0.004, 0.006, K.wood, px, deck + 0.048, pz + (i - 1.5) * d * 0.09, FLAT));
  g.add(peg(K.red, px - w * 0.04, deck + 0.006, pz, 0.3, { hat: K.yellow }));
  g.add(peg(K.blue, px + w * 0.08, deck + 0.006, pz + d * 0.04, 0.3, { head: SKIN[2] }));
  mast(g, w * 0.4, deck, -d * 0.4, Math.max(0.05, h * 0.06), 0.004);
}

/** 7: a concrete lift core up one side with a lit cabin riding it, bands of colour, a helipad. */
function towerCore(g, { w, d, h, color }) {
  const y0 = lobby(g, w, d, color, { h: lobbyHeight(h), awning: K.red });
  const top = mm(h * 0.93);
  const cw = mm(Math.max(0.05, w * 0.26));
  const gw = mm(w - cw);
  const gx = -cw / 2;
  const cx = w / 2 - cw / 2;
  const tints = [K.red, K.yellow, K.orange];
  shaft(g, { w: gw, d, y0, y1: top, glass: pane(color), x: gx, band: (i) => (i % 3 === 1 ? tints[((i - 1) / 3) % 3] : K.snow) });
  parapet(g, gw, d, top, K.snow, gx);
  // The core: taller than the rest, grooved floor by floor, its lift running up the front in a slot.
  const cd = mm(d * 0.62);
  const ch = mm(h - y0);
  g.add(box(cw, ch, cd, K.concrete, cx, y0 + ch / 2, 0));
  for (let y = y0 + 0.12; y < h - 0.04; y += 0.12) g.add(box(cw + 0.004, 0.005, cd + 0.004, K.concreteDark, cx, y, 0, FLAT));
  g.add(box(cw + 0.012, 0.012, cd + 0.012, K.snow, cx, h + 0.006, 0));
  g.add(box(cw * 0.5, ch - 0.02, 0.004, K.slateDark, cx, y0 + ch / 2, cd / 2 + 0.002, FLAT));
  for (const s of [-1, 1]) g.add(box(0.004, ch - 0.02, 0.008, K.snow, cx + s * cw * 0.27, y0 + ch / 2, cd / 2 + 0.004, FLAT));
  const cabin = live(box(cw * 0.46, 0.04, 0.016, lit(), cx, y0 + 0.03, cd / 2 + 0.01, FLAT));
  g.add(cabin);
  mast(g, cx, h + 0.012, -cd * 0.2, Math.max(0.05, h * 0.06), 0.004);
  // The helipad, on legs over the roof and reaching out past the front; a helicopter on it.
  const R = mm(Math.min(gw, d) * 0.46);
  const py = top + 0.045;
  const pz = d * 0.08;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(beam([gx + sx * R * 0.5, top, pz + sz * R * 0.4], [gx + sx * R * 0.62, py, pz + sz * R * 0.62], 0.006, 0.006, K.snow, false));
  g.add(cyl(R, R * 0.94, 0.012, 12, K.concrete, gx, py + 0.006, pz));
  g.add(cyl(R * 0.74, R * 0.74, 0.003, 12, K.yellow, gx, py + 0.0125, pz, FLAT));
  g.add(cyl(R * 0.6, R * 0.6, 0.003, 12, K.concreteDark, gx, py + 0.0135, pz, FLAT));
  const k = Math.min(1, R / 0.085);
  const heli = group(gx, py + 0.014, pz);
  heli.rotation.y = 0.6;
  heli.scale.setScalar(k);
  heli.add(P(G.sph(1, 7, 5), K.red, 0, 0.03, 0, { s: [0.034, 0.024, 0.022] }));
  heli.add(P(G.sph(1, 6, 4), pane('#dff4ff', 0.2), 0.016, 0.034, 0, { s: [0.02, 0.017, 0.019], noCast: true }));
  heli.add(box(0.06, 0.007, 0.007, K.red, -0.05, 0.036, 0));
  heli.add(box(0.012, 0.024, 0.004, K.snow, -0.078, 0.046, 0, FLAT));
  for (const s of [-1, 1]) {
    heli.add(box(0.06, 0.003, 0.003, K.rail, 0, 0.003, s * 0.016, FLAT));
    heli.add(box(0.003, 0.012, 0.003, K.rail, 0.012, 0.009, s * 0.016, FLAT));
    heli.add(box(0.003, 0.012, 0.003, K.rail, -0.014, 0.009, s * 0.016, FLAT));
  }
  heli.add(cyl(0.003, 0.003, 0.014, 4, K.rail, 0, 0.058, 0, FLAT));
  const rotor = fuse('heli-rotor', () => [box(0.13, 0.002, 0.009, K.rail, 0, 0, 0, FLAT), box(0.009, 0.002, 0.13, K.rail, 0, 0, 0, FLAT)]);
  rotor.position.y = 0.066;
  heli.add(ghost(rotor));
  g.add(heli);
  const travel = ch - 0.07;
  g.userData.tick = (env, ph = 0) => {
    // up, a wait at the top, down, a wait at the foot
    const u = ((env.t * 0.16 + ph * 0.1) % 1 + 1) % 1;
    const k2 = u < 0.4 ? u / 0.4 : u < 0.5 ? 1 : u < 0.9 ? 1 - (u - 0.5) / 0.4 : 0;
    cabin.position.y = y0 + 0.03 + travel * k2 * k2 * (3 - 2 * k2);
    rotor.rotation.y = env.t * 2.2 + ph;
  };
  g.userData.tick({ t: 0, since: -1, party: 0 }, 0);
}

const TOWERS = [towerPlain, towerStepped, towerRound, towerTwin, towerWedge, towerSpire, towerGarden, towerCore];

/**
 * A tower of La Défense in a plot `w` by `d`, `h` high, its glass in `color`. `kind` picks one of
 * eight, so that the towers of one face are not alike: 0 a plain glass tower, 1 stepped back in
 * tiers, 2 round, 3 twins joined by a bridge, 4 a wedge with a sloping roof, 5 a crown and a
 * spire, 6 gardens on the roof and half-way up, 7 a lift core up its side and a helipad.
 */
export function skyscraper({ w = 0.26, d = 0.26, h = 1.0, color = '#6fa8dc', kind = 0 } = {}) {
  const g = group();
  const n = TOWERS.length;
  TOWERS[((Math.round(kind) % n) + n) % n](g, { w: mm(w), d: mm(d), h: mm(h), color });
  return g;
}

// ---------------------------------------------------------------- the Grande Arche

/** Orders a four-cornered face so that it looks toward `out`. */
function facing(pts, out) {
  const [a, b, c] = pts;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0 ? pts : [pts[3], pts[2], pts[1], pts[0]];
}

/**
 * La Défense: the hollow cube. Its two open faces are bevelled inward like a picture frame, the
 * outer and the inner walls are grids of square coffers of glass, a flight of steps climbs into
 * the void from the front, the white cloud hangs low in it on its stays, and a glass lift rides
 * a mast up the inside of the east wall to the roof, where people stand. The opening is where it
 * was: 0.5 wide (x -0.25 to 0.25) from the plinth at 0.06 up to 0.86, and clear above 0.28 for
 * the paper planes that fly through it.
 */
export function grandeArche() {
  const g = group();
  const X = 0.41;
  const XI = 0.25;
  const XB = 0.29;
  const Y0 = 0.06;
  const Y1 = 1.02;
  const YI = 0.86;
  const YB = 0.9;
  const Z = 0.26;
  const ZM = 0.22;

  // The plinth, and the steps cut into its front between the two walls.
  g.add(box(0.86, Y0, 0.44, K.shade, 0, Y0 / 2, -0.08));
  for (const sx of [-1, 1]) g.add(box(0.18, Y0, 0.16, K.shade, sx * 0.34, Y0 / 2, 0.22));
  for (let i = 0; i < 5; i++) {
    const top = Y0 - (i + 1) * 0.01;
    g.add(box(0.5, top, 0.037, i % 2 ? K.cream : K.white, 0, top / 2, 0.14 + i * 0.036 + 0.018));
  }
  g.add(box(0.5, 0.004, 0.1, K.white, 0, Y0 + 0.002, 0.09, FLAT));

  // The frame itself, as one solid.
  const faces = [];
  const add = (pts, out) => faces.push(facing(pts, out));
  add([[-X, Y1, -Z], [X, Y1, -Z], [X, Y1, Z], [-X, Y1, Z]], [0, 1, 0]);
  add([[XI, YI, ZM], [-XI, YI, ZM], [-XI, YI, -ZM], [XI, YI, -ZM]], [0, -1, 0]);
  for (const sx of [-1, 1]) {
    add([[sx * X, Y0, -Z], [sx * X, Y0, Z], [sx * X, Y1, Z], [sx * X, Y1, -Z]], [sx, 0, 0]);
    add([[sx * XI, Y0, ZM], [sx * XI, YI, ZM], [sx * XI, YI, -ZM], [sx * XI, Y0, -ZM]], [-sx, 0, 0]);
    add([[sx * XI, Y0, -ZM], [sx * X, Y0, -ZM], [sx * X, Y0, ZM], [sx * XI, Y0, ZM]], [0, -1, 0]);
    for (const sz of [-1, 1]) {
      add([[sx * XI, Y0, sz * ZM], [sx * X, Y0, sz * ZM], [sx * X, Y0, sz * Z], [sx * XB, Y0, sz * Z]], [0, -1, 0]);
      add([[sx * XB, Y0, sz * Z], [sx * X, Y0, sz * Z], [sx * X, Y1, sz * Z], [sx * XB, YB, sz * Z]], [0, 0, sz]);
      add([[sx * XB, Y0, sz * Z], [sx * XB, YB, sz * Z], [sx * XI, YI, sz * ZM], [sx * XI, Y0, sz * ZM]], [-sx, 0, sz]);
    }
  }
  for (const sz of [-1, 1]) {
    add([[-XB, YB, sz * Z], [XB, YB, sz * Z], [X, Y1, sz * Z], [-X, Y1, sz * Z]], [0, 0, sz]);
    add([[XB, YB, sz * Z], [-XB, YB, sz * Z], [-XI, YI, sz * ZM], [XI, YI, sz * ZM]], [0, -1, sz]);
  }
  g.add(P(hull('grandeArche', faces), K.snow));
  // The joints of the marble on the two open faces, level with the rows of coffers on the sides.
  const JOINT = '#d6d2de';
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      for (let k = 1; k <= 6; k++) g.add(box(0.12, 0.004, 0.003, JOINT, sx * 0.35, Y0 + 0.011 + k * 0.134, sz * (Z + 0.0005), FLAT));
      for (const x of [0.076, 0.229]) g.add(box(0.004, 0.118, 0.003, JOINT, sx * x, 0.961, sz * (Z + 0.0005), FLAT));
    }
  }

  // Coffers: a white grid over glass on the two outer walls and the two inner ones.
  const glass = pane();
  const outer = pierced(0.52, 0.96, 0.008, openings(0.52, 4, 7, { y: 0.028, pitch: 0.134, wide: 0.1, tall: 0.1, margin: 0.03 }));
  const inner = pierced(0.44, 0.8, 0.006, openings(0.44, 4, 7, { y: 0.022, pitch: 0.111, wide: 0.085, tall: 0.085, margin: 0.022 }));
  for (const sx of [-1, 1]) {
    g.add(P(outer, K.snow, sx * (X - 0.004), Y0, 0, { r: [0, sx * RIGHT, 0] }));
    g.add(box(0.003, 0.92, 0.48, glass, sx * (X + 0.0015), Y0 + 0.48, 0, FLAT));
    g.add(P(inner, K.snow, sx * (XI + 0.002), Y0, 0, { r: [0, -sx * RIGHT, 0], noCast: true }));
    g.add(box(0.003, 0.77, 0.41, glass, sx * (XI - 0.0015), Y0 + 0.4, 0, FLAT));
  }
  // The same under the roof, and on top of it, where the squares are courtyards.
  g.add(P(pierced(0.5, 0.44, 0.006, openings(0.5, 4, 4, { y: 0.02, pitch: 0.105, wide: 0.085, tall: 0.085, margin: 0.03 })), K.snow, 0, YI + 0.002, -ZM, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.47, 0.003, 0.41, K.shade, 0, YI - 0.0015, 0, FLAT));
  g.add(P(pierced(0.82, 0.52, 0.012, openings(0.82, 5, 3, { y: 0.04, pitch: 0.165, wide: 0.11, tall: 0.11, margin: 0.05 })), K.snow, 0, Y1 - 0.004, Z, { r: [-RIGHT, 0, 0] }));
  g.add(box(0.78, 0.003, 0.48, glass, 0, Y1 + 0.0015, 0, FLAT));
  for (const s of [-1, 1]) {
    g.add(box(0.84, 0.016, 0.01, K.snow, 0, Y1 + 0.014, s * (Z - 0.004)));
    g.add(box(0.01, 0.016, 0.5, K.snow, s * (X - 0.004), Y1 + 0.014, 0));
  }
  // Sightseers on the roof, and the mast of the flag.
  g.add(peg(K.red, -0.3, Y1 + 0.008, 0.2, 0.36));
  g.add(peg(K.blue, -0.24, Y1 + 0.008, 0.21, 0.36, { head: SKIN[2] }));
  g.add(peg(K.yellow, 0.16, Y1 + 0.008, -0.2, 0.36, { head: SKIN[1], hat: K.rail }));
  g.add(cyl(0.003, 0.004, 0.11, 4, K.zinc, 0.37, Y1 + 0.06, 0.22, FLAT));
  const flag = live(group(0.37, Y1 + 0.1, 0.22));
  [K.blue, K.white, K.red].forEach((c, i) => flag.add(box(0.02, 0.034, 0.004, c, 0.012 + i * 0.02, 0, 0, FLAT)));
  g.add(flag);

  // The cloud: a white canopy of five swellings, hung low in the void on stays from the walls.
  for (const [x, y, z, rx, ry, rz] of [[0, 0.224, 0, 0.13, 0.04, 0.11], [-0.11, 0.214, 0.05, 0.09, 0.03, 0.08], [0.1, 0.22, -0.06, 0.1, 0.032, 0.08], [0.085, 0.21, 0.075, 0.08, 0.028, 0.07], [-0.07, 0.218, -0.08, 0.085, 0.03, 0.07]]) {
    g.add(P(G.sph(1, 8, 5), K.white, x, y, z, { s: [rx, ry, rz] }));
  }
  for (const [sx, sz] of [[-1, 1], [1, -1], [1, 1], [-1, -1]]) g.add(strut([sx * 0.17, 0.225, sz * 0.07], [sx * 0.244, 0.44, sz * 0.13], 0.0025, K.zinc, 3));
  for (const sx of [-1, 1]) g.add(strut([sx * 0.19, 0.22, 0], [sx * 0.244, 0.3, 0], 0.0025, K.zinc, 3));

  // The lift: four thin posts up the east wall, tied every so often, and the lit cabin.
  const LX = 0.221;
  for (const dx of [-0.017, 0.017]) for (const dz of [-0.026, 0.026]) g.add(cyl(0.003, 0.003, YI - Y0, 4, K.zinc, LX + dx, (Y0 + YI) / 2, dz, FLAT));
  for (let y = Y0 + 0.1; y < YI; y += 0.1) g.add(box(0.04, 0.004, 0.058, K.zinc, LX, y, 0, FLAT));
  const cabin = live(box(0.028, 0.044, 0.044, lit(), LX, 0.1, 0, FLAT));
  g.add(cabin);

  // People on the steps, as there always are, and two under the cloud.
  g.add(peg(K.red, -0.16, 0.04, 0.2, 0.42, { hat: K.rail }));
  g.add(peg(K.blue, -0.1, 0.03, 0.235, 0.42, { head: SKIN[1] }));
  g.add(peg(K.green, 0.14, 0.05, 0.165, 0.42, { head: SKIN[2] }));
  g.add(peg(K.yellow, 0.05, 0.02, 0.27, 0.42));
  g.add(peg(K.pink, 0.06, Y0 + 0.004, -0.04, 0.42, { head: SKIN[1] }));
  g.add(peg(K.slate, -0.02, Y0 + 0.004, -0.1, 0.42));

  g.userData.tick = (env, ph = 0) => {
    const u = (((env.t * 0.11 + ph * 0.1) % 1) + 1) % 1;
    const k = u < 0.42 ? u / 0.42 : u < 0.5 ? 1 : u < 0.92 ? 1 - (u - 0.5) / 0.42 : 0;
    cabin.position.y = 0.1 + 0.71 * k * k * (3 - 2 * k);
    flag.rotation.y = Math.sin(env.t * 2.8 + ph) * 0.4;
  };
  g.userData.tick({ t: 0, since: -1, party: 0 }, 0);
  return g;
}

// ---------------------------------------------------------------- the Centre Pompidou

/** A flanged pipe along X from x0 to x1. */
function pipeX(g, x0, x1, y, z, r, color, seg = 8) {
  g.add(cyl(r, r, x1 - x0, seg, color, (x0 + x1) / 2, y, z, { r: [0, 0, RIGHT] }));
  const n = Math.max(1, Math.round((x1 - x0) / 0.3));
  for (let i = 0; i <= n; i++) g.add(cyl(r + 0.006, r + 0.006, 0.01, seg, color, x0 + ((x1 - x0) * i) / n, y, z, { r: [0, 0, RIGHT], noCast: true }));
}

/** A flanged pipe standing up from y0 to y1. */
function pipeY(g, x, y0, y1, z, r, color, seg = 8) {
  g.add(cyl(r, r, y1 - y0, seg, color, x, (y0 + y1) / 2, z));
  const n = Math.max(1, Math.round((y1 - y0) / 0.2));
  for (let i = 0; i <= n; i++) g.add(cyl(r + 0.005, r + 0.005, 0.008, seg, color, x, y0 + 0.004 + ((y1 - y0 - 0.008) * i) / n, z, FLAT));
}

/**
 * The Centre Pompidou, inside out. The glass box hangs in a white frame of columns, beams and
 * crossed tie rods; the escalator climbs the front in a glass tube with a red belly, landing by
 * landing; the back wall is the plumbing, colour by colour (blue for air, green for water,
 * yellow for current, red for what moves); ducts, cooling towers and the four blue stacks
 * stand on the roof (their tops at 0.82, at x -0.5, -0.2, 0.2, 0.5 and z -0.2, as before), and
 * the two white funnels on the square in front.
 */
export function pompidou() {
  const g = group();
  const FH = 0.104;
  const H = FH * 5;
  const GX = 0.62;
  const GZ = 0.23;
  const FZ = 0.29;
  const LINES = [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66];
  const white = K.snow;

  g.add(box(1.36, 0.014, 0.62, K.concrete, 0, 0.007, 0));
  g.add(box(GX * 2, H - 0.014, GZ * 2, pane('#dfeef2'), 0, 0.014 + (H - 0.014) / 2, 0));
  // Floors, and the beams that carry them out to the columns on both sides.
  for (let k = 1; k <= 5; k++) {
    g.add(box(GX * 2 + 0.03, 0.012, GZ * 2 + 0.03, white, 0, k * FH, 0, FLAT));
    for (const x of LINES) g.add(box(0.012, 0.014, FZ * 2 + 0.03, white, x, k * FH - 0.002, 0, FLAT));
    for (const sz of [-1, 1]) g.add(box(1.34, 0.008, 0.008, white, 0, k * FH + 0.012, sz * FZ, FLAT));
  }
  g.add(box(1.34, 0.016, FZ * 2 + 0.03, white, 0, H + 0.008, 0));
  for (const x of LINES) for (const sz of [-1, 1]) g.add(cyl(0.011, 0.011, H + 0.04, 6, white, x, (H + 0.04) / 2, sz * FZ));
  // The tie rods: a cross in every bay of the front and of the two ends.
  for (let k = 0; k < 5; k++) {
    const y0 = k * FH + 0.012;
    const y1 = (k + 1) * FH - 0.008;
    for (let i = 0; i < 6; i++) {
      g.add(strut([LINES[i], y0, FZ], [LINES[i + 1], y1, FZ], 0.0035, white, 3));
      g.add(strut([LINES[i], y1, FZ], [LINES[i + 1], y0, FZ], 0.0035, white, 3));
    }
    for (const sx of [-1, 1]) {
      for (const [z0, z1] of [[-FZ, 0], [0, FZ]]) {
        g.add(strut([sx * 0.667, y0, z0], [sx * 0.667, y1, z1], 0.0035, white, 3));
        g.add(strut([sx * 0.667, y1, z0], [sx * 0.667, y0, z1], 0.0035, white, 3));
      }
    }
  }
  for (const sx of [-1, 1]) g.add(cyl(0.008, 0.008, H + 0.02, 5, white, sx * 0.667, (H + 0.02) / 2, 0, FLAT));

  // The escalator: up a floor, a landing, up a floor, from the foot at the west to the top at the east.
  const TZ = 0.336;
  const TR = 0.034;
  const path = [[-0.67, 0.04], [-0.56, 0.04]];
  for (let k = 1; k <= 4; k++) {
    const x = -0.56 + (k - 1) * 0.29;
    path.push([mm(x + 0.2), mm(0.04 + k * FH)], [mm(x + 0.29), mm(0.04 + k * FH)]);
  }
  path[path.length - 1][0] = 0.67;
  const tubeGlass = pane('#cfeef6', 0.34);
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i];
    const [bx, by] = path[i + 1];
    const len = mm(Math.hypot(bx - ax, by - ay));
    const turn = Math.atan2(by - ay, bx - ax) - RIGHT;
    g.add(P(G.cyl(TR, TR, len, 8, Math.PI), K.red, (ax + bx) / 2, (ay + by) / 2, TZ, { r: [0, 0, turn] }));
    g.add(P(G.cyl(TR, TR, len, 8, Math.PI), tubeGlass, (ax + bx) / 2, (ay + by) / 2, TZ, { r: [0, 0, turn + Math.PI] }));
    // hoops along it
    const hoops = Math.max(1, Math.round(len / 0.085));
    for (let j = 1; j < hoops; j++) {
      const k = j / hoops;
      g.add(P(G.cyl(TR + 0.003, TR + 0.003, 0.007, 8), K.red, ax + (bx - ax) * k, ay + (by - ay) * k, TZ, { r: [0, 0, turn], noCast: true }));
    }
  }
  path.forEach(([x, y], i) => {
    if (i === 0 || i === path.length - 1) g.add(cyl(TR + 0.004, TR + 0.004, 0.01, 8, white, x, y, TZ, { r: [0, 0, RIGHT] }));
    else g.add(P(G.sph(mm(TR + 0.004), 8, 4), white, x, y, TZ));
  });
  // Each landing is tied back to the frame, and the foot of the tube has its way in.
  for (let k = 1; k <= 4; k++) {
    const x = -0.56 + (k - 1) * 0.29 + 0.245;
    g.add(box(0.07, 0.008, 0.05, white, x, 0.04 + k * FH - TR - 0.004, 0.312, FLAT));
    g.add(strut([x, 0.04 + k * FH + TR, TZ], [x, Math.min(H + 0.03, 0.04 + k * FH + 0.12), FZ], 0.003, white, 3));
  }

  // The roof. At the back, the great blue air duct and the four stacks that rise from it.
  const ROOF = H + 0.016;
  pipeX(g, -0.62, 0.62, ROOF + 0.046, -0.2, 0.04, K.blue);
  for (const x of [-0.5, -0.2, 0.2, 0.5]) {
    g.add(P(turned([[0, 0], [0.034, 0], [0.034, 0.15], [0.04, 0.18], [0.054, 0.21], [0.054, 0.22], [0.044, 0.22], [0.03, 0.19], [0, 0.19]], 8), K.blue, x, 0.6, -0.2));
    for (const sx of [-1, 1]) g.add(box(0.012, 0.05, 0.012, white, x + sx * 0.14, ROOF + 0.02, -0.2, FLAT));
  }
  pipeX(g, -0.6, 0.6, ROOF + 0.034, -0.085, 0.026, K.green);
  pipeX(g, -0.62, 0.3, ROOF + 0.026, 0, 0.018, K.yellow, 6);
  pipeX(g, -0.6, 0.02, ROOF + 0.04, 0.1, 0.034, K.blue);
  pipeX(g, -0.3, 0.4, ROOF + 0.022, 0.2, 0.014, K.green, 6);
  for (const x of [-0.55, -0.11, 0.33]) for (const z of [-0.085, 0, 0.1]) g.add(box(0.014, 0.02, 0.05, white, x, ROOF + 0.006, z, FLAT));
  // Three cooling towers, white, each with its fan.
  [[0.19, 0.11, 0.05], [0.33, 0.105, 0.062], [0.47, 0.11, 0.05]].forEach(([x, z, hh]) => {
    g.add(box(0.1, hh, 0.1, white, x, ROOF + hh / 2, z));
    g.add(box(0.084, 0.012, 0.102, K.zinc, x, ROOF + hh * 0.45, z, FLAT));
    g.add(cyl(0.034, 0.038, 0.016, 8, K.zinc, x, ROOF + hh + 0.008, z));
    g.add(cyl(0.026, 0.026, 0.004, 8, K.slateDark, x, ROOF + hh + 0.017, z, FLAT));
  });
  // A corner of the roof is a terrace: a rail, and people looking out over the city.
  g.add(...railing(0.2, 0.026, white, { pitch: 0.02, bar: 0.004, x: 0.56, y: ROOF, z: 0.3 }));
  const side = group(0.672, 0, 0.2, ...railing(0.2, 0.026, white, { pitch: 0.02, bar: 0.004, y: ROOF }));
  side.rotation.y = RIGHT;
  g.add(side);
  g.add(peg(K.red, 0.6, ROOF, 0.26, 0.4, { hat: K.rail }));
  g.add(peg(K.yellow, 0.54, ROOF, 0.265, 0.4, { head: SKIN[2] }));
  g.add(peg(K.blue, 0.63, ROOF, 0.2, 0.4, { head: SKIN[1] }));

  // The back wall: the plumbing, standing in front of the columns.
  const BZ = -0.335;
  for (const x of [-0.55, 0.11]) {
    pipeY(g, x, 0.014, ROOF - 0.005, BZ, 0.03, K.blue);
    g.add(P(G.tor(0.05, 0.03, 6, 5, RIGHT), K.blue, x, ROOF - 0.005, BZ + 0.05, { r: [0, RIGHT, 0] }));
    g.add(cyl(0.03, 0.03, 0.08, 8, K.blue, x, ROOF + 0.045, BZ + 0.09, { r: [RIGHT, 0, 0] }));
  }
  for (const x of [-0.36, -0.3, 0.3]) pipeY(g, x, 0.014, ROOF + 0.03, BZ + 0.012, 0.014, K.green, 6);
  g.add(cyl(0.014, 0.014, 0.07, 6, K.green, -0.33, 0.3, BZ + 0.012, { r: [0, 0, RIGHT] }));
  g.add(cyl(0.022, 0.022, 0.008, 8, K.red, -0.33, 0.3, BZ - 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.11, 0.1, 0.05, K.yellow, -0.11, 0.064, BZ + 0.012));
  g.add(box(0.09, 0.006, 0.054, K.orange, -0.11, 0.08, BZ + 0.012, FLAT));
  pipeY(g, -0.13, 0.11, ROOF + 0.01, BZ + 0.02, 0.01, K.yellow, 5);
  pipeY(g, -0.09, 0.11, 0.38, BZ + 0.02, 0.01, K.yellow, 5);
  g.add(box(0.05, 0.04, 0.03, K.yellow, -0.09, 0.4, BZ + 0.02));
  // red: the goods lift in its cage, and a stair that doubles back up the last bay
  g.add(box(0.07, H - 0.02, 0.05, K.red, 0.44, 0.014 + (H - 0.02) / 2, BZ + 0.012));
  for (let y = 0.1; y < H; y += 0.1) g.add(box(0.076, 0.006, 0.056, K.redDark, 0.44, y, BZ + 0.012, FLAT));
  g.add(box(0.05, 0.06, 0.004, white, 0.44, 0.05, BZ - 0.014, FLAT));
  for (let k = 0; k < 5; k++) {
    const lean = k % 2 ? 1 : -1;
    g.add(beam([0.55 - lean * 0.04, k * FH + 0.014, BZ + 0.02], [0.55 + lean * 0.04, (k + 1) * FH, BZ + 0.02], 0.008, 0.03, K.red, false));
    g.add(box(0.11, 0.006, 0.034, K.red, 0.55, (k + 1) * FH, BZ + 0.02, FLAT));
  }
  for (const sx of [-1, 1]) g.add(cyl(0.005, 0.005, H, 4, K.red, 0.55 + sx * 0.055, H / 2 + 0.007, BZ + 0.004, FLAT));

  // The square: the two white funnels that air the car park under it, one tall, one short.
  [[-0.42, 0.6, 0.21, 0.9, 0.12, K.blue], [-0.2, 0.6, 0.15, 0.75, -0.5, K.red]].forEach(([x, z, up, tip, yaw, inside]) => {
    g.add(cyl(0.034, 0.04, up, 8, white, x, up / 2, z));
    g.add(cyl(0.046, 0.046, 0.012, 8, white, x, 0.006, z, FLAT));
    const horn = group(x, up - 0.012, z);
    horn.rotation.set(tip, yaw, 0, 'YXZ');
    horn.add(P(turned([[0, 0], [0.034, 0], [0.04, 0.04], [0.058, 0.075], [0.076, 0.094], [0.076, 0.102], [0.064, 0.102], [0.05, 0.08], [0, 0.076]], 8), white));
    horn.add(cyl(0.05, 0.05, 0.004, 8, inside, 0, 0.082, 0, FLAT));
    g.add(horn);
  });
  return g;
}

// ---------------------------------------------------------------- the Tour Montparnasse

/** Parts made `s` of their size about the origin and then moved: for figures inside a fused group. */
function small(parts, s, x = 0, y = 0, z = 0) {
  for (const m of parts) {
    m.position.multiplyScalar(s);
    m.position.x += x;
    m.position.y += y;
    m.position.z += z;
    m.scale.multiplyScalar(s);
  }
  return parts;
}

const warmGlass = () => mat('#ffe7ad', { emissive: '#ffbf55', emissiveIntensity: 0.4 });

/**
 * The Tour Montparnasse: a dark slab with swelling sides, slotted at both ends, bronze fins from
 * foot to roof and a line at every floor, a few offices still lit. It stands on its shopping
 * centre, whose windows glow; on the roof are the terrace with its visitors and the red and
 * white mast, and a cradle of window cleaners rides up and down the front.
 */
export function montparnasse() {
  const g = group();
  const GLASS = '#473a36';
  const FIN = '#a98d70';
  const LINE = '#6a584d';
  const BELT = '#8a7462';
  const Y0 = 0.12;
  const TOP = 2.02;
  const H = TOP - Y0;
  const PLAN = [[-0.2, 0.085], [-0.075, 0.13], [0.075, 0.13], [0.2, 0.085], [0.2, 0.04], [0.18, 0.04], [0.18, -0.04], [0.2, -0.04],
    [0.2, -0.085], [0.075, -0.13], [-0.075, -0.13], [-0.2, -0.085], [-0.2, -0.04], [-0.18, -0.04], [-0.18, 0.04], [-0.2, 0.04]];
  const grown = (k) => PLAN.map(([x, z]) => [mm(x * k), mm(z * k)]);

  // The shopping centre at its foot: lit windows behind a row of concrete posts, a roof that
  // overhangs, a red canopy over the doors.
  g.add(box(0.9, 0.012, 0.62, K.concreteDark, 0, 0.006, 0));
  g.add(box(0.83, 0.088, 0.55, warmGlass(), 0, 0.056, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 10; i++) g.add(box(0.016, 0.088, 0.016, K.concrete, -0.42 + i * 0.084, 0.056, s * 0.28));
    for (let i = 1; i < 7; i++) g.add(box(0.016, 0.088, 0.016, K.concrete, s * 0.42, 0.056, -0.28 + i * 0.08));
  }
  g.add(box(0.9, 0.02, 0.62, K.concrete, 0, 0.11, 0));
  g.add(box(0.2, 0.01, 0.06, K.red, 0.042, 0.082, 0.325));
  g.add(box(0.064, 0.07, 0.004, '#fffaf0', 0.042, 0.047, 0.2835, FLAT));
  g.add(box(0.004, 0.07, 0.006, K.concreteDark, 0.042, 0.047, 0.2845, FLAT));
  g.add(peg(K.blue, 0.12, 0.012, 0.3, 0.42, { hat: K.rail }));
  g.add(peg(K.yellow, -0.2, 0.012, 0.3, 0.42, { head: SKIN[2] }));
  // On its roof: skylights to the west, a café under parasols to the east, tubs of green in front.
  for (const z of [-0.16, 0, 0.16]) {
    g.add(box(0.1, 0.01, 0.1, K.concreteDark, -0.33, Y0 + 0.005, z));
    g.add(P(frustum(0.086, 0.086, 0.02, 0.02, 0.034), pane('#bfe6f2', 0.25), -0.33, Y0 + 0.01, z));
  }
  [[0.3, -0.14, K.red], [0.36, 0.04, K.yellow]].forEach(([x, z, c], i) => {
    g.add(cyl(0.003, 0.003, 0.06, 4, K.rail, x, Y0 + 0.03, z, FLAT));
    g.add(P(G.cone(0.05, 0.026, 8), c, x, Y0 + 0.07, z));
    g.add(cyl(0.016, 0.016, 0.004, 8, K.white, x + 0.02, Y0 + 0.026, z + 0.016, FLAT));
    g.add(peg(i ? K.green : K.pink, x + 0.045, Y0, z + 0.03, 0.36, { head: SKIN[i] }));
  });
  for (const [x, r, tints] of [[-0.14, 0.03, [K.leaf, K.leafLight, K.leafDark]], [0.2, 0.024, [K.leafDark, K.leaf, K.leafLight]]]) {
    g.add(box(0.07, 0.022, 0.05, K.dark, x, Y0 + 0.011, 0.25));
    g.add(...bush(x, Y0 + 0.016, 0.25, r, tints));
  }

  // The slab.
  g.add(P(geo('montparnasse|body', () => polySlab(PLAN, 0, H)), GLASS, 0, Y0, 0));
  const line = geo('montparnasse|line', () => polySlab(grown(1.02), 0, 0.006));
  const FLOOR = H / 20;
  for (let k = 1; k < 20; k++) g.add(P(line, LINE, 0, Y0 + k * FLOOR - 0.003, 0, FLAT));
  // Two belts of plant floors, and the crown.
  const belt = geo('montparnasse|belt', () => polySlab(grown(1.03), 0, 0.045));
  for (const k of [6, 13]) g.add(P(belt, BELT, 0, Y0 + k * FLOOR - 0.02, 0));
  g.add(P(geo('montparnasse|crown', () => polySlab(grown(1.035), 0, 0.075)), BELT, 0, TOP - 0.075, 0));
  g.add(P(geo('montparnasse|cap', () => polySlab(grown(1.07), 0, 0.012)), FIN, 0, TOP, 0));
  for (const sx of [-1, 1]) g.add(box(0.004, H - 0.08, 0.076, BELT, sx * 0.181, Y0 + (H - 0.08) / 2, 0, FLAT));
  // The fins, and the offices where somebody is working late.
  const facets = [[[-0.2, 0.085], [-0.075, 0.13], 4], [[-0.075, 0.13], [0.075, 0.13], 5], [[0.075, 0.13], [0.2, 0.085], 4]];
  const glowing = lit();
  for (const sz of [-1, 1]) {
    facets.forEach(([[ax, az], [bx, bz], n], f) => {
      const yaw = -Math.atan2((bz - az) * sz, bx - ax);
      for (let i = f ? 1 : 0; i <= n; i++) {
        const k = i / n;
        g.add(box(0.006, H - 0.075, 0.011, FIN, ax + (bx - ax) * k, Y0 + (H - 0.075) / 2, (az + (bz - az) * k) * sz, { r: [0, yaw, 0], noCast: true }));
      }
      const wide = mm((Math.hypot(bx - ax, bz - az) / n) * 0.62);
      for (let i = 0; i < n; i++) {
        for (let fl = 1; fl < 19; fl++) {
          if (fl === 6 || fl === 13 || dice(fl * 7.3 + i * 3.1 + f * 11 + sz * 5) > 0.1) continue;
          const k = (i + 0.5) / n;
          const x = ax + (bx - ax) * k;
          const z = (az + (bz - az) * k) * sz;
          g.add(box(wide, FLOOR * 0.62, 0.004, glowing, x + sz * Math.sin(yaw) * 0.002, Y0 + (fl + 0.5) * FLOOR, z + sz * Math.cos(yaw) * 0.002, { r: [0, yaw, 0], noCast: true }));
        }
      }
    });
  }

  // The roof: the terrace on its raised deck, people at the rail, a telescope, the mast.
  const DECK = TOP + 0.012;
  g.add(box(0.3, 0.05, 0.17, LINE, 0, DECK + 0.025, 0));
  g.add(box(0.31, 0.006, 0.18, FIN, 0, DECK + 0.053, 0, FLAT));
  const WALK = DECK + 0.056;
  for (const s of [-1, 1]) {
    g.add(box(0.31, 0.022, 0.004, pane('#cfeaf5', 0.2), 0, WALK + 0.011, s * 0.088, FLAT));
    g.add(box(0.004, 0.022, 0.18, pane('#cfeaf5', 0.2), s * 0.153, WALK + 0.011, 0, FLAT));
  }
  g.add(peg(K.red, -0.1, WALK, 0.06, 0.34));
  g.add(peg(K.yellow, -0.05, WALK, 0.065, 0.34, { head: SKIN[2] }));
  g.add(peg(K.blue, 0.02, WALK, -0.06, 0.34, { head: SKIN[1], hat: K.white }));
  g.add(cyl(0.003, 0.003, 0.03, 4, K.rail, -0.13, WALK + 0.015, 0.06, FLAT));
  g.add(cyl(0.006, 0.008, 0.036, 6, K.yellow, -0.13, WALK + 0.036, 0.068, { r: [1.1, 0, 0], noCast: true }));
  [K.red, K.white, K.red, K.white].forEach((c, i) => g.add(cyl(0.006 - i * 0.001, 0.007 - i * 0.001, 0.05, 5, c, 0.08, WALK + 0.025 + i * 0.05, 0, FLAT)));
  g.add(P(G.sph(0.009, 6, 4), beacon(), 0.08, WALK + 0.208, 0, FLAT));
  g.add(cyl(0.02, 0.012, 0.012, 8, K.white, 0.08, WALK + 0.1, 0.012, { r: [RIGHT - 0.3, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) g.add(P(G.sph(0.007, 6, 4), beacon(), sx * 0.205, TOP + 0.02, 0, FLAT));

  // The cradle on the front, hung on two lines from a jib on the roof.
  const CX = 0.02;
  const CZ = 0.152;
  g.add(box(0.03, 0.016, 0.03, K.yellow, CX, TOP + 0.02, 0.11));
  g.add(box(0.07, 0.006, 0.006, K.yellow, CX, TOP + 0.034, CZ, FLAT));
  g.add(beam([CX, TOP + 0.026, 0.11], [CX, TOP + 0.034, CZ], 0.006, 0.006, K.yellow, false));
  for (const s of [-1, 1]) g.add(strut([CX + s * 0.03, TOP + 0.034, CZ], [CX + s * 0.03, 1.1, CZ], 0.0015, K.white, 3));
  const cradle = ghost(fuse('montparnasse|cradle', () => [
    box(0.076, 0.006, 0.024, K.yellow, 0, 0, 0),
    box(0.076, 0.02, 0.004, K.yellow, 0, 0.012, 0.012),
    box(0.076, 0.004, 0.004, K.yellow, 0, 0.026, -0.012),
    ...small(personParts(K.blue, { hat: K.yellow }), 0.3, -0.016, 0.003, 0),
    ...small(personParts(K.blue, { hat: K.yellow }), 0.3, 0.018, 0.003, 0),
  ]));
  cradle.position.set(CX, 1.4, CZ);
  g.add(cradle);
  g.userData.tick = (env, ph = 0) => {
    cradle.position.y = 1.5 + Math.sin(env.t * 0.35 + ph) * 0.34;
  };
  return g;
}

// ---------------------------------------------------------------- La Villette

const GEODE_TINTS = ['#ffffff', '#dbe7f2', '#b7cfea', '#8fd3f0'];

/** The skin of the mirror ball: its triangles dealt into four tints, sky above and pool below. */
function mirrorSkin(r) {
  return GEODE_TINTS.map((tint, t) => geo(`mirrorSkin|${r}|${t}`, () => {
    const all = new THREE.IcosahedronGeometry(r, 3);
    const src = (all.index ? all.toNonIndexed() : all).attributes.position;
    const out = [];
    for (let f = 0; f < src.count / 3; f++) {
      const up = (src.getY(f * 3) + src.getY(f * 3 + 1) + src.getY(f * 3 + 2)) / (3 * r);
      const v = up + (dice(f * 1.37 + 2) - 0.5) * 0.7;
      const pick = v > 0.62 ? 0 : v > 0.05 ? 1 : v > -0.4 ? 2 : 3;
      if (pick !== t) continue;
      for (let i = 0; i < 3; i++) out.push(src.getX(f * 3 + i), src.getY(f * 3 + i), src.getZ(f * 3 + i));
    }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    made.computeVertexNormals();
    return made;
  }));
}

/**
 * La Villette: the Géode, a ball of mirrors the size of a building. Every triangle of its skin
 * catches something else, sky on top and the pool below. It stands in a round basin with a
 * kerb; a footbridge crosses the water to the door under it. Its middle is at 0.36 up and it
 * is 0.4 in radius, as before.
 */
export function geode() {
  const g = group();
  g.add(P(turned([[0.486, 0], [0.52, 0], [0.52, 0.024], [0.512, 0.03], [0.494, 0.03], [0.486, 0.024], [0.486, 0]], 28), K.concrete));
  g.add(cyl(0.49, 0.49, 0.012, 28, water(), 0, 0.006, 0, FLAT));
  // rings on the water round its foot, and the stump it stands on
  g.add(P(G.tor(0.31, 0.005, 3, 24), '#c9f1ff', 0, 0.0125, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.tor(0.39, 0.004, 3, 24, 2.2), '#c9f1ff', 0, 0.0125, 0, { r: [RIGHT, 0, 0.6], noCast: true }));
  g.add(cyl(0.16, 0.2, 0.05, 12, K.zinc, 0, 0.03, 0));
  mirrorSkin(0.4).forEach((skin, t) => g.add(P(skin, mat(GEODE_TINTS[t], { emissive: '#8fb7d8', emissiveIntensity: 0.35 }), 0, 0.36, 0)));

  // The footbridge from the kerb to the door, and two who have stopped to look up.
  g.add(box(0.08, 0.008, 0.23, K.concrete, 0, 0.032, 0.405));
  for (const sx of [-1, 1]) {
    const rail = group(sx * 0.037, 0, 0.4, ...railing(0.19, 0.03, K.snow, { pitch: 0.03, bar: 0.004, y: 0.034 }));
    rail.rotation.y = RIGHT;
    g.add(rail);
  }
  g.add(box(0.11, 0.078, 0.1, K.zinc, 0, 0.049, 0.25));
  g.add(box(0.12, 0.008, 0.11, K.snow, 0, 0.09, 0.25, FLAT));
  g.add(box(0.05, 0.048, 0.004, lit(), 0, 0.06, 0.3015, FLAT));
  g.add(peg(K.red, -0.012, 0.036, 0.36, 0.42, { hat: K.rail }));
  g.add(peg(K.yellow, 0.014, 0.036, 0.43, 0.42, { head: SKIN[2] }));
  // Lamps on the kerb that light it at night, and a duck that has the pool to itself.
  for (const a of [0.9, 2.3, 4.0, 5.4]) {
    const x = Math.sin(a) * 0.503;
    const z = Math.cos(a) * 0.503;
    g.add(cyl(0.01, 0.014, 0.022, 6, K.rail, x, 0.041, z, FLAT));
    g.add(P(G.sph(0.01, 6, 4), lit(), x * 0.985, 0.056, z * 0.985, FLAT));
  }
  // three jets on the far side of the water
  for (const a of [2.6, 3.14, 3.7]) {
    const x = Math.sin(a) * 0.44;
    const z = Math.cos(a) * 0.44;
    g.add(cyl(0.002, 0.007, 0.07, 5, '#e6fbff', x, 0.047, z, FLAT));
    g.add(P(G.tor(0.016, 0.003, 3, 8), '#c9f1ff', x, 0.0125, z, { r: [RIGHT, 0, 0], noCast: true }));
  }
  const duck = ghost(fuse('geode|duck', () => duckParts('#fffaf0')));
  duck.scale.setScalar(0.8);
  g.add(duck);
  // it paddles to and fro along the west side, clear of the footbridge and of the jets
  g.userData.tick = (env, ph = 0) => {
    const swing = env.t * 0.16 + ph;
    const a = 4.75 + Math.sin(swing) * 0.85;
    duck.position.set(Math.sin(a) * 0.43, 0.012, Math.cos(a) * 0.43);
    duck.rotation.y = a + (1 - Math.max(-1, Math.min(1, Math.cos(swing) * 5))) * RIGHT;
  };
  g.userData.tick({ t: 0 });
  return g;
}

const FOLIE_RED = K.red;
const FOLIE_GLASS = '#3d5b8a';

/** A red wall `w` by `h` with square windows in `cols` by `rows`, glass behind it; its back is on z = 0. */
function folieWall(w, h, cols, rows) {
  const wide = mm(Math.min(w / cols, h / rows) * 0.52);
  const margin = mm((w / cols - wide) / 2);
  const wall = group();
  wall.add(P(pierced(w, h, 0.01, openings(w, cols, rows, { y: mm((h / rows - wide) / 2), pitch: mm(h / rows), wide, tall: wide, margin })), FOLIE_RED, 0, 0, 0));
  wall.add(box(w - 0.012, h - 0.012, 0.002, FOLIE_GLASS, 0, h / 2, 0.002, FLAT));
  return wall;
}

/** The open grid of beams the follies are drawn on: a cube of side `s` in `n` cells each way, its foot at y0. */
function folieFrame(g, s, y0, n = 3, t = 0.012, x = 0, z = 0) {
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const a = -s / 2 + (i * s) / n;
      const b = -s / 2 + (j * s) / n;
      g.add(box(t, s + t, t, FOLIE_RED, x + a, y0 + s / 2, z + b));
      g.add(box(s + t, t, t, FOLIE_RED, x, y0 + s / 2 + a, z + b, FLAT));
      g.add(box(t, t, s + t, FOLIE_RED, x + a, y0 + s / 2 + b, z, FLAT));
    }
  }
}

/** 0: a cube on legs with a round tower through one corner, and an outside stair up the front. */
function folieTower(g) {
  const S = 0.2;
  const Y = 0.04;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.03, Y, 0.03, FOLIE_RED, sx * 0.08, Y / 2, sz * 0.08));
  g.add(box(S, S, S - 0.02, FOLIE_RED, 0, Y + S / 2, -0.005));
  const front = folieWall(S, S, 3, 3);
  front.position.set(0, Y, S / 2 - 0.01);
  g.add(front);
  const east = folieWall(S, S, 3, 3);
  east.position.set(S / 2 - 0.002, Y, 0);
  east.rotation.y = RIGHT;
  g.add(east);
  g.add(box(S + 0.016, 0.012, S + 0.016, K.redDark, 0, Y + S + 0.006, 0));
  g.add(box(0.14, 0.03, 0.003, FOLIE_GLASS, 0, Y + 0.14, -S / 2 + 0.004, FLAT));
  g.add(box(0.003, 0.03, 0.14, FOLIE_GLASS, -S / 2 - 0.001, Y + 0.14, 0, FLAT));
  g.add(box(0.003, 0.09, 0.04, K.redDark, -S / 2 - 0.001, Y + 0.045, 0.03, FLAT));
  // the round tower, a walk round its top
  const tx = 0.045;
  const tz = -0.04;
  g.add(cyl(0.05, 0.05, 0.2, 10, FOLIE_RED, tx, Y + S + 0.1, tz));
  g.add(cyl(0.064, 0.064, 0.01, 10, K.redDark, tx, Y + S + 0.2, tz));
  g.add(P(turned([[0.058, 0], [0.064, 0], [0.064, 0.024], [0.058, 0.024], [0.058, 0]], 10), FOLIE_RED, tx, Y + S + 0.205, tz));
  for (const a of [0.5, 2.1, 3.7, 5.3]) g.add(box(0.012, 0.05, 0.004, FOLIE_GLASS, tx + Math.sin(a) * 0.05, Y + S + 0.12, tz + Math.cos(a) * 0.05, { r: [0, a, 0], noCast: true }));
  g.add(peg(K.white, tx, Y + S + 0.205, tz, 0.4, { hat: K.blue }));
  // the stair: seven steps up the front to a door on the landing
  const steps = [];
  const N = 7;
  const run = 0.027;
  const rise = 0.02;
  steps.push([0.13, 0]);
  for (let i = 0; i < N; i++) steps.push([0.13 - i * run, (i + 1) * rise], [0.13 - (i + 1) * run, (i + 1) * rise]);
  steps.push([0.13 - N * run - 0.05, N * rise], [0.13 - N * run - 0.05, N * rise - 0.014], [0.13 - N * run, N * rise - 0.014], [0.13 - run, 0]);
  g.add(P(prism(steps, 0.034), K.redDark, 0, 0, S / 2 + 0.019));
  g.add(beam([0.13, 0.04, S / 2 + 0.034], [0.13 - N * run, N * rise + 0.04, S / 2 + 0.034], 0.005, 0.005, FOLIE_RED, false));
  for (const k of [0, 0.5, 1]) g.add(box(0.004, 0.04, 0.004, FOLIE_RED, 0.13 - k * N * run, k * N * rise + 0.02, S / 2 + 0.034, FLAT));
}

/** 1: the bare grid, half filled, and a long ramp that climbs through the open half of it. */
function folieRamp(g) {
  const S = 0.2;
  folieFrame(g, S, 0.012);
  g.add(box(0.134, 0.134, 0.134, FOLIE_RED, -0.033, 0.079, -0.033));
  const wall = folieWall(0.134, 0.134, 2, 2);
  wall.position.set(-0.033, 0.012, 0.034);
  g.add(wall);
  g.add(box(0.07, 0.07, 0.07, K.redDark, 0.066, 0.181, -0.066));
  // the ramp: from the grass on the east up to the middle floor, through the front row of cells
  const a = [0.24, 0.004, 0.066];
  const b = [-0.02, 0.146, 0.066];
  g.add(beam(a, b, 0.008, 0.05, K.redDark));
  g.add(box(0.09, 0.008, 0.05, K.redDark, -0.06, 0.146, 0.066));
  for (const sz of [-1, 1]) {
    g.add(beam([a[0], a[1] + 0.034, a[2] + sz * 0.024], [b[0], b[1] + 0.034, b[2] + sz * 0.024], 0.004, 0.004, FOLIE_RED, false));
    for (const k of [0.05, 0.4, 0.75]) g.add(box(0.004, 0.034, 0.004, FOLIE_RED, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 0.017, a[2] + sz * 0.024, FLAT));
  }
  g.add(peg(K.yellow, 0.1, 0.085, 0.066, 0.42, { head: SKIN[1] }));
}

/** 2: a cube on legs under a barrel roof, a paddle wheel as tall as itself turning on its front. */
function folieWheel(g) {
  const S = 0.2;
  const Y = 0.04;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.03, Y, 0.03, FOLIE_RED, sx * 0.08, Y / 2, sz * 0.08));
  g.add(box(S, S * 0.8, S - 0.02, FOLIE_RED, 0, Y + S * 0.4, -0.01));
  const east = folieWall(S - 0.02, S * 0.8, 3, 2);
  east.position.set(S / 2 - 0.002, Y, -0.01);
  east.rotation.y = RIGHT;
  g.add(east);
  g.add(box(S + 0.014, 0.01, S, K.redDark, 0, Y + S * 0.8 + 0.005, -0.01));
  g.add(P(G.cyl(0.094, 0.094, S - 0.02, 10, Math.PI), FOLIE_RED, 0, Y + S * 0.8 + 0.01, -0.01, { r: [0, RIGHT, RIGHT] }));
  g.add(cyl(0.03, 0.03, 0.004, 10, FOLIE_GLASS, 0, Y + S * 0.8 + 0.045, -S / 2 - 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.12, 0.028, 0.003, FOLIE_GLASS, 0, Y + 0.1, -S / 2 - 0.001, FLAT));
  g.add(box(0.003, 0.028, 0.12, FOLIE_GLASS, -S / 2 - 0.001, Y + 0.1, -0.01, FLAT));
  // the wheel on its axle
  const front = folieWall(S, S * 0.8, 3, 2);
  front.position.set(0, Y, 0.078);
  g.add(front);
  const hub = [0, 0.156, S / 2 + 0.012];
  g.add(cyl(0.012, 0.012, 0.05, 6, K.redDark, 0, hub[1], S / 2 - 0.005, { r: [RIGHT, 0, 0] }));
  const wheel = fuse('folie|wheel', () => {
    const parts = [P(G.tor(0.1, 0.01, 4, 16), FOLIE_RED), cyl(0.024, 0.024, 0.022, 8, K.redDark, 0, 0, 0, { r: [RIGHT, 0, 0] })];
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * TAU;
      if (i < 4) parts.push(box(0.2, 0.009, 0.008, FOLIE_RED, 0, 0, 0, { r: [0, 0, t] }));
      parts.push(box(0.034, 0.008, 0.03, K.redDark, Math.cos(t + 0.39) * 0.104, Math.sin(t + 0.39) * 0.104, 0, { r: [0, 0, t + 0.39] }));
    }
    return parts;
  });
  wheel.position.set(hub[0], hub[1], hub[2] + 0.008);
  g.add(wheel);
  g.userData.tick = (env, ph = 0) => {
    wheel.rotation.z = -(env.t * 0.5 + ph);
  };
}

/** 3: a thin tower, and a box as big as its foot hung out sideways from its top on two props. */
function folieBox(g) {
  const TW = 0.11;
  const TH = 0.36;
  const tx = -0.06;
  g.add(box(TW + 0.03, 0.012, TW + 0.03, K.redDark, tx, 0.006, 0));
  g.add(box(TW, TH, TW - 0.02, FOLIE_RED, tx, 0.012 + TH / 2, -0.01));
  const front = folieWall(TW, TH, 1, 4);
  front.position.set(tx, 0.012, TW / 2 - 0.02);
  g.add(front);
  g.add(box(TW + 0.014, 0.01, TW + 0.014, K.redDark, tx, 0.012 + TH + 0.005, 0));
  for (let i = 0; i < 4; i++) g.add(box(0.05, 0.03, 0.003, FOLIE_GLASS, tx, 0.07 + i * 0.085, -TW / 2 - 0.001, FLAT));
  g.add(box(0.003, 0.2, 0.03, FOLIE_GLASS, tx - TW / 2 - 0.001, 0.2, -0.01, FLAT));
  // the box, its long window, and the props under it
  const BW = 0.2;
  const BH = 0.1;
  const bx = 0.095;
  const by = 0.25;
  g.add(box(BW, BH, 0.13, FOLIE_RED, bx, by + BH / 2, -0.005));
  const win = folieWall(BW, BH, 3, 1);
  win.position.set(bx, by, 0.06);
  g.add(win);
  const end = folieWall(0.13, BH, 1, 1);
  end.position.set(bx + BW / 2 - 0.002, by, 0);
  end.rotation.y = RIGHT;
  g.add(end);
  g.add(box(BW - 0.05, 0.03, 0.003, FOLIE_GLASS, bx, by + 0.055, -0.071, FLAT));
  g.add(box(BW + 0.012, 0.008, 0.15, K.redDark, bx, by + BH + 0.004, 0));
  for (const sz of [-1, 1]) g.add(beam([tx + TW / 2, 0.06, sz * 0.04], [bx + BW / 2 - 0.02, by, sz * 0.04], 0.009, 0.009, K.redDark));
  // a rail round the roof of the box, somebody up there, and a pennant on the tower
  for (const sz of [-1, 1]) g.add(...railing(BW, 0.026, FOLIE_RED, { pitch: 0.025, bar: 0.004, x: bx, y: by + BH + 0.008, z: sz * 0.068 }));
  g.add(peg(K.blue, bx + 0.04, by + BH + 0.008, 0, 0.4, { head: SKIN[2] }));
  g.add(cyl(0.003, 0.003, 0.07, 4, K.redDark, tx, 0.012 + TH + 0.045, 0, FLAT));
  g.add(P(G.cone(0.014, 0.04, 3), K.yellow, tx + 0.02, 0.012 + TH + 0.066, 0, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
}

const FOLIES = [folieTower, folieRamp, folieWheel, folieBox];

/**
 * One of the red follies of La Villette, each the same cube taken apart another way. kind 0: a
 * round tower through its corner and a stair up the front; 1: the bare grid with a ramp through
 * it; 2: a barrel roof and a turning paddle wheel; 3: a thin tower with a box hung from its top.
 */
export function folie({ kind = 0 } = {}) {
  const g = group();
  const n = FOLIES.length;
  FOLIES[((Math.round(kind) % n) + n) % n](g);
  return g;
}

// ---------------------------------------------------------------- the stadium

const SQUASH = 0.74;
/** The treads the seats stand on: inner radius, outer radius, height. */
const TIERS = [[0.545, 0.578, 0.05], [0.585, 0.618, 0.085], [0.625, 0.656, 0.12], [0.667, 0.707, 0.2], [0.715, 0.752, 0.245], [0.76, 0.796, 0.29]];
const RIB = [[0.84, 0], [0.93, 0], [0.885, 0.478], [0.67, 0.447], [0.67, 0.412], [0.8, 0.405], [0.84, 0.36]];
const FIN = [[0.84, 0], [0.885, 0], [0.852, 0.36], [0.84, 0.36]];

/** A floodlight pylon standing at x, z, its lamps turned on the pitch. */
function pylon(x, z) {
  const p = group(x, 0, z);
  p.add(cyl(0.007, 0.013, 0.56, 5, K.concreteDark, 0, 0.28, 0));
  p.add(cyl(0.016, 0.02, 0.016, 6, K.concreteDark, 0, 0.008, 0, FLAT));
  const head = group(0, 0.57, 0);
  head.rotation.y = Math.atan2(-x, -z);
  const lamps = group();
  lamps.rotation.x = 0.45;
  lamps.add(box(0.09, 0.056, 0.012, K.rail, 0, 0, 0));
  lamps.add(box(0.078, 0.044, 0.004, lit(), 0, 0, 0.008, FLAT));
  head.add(lamps);
  p.add(head);
  return p;
}

/**
 * A football ground: an oval bowl of two stepped tiers, the seats in blocks of the club's
 * colour between the aisles, a glazed concourse round the outside, the gate on the front (+z).
 * Without `halo` it is the Parc des Princes: concrete ribs all round that carry the roof on
 * their arms, floodlight pylons at the corners. With it, a ring of roof that floats over the
 * bowl on thin masts and glows underneath. The pitch lies where it did, a match under way.
 */
export function stadium({ seats = K.red, halo = false } = {}) {
  const g = group();
  const bowl = group();
  bowl.scale.set(1, 1, SQUASH);
  g.add(bowl);
  bowl.add(cyl(0.56, 0.56, 0.014, 24, '#43b35c', 0, 0.007, 0, FLAT));
  bowl.add(P(turned([
    [0.54, 0], [0.84, 0], [0.84, 0.36], [0.8, 0.36], [0.8, 0.29], [0.755, 0.29], [0.755, 0.245], [0.71, 0.245], [0.71, 0.2],
    [0.66, 0.2], [0.66, 0.12], [0.62, 0.12], [0.62, 0.085], [0.58, 0.085], [0.58, 0.05], [0.54, 0.05], [0.54, 0],
  ], 24), K.concrete));
  // the seats: twelve blocks to each row, the aisles left bare between them
  const deep = tone(seats, -0.09);
  const BLOCKS = 12;
  TIERS.forEach(([r0, r1, y], k) => {
    const ring = turned([[r0, y], [r1, y], [r1, y + 0.022], [r0, y + 0.014], [r0, y]], 2, TAU / BLOCKS - 0.05);
    for (let j = 0; j < BLOCKS; j++) {
      bowl.add(P(ring, (j + (k > 2 ? 1 : 0)) % 2 ? deep : seats, 0, 0, 0, { r: [0, mm((j * TAU) / BLOCKS + 0.025), 0], noCast: true }));
    }
  });
  // the outside: a plinth, the glazed concourse, a ledge over it
  bowl.add(P(turned([[0.835, 0], [0.854, 0], [0.854, 0.03], [0.835, 0.03], [0.835, 0]], 24), K.concreteDark));
  bowl.add(P(turned([[0.835, 0.19], [0.847, 0.19], [0.847, 0.27], [0.835, 0.27], [0.835, 0.19]], 24), K.slate, 0, 0, 0, FLAT));
  bowl.add(P(turned([[0.835, 0.27], [0.858, 0.27], [0.858, 0.282], [0.835, 0.282], [0.835, 0.27]], 24), K.concreteDark));
  const rib = prism(halo ? FIN : RIB, 0.022);
  for (let i = 0; i < 24; i++) bowl.add(P(rib, K.snow, 0, 0, 0, { r: [0, mm(-((i + 0.5) * TAU) / 24), 0] }));
  // the big screen on the rim at the west end
  bowl.add(box(0.014, 0.064, 0.17, K.rail, -0.812, 0.392, 0));
  bowl.add(box(0.003, 0.052, 0.156, warmGlass(), -0.804, 0.392, 0, FLAT));

  if (halo) {
    bowl.add(P(turned([[0.64, 0.5], [0.87, 0.5], [0.905, 0.525], [0.87, 0.55], [0.64, 0.535], [0.64, 0.5]], 24), K.snow));
    bowl.add(P(turned([[0.66, 0.493], [0.72, 0.493], [0.72, 0.501], [0.66, 0.501], [0.66, 0.493]], 24), lit(), 0, 0, 0, FLAT));
    bowl.add(P(turned([[0.9, 0.516], [0.911, 0.516], [0.911, 0.534], [0.9, 0.534], [0.9, 0.516]], 24), lit(), 0, 0, 0, FLAT));
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      bowl.add(cyl(0.006, 0.011, 0.7, 5, K.snow, cx * 0.876, 0.35, cz * 0.876));
      g.add(strut([cx * 0.876, 0.69, cz * 0.876 * SQUASH], [cx * 0.68, 0.541, cz * 0.68 * SQUASH], 0.0025, K.snow, 3));
      g.add(strut([cx * 0.876, 0.69, cz * 0.876 * SQUASH], [cx * 0.79, 0.548, cz * 0.79 * SQUASH], 0.0025, K.snow, 3));
      g.add(P(G.sph(0.008, 6, 4), beacon(), cx * 0.876, 0.706, cz * 0.876 * SQUASH, FLAT));
    }
  } else {
    bowl.add(P(turned([[0.69, 0.425], [0.87, 0.45], [0.87, 0.464], [0.69, 0.439], [0.69, 0.425]], 24), K.white));
    bowl.add(P(turned([[0.68, 0.42], [0.691, 0.42], [0.691, 0.445], [0.68, 0.445], [0.68, 0.42]], 24), seats, 0, 0, 0, FLAT));
    bowl.add(P(turned([[0.7, 0.4165], [0.716, 0.4185], [0.716, 0.4295], [0.7, 0.4275], [0.7, 0.4165]], 24), lit(), 0, 0, 0, FLAT));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(pylon(sx * 0.86, sz * 0.63));
    // pennants on every fourth rib
    [seats, K.white, K.yellow, seats, K.white, K.yellow].forEach((c, i) => {
      const a = ((i * 4 + 1.5) * TAU) / 24;
      const x = Math.cos(a) * 0.885;
      const z = Math.sin(a) * 0.885 * SQUASH;
      g.add(cyl(0.0025, 0.0025, 0.07, 4, K.rail, x, 0.51, z, FLAT));
      g.add(box(0.036, 0.02, 0.002, c, x + 0.019, 0.534, z, FLAT));
    });
  }

  // The gate on the front: three arches under a canopy, the club's flag over it, people going in.
  const GZ = 0.84 * SQUASH;
  g.add(box(0.17, 0.125, 0.008, K.rail, 0, 0.0625, GZ + 0.002, FLAT));
  g.add(P(pierced(0.18, 0.125, 0.02, [[-0.055, 0, 0.034, 0.05, 1], [0, 0, 0.046, 0.065, 1], [0.055, 0, 0.034, 0.05, 1]]), K.snow, 0, 0, GZ + 0.006));
  g.add(box(0.19, 0.012, 0.05, seats, 0, 0.134, GZ + 0.028));
  g.add(cyl(0.003, 0.003, 0.12, 4, K.rail, 0, 0.2, GZ + 0.03, FLAT));
  const flag = ghost(fuse(`stadium|flag|${seats}`, () => [box(0.07, 0.04, 0.003, seats, 0.036, 0, 0), box(0.07, 0.012, 0.004, K.white, 0.036, 0, 0)]));
  flag.position.set(0, 0.238, GZ + 0.03);
  g.add(flag);
  g.add(peg(K.yellow, -0.05, 0, GZ + 0.05, 0.36));
  g.add(peg(K.blue, 0.035, 0, GZ + 0.048, 0.36, { head: SKIN[2], hat: K.red }));

  // The pitch, mown in stripes and marked out; goals, dugouts, and six players after one ball.
  for (let i = 0; i < 8; i++) g.add(box(0.0725, 0.004, 0.34, i % 2 ? '#63d072' : '#50c062', -0.25375 + i * 0.0725, 0.016, 0, FLAT));
  const LINE = K.white;
  for (const s of [-1, 1]) {
    g.add(box(0.58, 0.002, 0.005, LINE, 0, 0.019, s * 0.1675, FLAT));
    g.add(box(0.005, 0.002, 0.34, LINE, s * 0.2875, 0.019, 0, FLAT));
    g.add(box(0.004, 0.002, 0.16, LINE, s * 0.215, 0.019, 0, FLAT));
    for (const t of [-1, 1]) g.add(box(0.075, 0.002, 0.004, LINE, s * 0.2525, 0.019, t * 0.08, FLAT));
    // a goal
    for (const t of [-1, 1]) g.add(box(0.003, 0.024, 0.003, LINE, s * 0.292, 0.03, t * 0.03, FLAT));
    g.add(box(0.003, 0.003, 0.063, LINE, s * 0.292, 0.0425, 0, FLAT));
    g.add(box(0.014, 0.003, 0.063, LINE, s * 0.299, 0.02, 0, FLAT));
    // a dugout on the far touchline
    g.add(box(0.07, 0.02, 0.02, K.snow, s * 0.08, 0.024, -0.205));
    g.add(box(0.074, 0.004, 0.026, seats, s * 0.08, 0.036, -0.203, FLAT));
  }
  g.add(box(0.004, 0.002, 0.33, LINE, 0, 0.019, 0, FLAT));
  g.add(P(G.tor(0.04, 0.0025, 3, 12), LINE, 0, 0.019, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const A = [-0.02, -0.08];
  const B = [0.1, 0.02];
  g.add(peg(K.white, -0.12, 0.018, 0.05, 0.28));
  g.add(peg(K.white, A[0] - 0.012, 0.018, A[1], 0.28, { head: SKIN[2] }));
  g.add(peg(K.white, B[0] + 0.012, 0.018, B[1], 0.28, { head: SKIN[1] }));
  g.add(peg(K.yellow, 0.03, 0.018, 0.07, 0.28, { head: SKIN[1] }));
  g.add(peg(K.yellow, -0.2, 0.018, -0.02, 0.28));
  g.add(peg(K.yellow, 0.18, 0.018, -0.1, 0.28, { head: SKIN[2] }));
  const ball = ghost(fuse('stadium|ball', () => [P(G.sph(0.007, 6, 4), K.white)]));
  g.add(ball);
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 2.2 + ph) * 0.5 + Math.sin(env.t * 5.1 + ph) * 0.12;
    const k = 0.5 - 0.5 * Math.cos(env.t * 1.3 + ph);
    ball.position.set(A[0] + (B[0] - A[0]) * k, 0.026 + Math.sin(k * Math.PI) * 0.05, A[1] + (B[1] - A[1]) * k);
  };
  g.userData.tick({ t: 0 });
  return g;
}

// ---------------------------------------------------------------- the cable bridge

function car(x, z, color, long = 0.086, high = 0.018) {
  return [
    box(long - 0.006, 0.006, 0.042, K.rail, x, 0.052, z, FLAT),
    box(long, high, 0.04, color, x, 0.055 + high / 2, z),
    box(long * 0.55, 0.014, 0.035, '#cdeef7', x - long * 0.06, 0.055 + high + 0.007, z, FLAT),
  ];
}

/**
 * A cable-stayed bridge along X: a slim deck with a road, footways and railings, two A-shaped
 * pylons whose legs straddle it and join in a mast, the red stays fanning down from each mast in
 * two planes, piers going down into the water. Traffic on it, lamps, a gull or two.
 */
export function cableBridge() {
  const g = group();
  g.add(box(1.9, 0.03, 0.2, K.concrete, 0, 0.03, 0));
  g.add(box(1.9, 0.02, 0.09, K.concreteDark, 0, 0.005, 0));
  g.add(box(1.9, 0.004, 0.14, '#6a6480', 0, 0.047, 0, FLAT));
  for (let i = 0; i < 13; i++) g.add(box(0.06, 0.002, 0.006, K.white, -0.9 + i * 0.15, 0.0495, 0, FLAT));
  for (const s of [-1, 1]) {
    g.add(box(1.9, 0.012, 0.035, K.snow, 0, 0.051, s * 0.1025));
    g.add(...railing(1.9, 0.028, K.slate, { pitch: 0.08, bar: 0.004, y: 0.057, z: s * 0.116 }));
  }
  for (const x of [-0.42, 0.42]) {
    g.add(box(0.09, 0.03, 0.34, K.concrete, x, -0.005, 0));
    for (const s of [-1, 1]) {
      g.add(cyl(0.045, 0.055, 0.15, 8, K.concreteDark, x, -0.095, s * 0.115));
      g.add(beam([x, 0.01, s * 0.15], [x, 0.6, s * 0.022], 0.036, 0.028, K.snow));
    }
    g.add(box(0.03, 0.018, 0.17, K.snow, x, 0.33, 0));
    g.add(box(0.04, 0.34, 0.06, K.snow, x, 0.75, 0));
    g.add(P(frustum(0.04, 0.06, 0.012, 0.02, 0.03), K.snow, x, 0.92, 0));
    g.add(P(G.sph(0.009, 6, 4), beacon(), x, 0.957, 0, FLAT));
    for (let i = 0; i < 4; i++) {
      g.add(box(0.044, 0.012, 0.066, K.red, x, 0.66 + i * 0.07, 0, FLAT));
      for (const way2 of [-1, 1]) for (const s of [-1, 1]) {
        g.add(strut([x, 0.66 + i * 0.07, s * 0.03], [x + way2 * (0.1 + i * 0.09), 0.057, s * 0.092], 0.003, K.red, 3));
      }
    }
  }
  // traffic, keeping to the right
  g.add(...car(-0.7, 0.034, K.red), ...car(-0.2, 0.034, K.yellow), ...car(0.56, 0.034, K.blue));
  g.add(...car(0.12, -0.034, K.white), ...car(-0.52, -0.034, K.orange), ...car(0.78, -0.034, K.green, 0.15, 0.032));
  [-0.8, -0.6, -0.2, 0, 0.2, 0.6, 0.8].forEach((x, i) => {
    const z = (i % 2 ? 1 : -1) * 0.104;
    g.add(cyl(0.003, 0.004, 0.075, 5, K.slate, x, 0.0945, z, FLAT));
    g.add(P(G.sph(0.008, 6, 4), lit(), x, 0.136, z, FLAT));
  });
  g.add(peg(K.pink, -0.33, 0.057, 0.1, 0.3));
  g.add(peg(K.green, 0.31, 0.057, -0.1, 0.3, { head: SKIN[2], hat: K.yellow }));
  // gulls: one on the railing, one on a pier cap
  for (const [x, y, z] of [[0.07, 0.085, 0.116], [-0.42, 0.01, 0.155]]) {
    g.add(P(G.sph(1, 6, 4), K.white, x, y + 0.009, z, { s: [0.016, 0.009, 0.01], noCast: true }));
    g.add(P(G.sph(0.006, 6, 4), K.white, x + 0.012, y + 0.02, z, FLAT));
    g.add(box(0.008, 0.003, 0.003, K.orange, x + 0.02, y + 0.019, z, FLAT));
  }
  return g;
}

// ---------------------------------------------------------------- the market hall

const BRICK = '#e08a5c';

/** A market stall against the hall: a counter, three crates of produce, a striped awning on two poles. */
function stall(x, stripe, goods) {
  const parts = [box(0.15, 0.045, 0.06, K.wood, x, 0.0225, 0.535)];
  goods.forEach((c, i) => parts.push(box(0.042, 0.02, 0.046, c, x + (i - 1) * 0.048, 0.053, 0.535, { r: [0.25, 0, 0], noCast: true })));
  for (let i = 0; i < 5; i++) parts.push(box(0.032, 0.004, 0.13, i % 2 ? K.white : stripe, x + (i - 2) * 0.032, 0.2, 0.505, { r: [0.35, 0, 0] }));
  for (const s of [-1, 1]) parts.push(box(0.004, 0.178, 0.004, K.snow, x + s * 0.072, 0.089, 0.558, FLAT));
  return parts;
}

/**
 * A covered market of iron and glass, as Baltard built them: a brick foot, green iron arcades
 * glazed all round, a lean-to roof over the aisles, a lit clerestory, a hipped roof with a
 * glazed lantern along its ridge and a weathercock that turns. A gabled porch with a clock on
 * the front (+z), stalls under striped awnings on either side of it, people shopping.
 */
export function market() {
  const g = group();
  const HZ = -0.08;
  const h = group(0, 0, HZ);
  g.add(h);
  const W = 1.2;
  const D = 0.88;
  h.add(box(W + 0.03, 0.02, D + 0.03, K.stone, 0, 0.01, 0));
  h.add(box(W, 0.06, D, BRICK, 0, 0.05, 0));
  h.add(box(W - 0.02, 0.19, D - 0.02, pane(), 0, 0.175, 0, FLAT));
  const bays = { y: 0.012, wide: 0.105, tall: 0.085, kinds: [1], margin: 0.022 };
  const wallLong = pierced(W, 0.19, 0.014, openings(W, 8, 1, bays));
  const wallShort = pierced(D, 0.19, 0.014, openings(D, 6, 1, bays));
  h.add(P(wallLong, K.iron, 0, 0.08, D / 2 - 0.014));
  h.add(P(wallLong, K.iron, 0, 0.08, -D / 2 + 0.014, { r: [0, Math.PI, 0] }));
  h.add(P(wallShort, K.iron, W / 2 - 0.014, 0.08, 0, { r: [0, RIGHT, 0] }));
  h.add(P(wallShort, K.iron, -W / 2 + 0.014, 0.08, 0, { r: [0, -RIGHT, 0] }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    h.add(box(0.034, 0.2, 0.034, K.ironDark, sx * (W / 2 - 0.006), 0.17, sz * (D / 2 - 0.006)));
    h.add(P(G.sph(0.014, 6, 4), K.yellow, sx * (W / 2 - 0.006), 0.297, sz * (D / 2 - 0.006), FLAT));
  }
  h.add(box(W + 0.05, 0.014, D + 0.05, K.ironDark, 0, 0.277, 0));
  h.add(P(frustum(W + 0.04, D + 0.04, 0.92, 0.6, 0.075), K.zinc, 0, 0.284, 0));
  // the clerestory and the great roof
  const CW = 0.9;
  const CD = 0.58;
  h.add(box(CW - 0.02, 0.09, CD - 0.02, warmGlass(), 0, 0.404, 0, FLAT));
  const lights = { y: 0.02, wide: 0.058, tall: 0.05, kinds: [0], margin: 0.03 };
  const longTop = pierced(CW, 0.09, 0.012, openings(CW, 9, 1, lights));
  const shortTop = pierced(CD, 0.09, 0.012, openings(CD, 5, 1, lights));
  h.add(P(longTop, K.iron, 0, 0.359, CD / 2 - 0.012));
  h.add(P(longTop, K.iron, 0, 0.359, -CD / 2 + 0.012, { r: [0, Math.PI, 0] }));
  h.add(P(shortTop, K.iron, CW / 2 - 0.012, 0.359, 0, { r: [0, RIGHT, 0] }));
  h.add(P(shortTop, K.iron, -CW / 2 + 0.012, 0.359, 0, { r: [0, -RIGHT, 0] }));
  h.add(box(CW + 0.04, 0.012, CD + 0.04, K.ironDark, 0, 0.455, 0));
  h.add(P(ridgeRoof(CD + 0.06, CW + 0.06, 0.13, 0.22), K.slate, 0, 0.461, 0, { r: [0, RIGHT, 0] }));
  h.add(box(0.38, 0.044, 0.07, warmGlass(), 0, 0.59, 0, FLAT));
  for (let i = 0; i < 6; i++) h.add(box(0.007, 0.046, 0.076, K.iron, -0.19 + i * 0.076, 0.59, 0, FLAT));
  h.add(P(ridgeRoof(0.1, 0.42, 0.035, 0.04), K.slateDark, 0, 0.612, 0, { r: [0, RIGHT, 0] }));
  for (const s of [-1, 1]) {
    h.add(cyl(0.002, 0.004, 0.04, 4, K.yellow, s * 0.17, 0.665, 0, FLAT));
    h.add(P(G.sph(0.006, 6, 4), K.yellow, s * 0.17, 0.688, 0, FLAT));
  }
  h.add(cyl(0.003, 0.004, 0.06, 4, K.rail, 0, 0.675, 0, FLAT));
  const vane = ghost(fuse('market|vane', () => [
    box(0.08, 0.004, 0.004, K.yellow, 0, 0, 0),
    P(G.cone(0.008, 0.018, 4), K.yellow, 0.046, 0, 0, { r: [0, 0, -RIGHT] }),
    box(0.024, 0.02, 0.003, K.yellow, -0.032, 0.008, 0),
    P(G.sph(1, 6, 4), K.yellow, 0.004, 0.016, 0, { s: [0.016, 0.011, 0.006] }),
    box(0.006, 0.014, 0.004, K.yellow, 0.016, 0.03, 0),
  ]));
  vane.position.set(0, 0.708, HZ);
  g.add(vane);

  // The porch: a gabled front with a tall arch and a clock, a little roof of its own.
  h.add(box(0.3, 0.27, 0.03, K.ironDark, 0, 0.155, D / 2 + 0.015, FLAT));
  h.add(P(pierced(0.34, 0.3, 0.03, [[0, 0, 0.2, 0.15, 1]], [[0.17, 0.3], [0, 0.4], [-0.17, 0.3]]), K.cream, 0, 0.02, D / 2 + 0.03));
  for (const s of [-1, 1]) h.add(box(0.02, 0.3, 0.03, K.cream, s * 0.16, 0.17, D / 2 + 0.015));
  h.add(P(ridgeRoof(0.38, 0.086, 0.105), K.slate, 0, 0.32, D / 2 + 0.012));
  const SEAM = '#b7c6da';
  for (const s of [-1, 1]) {
    for (const x of [-0.375, -0.225, -0.075, 0.075, 0.225, 0.375]) {
      if (s > 0 && Math.abs(x) < 0.2) continue;
      h.add(beam([x, 0.287, s * (D / 2 + 0.018)], [x, 0.361, s * 0.302], 0.01, 0.005, SEAM, false));
    }
    for (const z of [-0.225, -0.075, 0.075, 0.225]) h.add(beam([s * (W / 2 + 0.018), 0.287, z], [s * 0.462, 0.361, z], 0.005, 0.01, SEAM, false));
    for (const x of [-0.2, 0, 0.2]) h.add(beam([x, 0.464, s * 0.318], [x, 0.592, s * 0.004], 0.012, 0.005, tone(K.slate, 0.1), false));
  }
  h.add(cyl(0.032, 0.032, 0.006, 12, K.white, 0, 0.335, D / 2 + 0.062, { r: [RIGHT, 0, 0], noCast: true }));
  h.add(box(0.003, 0.022, 0.002, K.rail, 0, 0.345, D / 2 + 0.066, FLAT));
  h.add(box(0.016, 0.003, 0.002, K.rail, 0.007, 0.335, D / 2 + 0.066, FLAT));
  h.add(box(0.3, 0.012, 0.05, K.stone, 0, 0.006, D / 2 + 0.085));
  h.add(box(0.12, 0.1, 0.004, lit(), 0, 0.07, D / 2 + 0.0315, FLAT));
  // stalls, shoppers, two tubs of flowers by the door
  h.add(...stall(-0.47, K.red, [K.orange, K.red, K.leafLight]));
  h.add(...stall(-0.29, K.blue, [K.yellow, K.leaf, K.pink]));
  h.add(...stall(0.29, K.yellow, [K.red, K.white, K.orange]));
  h.add(...stall(0.47, K.green, [K.pink, K.yellow, K.leafLight]));
  h.add(peg(K.blue, -0.44, 0, 0.61, 0.5, { hat: K.rail }));
  h.add(peg(K.pink, -0.27, 0, 0.6, 0.5, { head: SKIN[2] }));
  h.add(peg(K.yellow, 0.06, 0.012, 0.545, 0.5, { head: SKIN[1] }));
  h.add(peg(K.red, 0.34, 0, 0.61, 0.5, { hat: K.white }));
  for (const s of [-1, 1]) {
    h.add(cyl(0.018, 0.014, 0.024, 6, K.woodDark, s * 0.19, 0.012, D / 2 + 0.08));
    h.add(P(G.ico(0.02, 0), s > 0 ? K.pink : K.red, s * 0.19, 0.036, D / 2 + 0.08));
  }
  // pigeons on the eaves
  for (const x of [-0.33, -0.29, 0.21]) {
    h.add(P(G.sph(1, 6, 4), '#8d93a8', x, 0.293, D / 2 + 0.02, { s: [0.009, 0.009, 0.014], noCast: true }));
    h.add(P(G.sph(0.006, 6, 4), '#a9afc2', x, 0.305, D / 2 + 0.028, FLAT));
  }
  g.userData.tick = (env, ph = 0) => {
    vane.rotation.y = 0.6 + Math.sin(env.t * 0.4 + ph) * 0.9 + Math.sin(env.t * 1.7 + ph) * 0.1;
  };
  g.userData.tick({ t: 0 });
  return g;
}

// ---------------------------------------------------------------- the weather mast

/**
 * A weather station: a white louvred screen on legs, a rain gauge, and a guyed mast in red and
 * white with a solar panel, a cross arm (a wind vane on one end, a thermometer shield on the
 * other) and three cups that spin at the top.
 */
export function weatherMast() {
  const g = group();
  g.add(box(0.2, 0.012, 0.22, K.concrete, 0, 0.006, 0));
  const sx = -0.045;
  const sz = 0.045;
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(box(0.006, 0.075, 0.006, K.snow, sx + a * 0.03, 0.0495, sz + b * 0.026, FLAT));
  g.add(box(0.074, 0.062, 0.064, K.snow, sx, 0.112, sz));
  for (let i = 0; i < 4; i++) g.add(box(0.082, 0.005, 0.072, K.concrete, sx, 0.09 + i * 0.015, sz, FLAT));
  g.add(P(frustum(0.094, 0.084, 0.06, 0.05, 0.018), K.zinc, sx, 0.143, sz));
  g.add(box(0.006, 0.006, 0.004, K.yellow, sx + 0.02, 0.112, sz + 0.035, FLAT));
  g.add(P(G.sph(1, 6, 4), '#8d93a8', sx + 0.012, 0.171, sz, { s: [0.01, 0.01, 0.016], noCast: true }));
  g.add(P(G.sph(0.007, 6, 4), '#a9afc2', sx + 0.012, 0.185, sz + 0.012, FLAT));
  // the rain gauge
  g.add(cyl(0.014, 0.014, 0.045, 8, K.zinc, 0.066, 0.0345, 0.07));
  g.add(cyl(0.02, 0.014, 0.01, 8, K.snow, 0.066, 0.062, 0.07, FLAT));
  // the mast and its guys
  const mx = 0.045;
  const mz = -0.04;
  g.add(cyl(0.014, 0.018, 0.02, 6, K.concreteDark, mx, 0.022, mz));
  [K.red, K.white, K.red, K.white].forEach((c, i) => g.add(cyl(0.007 - (i + 1) * 0.0005, 0.007 - i * 0.0005, 0.142, 6, c, mx, 0.101 + i * 0.142, mz)));
  for (const [x, z] of [[0.092, 0.1], [-0.092, -0.1], [0.094, -0.104]]) g.add(strut([mx, 0.4, mz], [x, 0.012, z], 0.0015, K.rail, 3));
  g.add(box(0.004, 0.004, 0.03, K.rail, mx, 0.262, mz + 0.016, FLAT));
  g.add(box(0.07, 0.046, 0.004, K.slateDark, mx, 0.27, mz + 0.036, { r: [-0.7, 0, 0] }));
  g.add(box(0.076, 0.052, 0.002, K.snow, mx, 0.2685, mz + 0.0345, { r: [-0.7, 0, 0], noCast: true }));
  // the cross arm: a shielded thermometer on the east end, the vane on the west
  g.add(box(0.13, 0.005, 0.005, K.rail, mx, 0.5, mz, FLAT));
  for (let i = 0; i < 3; i++) g.add(cyl(0.011, 0.013, 0.004, 7, K.snow, mx + 0.065, 0.506 + i * 0.007, mz, FLAT));
  g.add(cyl(0.002, 0.002, 0.03, 4, K.rail, mx - 0.065, 0.515, mz, FLAT));
  const vane = ghost(fuse('weatherMast|vane', () => [
    box(0.07, 0.003, 0.003, K.red, 0, 0, 0),
    P(G.cone(0.007, 0.016, 4), K.red, 0.04, 0, 0, { r: [0, 0, -RIGHT] }),
    box(0.022, 0.02, 0.002, K.red, -0.03, 0, 0),
  ]));
  vane.position.set(mx - 0.065, 0.532, mz);
  g.add(vane);
  const sock = ghost(fuse('weatherMast|sock', () => [
    P(G.tor(0.012, 0.0015, 3, 8), K.rail, 0.009, 0, 0, { r: [0, RIGHT, 0] }),
    cyl(0.009, 0.012, 0.024, 6, K.orange, 0.021, 0, 0, { r: [0, 0, -RIGHT] }),
    cyl(0.0065, 0.009, 0.024, 6, K.white, 0.045, -0.001, 0, { r: [0, 0, -RIGHT - 0.08] }),
    cyl(0.004, 0.0065, 0.024, 6, K.orange, 0.069, -0.004, 0, { r: [0, 0, -RIGHT - 0.16] }),
  ]));
  sock.position.set(mx, 0.445, mz);
  g.add(sock);
  g.add(cyl(0.002, 0.002, 0.016, 4, K.rail, mx, 0.605, mz, FLAT));
  const cups = ghost(fuse('weatherMast|cups', () => {
    const parts = [cyl(0.006, 0.006, 0.01, 6, K.rail, 0, 0, 0)];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      parts.push(box(0.07, 0.003, 0.003, K.rail, Math.cos(a) * 0.037, 0, -Math.sin(a) * 0.037, { r: [0, a, 0] }));
      parts.push(P(G.sph(0.016, 6, 4), K.red, Math.cos(a) * 0.076, 0, -Math.sin(a) * 0.076));
    }
    return parts;
  }));
  cups.position.set(mx, 0.616, mz);
  g.add(cups);
  g.userData.tick = (env, ph = 0) => {
    cups.rotation.y = env.t * 4 + ph;
    vane.rotation.y = 0.6 + Math.sin(env.t * 0.5 + ph) * 0.5 + Math.sin(env.t * 1.3 + ph) * 0.15;
    sock.rotation.y = vane.rotation.y + Math.PI + Math.sin(env.t * 2.3 + ph) * 0.12;
  };
  g.userData.tick({ t: 0 });
  return g;
}

// ---------------------------------------------------------------- Montmartre and the Invalides

/**
 * A flight of Montmartre steps, the high end at z = 0 and going down toward +z; the treads are
 * where they were. Stone kerbs with an iron rail on either side, the handrail down the middle
 * with the street lamps standing in it, a cat, a pigeon and a pot of geraniums.
 */
export function stairs({ steps = 8, width = 0.22, run = 0.075, rise = 0.024, color = K.cream } = {}) {
  const g = group();
  const top = (i) => (steps - i) * rise;
  const mid = (i) => i * run + run / 2;
  const KX = width / 2 + 0.012;
  for (let i = 0; i < steps; i++) {
    const h = top(i);
    g.add(box(width, h, run, i % 2 ? color : '#e9d6b0', 0, h / 2, mid(i)));
    g.add(box(width + 0.004, 0.005, 0.012, K.white, 0, h - 0.0005, mid(i) + run / 2 - 0.004, FLAT));
    for (const s of [-1, 1]) g.add(box(0.024, h + 0.012, run, K.dark, s * KX, (h + 0.012) / 2, mid(i)));
  }
  const last = steps - 1;
  // the rails on the kerbs
  for (const s of [-1, 1]) {
    if (last > 0) g.add(beam([s * KX, top(0) + 0.042, mid(0)], [s * KX, top(last) + 0.042, mid(last)], 0.004, 0.004, K.rail, false));
    for (let i = 0; i < steps; i += 2) g.add(box(0.004, 0.03, 0.004, K.rail, s * KX, top(i) + 0.027, mid(i), FLAT));
  }
  // the rail down the middle, and the lamps
  if (last > 0) g.add(beam([0, top(0) + 0.038, mid(0)], [0, top(last) + 0.038, mid(last)], 0.005, 0.005, K.rail, false));
  for (let i = 0; i < steps; i++) {
    const y = top(i);
    const z = mid(i);
    if (i % 3 !== 1) {
      g.add(box(0.004, 0.038, 0.004, K.rail, 0, y + 0.019, z, FLAT));
      continue;
    }
    g.add(cyl(0.007, 0.01, 0.012, 6, K.rail, 0, y + 0.006, z, FLAT));
    g.add(cyl(0.0035, 0.005, 0.1, 5, K.rail, 0, y + 0.062, z));
    g.add(P(frustum(0.012, 0.012, 0.02, 0.02, 0.024), lit(), 0, y + 0.112, z, FLAT));
    g.add(P(G.cone(0.018, 0.014, 4), K.rail, 0, y + 0.143, z, { r: [0, Math.PI / 4, 0], noCast: true }));
    g.add(box(0.005, 0.008, 0.005, K.rail, 0, y + 0.153, z, FLAT));
  }
  // a cat sitting on a step, a pigeon higher up, geraniums at the top
  const c = Math.min(last, 5);
  const cx = width * 0.28;
  const CAT = K.orange;
  g.add(P(G.sph(1, 6, 4), CAT, cx, top(c) + 0.014, mid(c), { s: [0.012, 0.014, 0.016] }));
  g.add(P(G.sph(0.009, 6, 4), CAT, cx, top(c) + 0.032, mid(c) + 0.008, FLAT));
  for (const s of [-1, 1]) g.add(P(G.cone(0.004, 0.008, 3), CAT, cx + s * 0.005, top(c) + 0.042, mid(c) + 0.008, FLAT));
  g.add(strut([cx, top(c) + 0.004, mid(c) - 0.012], [cx + 0.02, top(c) + 0.005, mid(c) - 0.022], 0.003, CAT, 4));
  if (last >= 2) {
    const px = -width * 0.3;
    g.add(P(G.sph(1, 6, 4), '#8d93a8', px, top(2) + 0.009, mid(2), { s: [0.01, 0.009, 0.015], noCast: true }));
    g.add(P(G.sph(0.006, 6, 4), '#a9afc2', px, top(2) + 0.02, mid(2) + 0.011, FLAT));
  }
  const fx = -(width / 2 - 0.022);
  g.add(cyl(0.012, 0.008, 0.016, 6, BRICK, fx, top(0) + 0.008, 0.02));
  g.add(P(G.ico(0.014, 0), K.red, fx, top(0) + 0.027, 0.02, FLAT));
  g.add(P(G.ico(0.009, 0), K.leaf, fx + 0.009, top(0) + 0.022, 0.026, FLAT));
  return g;
}

const GRAPE = '#7b4bb8';

/**
 * The vineyard of Montmartre: three rows along X, each on its strip of earth between two stakes
 * with wires, the vines of uneven height with bunches under the leaves, a rose at the head of
 * each row, a basket of grapes and the one who is picking them.
 */
export function vines() {
  const g = group();
  const SOIL = ['#b98556', '#a87648'];
  const LEAVES = [K.leaf, K.leafDark, K.leafLight];
  for (let row = 0; row < 3; row++) {
    const z = (row - 1) * 0.09;
    g.add(box(0.36, 0.012, 0.05, SOIL[row % 2], 0, 0.006, z));
    for (const s of [-1, 1]) g.add(box(0.007, 0.066, 0.007, K.woodDark, s * 0.172, 0.033, z, FLAT));
    g.add(box(0.344, 0.002, 0.002, '#efe4c8', 0, 0.064, z, FLAT));
    const count = row === 1 ? 4 : 5;
    for (let i = 0; i < count; i++) {
      const k = row * 7 + i;
      const x = mm(-0.132 + (i + (row === 1 ? 0.5 : 0)) * 0.066 + (dice(k) - 0.5) * 0.012);
      const tall = 0.03 + Math.round(dice(k + 20) * 3) * 0.004;
      const r = 0.02 + Math.round(dice(k + 40) * 2) * 0.003;
      g.add(box(0.005, tall, 0.005, K.woodDark, x, 0.012 + tall / 2, z, FLAT));
      g.add(P(G.ico(mm(r), 0), LEAVES[k % 3], x, 0.012 + tall + r * 0.25, z, { s: [1.6, 0.8, 0.85] }));
      if (dice(k + 60) > 0.5) g.add(P(G.ico(0.014, 0), LEAVES[(k + 2) % 3], x + 0.03, 0.02 + tall, z + 0.008, FLAT));
      if (dice(k + 80) > 0.4) g.add(box(0.011, 0.016, 0.011, GRAPE, x - 0.014, tall - 0.004, z + 0.019, { r: [0, 0.8, 0], noCast: true }));
    }
    g.add(box(0.003, 0.03, 0.003, K.leafDark, -0.176, 0.027, z + 0.016, FLAT));
    g.add(P(G.ico(0.008, 0), [K.pink, K.red, K.white][row], -0.176, 0.046, z + 0.016, FLAT));
  }
  g.add(cyl(0.016, 0.012, 0.018, 7, K.wood, 0.11, 0.009, 0.045));
  g.add(P(G.ico(0.012, 0), GRAPE, 0.11, 0.02, 0.045, { s: [1, 0.6, 1], noCast: true }));
  g.add(P(G.tor(0.014, 0.002, 3, 6, Math.PI), K.woodDark, 0.11, 0.018, 0.045, FLAT));
  g.add(peg(K.blue, -0.04, 0, -0.045, 0.4, { hat: K.yellow }));
  return g;
}

const BARREL = [[0, -0.01], [0.008, -0.008], [0.005, 0], [0.024, 0], [0.024, 0.012], [0.021, 0.05], [0.025, 0.053], [0.02, 0.058], [0.016, 0.138], [0.021, 0.141], [0.021, 0.15], [0.011, 0.15], [0.011, 0.138], [0, 0.138]];
const CHEEK = [[-0.065, 0], [-0.045, 0], [-0.03, 0.03], [0.02, 0.03], [0.02, 0.052], [0.005, 0.062], [-0.02, 0.062], [-0.065, 0.014]];

/** One gun on its carriage at x, pointing +z: `s` its size, `elev` how far the muzzle is raised. */
function cannon(x, s, elev, bronze, { turn = 0, fat = 1, len = 1, round = 6 } = {}) {
  const c = group(x, 0, 0);
  c.scale.setScalar(s);
  c.rotation.y = turn;
  const py = 0.056;
  const sn = Math.sin(elev);
  const cs = Math.cos(elev);
  c.add(P(turned(BARREL, round), bronze, 0, mm(py - sn * 0.055 * len), mm(-cs * 0.055 * len), { r: [mm(RIGHT - elev), 0, 0], s: [fat, len, fat] }));
  c.add(cyl(0.006, 0.006, 0.07, 6, bronze, 0, py, 0, { r: [0, 0, RIGHT] }));
  for (const sx of [-1, 1]) {
    c.add(P(prism(CHEEK, 0.007), K.woodDark, sx * 0.03, 0, 0, { r: [0, -RIGHT, 0] }));
    c.add(P(G.tor(0.026, 0.0045, 3, 8), K.wood, sx * 0.043, 0.03, -0.005, { r: [0, RIGHT, 0] }));
    for (const a of [0.4, 0.4 + RIGHT]) c.add(box(0.004, 0.05, 0.004, K.wood, sx * 0.043, 0.03, -0.005, { r: [a, 0, 0], noCast: true }));
  }
  c.add(box(0.053, 0.008, 0.012, K.woodDark, 0, 0.012, -0.05, FLAT));
  c.add(cyl(0.004, 0.004, 0.1, 5, K.rail, 0, 0.03, -0.005, { r: [0, 0, RIGHT], noCast: true }));
  return c;
}

/**
 * The guns in front of the Invalides, muzzles toward +z: a long one raised, the great gilded one
 * in the middle, a squat mortar; a pile of shot, a rammer on the ground, a pigeon on the barrel.
 */
export function cannons() {
  const g = group();
  g.add(cannon(-0.14, 0.9, 0.3, '#5f9278', { turn: 0.1 }));
  g.add(cannon(0, 1.05, 0.1, '#d39a3c', { round: 8 }));
  g.add(cannon(0.14, 0.95, 0.75, '#4f8a70', { turn: -0.06, fat: 1.08, len: 0.62 }));
  for (const [x, y, z] of [[0.059, 0.011, 0.05], [0.081, 0.011, 0.05], [0.07, 0.011, 0.069], [0.07, 0.028, 0.056]]) {
    g.add(P(G.ico(0.011, 0), K.rail, x, y, z, FLAT));
  }
  g.add(strut([-0.072, 0.004, -0.06], [-0.066, 0.004, 0.07], 0.003, K.wood, 4));
  g.add(cyl(0.006, 0.006, 0.016, 5, K.snow, -0.066, 0.005, 0.066, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.sph(1, 6, 4), '#8d93a8', 0, 0.092, 0.047, { s: [0.009, 0.009, 0.014], noCast: true }));
  g.add(P(G.sph(0.006, 6, 4), '#a9afc2', 0, 0.104, 0.057, FLAT));
  return g;
}
