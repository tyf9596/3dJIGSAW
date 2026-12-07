// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// What is on the table: breakfast, the cellar's board, the pastry shop. These are seen as large as
// the landmarks, so they are made to be looked at closely: a croissant in its rolled layers, a
// baguette torn open, a cheese with holes one can look into.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, turned, bar, slab, polySlab, roundedRect, pierced } from '../../kit.js';
import { clamp01, smooth, sinceOf, live, ghost, fuse, heartGeo, STILL } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const K = {
  china: '#fffdf6', chinaShade: '#efe6d4', linen: '#fffaf0', foam: '#f7e6cb',
  red: '#e4483c', rouge: '#dc2f5a', pink: '#ff9fc4', blue: '#3a6fd4',
  gold: '#ffcb47', brass: '#e9b23a', leaf: '#33c653', leafDark: '#1f9c48',
  crust: '#f3b250', toast: '#d2812c', bake: '#b9641f', crumb: '#ffeebd', flake: '#ffd98c',
  choux: '#eab768', coffee: '#7a4a2a', crema: '#a8713f', choc: '#8a5a3c', biscuit: '#cf8f4a',
  wood: '#c9925e', woodDark: '#9b653b', woodPale: '#e6c18d', night: '#2f2b3d',
  steel: '#d5dae3', steelDark: '#9aa0ad', glass: '#e6f1f6',
  bottle: '#1f6a45', bottleLight: '#4fa873', wine: '#8e1f3f', wineLight: '#c2476a',
  cheese: '#ffd257', cheeseDeep: '#eda62c', rind: '#fbb944', paste: '#ffeeb0', grape: '#7a48b8',
};
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 8, h = 6) => P(G.sph(r, w, h), c, x, y, z, o);
const gold = () => glow(K.gold, '#ffab00', 0.45);
const steamMat = () => mat('#ffffff', { transparent: true, opacity: 0.6, depthWrite: false });

/** A fixed stream of numbers in 0..1 for a seed. */
function rng(seed) {
  let s = (Math.floor(seed * 7919) + 0x9e3779b9) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

const WHITE = new THREE.Color('#ffffff');
const BLACK = new THREE.Color('#000000');
const tones = new Map();

/** A colour pushed toward white (k > 0) or black (k < 0). */
function tone(hex, k) {
  const key = `${hex}|${k}`;
  let out = tones.get(key);
  if (!out) {
    out = `#${new THREE.Color(hex).lerp(k >= 0 ? WHITE : BLACK, Math.abs(k)).getHexString()}`;
    tones.set(key, out);
  }
  return out;
}

/** A colour with its hue, saturation and lightness moved a little. */
function shift(hex, h, sat, l) {
  return `#${new THREE.Color(hex).offsetHSL(h, sat, l).getHexString()}`;
}

/**
 * A skin drawn through rings of [x, y, z] points (every ring the same number, going the same way
 * round), closed with a fan at either end unless `open`. Whichever way the rings run, the faces
 * come out looking outward.
 */
function loft(key, makeRings, open = false) {
  return geo(`loft|${key}|${open}`, () => {
    const rings = makeRings();
    const n = rings[0].length;
    const body = [];
    const ends = [];
    const tri = (list, a, b, c) => list.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        tri(body, rings[i][j], rings[i][k], rings[i + 1][k]);
        tri(body, rings[i][j], rings[i + 1][k], rings[i + 1][j]);
      }
    }
    const mid = (ring) => ring.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
    const first = rings[0];
    const last = rings[rings.length - 1];
    const c0 = mid(first);
    const c1 = mid(last);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      tri(ends, c0, first[k], first[j]);
      tri(ends, c1, last[j], last[k]);
    }
    const all = open ? body : body.concat(ends);
    // The sign of the volume says which way the faces look (the ends are counted even when left open).
    const whole = body.concat(ends);
    let volume = 0;
    for (let i = 0; i < whole.length; i += 9) {
      volume += whole[i] * (whole[i + 4] * whole[i + 8] - whole[i + 5] * whole[i + 7])
        - whole[i + 1] * (whole[i + 3] * whole[i + 8] - whole[i + 5] * whole[i + 6])
        + whole[i + 2] * (whole[i + 3] * whole[i + 7] - whole[i + 4] * whole[i + 6]);
    }
    if (volume < 0) {
      for (let i = 0; i < all.length; i += 9) {
        for (let c = 0; c < 3; c++) {
          const keep = all[i + 3 + c];
          all[i + 3 + c] = all[i + 6 + c];
          all[i + 6 + c] = keep;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** Flat rectangles facing up, [x0, z0, x1, z1, y] each, as one shape: stripes, checks, stitches. */
function sheet(key, makeQuads) {
  return geo(`sheet|${key}`, () => {
    const out = [];
    for (const [x0, z0, x1, z1, y] of makeQuads()) {
      out.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** A flat shape facing up at height y, from its outline of [x, z] points round a middle point. */
function fan(key, makeOutline, y, cx = 0, cz = 0) {
  return geo(`fan|${key}|${y}`, () => {
    const pts = makeOutline();
    const out = [];
    let turn = 0;
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[(i + 1) % pts.length];
      turn += (ax - cx) * (bz - cz) - (az - cz) * (bx - cx);
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[turn > 0 ? (i + 1) % pts.length : i];
      const b = pts[turn > 0 ? i : (i + 1) % pts.length];
      out.push(cx, y, cz, a[0], y, a[1], b[0], y, b[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  });
}

// ---------------------------------------------------------------- breakfast

/**
 * A checked tablecloth laid flat: n stripes each way, stronger where they cross, on white linen
 * with a scalloped edge and a line of stitching inside it. The check lies exactly as it did
 * (stripes up to 0.004, crossings to 0.007): things stand on it by those numbers.
 */
export function gingham({ size = 1.92, n = 6, color = K.red, soft = '#f9b3aa' } = {}) {
  const g = group();
  const cell = size / (n * 2);
  const half = size / 2;
  const key = `${size}|${n}`;
  const dip = cell * 0.2;
  // The linen under the check, its edge cut in scallops: one to a square, the points on the outline.
  const edge = () => {
    const side = [];
    for (let i = 0; i < n * 2; i++) {
      const x = -half + i * cell;
      side.push([i ? x : x + dip, half - dip], [x + cell * 0.26, half], [x + cell * 0.74, half]);
    }
    const out = [];
    // The same side four times round: (x, z) turned a quarter each time.
    for (let q = 0; q < 4; q++) {
      for (const [x, z] of side) out.push(q === 0 ? [x, z] : q === 1 ? [z, -x] : q === 2 ? [-x, -z] : [-z, x]);
    }
    return out;
  };
  g.add(P(fan(`cloth|${key}`, edge, 0.0015), K.linen, 0, 0, 0, FLAT));
  g.add(P(sheet(`soft|${key}`, () => {
    const q = [];
    for (let i = 0; i < n; i++) {
      const p = -half + cell * (i * 2 + 0.5);
      q.push([p, -half + dip, p + cell, half - dip, 0.004], [-half + dip, p, half - dip, p + cell, 0.004]);
    }
    return q;
  }), soft, 0, 0, 0, FLAT));
  g.add(P(sheet(`check|${key}`, () => {
    const q = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) q.push([-half + cell * (i * 2 + 0.5), -half + cell * (j * 2 + 0.5), -half + cell * (i * 2 + 1.5), -half + cell * (j * 2 + 1.5), 0.007]);
    }
    return q;
  }), color, 0, 0, 0, FLAT));
  // The hem: a line of stitches a little way in from the scallops, and an eyelet in every scallop.
  g.add(P(sheet(`stitch|${key}`, () => {
    const q = [];
    const at = half - cell * 0.34;
    const t = cell * 0.045;
    const count = n * 6;
    const pitch = (at * 2) / count;
    for (let i = 0; i < count; i++) {
      const a = -at + pitch * (i + 0.2);
      const b = a + pitch * 0.6;
      for (const s of [-1, 1]) q.push([a, s * at - t, b, s * at + t, 0.0032], [s * at - t, a, s * at + t, b, 0.0032]);
    }
    return q;
  }), color, 0, 0, 0, FLAT));
  g.add(P(sheet(`eyelet|${key}`, () => {
    const q = [];
    const at = half - cell * 0.13;
    const t = cell * 0.06;
    for (let i = 0; i < n * 2; i++) {
      const a = -half + cell * (i + 0.5);
      for (const s of [-1, 1]) q.push([a - t, s * at - t, a + t, s * at + t, 0.0032], [s * at - t, a - t, s * at + t, a + t, 0.0032]);
    }
    return q;
  }), soft, 0, 0, 0, FLAT));
  return g;
}

/** A wisp of steam one unit tall: a thread that sways, thin at both ends. */
function wisp() {
  return loft('wisp', () => {
    const rings = [];
    const steps = 9;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = 0.012 + 0.085 * Math.sin(t * Math.PI) ** 0.8;
      const cx = Math.sin(t * 5.2) * 0.1;
      const cz = Math.sin(t * 3.4 + 1) * 0.06;
      const ring = [];
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU;
        ring.push([cx + Math.cos(a) * r, t, cz + Math.sin(a) * r]);
      }
      rings.push(ring);
    }
    return rings;
  });
}

/**
 * A café crème in a wide cup on its saucer: a painted band, a heart drawn in the foam, a spoon, a
 * biscuit, two lumps of sugar, steam. When the face is finished the lumps jump in and the steam
 * makes a heart. The rim is 0.33 out and 0.44 up, the saucer 0.5 out, as they always were.
 */
export function coffeeCup({ color = K.blue } = {}) {
  const g = group();
  // The saucer: a foot, a well for the cup, a flat for the spoon and the sugar, a raised lip.
  g.add(P(turned([[0, 0], [0.3, 0], [0.34, 0.012], [0.5, 0.044], [0.506, 0.056], [0.49, 0.063], [0.452, 0.05], [0.25, 0.05], [0.24, 0.044], [0, 0.044]], 28), K.china));
  g.add(P(turned([[0.47, 0.054], [0.4905, 0.0625], [0.484, 0.0645], [0.458, 0.0555], [0.452, 0.0505]], 28), color, 0, 0, 0, FLAT));
  g.add(P(turned([[0.44, 0.0495], [0.44, 0.0518], [0.43, 0.0518], [0.43, 0.0495]], 28), color, 0, 0, 0, FLAT));
  g.add(P(turned([[0.276, 0.0495], [0.276, 0.0522], [0.262, 0.0522], [0.262, 0.0495]], 28), tone(color, 0.45), 0, 0, 0, FLAT));
  // The cup: a foot ring, a bowl that swells, a lip, and the inside down to the coffee.
  g.add(P(turned([
    [0, 0.044], [0.19, 0.044], [0.202, 0.052], [0.2, 0.072], [0.188, 0.084], [0.222, 0.1], [0.276, 0.142], [0.306, 0.205],
    [0.32, 0.29], [0.328, 0.38], [0.33, 0.43], [0.325, 0.44], [0.312, 0.44], [0.306, 0.424], [0.301, 0.404], [0, 0.404],
  ], 24), K.china));
  g.add(P(turned([[0.31, 0.328], [0.3265, 0.328], [0.333, 0.392], [0.31, 0.392]], 24), color, 0, 0, 0, FLAT));
  g.add(P(turned([[0.3, 0.292], [0.3235, 0.292], [0.325, 0.306], [0.3, 0.306]], 24), color, 0, 0, 0, FLAT));
  g.add(P(turned([[0.19, 0.0445], [0.2045, 0.0525], [0.2025, 0.0705], [0.19, 0.0705]], 24), tone(color, 0.45), 0, 0, 0, FLAT));
  g.add(P(bar([[0.3, 0.362, 0], [0.4, 0.39, 0], [0.468, 0.345, 0], [0.474, 0.262, 0], [0.42, 0.186, 0], [0.25, 0.15, 0]], 0.027, { sides: 6, seg: 14 }), K.china));
  // Coffee, the paler ring where it meets the china, and the heart poured into it.
  g.add(cyl(0.302, 0.302, 0.012, 24, K.coffee, 0, 0.409, 0, FLAT));
  g.add(P(turned([[0.262, 0.413], [0.3015, 0.413], [0.3015, 0.4168], [0.262, 0.4168]], 24), K.crema, 0, 0, 0, FLAT));
  g.add(P(heartGeo(), K.foam, 0, 0.4185, -0.012, { r: [-RIGHT, 0, 0], s: [0.36, 0.36, 0.018], noCast: true }));
  g.add(P(heartGeo(), K.crema, 0, 0.4195, -0.02, { r: [-RIGHT, 0, 0], s: [0.2, 0.2, 0.02], noCast: true }));
  g.add(P(heartGeo(), K.foam, 0, 0.4205, -0.026, { r: [-RIGHT, 0, 0], s: [0.1, 0.1, 0.022], noCast: true }));
  for (const [x, z, r] of [[0.19, 0.13, 0.016], [0.215, 0.09, 0.009], [-0.2, 0.14, 0.012]]) g.add(cyl(r, r, 0.004, 7, K.foam, x, 0.417, z, FLAT));
  // The spoon: its bowl on the saucer, its handle over the lip.
  const spoon = group(-0.05, 0.052, 0.4);
  spoon.rotation.set(0, 0.25, 0.035);
  spoon.add(P(G.sph(1, 10, 6), K.steel, -0.135, 0.012, 0, { s: [0.062, 0.016, 0.042] }));
  spoon.add(P(G.sph(1, 8, 4), K.steelDark, -0.135, 0.021, 0, { s: [0.047, 0.008, 0.03], noCast: true }));
  spoon.add(P(polySlab([[-0.085, -0.007], [0.08, -0.009], [0.15, -0.018], [0.185, -0.016], [0.198, 0], [0.185, 0.016], [0.15, 0.018], [0.08, 0.009], [-0.085, 0.007]], 0.006, 0.011), K.steel));
  spoon.add(box(0.03, 0.004, 0.014, K.steelDark, 0.165, 0.0185, 0, FLAT));
  g.add(spoon);
  // A biscuit on the far side of the saucer.
  const biscuit = group(0.07, 0.051, -0.385);
  biscuit.rotation.set(0.1, 0.3, 0);
  biscuit.add(P(geo('biscuit', () => slab(roundedRect(0.19, 0.085, 0.022), 0, 0.022)), K.biscuit));
  for (const x of [-0.055, 0, 0.055]) biscuit.add(box(0.03, 0.005, 0.045, tone(K.biscuit, -0.14), x, 0.0235, 0, FLAT));
  g.add(biscuit);
  // Two lumps of sugar on the saucer. When the face is finished they jump into the cup.
  const lumpGeo = geo('sugarLump', () => slab(roundedRect(0.075, 0.075, 0.012), -0.0375, 0.075, 0.008));
  const lumps = [[-0.4, 0.088, -0.12, 0.4], [-0.37, 0.088, 0.02, -0.2]].map((home) => {
    const lump = live(P(lumpGeo, '#ffffff', home[0], home[1], home[2], { r: [0, home[3], 0] }));
    g.add(lump);
    return [lump, home];
  });
  // Steam, all the time: three wisps that swell as they rise and thin out again.
  const wisps = [0, 1, 2].map(() => {
    const w = ghost(live(P(wisp(), steamMat(), 0, 0.5, 0, FLAT)));
    w.receiveShadow = false;
    g.add(w);
    return w;
  });
  // The splash a lump makes, and what the steam turns into for a moment afterwards.
  const splash = ghost(fuse('fine-coffee-splash', () => [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * TAU;
    return ball(0.12, i % 2 ? K.foam : K.coffee, Math.sin(a), 0, Math.cos(a), FLAT, 6, 4);
  })));
  splash.scale.set(0.2, 1, 0.2);
  splash.position.set(-0.04, 0.45, 0);
  splash.visible = false;
  g.add(splash);
  const heart = ghost(live(P(heartGeo(), glow('#ff8fb0', '#ff2f6d', 0.55), 0, 0.9, 0, { s: 0.26, noCast: true })));
  heart.visible = false;
  g.add(heart);
  const JUMP = 0.7;
  const steam = (t) => wisps.forEach((w, j) => {
    const k = (((t * 0.3 + j / 3) % 1) + 1) % 1;
    const wide = Math.max(0.001, Math.sin(k * Math.PI) ** 0.7 * (0.5 + j * 0.12));
    w.position.set((j - 1) * 0.1 + Math.sin(k * 4 + j * 2) * 0.03, 0.44 + k * 0.36, Math.cos(k * 3 + j) * 0.04 - 0.02);
    w.scale.set(wide, 0.16 + k * 0.26, wide);
    w.rotation.y = t * 0.7 + j * 2.1;
  });
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    steam(env.t + ph);
    let plop = -1;
    lumps.forEach(([lump, [x, y, z, turn]], i) => {
      const u = s - 0.6 - i * 0.9;
      lump.visible = u < JUMP;
      if (u >= JUMP) plop = u - JUMP;
      const k = clamp01(u / JUMP);
      lump.position.set(x + (-0.04 - x) * k, y + (0.43 - y) * k + Math.sin(k * Math.PI) * 0.46, z - z * k);
      lump.rotation.set(k * 7, turn + k * 5, 0);
    });
    splash.visible = plop >= 0 && plop < 0.45;
    if (splash.visible) {
      const k = plop / 0.45;
      splash.position.set(-0.04, 0.45 + Math.sin(k * Math.PI) * 0.2, 0);
      splash.scale.set(0.1 + k * 0.24, 1 - k * 0.6, 0.1 + k * 0.24);
    }
    // Sweetened: the steam makes a heart, which floats up and goes.
    const h = smooth((s - 2.6) / 0.7) * (1 - smooth((s - 6.6) / 0.8));
    heart.visible = h > 0.01;
    if (heart.visible) {
      heart.position.set(Math.sin(env.t * 1.6) * 0.04, 0.82 + smooth((s - 2.6) / 4.8) * 0.34, 0);
      heart.scale.setScalar(h * 0.26 * (1 + Math.sin(env.t * 5) * 0.06));
      // It turns as it rises, so that it shows its shape whichever side the face is seen from.
      heart.rotation.y = env.t * 2.2;
    }
  };
  g.userData.tick(STILL, 0.4);
  return g;
}

const CROISSANT = [[1, 0.2], [0.93, 0.5], [0.72, 0.8], [0.38, 0.96], [0, 1], [-0.38, 0.96], [-0.72, 0.8], [-0.93, 0.5], [-1, 0.2], [-0.78, 0], [0.78, 0]];
const CROISSANT_TOP = [[0.93, 0.5], [0.72, 0.8], [0.38, 0.96], [0, 1], [-0.38, 0.96], [-0.72, 0.8]];
const CROISSANT_SHINE = [[-0.24, 0.978], [-0.46, 0.925]];

/**
 * A croissant: a crescent rolled in layers, each one a band that stands proud of the next and
 * shows the leaves of its pastry at the step; baked dark along the top, with crumbs round it.
 * The horns point to +z. Its top over the origin is 0.432 up: a sparrow lands there.
 */
export function croissant() {
  const g = group();
  const W = 0.3;
  const H = 0.4285;
  const ZC = 0.28;
  const reach = (a) => 0.4 - 0.11 * clamp01((Math.abs(a) - 0.7) / 0.9) ** 2;
  // One slice across the roll at angle `a` round the crescent: `s` its size, `grow` about its core.
  const slice = (a, s, pts = CROISSANT, grow = 1) => {
    const R = reach(a);
    const ex = Math.sin(a);
    const ez = -Math.cos(a);
    return pts.map(([u, v]) => {
      const out = u * W * s * grow;
      const up = (0.45 + (v - 0.45) * grow) * H * s;
      return [mm(ex * (R * 1.1 + out)), mm(up), mm(ZC + ez * (R + out))];
    });
  };
  const shell = (a, s, pts, grow) => [...slice(a, s, pts, grow), ...slice(a, s, pts, 0.8).reverse()];
  const band = (name, stations, shine = true) => {
    g.add(P(loft(`croissant|${name}`, () => stations.map(([a, s]) => slice(a, s))), K.crust));
    g.add(P(loft(`croissantTop|${name}`, () => stations.map(([a, s]) => shell(a, s, CROISSANT_TOP, 1.035))), K.toast));
    // Where the egg wash caught the light: a paler streak along the front of each band's crown.
    if (shine) g.add(P(loft(`croissantShine|${name}`, () => stations.map(([a, s]) => shell(a, s, CROISSANT_SHINE, 1.05))), '#f7b85c', 0, 0, 0, FLAT));
  };
  // The leaves that show where a layer ends: two thin slices, each a little smaller and further on.
  const leaves = (name, a, s, way) => {
    g.add(P(loft(`leafA|${name}`, () => [slice(a - way * 0.02, s * 0.965), slice(a + way * 0.02, s * 0.95)]), K.flake));
    g.add(P(loft(`leafB|${name}`, () => [slice(a, s * 0.915), slice(a + way * 0.04, s * 0.895)]), K.crumb));
  };
  const A = [0.2, 0.5, 0.78, 1.04, 1.27];
  const S = [1, 0.85, 0.69, 0.54, 0.41, 0.3];
  band('mid', [[-A[0], 0.96], [-0.09, 1.03], [0.09, 1.03], [A[0], 0.96]]);
  for (const way of [-1, 1]) {
    const tag = way > 0 ? 'e' : 'w';
    leaves(`${tag}0`, way * A[0], S[0] * 0.96, way);
    for (let i = 1; i <= 4; i++) {
      const a0 = A[i - 1];
      const a1 = A[i];
      band(`${tag}${i}`, [[way * (a0 - 0.04), S[i] * 0.88], [way * (a0 + (a1 - a0) * 0.3), S[i] * 1.03], [way * (a0 + (a1 - a0) * 0.7), S[i] * 1.03], [way * a1, S[i] * 0.97]]);
      leaves(`${tag}${i}`, way * a1, S[i] * 0.97, way);
    }
    // The horn: the last of the roll, turned in and brought to a blunt point.
    band(`${tag}5`, [[way * (A[4] - 0.04), S[5] * 0.88], [way * (A[4] + 0.1), S[5] * 1.0], [way * (A[4] + 0.2), S[5] * 0.74], [way * (A[4] + 0.29), S[5] * 0.42], [way * (A[4] + 0.34), S[5] * 0.14]], false);
  }
  // Crumbs: flakes that fell off it, mostly in the bay between the horns.
  const q = rng(11);
  const flakes = [K.crust, K.flake, K.toast, K.crumb];
  for (const [x, z] of [[-0.1, 0.22], [0.03, 0.25], [0.12, 0.21], [-0.2, 0.26], [-0.02, 0.2], [0.47, 0.16], [-0.49, 0.12], [0.48, -0.26], [-0.45, -0.3], [0.4, -0.35], [0.19, 0.25]]) {
    const big = 0.014 + q() * 0.02;
    g.add(box(mm(big), mm(big * 0.35), mm(big * 0.7), flakes[Math.floor(q() * 4)], x, big * 0.22, z, { r: [q() * 0.5, q() * 3, q() * 0.4] }));
  }
  return g;
}

const LOAF = [[1, 0.26], [0.9, 0.62], [0.58, 0.9], [0, 1], [-0.58, 0.9], [-0.9, 0.62], [-1, 0.26], [-0.74, 0], [0.74, 0]];
const LOAF_TOP = [[0.58, 0.9], [0, 1], [-0.58, 0.9]];

/**
 * A baguette lying along local X: a pointed end to the west, the east end torn off and lying
 * beside it with the crumb showing, scored on the slant with an ear to each score, a band of
 * baker's paper round the middle, flour on the crust and on the table.
 */
export function baguette() {
  const g = group();
  const W = 0.08;
  const H = 0.14;
  // How thick the loaf is along its length: a point at the west end, a swell between the scores.
  const girth = (x) => {
    const t = clamp01((x + 0.52) / 0.15);
    return (0.1 + 0.9 * Math.sqrt(1 - (1 - t) ** 2)) * (1 + 0.035 * Math.sin(x * 27 + 0.6));
  };
  // One slice across the loaf at x: `sw`, `sh` its size, `slant` leans it, `jag` tears its edge.
  const ring = (x, sw, sh = sw, { pts = LOAF, slant = 0, jag = 0, rough = 0 } = {}) => pts.map(([u, v], j) => {
    const k = rough ? 1 + rough * Math.sin(j * 2.7 + x * 61) : 1;
    return [mm(x + slant * u + (jag ? (j % 2 ? jag : -jag * 0.5) : 0)), mm(v * H * sh * k), mm(u * W * sw * k)];
  });
  const stations = [-0.52, -0.512, -0.49, -0.455, -0.41, -0.35, -0.28, -0.2, -0.12, -0.04, 0.04, 0.12, 0.2, 0.26];
  g.add(P(loft('baguette', () => [...stations.map((x) => ring(x, girth(x))), ring(0.31, 0.95, 0.95, { jag: 0.014 })]), K.crust));
  // Baked darker along the top.
  g.add(P(loft('baguetteTop', () => stations.slice(2).concat(0.297).map((x) => {
    const s = girth(x);
    return [...ring(x, s * 1.02, s * 1.022, { pts: LOAF_TOP }), ...ring(x, s * 0.8, s * 0.8, { pts: LOAF_TOP }).reverse()];
  })), '#e69a3a'));
  // The torn end: the crumb, pale and full of holes.
  g.add(P(loft('baguetteCrumb', () => [ring(0.295, 0.9), ring(0.33, 0.78), ring(0.35, 0.5), ring(0.357, 0.18)]), K.crumb));
  for (const [x, y, z, r] of [[0.347, 0.07, 0.024, 0.013], [0.342, 0.04, -0.028, 0.01], [0.341, 0.098, -0.022, 0.009], [0.354, 0.056, -0.004, 0.007]]) {
    g.add(P(G.sph(1, 6, 4), '#e6c488', x, y, z, { s: [0.006, r, r], noCast: true }));
  }
  // The heel that was torn off, a little way along, turned aside.
  const heel = group(0.425, 0, 0.014);
  heel.rotation.y = -0.32;
  heel.scale.setScalar(0.93);
  heel.add(P(loft('baguetteHeel', () => [ring(0, 0.9, 0.9, { jag: -0.012 }), ring(0.03, 0.88), ring(0.062, 0.7), ring(0.088, 0.42), ring(0.1, 0.14)]), K.crust));
  heel.add(P(loft('baguetteHeelTop', () => [0.012, 0.03, 0.062, 0.088].map((x, i) => {
    const s = [0.9, 0.88, 0.7, 0.42][i];
    return [...ring(x, s * 1.03, s * 1.03, { pts: LOAF_TOP }), ...ring(x, s * 0.8, s * 0.8, { pts: LOAF_TOP }).reverse()];
  })), '#e69a3a'));
  heel.add(P(loft('baguetteHeelCrumb', () => [ring(0.012, 0.84), ring(-0.012, 0.66), ring(-0.024, 0.34), ring(-0.028, 0.12)]), K.crumb));
  heel.add(P(G.sph(1, 6, 4), '#e6c488', -0.02, 0.06, 0.012, { s: [0.006, 0.012, 0.012], noCast: true }));
  g.add(heel);
  for (const [x, z, c] of [[0.38, -0.04, K.crumb], [0.365, 0.085, K.crust], [0.43, -0.07, K.crust], [0.33, -0.095, K.crumb], [0.385, 0.0, K.flake]]) {
    g.add(box(0.018, 0.008, 0.012, c, x, 0.004, z, { r: [0, x * 31, 0] }));
  }
  // The scores: each one opened in the oven, paler inside, with a crisp ear standing along it.
  const TURN = 0.42;
  for (const x of [-0.37, 0.07, 0.195]) {
    const top = H * girth(x);
    g.add(P(G.sph(1, 8, 5), '#ffdf9c', x, top - 0.013, 0, { s: [0.088, 0.02, 0.02], r: [0, TURN, 0], noCast: true }));
    g.add(P(G.sph(1, 8, 4), K.toast, x - Math.sin(TURN) * 0.017, top - 0.005, -Math.cos(TURN) * 0.017, { s: [0.074, 0.012, 0.008], r: [0.6, TURN, 0] }));
  }
  // Flour: dusted on the crust, and a little of it on the table.
  for (const [x, z, turn] of [[-0.44, 0.012, 0.3], [0.02, -0.02, -0.5], [0.15, 0.03, 0.9], [0.285, -0.012, 0.2]]) {
    g.add(P(G.sph(1, 6, 4), '#fff6e2', x, H * girth(x) * Math.sqrt(1 - (z / W) ** 2 * 0.6) - 0.003, z, { s: [0.026, 0.006, 0.014], r: [0, turn, 0], noCast: true }));
  }
  for (const [x, z, r] of [[0.31, 0.098, 0.011], [0.345, 0.104, 0.006], [0.25, -0.098, 0.008], [0.47, -0.05, 0.007], [-0.47, 0.062, 0.009], [-0.5, -0.05, 0.006], [0.12, 0.1, 0.006]]) {
    g.add(cyl(r, r, 0.0016, 6, '#fffaf0', x, 0.0008, z, FLAT));
  }
  // The baker's paper: a crumpled band round the middle, cut on the slant, a red stripe and a blue.
  const paper = { slant: 0.03, rough: 0.022 };
  g.add(P(loft('baguettePaper', () => [-0.262, -0.2, -0.13, -0.06, 0.004].map((x) => ring(x, 1.14, 1.1, paper))), K.linen));
  g.add(P(loft('baguetteStripeA', () => [-0.19, -0.158].map((x) => ring(x, 1.18, 1.135, { slant: 0.03 }))), K.red, 0, 0, 0, FLAT));
  g.add(P(loft('baguetteStripeB', () => [-0.143, -0.131].map((x) => ring(x, 1.18, 1.135, { slant: 0.03 }))), K.blue, 0, 0, 0, FLAT));
  return g;
}

// ---------------------------------------------------------------- the cellar's board

const glassMat = () => mat('#e2f3f8', { emissive: '#9fd8e8', emissiveIntensity: 0.2 });

/**
 * A bottle of red and a filled glass. The bottle has high shoulders, a lip, a foil collar, a
 * label in three flat colours with a gilt medallion, and a streak of light down either side; the
 * glass shows its wine from above and a highlight on its bowl. With `open` the cork and the top
 * of the foil are gone (a little scene has them, and pops them): the mouth is at 0.78 and the
 * neck under it is never wider than 0.05, so that a capsule 0.054 wide sits over it.
 */
export function wine({ open = false } = {}) {
  const g = group();
  g.add(P(turned([
    [0, 0], [0.118, 0], [0.13, 0.012], [0.13, 0.455], [0.127, 0.495], [0.114, 0.532], [0.09, 0.566], [0.067, 0.598],
    [0.054, 0.63], [0.05, 0.66], [0.046, 0.78], [0.037, 0.78], [0.035, 0.772], [0, 0.772],
  ], 16), K.bottle));
  g.add(P(turned([[0.04, 0.744], [0.052, 0.744], [0.052, 0.764], [0.04, 0.764]], 12), tone(K.bottle, -0.18), 0, 0, 0, FLAT));
  // The foil: a collar round the neck, a gilt line under it, and (closed) the cap over the cork.
  g.add(P(turned([[0.04, 0.664], [0.0548, 0.664], [0.0536, 0.74], [0.04, 0.74]], 12), K.rouge, 0, 0, 0, FLAT));
  g.add(P(turned([[0.04, 0.652], [0.0565, 0.652], [0.0565, 0.665], [0.04, 0.665]], 12), gold(), 0, 0, 0, FLAT));
  if (!open) {
    g.add(cyl(0.054, 0.054, 0.12, 12, K.rouge, 0, 0.8, 0));
    g.add(cyl(0.04, 0.04, 0.004, 12, tone(K.rouge, 0.3), 0, 0.862, 0, FLAT));
  } else {
    g.add(cyl(0.035, 0.035, 0.004, 10, tone(K.wine, -0.35), 0, 0.774, 0, FLAT));
  }
  // The label, on the front half: cream, a red band, gilt rules, a medallion with a lozenge on it.
  // (The bottle has sixteen sides: the label covers six of them, edge to edge, so that it lies flat on each.)
  const SIDE = TAU / 16;
  const front = (r, h, y, c) => g.add(P(G.cyl(r, r, h, 6, SIDE * 6), c, 0, y, 0, { r: [0, -SIDE * 3, 0], noCast: true }));
  front(0.1335, 0.21, 0.275, '#fbf0d8');
  front(0.1348, 0.04, 0.208, K.rouge);
  front(0.1348, 0.008, 0.362, K.brass);
  front(0.1348, 0.006, 0.236, K.brass);
  g.add(P(G.cyl(0.036, 0.036, 0.008, 10), K.brass, 0, 0.302, 0.1335, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.cyl(0.024, 0.024, 0.009, 10), K.rouge, 0, 0.302, 0.135, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.017, 0.017, 0.004, K.brass, 0, 0.302, 0.1395, { r: [0, 0, Math.PI / 4], noCast: true }));
  g.add(P(G.cyl(0.0575, 0.0725, 0.036, 4, SIDE * 4), '#fbf0d8', 0, 0.611, 0, { r: [0, -SIDE * 2, 0], noCast: true }));
  g.add(P(G.cyl(0.0615, 0.0665, 0.01, 4, SIDE * 4), K.rouge, 0, 0.612, 0, { r: [0, -SIDE * 2, 0], noCast: true }));
  // Light down the bottle, either side of the label.
  for (const side of [-1, 1]) {
    const at = side * SIDE * 3.5;
    g.add(P(G.cyl(0.1318, 0.1318, 0.34, 1, 0.13), K.bottleLight, 0, 0.27, 0, { r: [0, at - 0.11, 0], noCast: true }));
    g.add(P(G.cyl(0.1318, 0.1318, 0.14, 1, 0.05), K.bottleLight, 0, 0.36, 0, { r: [0, at + 0.07, 0], noCast: true }));
    g.add(P(turned([[0.119, 0.528], [0.095, 0.563], [0.072, 0.595]], 1, 0.2, at - 0.1), K.bottleLight, 0, 0, 0, FLAT));
  }

  // The glass: a foot, a stem with a knop, a tulip bowl half full.
  const glass = group(0.34, 0, 0.16);
  glass.add(P(turned([
    [0, 0], [0.106, 0], [0.11, 0.006], [0.045, 0.018], [0.016, 0.03], [0.012, 0.09], [0.02, 0.1], [0.012, 0.11], [0.012, 0.196],
    [0.03, 0.214], [0.074, 0.238], [0.108, 0.29], [0.123, 0.35], [0.125, 0.4], [0.119, 0.45], [0.112, 0.495],
    [0.106, 0.495], [0.113, 0.45], [0.119, 0.4], [0.118, 0.378], [0, 0.378],
  ], 14), glassMat()));
  glass.add(P(turned([[0.02, 0.2135], [0.031, 0.2125], [0.0755, 0.2365], [0.1098, 0.289], [0.1248, 0.35], [0.1264, 0.384], [0.1, 0.384]], 14), K.wine));
  glass.add(cyl(0.1185, 0.1185, 0.004, 14, K.wine, 0, 0.381, 0, FLAT));
  glass.add(P(turned([[0.1185, 0.3835], [0.098, 0.3835], [0.098, 0.3815]], 14), K.wineLight, 0, 0, 0, FLAT));
  // The highlight: one long streak on the glass, a short one on the wine, and their echo behind.
  for (const [at, wide] of [[-0.62, 0.3], [2.3, 0.2]]) {
    glass.add(P(turned([[0.1275, 0.392], [0.1265, 0.42], [0.1215, 0.452], [0.1155, 0.482]], 2, wide, at), '#ffffff', 0, 0, 0, FLAT));
    glass.add(P(turned([[0.111, 0.288], [0.1262, 0.348], [0.1278, 0.376]], 2, wide * 0.7, at + 0.04), K.wineLight, 0, 0, 0, FLAT));
  }
  glass.add(P(turned([[0.1275, 0.4], [0.123, 0.445]], 1, 0.09, -0.2), '#ffffff', 0, 0, 0, FLAT));
  g.add(glass);
  return g;
}

/** Points [x, z] along an arc round (cx, cz), from angle a0 to a1 (x = cos, z = sin). */
function arcPoints(cx, cz, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([mm(cx + Math.cos(a) * r), mm(cz + Math.sin(a) * r)]);
  }
  return out;
}

/** A slab from an outline of [x, z] points with round holes [x, z, r] through it, y0 up by `height`. */
function holedSlab(key, outline, holes, y0, height) {
  return geo(`holed|${key}`, () => {
    const s = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const [x, z, r] of holes) {
      const p = new THREE.Path();
      p.absarc(x, -z, r, 0, TAU, true);
      s.holes.push(p);
    }
    const made = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 3 });
    made.rotateX(-RIGHT);
    made.translate(0, y0, 0);
    return made;
  });
}

/** A round cheese with a slice out of it: `gap` is where the slice was, `half` half its angle. */
function cutRound(g, key, x, z, r, y0, h, gap, half, rindColor, pasteColor) {
  const pie = [[0, 0], ...arcPoints(0, 0, r, gap + half, gap + TAU - half, 14)];
  g.add(P(geo(`round|${key}`, () => polySlab(pie, y0, h)), rindColor, x, 0, z));
  // The two cut faces: the paste, with the rind left as a border round it.
  for (const side of [-1, 1]) {
    const a = gap + side * half;
    const edge = 0.012;
    const reach = r / 2 + edge * 0.2;
    g.add(P(G.box(mm(r - edge * 2.2), mm(h - edge * 2), 0.004), pasteColor,
      x + Math.cos(a) * reach + Math.sin(a) * side * 0.0012, y0 + h / 2, z + Math.sin(a) * reach - Math.cos(a) * side * 0.0012, { r: [0, -a, 0], noCast: true }));
  }
}

/**
 * The cheese board: a wedge of holey cheese with a knife standing in it (the holes are real:
 * one looks into them), and a small round cheese in its box with a slice cut out and laid on
 * top. The wedge keeps its outline and its height of 0.24: mice come to eat along its +z side.
 */
export function cheese() {
  const g = group();
  const H = 0.24;
  const T = 0.016;
  const TIP = -0.3;
  const SLOPE = Math.atan2(0.2, 0.54);
  const ex = Math.cos(SLOPE);
  const ez = Math.sin(SLOPE);
  const back = (r, to, n = 8) => arcPoints(0.03, 0, r, -to, to, n);
  // What shows through the holes: the same wedge a little smaller and a deeper yellow.
  g.add(P(geo('cheeseCore', () => polySlab([[TIP + 0.05, 0], ...back(0.268, 0.7, 6)], 0, H - T - 0.002)), K.cheeseDeep));
  // The rind round its back, a hair higher than the cut top and a hair proud of the cut sides.
  g.add(P(geo('cheeseRind', () => polySlab([...back(0.29, 0.772), ...back(0.268, 0.803).reverse()], 0, H + 0.004)), K.rind));
  g.add(P(geo('cheeseTip', () => polySlab([[TIP, 0], [TIP + ex * 0.03, -ez * 0.03], [TIP + ex * 0.03, ez * 0.03]], 0, H - T)), K.cheese));
  // A point `u` along a cut side from the tip and `v` into the cheese from it.
  const inFrom = (u, v, side) => [mm(TIP + ex * u + ez * v), mm(side * (ez * u - ex * v))];
  // A bite out of the top's edge, where a hole met the cut: from its tip end round to its far end.
  const bite = (s, side, r) => [0, 1, 2, 3, 4, 5].map((i) => inFrom(s - Math.cos((i / 5) * Math.PI) * r, Math.sin((i / 5) * Math.PI) * r, side));
  const B1 = [0.33, 0.036];
  const B2 = [0.21, 0.028];
  const outline = [[TIP, 0], ...bite(B2[0], -1, B2[1]), ...back(0.27, 0.792), ...bite(B1[0], 1, B1[1]).reverse()];
  g.add(P(holedSlab('cheeseTop', outline, [[0.12, 0.05, 0.045], [-0.04, -0.016, 0.03], [0.19, -0.075, 0.03], [0.215, 0.058, 0.02], [-0.15, 0.012, 0.018], [0.05, -0.085, 0.017]], H - T, T), K.cheese));
  // The two cut sides, each a wall with round windows; the bites show in their top edges.
  const LEN = 0.546;
  const START = 0.022;
  const mid = START + LEN / 2;
  const crown = (x, r) => [0, 1, 2, 3, 4, 5].map((i) => [mm(x + Math.cos((i / 5) * Math.PI) * r), mm(H - Math.sin((i / 5) * Math.PI) * r)]);
  const sideA = pierced(LEN, H, T, [[-0.02, 0.09, 0.084, 0, 2], [-0.17, 0.052, 0.058, 0, 2], [0.15, 0.03, 0.066, 0, 2], [0.2, 0.135, 0.04, 0, 2], [-0.085, 0.165, 0.034, 0, 2]], crown(B1[0] - mid, B1[1]));
  g.add(P(sideA, K.cheese, TIP + ex * mid + ez * T, 0, ez * mid - ex * T, { r: [0, -SLOPE, 0] }));
  const sideB = pierced(LEN, H, T, [[0.05, 0.06, 0.07, 0, 2], [-0.14, 0.12, 0.05, 0, 2], [0.18, 0.15, 0.036, 0, 2], [-0.2, 0.03, 0.04, 0, 2]], crown(mid - B2[0], B2[1]));
  g.add(P(sideB, K.cheese, TIP + ex * mid + ez * T, 0, -(ez * mid - ex * T), { r: [0, Math.PI + SLOPE, 0] }));

  // The knife, stood in the top of the wedge.
  const knife = group(0.13, H - 0.07, -0.035);
  knife.rotation.set(0.14, 0.5, 0.42);
  knife.add(P(geo('cheeseBlade', () => polySlab([[-0.026, 0], [0.02, 0], [0.026, 0.06], [0.026, 0.25], [-0.012, 0.25], [-0.026, 0.2]], -0.004, 0.008).rotateX(-RIGHT)), K.steel));
  knife.add(box(0.008, 0.19, 0.0095, K.steelDark, -0.022, 0.105, 0, FLAT));
  knife.add(P(G.cyl(0.02, 0.024, 0.024, 8), K.brass, 0.004, 0.262, 0, { s: [1.2, 1, 0.62] }));
  knife.add(P(turned([[0, 0], [0.021, 0], [0.025, 0.05], [0.022, 0.12], [0.027, 0.165], [0.017, 0.185], [0, 0.185]], 8), K.woodDark, 0.004, 0.272, 0, { s: [1.15, 1, 0.62] }));
  for (const y of [0.32, 0.39]) knife.add(P(G.cyl(0.006, 0.006, 0.034, 6), K.brass, 0.004, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(knife);
  // What the knife left: crumbs on the top (nothing is added round the wedge: the board is full).
  for (const [x, z, s, a] of [[0.03, 0.09, 0.02, 0.4], [-0.1, 0.035, 0.014, 1.3], [0.1, -0.02, 0.012, 2.2]]) {
    g.add(P(G.dod(s), K.paste, x, H + s * 0.6, z, { r: [a, a * 2, 0], noCast: true }));
  }

  // The small round one: in its chipwood box, a slice cut out of it and laid on top.
  const CX = 0.05;
  const CZ = -0.45;
  g.add(P(turned([[0, 0], [0.2, 0], [0.2, 0.05], [0.191, 0.05], [0.191, 0.034], [0, 0.034]], 18), K.woodPale, CX, 0, CZ));
  g.add(P(turned([[0.19, 0.036], [0.2025, 0.036], [0.2025, 0.052], [0.19, 0.052]], 18), K.wood, CX, 0, CZ, FLAT));
  cutRound(g, 'camembert', CX, CZ, 0.184, 0.034, 0.078, 1.05, 0.52, K.china, K.paste);
  for (const [a, len] of [[2.7, 0.15], [3.6, 0.2], [4.5, 0.16]]) {
    g.add(box(len, 0.003, 0.008, K.chinaShade, CX + Math.cos(a) * 0.06, 0.1125, CZ + Math.sin(a) * 0.06, { r: [0, -a - RIGHT, 0], noCast: true }));
  }
  const slice = group(CX - 0.055, 0.112, CZ - 0.03);
  slice.rotation.set(0, 0.5, 0);
  slice.add(P(geo('camembertSlice', () => polySlab([[0, 0], ...arcPoints(0, 0, 0.176, -0.5, 0.5, 4)], 0, 0.074)), K.china));
  for (const side of [-1, 1]) {
    const a = side * 0.5;
    slice.add(P(G.box(0.146, 0.05, 0.004), K.paste, Math.cos(a) * 0.09 - side * Math.sin(a) * 0.0012, 0.037, Math.sin(a) * 0.09 + side * Math.cos(a) * 0.0012, { r: [0, -a, 0], noCast: true }));
  }
  g.add(slice);
  return g;
}

const GRAPE_LIGHT = [-0.42, 0.74, 0.52];

/** One grape with its glint, into `g`. */
function grape(g, x, y, z, r, color, shine, tilt) {
  g.add(P(G.sph(1, 8, 6), color, x, y, z, { s: [r, mm(r * 1.1), r], r: [tilt, tilt * 2.3, tilt * 0.6] }));
  const k = r * 0.9;
  g.add(P(G.sph(1, 5, 3), shine, x + GRAPE_LIGHT[0] * k, y + GRAPE_LIGHT[1] * k, z + GRAPE_LIGHT[2] * k, { s: [mm(r * 0.26), mm(r * 0.16), mm(r * 0.2)], r: [0.5, -0.6, 0.3], noCast: true }));
}

/**
 * A bunch of grapes lying on its side, its point toward +z: every grape placed by hand in three
 * layers and each a little its own size and shade, with the woody stalk and its crosspiece
 * behind, a vine leaf drooping from it, a tendril, and one grape that has rolled off.
 */
export function grapes({ color = K.grape } = {}) {
  const g = group();
  const shades = [color, shift(color, 0.035, 0.04, 0.05), shift(color, -0.03, 0, -0.06), color, shift(color, 0.01, 0.06, 0.09)];
  const shine = tone(color, 0.6);
  const next = rng(11);
  // [x, y, z, r]: the layer on the table, the layer in its hollows, and the one on top.
  const bunch = [
    [-0.092, 0.05, -0.085, 0.05], [0.002, 0.052, -0.09, 0.052], [0.094, 0.05, -0.08, 0.05],
    [-0.112, 0.046, 0.0, 0.046], [-0.04, 0.052, -0.005, 0.052], [0.05, 0.05, 0.0, 0.05], [0.115, 0.043, 0.012, 0.043],
    [-0.082, 0.048, 0.075, 0.048], [0.004, 0.052, 0.08, 0.052], [0.084, 0.046, 0.085, 0.046],
    [-0.042, 0.046, 0.15, 0.046], [0.042, 0.045, 0.155, 0.045], [0.004, 0.043, 0.208, 0.042],
    [-0.046, 0.118, -0.048, 0.05], [0.05, 0.116, -0.042, 0.048], [-0.04, 0.115, 0.04, 0.048], [0.046, 0.112, 0.045, 0.046], [0.002, 0.104, 0.118, 0.044],
    [0.004, 0.158, -0.002, 0.044],
  ];
  bunch.forEach(([x, y, z, r], i) => {
    const j = () => (next() - 0.5) * 0.012;
    grape(g, mm(x + j()), y, mm(z + j()), r, shades[Math.floor(next() * shades.length)], shine, (next() - 0.5) * 0.9 + i * 0);
  });
  grape(g, -0.12, 0.042, 0.178, 0.042, shades[1], shine, 0.3);

  // The stalk: out of the top of the bunch, back and down to the crosspiece it was cut by.
  g.add(P(bar([[0, 0.13, -0.03], [0.002, 0.172, -0.085], [0.004, 0.165, -0.14], [0.006, 0.135, -0.176]], 0.013, { sides: 5, seg: 8 }), K.woodDark));
  g.add(P(bar([[-0.04, 0.128, -0.166], [0.006, 0.135, -0.178], [0.05, 0.126, -0.17]], 0.014, { sides: 5, seg: 4 }), K.woodDark));
  for (const x of [-0.04, 0.05]) g.add(P(G.cyl(0.0145, 0.0145, 0.004, 5), K.woodPale, x * 1.03, x < 0 ? 0.128 : 0.126, -0.166 - (x > 0 ? 0.004 : 0), { r: [0, 0, RIGHT], noCast: true }));
  // Little stems where the grapes hang from it.
  for (const [x, y, z] of [[-0.046, 0.15, -0.05], [0.05, 0.148, -0.045], [0.004, 0.186, -0.01]]) {
    g.add(P(bar([[0.002, 0.168, -0.08], [x * 0.7, y + 0.02, z - 0.012], [x, y + 0.008, z]], 0.006, { sides: 4, seg: 4 }), K.leafDark, 0, 0, 0, FLAT));
  }
  // The leaf, held by its stem at the stalk and lying over the back of the bunch toward +x.
  const leaf = group(0.004, 0.186, -0.112);
  leaf.rotation.set(0.1, -0.1, -0.3);
  leaf.scale.setScalar(0.94);
  const lobes = [[0, 0], [0.018, -0.04], [-0.01, -0.07], [0.04, -0.056], [0.066, -0.076], [0.086, -0.044], [0.128, -0.05], [0.116, -0.02], [0.17, 0], [0.116, 0.02], [0.128, 0.05], [0.086, 0.044], [0.066, 0.076], [0.04, 0.056], [-0.01, 0.07], [0.018, 0.04]];
  leaf.add(P(geo('grapeLeaf', () => polySlab(lobes, 0, 0.009)), K.leaf));
  for (const [tx, tz, w] of [[0.16, 0, 0.007], [0.062, -0.068, 0.005], [0.062, 0.068, 0.005], [0.12, -0.044, 0.004], [0.12, 0.044, 0.004], [-0.004, -0.062, 0.004], [-0.004, 0.062, 0.004]]) {
    const from = Math.abs(tz) > 0.05 && tx > 0.03 ? 0.012 : tx > 0.1 && tz !== 0 ? 0.06 : 0.004;
    const dx = tx - from;
    leaf.add(box(mm(Math.hypot(dx, tz)), 0.003, w, K.leafDark, from + dx / 2, 0.0098, tz / 2, { r: [0, -Math.atan2(tz, dx), 0], noCast: true }));
  }
  leaf.add(P(bar([[-0.03, 0.004, 0], [0.004, 0.006, 0]], 0.006, { sides: 4 }), K.leafDark, 0, 0, 0, FLAT));
  g.add(leaf);
  // A tendril, curling off the other way.
  g.add(P(bar([[0, 0.166, -0.13], [-0.04, 0.19, -0.14], [-0.078, 0.18, -0.13], [-0.086, 0.15, -0.14], [-0.066, 0.135, -0.15], [-0.056, 0.152, -0.142]], 0.005, { sides: 4, seg: 14 }), K.leaf, 0, 0, 0, FLAT));
  return g;
}

// ---------------------------------------------------------------- the cellar's casks

/**
 * An oak cask: staves one by one in two or three browns, iron hoops, a head let into either
 * end with its planks and a mark burnt in, a bung with wine spilt round it, and a brass tap
 * that lets a drop fall now and then into a small puddle. `seed` tells casks apart: an even
 * seed (and the default) lies on a cradle along z with its tap toward +z, an odd one stands on
 * end with its tap low at the front and a candle on its head; the seed also shifts the wood,
 * the size by a few hundredths and the mark. Either way it keeps to a circle of about 0.21.
 */
export function cask({ seed = 0 } = {}) {
  const g = group();
  const next = rng(seed + 3);
  const stands = Math.abs(Math.round(seed)) % 2 === 1;
  const size = seed === 0 ? 1 : 0.95 + next() * 0.09;
  const warm = seed === 0 ? 0 : (next() - 0.5) * 0.16;
  const woods = [tone(K.wood, warm), tone(K.wood, warm + 0.12), tone(K.woodDark, warm + 0.1), tone(K.wood, warm - 0.08)];
  const N = 14;
  const L = stands ? 0.4 : 0.38;
  const RB = 0.2;
  const RE = 0.158;
  const r = (v) => RE + (RB - RE) * (1 - (2 * v - 1) ** 2);
  // One stave: a strip of the barrel's skin from end to end, with the chime turned in at each end.
  const profile = [[RE - 0.016, 0.012], [RE - 0.016, 0]];
  for (let i = 0; i <= 6; i++) profile.push([mm(r(i / 6)), mm((i / 6) * L)]);
  profile.push([RE - 0.016, L], [RE - 0.016, L - 0.012]);
  const body = group();
  for (let i = 0; i < N; i++) {
    const pick = Math.floor(next() * woods.length);
    const stave = P(turned(profile, 1, TAU / N, 0), woods[pick]);
    stave.rotation.y = (i - 0.5) * (TAU / N);
    body.add(stave);
  }
  // The hoops, proud of the staves; the heads, let in, each of four planks.
  for (const v of [0.06, 0.27, 0.73, 0.94]) {
    const at = r(v) + 0.004;
    body.add(P(turned([[at - 0.012, mm(v * L - 0.011)], [at, mm(v * L - 0.011)], [at, mm(v * L + 0.011)], [at - 0.012, mm(v * L + 0.011)]], N), K.night, 0, 0, 0, { r: [0, -Math.PI / N, 0], noCast: true }));
  }
  const mark = seed === 0 ? 0 : Math.floor(next() * 3);
  for (const [y, up] of [[0.014, -1], [L - 0.014, 1]]) {
    const head = group(0, y, 0);
    head.rotation.x = up > 0 ? 0 : Math.PI;
    head.add(P(G.cyl(RE - 0.014, RE - 0.014, 0.008, N), woods[1], 0, -0.004, 0, { r: [0, Math.PI / N, 0] }));
    for (const x of [-0.07, 0, 0.07]) head.add(box(0.005, 0.002, mm(2 * Math.sqrt((RE - 0.02) ** 2 - x * x)), K.woodDark, x, 0.0008, 0, FLAT));
    // The mark: a bunch of grapes, a star or a ring, burnt in.
    if (mark === 0) {
      for (const [x, z] of [[-0.022, -0.02], [0.022, -0.02], [0, -0.02], [-0.011, 0.002], [0.011, 0.002], [0, 0.024]]) head.add(P(G.cyl(0.012, 0.012, 0.003, 6), K.wine, x, 0.0012, z * up, FLAT));
      head.add(box(0.006, 0.003, 0.022, K.woodDark, 0, 0.0012, -0.04 * up, FLAT));
    } else if (mark === 1) {
      for (let i = 0; i < 3; i++) head.add(box(0.07, 0.003, 0.012, K.wine, 0, 0.0012, 0, { r: [0, (i * Math.PI) / 3, 0], noCast: true }));
    } else {
      head.add(P(turned([[0.026, 0.0004], [0.04, 0.0004], [0.04, 0.003], [0.026, 0.003]], 10), K.wine, 0, 0, 0, FLAT));
    }
    body.add(head);
  }
  // The bung in the bilge, and the wine that ran from it.
  const bung = group(0, L / 2, 0);
  const FACE = RB * Math.cos(Math.PI / N);
  bung.add(P(G.cyl(0.02, 0.024, 0.026, 7), K.woodPale, 0, FACE + 0.011, 0));
  bung.add(P(G.cyl(0.031, 0.031, 0.003, 8), K.wine, 0, FACE + 0.0012, 0, { s: [1, 1, 1.2], noCast: true }));
  // It runs the way down is: round the barrel when it lies, along the stave when it stands.
  const STEP = TAU / N;
  const runs = stands
    ? [[0.05, 0.014, 0.045, FACE - 0.0008, -0.095], [0.03, 0.01, 0.078, FACE - 0.005, -0.19]]
    : [[0.026, 0.016, 0.032, FACE + 0.0012, 0],
      [0.078, 0.012, Math.sin(STEP) * (FACE + 0.0012), Math.cos(STEP) * (FACE + 0.0012), -STEP],
      [0.04, 0.008, Math.sin(2 * STEP) * (FACE + 0.0012) - Math.cos(2 * STEP) * 0.022, Math.cos(2 * STEP) * (FACE + 0.0012) + Math.sin(2 * STEP) * 0.022, -2 * STEP]];
  for (const [len, w, x, y, a] of runs) bung.add(box(len, 0.003, w, K.wine, x, y, 0.005, { r: [0, 0, a], noCast: true }));
  // The tap: a brass spout with a wooden key, and the drop that hangs from it.
  const tap = group();
  tap.add(P(G.cyl(0.013, 0.016, 0.052, 6), K.brass, 0, 0, 0.024, { r: [RIGHT, 0, 0] }));
  tap.add(P(G.cyl(0.02, 0.02, 0.008, 8), K.brass, 0, 0, 0.002, { r: [RIGHT, 0, 0], noCast: true }));
  tap.add(P(G.cyl(0.011, 0.009, 0.03, 6), K.brass, 0, -0.014, 0.042));
  tap.add(P(G.cyl(0.008, 0.008, 0.03, 5), K.brass, 0, 0.022, 0.026));
  tap.add(box(0.05, 0.016, 0.012, K.woodDark, 0, 0.042, 0.026));
  const drop = live(P(G.sph(1, 6, 4), mat(K.wine), 0, 0, 0, { noCast: true }));
  const ring = live(P(geo('caskRipple', () => new THREE.RingGeometry(0.6, 1, 10).rotateX(-RIGHT)), mat(K.wineLight, { transparent: true, opacity: 0.8, depthWrite: false }), 0, 0, 0, { noCast: true }));
  let mouth;
  if (stands) {
    g.add(body);
    bung.rotation.set(0, 0, -RIGHT);
    bung.rotation.y = -(RIGHT - 2 * STEP);
    body.add(bung);
    tap.position.set(0, 0.075, r(0.19) - 0.004);
    mouth = [0, 0.075 - 0.03, r(0.19) + 0.038];
    // On its head: a candle in a saucer, as cellars are lit.
    const top = group(0.06, L, -0.05);
    top.add(P(turned([[0, 0], [0.05, 0], [0.058, 0.012], [0.05, 0.012], [0.044, 0.006], [0, 0.006]], 10), K.brass));
    top.add(P(G.cyl(0.016, 0.018, 0.06, 7), K.china, 0, 0.036, 0));
    top.add(P(G.cyl(0.02, 0.016, 0.008, 7), K.chinaShade, 0, 0.062, 0, FLAT));
    top.add(P(G.cone(0.011, 0.034, 6), glow('#ffc23d', '#ff9a1f', 0.9), 0, 0.088, 0, FLAT));
    g.add(top);
  } else {
    // Lying on its cradle: two saddles cut to the barrel's round, on two runners.
    const LIFT = 0.03;
    body.rotation.x = RIGHT;
    body.position.set(0, RB + LIFT, -L / 2);
    g.add(body);
    bung.rotation.set(-RIGHT, 0, 0);
    body.add(bung);
    for (const z of [-0.125, 0.125]) {
      const rr = r(0.5 + (Math.abs(z) - 0.018) / L) + 0.003;
      const cy = RB + LIFT;
      const cut = [];
      for (let i = 0; i <= 8; i++) {
        const a = -0.86 + (i / 8) * 1.72;
        cut.push([mm(Math.sin(a) * rr), mm(cy - Math.cos(a) * rr)]);
      }
      g.add(P(pierced(0.4, 0.1, 0.036, [], cut.reverse()), K.woodDark, 0, 0, z - 0.018));
      for (const x of [-0.15, 0.15]) g.add(P(G.cyl(0.008, 0.008, 0.04, 5), K.night, x, 0.06, z, { r: [RIGHT, 0, 0], noCast: true }));
    }
    for (const x of [-0.15, 0.15]) g.add(box(0.05, 0.026, 0.37, K.wood, x, 0.013, 0));
    tap.position.set(0, RB + LIFT - 0.1, L / 2 - 0.016);
    mouth = [0, RB + LIFT - 0.13, L / 2 + 0.026];
  }
  g.add(tap);
  // What has dripped: a small puddle under the spout.
  g.add(P(G.cyl(0.028, 0.028, 0.003, 9), K.wine, mouth[0], 0.0016, mouth[2], { s: [1.2, 1, 0.9], noCast: true }));
  g.add(P(G.cyl(0.01, 0.01, 0.003, 6), K.wine, mouth[0] + 0.034, 0.0016, mouth[2] + 0.018, FLAT));
  g.add(drop, ring);
  if (size !== 1) g.scale.setScalar(mm(size));

  const EVERY = 3.4;
  const FALL = 0.42;
  g.userData.tick = (env, phase = 0) => {
    const s = (((env.t + phase * EVERY + seed * 0.9) % EVERY) + EVERY) % EVERY;
    // It swells at the spout, lets go, falls, and leaves a ring that widens and fades.
    const swell = clamp01(s / 1.5);
    const fall = clamp01((s - 1.5) / FALL);
    const y = mouth[1] - 0.008 - fall * fall * (mouth[1] - 0.012);
    drop.visible = s < 1.5 + FALL;
    drop.position.set(mouth[0], y, mouth[2]);
    drop.scale.set(0.004 + swell * 0.007, (0.004 + swell * 0.009) * (1 + fall * 0.5), 0.004 + swell * 0.007);
    const spread = clamp01((s - 1.5 - FALL) / 0.9);
    ring.visible = spread > 0 && spread < 1;
    ring.position.set(mouth[0], 0.004, mouth[2]);
    ring.scale.setScalar(0.012 + spread * 0.04);
    ring.material.opacity = 0.8 * (1 - spread);
  };
  g.userData.tick(STILL, 0.3);
  return g;
}

// ---------------------------------------------------------------- the pastry shop

const MACARON = ['#ff9fc4', '#b9e07c', '#ffe06a', '#b9a0ec', '#9a6a4a', '#ff7fa0'];
const UP = new THREE.Vector3(0, 1, 0);
/** What a macaron of this colour is filled with: its own colour in cream, or ganache in the chocolate one. */
const filling = (c) => (c === '#9a6a4a' ? '#6b4430' : tone(c, 0.55));
const light = (hex) => new THREE.Color(hex).getHSL({}).l;

/**
 * A macaron lying flat, `r` across and 0.6875 r high: two domed shells, the ruffled foot under
 * each (`feet`), the filling between and a gleam on top.
 */
function flatMacaron(g, x, y, z, r, color, seg = 12, turn = 0, feet = true) {
  const h = r * 0.6875;
  const p = (list) => list.map(([a, b]) => [mm(a * r), mm(b * h)]);
  const o = { r: [0, turn, 0] };
  g.add(P(turned(p([[0, 0], [0.84, 0], [0.96, 0.1], [1, 0.22], [0.97, 0.33]]), seg), color, x, y, z, o));
  g.add(P(turned(p([[0.93, 0.38], [0.965, 0.5], [0.93, 0.62]]), seg), filling(color), x, y, z, { r: [0, turn, 0], noCast: true }));
  g.add(P(turned(p([[0.97, 0.67], [1, 0.78], [0.96, 0.9], [0.78, 0.975], [0.4, 1], [0, 1]]), seg), color, x, y, z, o));
  if (feet) {
    const n = seg * 2;
    const ruffle = (y0, y1) => loft(`foot|${r}|${seg}|${y0}`, () => [y0, y1].map((v) => Array.from({ length: n }, (_, i) => {
      const a = (i * TAU) / n;
      const rr = r * (i % 2 ? 1.035 : 0.99);
      return [mm(Math.cos(a) * rr), mm(v * h), mm(Math.sin(a) * rr)];
    })));
    const pale = tone(color, 0.2);
    g.add(P(ruffle(0.27, 0.4), pale, x, y, z, { r: [0, turn, 0], noCast: true }));
    g.add(P(ruffle(0.6, 0.73), pale, x, y, z, { r: [0, turn, 0], noCast: true }));
  }
  g.add(P(G.cyl(1, 1, 0.002, 6), tone(color, 0.45), x - r * 0.36, y + h * 0.992, z + r * 0.28, { s: [mm(r * 0.2), 1, mm(r * 0.07)], r: [0, 0.65, 0], noCast: true }));
}

/** A macaron stood on its edge against a tower, its face looking along `out`. */
function edgeMacaron(x, y, z, out, r, color, roll) {
  const m = group(x, y, z);
  m.quaternion.setFromUnitVectors(UP, out);
  m.rotateY(roll);
  m.add(P(turned([[r, 0.006], [mm(r * 0.86), 0.024], [0, 0.029]], 7), color));
  m.add(P(turned([[mm(r * 0.91), -0.007], [mm(r * 0.91), 0.007]], 7), filling(color), 0, 0, 0, FLAT));
  m.add(P(turned([[mm(r * 0.86), -0.024], [r, -0.006]], 7), color));
  return m;
}

/**
 * Macarons. On the `stand` (and whenever there are several) they are a tower as the shop
 * windows have it: `count` tiers of macarons stood on edge round a cone, each tier one flavour
 * starting from `first`, narrowing from 0.32 to 0.12 and 0.1375 a tier as the old stack did,
 * with a raspberry and leaves on top; the china stand has a ribbon tied round its stem and a
 * few loose ones on its plate. One alone (count 1) is a single big macaron, 0.2 across the
 * half and 0.1375 high. `seed` turns the tiers, moves what lies on the plate and turns a loose one.
 */
export function macarons({ count = 6, stand = true, first = 0, seed = 0 } = {}) {
  const g = group();
  const next = rng(seed + 17);
  const flavour = (i) => MACARON[(((first + i) % MACARON.length) + MACARON.length) % MACARON.length];
  let y = 0;
  if (stand) {
    g.add(P(turned([[0, 0], [0.26, 0], [0.262, 0.012], [0.215, 0.034], [0.09, 0.05], [0.05, 0.09], [0.072, 0.14], [0.072, 0.152], [0.05, 0.168], [0.38, 0.215], [0.44, 0.232], [0.44, 0.245], [0, 0.245]], 16), K.china));
    g.add(P(turned([[0.438, 0.2335], [0.4445, 0.2335], [0.4445, 0.2478], [0.418, 0.2478]], 16), K.brass, 0, 0, 0, FLAT));
    g.add(P(turned([[0.262, 0.001], [0.2655, 0.001], [0.2655, 0.0135], [0.25, 0.016]], 16), K.brass, 0, 0, 0, FLAT));
    // The ribbon round the stem, tied in a bow at the front.
    g.add(P(turned([[0.0745, 0.1385], [0.0745, 0.1535]], 16), K.rouge, 0, 0, 0, FLAT));
    for (const side of [-1, 1]) {
      g.add(P(G.dod(0.024), K.rouge, side * 0.03, 0.15, 0.08, { s: [1.25, 0.75, 0.5], r: [0, 0, side * 0.35], noCast: true }));
      g.add(box(0.012, 0.05, 0.004, K.rouge, side * 0.016, 0.115, 0.078, { r: [0.1, 0, side * 0.3], noCast: true }));
    }
    g.add(P(G.dod(0.012), tone(K.rouge, -0.12), 0, 0.148, 0.084, FLAT));
    y = 0.245;
  }
  if (count <= 1) {
    if (count === 1) flatMacaron(g, 0, y, 0, 0.2, flavour(0), 14, seed * 0.9 + first);
    return g;
  }
  const STEP = 0.1375;
  const drop = 0.2 / (count - 1);
  const lean = Math.atan2(drop, STEP);
  const RM = 0.072;
  const tall = count * STEP;
  // The cone they lean on shows between them.
  g.add(cyl(Math.max(0.02, 0.32 - (count - 0.5) * drop - 0.058), 0.32 + drop * 0.5 - 0.058, tall - 0.004, 12, K.foam, 0, y + (tall - 0.004) / 2, 0));
  for (let i = 0; i < count; i++) {
    const rho = 0.32 - i * drop - 0.03;
    const n = Math.max(3, Math.floor((TAU * rho) / (RM * 1.96) + 0.35));
    const start = next() * TAU;
    for (let k = 0; k < n; k++) {
      const a = start + (k * TAU) / n;
      const out = new THREE.Vector3(Math.cos(a) * Math.cos(lean), Math.sin(lean), Math.sin(a) * Math.cos(lean));
      g.add(edgeMacaron(mm(Math.cos(a) * rho), mm(y + (i + 0.5) * STEP + 0.005), mm(Math.sin(a) * rho), out, RM, flavour(i), next() * TAU));
    }
  }
  // On top, as before: a raspberry and its leaves.
  const top = y + tall;
  g.add(ball(0.052, K.rouge, 0, top + 0.036, 0, null, 7, 5));
  for (let i = 0; i < 6; i++) g.add(P(G.ico(0.013, 0), tone(K.rouge, 0.12), Math.cos(i * 1.05) * 0.04, top + 0.05 + (i % 2) * 0.016, Math.sin(i * 1.05) * 0.04, FLAT));
  g.add(P(G.ico(0.036, 0), K.leaf, 0.034, top + 0.086, 0.004, { s: [1, 0.28, 0.7], r: [0, 0.3, 0.35] }));
  g.add(P(G.ico(0.03, 0), K.leafDark, -0.03, top + 0.084, -0.012, { s: [1, 0.28, 0.7], r: [0, -0.5, -0.35] }));
  if (stand) {
    // What the pâtissier left on the plate: two more, and raspberries.
    const turn = next() * TAU;
    [[0, 1], [2.3, 3]].forEach(([a, f]) => flatMacaron(g, mm(Math.cos(turn + a) * 0.388), y, mm(Math.sin(turn + a) * 0.388), 0.044, flavour(count + f), 8, a, false));
    for (const a of [1.1, 3.6, 4.5]) g.add(P(G.ico(0.021, 0), K.rouge, Math.cos(turn + a) * 0.39, y + 0.017, Math.sin(turn + a) * 0.39, { r: [a, a, 0] }));
  }
  return g;
}

/**
 * An éclair along local X in its fluted paper case: the choux, the glaze run down its sides
 * and caught by the light, and something on top. What is on top goes by `seed` and by whether
 * the glaze is the chocolate one: a piped wave, chopped pistachio with raspberries, or
 * rosettes of cream; so the two in one window differ without being told to.
 */
export function eclair({ glaze = K.choc, seed = 0 } = {}) {
  const g = group();
  const next = rng(seed + 5);
  const Y = 0.014;
  const at = (th) => {
    const e = Math.cos(th) ** 0.6;
    const h = 0.1 * (0.14 + 0.86 * e);
    return { x: 0.25 * Math.sin(th), w: 0.08 * e, h, y: Y + (0.1 - h) * 0.35 };
  };
  const SECTION = [[-0.72, 0], [-1, 0.3], [-0.97, 0.58], [-0.78, 0.84], [-0.42, 0.97], [0, 1], [0.42, 0.97], [0.78, 0.84], [0.97, 0.58], [1, 0.3], [0.72, 0]];
  g.add(P(loft('eclair', () => Array.from({ length: 15 }, (_, k) => {
    const s = at(-1.54 + (k / 14) * 3.08);
    return SECTION.map(([a, b]) => [mm(s.x), mm(s.y + b * s.h), mm(a * s.w)]);
  })), K.choux));
  // The paper case, fluted, a little wider than the pastry.
  const N = 28;
  const rim = (scale, y, flute) => Array.from({ length: N }, (_, i) => {
    const a = (i * TAU) / N;
    const k = scale * (i % 2 ? 1 : flute);
    return [mm(0.26 * Math.cos(a) * k), y, mm(0.09 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.6 * k)];
  });
  g.add(P(loft('eclairCase', () => [rim(0.86, 0, 1), rim(1, 0.044, 0.92)]), K.china));
  // The glaze: over the top and unevenly down the sides.
  const drip = (k, side) => 0.5 + 0.5 * Math.sin(k * 2.3 + side * 1.7 + seed);
  g.add(P(loft(`eclairGlaze|${seed}`, () => Array.from({ length: 11 }, (_, k) => {
    const s = at(-1.12 + (k / 10) * 2.24);
    const edge = (side) => [mm(s.x), mm(s.y + s.h * (0.6 - 0.2 * drip(k, side))), mm(side * (s.w + 0.004))];
    return [edge(-1), [mm(s.x), mm(s.y + 0.84 * s.h + 0.004), mm(-0.78 * s.w - 0.005)], [mm(s.x), mm(s.y + 0.97 * s.h + 0.006), mm(-0.42 * s.w)],
      [mm(s.x), mm(s.y + s.h + 0.006), 0], [mm(s.x), mm(s.y + 0.97 * s.h + 0.006), mm(0.42 * s.w)], [mm(s.x), mm(s.y + 0.84 * s.h + 0.004), mm(0.78 * s.w + 0.005)],
      edge(1), [mm(s.x), mm(s.y + 0.5 * s.h), 0]];
  })), glaze));
  // The height of the glaze at `f` of the way across, at `th` along.
  const top = (th, f) => {
    const s = at(th);
    const a = Math.abs(f);
    return s.y + s.h * (a < 0.42 ? 1 - (a / 0.42) * 0.03 : 0.97 - ((a - 0.42) / 0.36) * 0.13) + 0.006;
  };
  const shine = shift(glaze, 0, 0, 0.17);
  g.add(box(0.1, 0.002, 0.011, shine, -0.075, top(-0.3, 0.6) + 0.0005, 0.048, { r: [0.42, 0, 0], noCast: true }));
  g.add(box(0.028, 0.002, 0.011, shine, 0.015, top(0.06, 0.6) + 0.0005, 0.048, { r: [0.42, 0, 0], noCast: true }));
  const style = ((((Math.round(seed) + (glaze === K.choc ? 0 : 1)) % 3) + 3) % 3);
  if (style === 0) {
    const wave = [];
    for (let k = 0; k <= 10; k++) {
      const th = -0.92 + (k / 10) * 1.84;
      const f = (k % 2 ? 0.5 : -0.5) * (k === 0 || k === 10 ? 0.4 : 1);
      wave.push([mm(at(th).x), mm(top(th, f) + 0.003), mm(f * at(th).w)]);
    }
    g.add(P(bar(wave, 0.0075, { sides: 4, seg: 30 }), light(glaze) > 0.8 ? K.choc : K.china, 0, 0, 0, FLAT));
    for (const th of [-0.368, 0, 0.368]) g.add(ball(0.009, K.gold, at(th).x, top(th, -0.45) + 0.006, -0.45 * at(th).w, FLAT, 6, 4));
  } else if (style === 1) {
    const nuts = ['#a8d46a', '#7fb44a', '#d8e89a'];
    for (let i = 0; i < 16; i++) {
      const th = -1 + next() * 2;
      const f = -0.6 + next() * 1.0;
      g.add(P(G.dod(0.008 + next() * 0.004), nuts[i % 3], at(th).x, top(th, f) + 0.003, f * at(th).w, { r: [next() * 3, next() * 3, 0], noCast: true }));
    }
    for (const th of [-0.62, 0.02, 0.66]) {
      g.add(P(G.ico(0.023, 0), K.rouge, at(th).x, top(th, 0) + 0.016, -0.004, { r: [th, th * 2, 0.3] }));
      g.add(P(G.ico(0.009, 0), tone(K.rouge, -0.2), at(th).x, top(th, 0) + 0.036, -0.004, FLAT));
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const th = -0.8 + i * 0.4;
      const y = top(th, 0) - 0.002;
      g.add(P(G.cyl(0.024, 0.03, 0.012, 7), K.china, at(th).x, y + 0.006, 0));
      g.add(P(G.cone(0.023, 0.026, 7), K.china, at(th).x, y + 0.025, 0, { r: [0, i, 0] }));
      g.add(ball(0.008, i % 2 ? K.brass : K.rouge, at(th).x, y + 0.04, 0, FLAT, 5, 4));
    }
  }
  return g;
}

/**
 * A strawberry tart on its gilt card: a fluted crust browned at the rim, custard, a ring of
 * strawberries with their seeds leaning out round a tall one, blueberries between and mint.
 */
export function tart() {
  const g = group();
  const N = 24;
  const ring = (r, y, wave) => Array.from({ length: N }, (_, i) => {
    const a = (i * TAU) / N;
    const rr = r + (i % 2 ? wave : 0);
    return [mm(Math.cos(a) * rr), y, mm(Math.sin(a) * rr)];
  });
  g.add(P(fan('tartCard', () => Array.from({ length: 40 }, (_, i) => {
    const a = (i * TAU) / 40;
    const rr = 0.2 + 0.009 * Math.cos(a * 10);
    return [mm(Math.cos(a) * rr), mm(Math.sin(a) * rr)];
  }), 0.003), K.brass, 0, 0, 0, FLAT));
  g.add(P(loft('tartCrust', () => [ring(0.166, 0.003, 0), ring(0.19, 0.072, 0.018), ring(0.174, 0.072, 0.007), ring(0.17, 0.058, 0)]), K.choux));
  g.add(P(loft('tartRim', () => [ring(0.1905, 0.0728, 0.018), ring(0.1735, 0.0748, 0.007)], true), K.toast, 0, 0, 0, FLAT));
  g.add(P(turned([[0.172, 0.057], [0.172, 0.066], [0.1, 0.071], [0, 0.072]], 16), K.crumb));
  const BERRY = [[0, 0], [0.036, 0], [0.047, 0.018], [0.043, 0.048], [0.026, 0.078], [0.009, 0.092], [0, 0.093]];
  const berry = (x, z, lean, a, size, roll) => {
    const b = group(x, 0.062, z);
    b.quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean)));
    b.rotateY(roll);
    b.scale.setScalar(size);
    b.add(P(turned(BERRY, 7), K.red));
    for (const [h, rr, t] of [[0.026, 0.047, 0.4], [0.03, 0.047, 2.6], [0.052, 0.042, 1.5], [0.056, 0.041, 3.8], [0.03, 0.047, 4.9]]) {
      b.add(box(0.006, 0.007, 0.0045, '#ffe9a8', Math.cos(t) * rr * 0.93, h, Math.sin(t) * rr * 0.93, { r: [0, -t, 0], noCast: true }));
    }
    g.add(b);
  };
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.3;
    berry(Math.cos(a) * 0.108, Math.sin(a) * 0.108, 0.24, a, 0.92 + (i % 3) * 0.06, i * 1.3);
    const b = a + TAU / 12;
    g.add(ball(0.021, '#4a5bb5', Math.cos(b) * 0.148, 0.084, Math.sin(b) * 0.148, null, 6, 4));
    g.add(P(G.cyl(0.006, 0.009, 0.005, 5), '#2f3c85', Math.cos(b) * 0.148, 0.105, Math.sin(b) * 0.148, FLAT));
  }
  berry(0, 0, 0, 0, 1.2, 0.5);
  g.add(P(G.ico(0.03, 0), K.leaf, 0.05, 0.118, 0.03, { s: [1, 0.25, 0.6], r: [0.2, -0.5, -0.5] }));
  g.add(P(G.ico(0.024, 0), K.leafDark, -0.04, 0.114, 0.042, { s: [1, 0.25, 0.6], r: [0.2, 0.9, 0.5] }));
  return g;
}

/**
 * A paper doily flat on the ground, cut as lace: the same eighteen scallops round the edge,
 * each with a hole through it, more holes between them and a ring of them further in (one sees
 * the table through all of them), and the pink ring. It is a sheet at 0.008, where things stand.
 */
export function doily({ r = 0.8, color = K.china } = {}) {
  const g = group();
  const N = 18;
  g.add(P(geo(`doily|${r}`, () => {
    const lobe = 0.16 * r;
    const half = RIGHT + 0.08;
    const edge = [];
    const s = new THREE.Shape();
    for (let i = 0; i < N; i++) {
      const a = (i * TAU) / N;
      for (let k = 0; k <= 6; k++) {
        const b = a - half + (k / 6) * 2 * half;
        edge.push(new THREE.Vector2(Math.cos(a) * r + Math.cos(b) * lobe, -(Math.sin(a) * r + Math.sin(b) * lobe)));
      }
    }
    s.setFromPoints(edge);
    const hole = (a, at, size) => {
      const p = new THREE.Path();
      p.absarc(Math.cos(a) * at, -Math.sin(a) * at, size, 0, TAU, true);
      s.holes.push(p);
    };
    for (let i = 0; i < N; i++) {
      const a = (i * TAU) / N;
      hole(a, r * 1.02, r * 0.07);
      hole(a + Math.PI / N, r * 0.875, r * 0.036);
      hole(a, r * 0.86, r * 0.024);
      hole(a + Math.PI / N, r * 0.68, r * 0.03);
    }
    const made = new THREE.ShapeGeometry(s, 3);
    made.rotateX(-RIGHT);
    made.translate(0, 0.008, 0);
    return made;
  }), color, 0, 0, 0, FLAT));
  g.add(P(turned([[mm(r * 0.795), 0.0092], [mm(r * 0.765), 0.0092]], 28), '#ffc6d8', 0, 0, 0, FLAT));
  g.add(P(turned([[mm(r * 0.752), 0.0092], [mm(r * 0.742), 0.0092]], 28), '#ffdbe6', 0, 0, 0, FLAT));
  return g;
}
