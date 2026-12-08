// The game's two characters, the hero and the witch, and the short scenes they play (kinds start with st).
//
// The hero: a young New Yorker who loves jigsaws. Mustard hoodie with a jigsaw-piece pocket, rolled
// jeans, red sneakers, round glasses, a pencil behind the ear and a backpack that is a puzzle box.
// Their power is a glowing teal piece: pressed home, it puts a building back where it belongs.
// The witch: playful, never scary. A crooked purple hat with a patch, a teal scarf, striped
// stockings, a messy broom with a black cat riding its tail; her magic is a trail of purple
// sparkles shaped like tiny jigsaw pieces.
//
// Both are rigs (hips, spine, head, two-bone arms and legs) with faces made of simple shapes that
// change: eyes open / happy / wide / shut / squeeze / spiral, mouths smile / grin / o / flat /
// smirk / tongue / giggle, brows that lift and tilt. A pose is a plain object (see REST below);
// every pose is a pure function of the clock, so that any moment can be shown again. Arms can
// also reach for a point (two-bone IK): that is how hands land on tables, brooms, hats and edges.
//
// Props: stHero { pose: idle | puzzling | cheer | power | point | walk, size, pack, seed }
//        stWitch { pose: fly | giggle | peek | startled | crash | wave, size, broom, seed }
//        stHeroWindow { w, h, deep }: the hero at their jigsaw table, seen through a brownstone window.
// The demo page (story.html, src/story/) stages them with STORY: the rigs and set pieces behind the props.
import * as THREE from 'three';
import { G, P, group, glow, geo, bar, turned, slab, roundedRect } from '../../kit.js';
import { fuse, live, ghost, clamp01, smooth, hump, lerp, dice } from '../act.js';

const PI = Math.PI;
const TAU = PI * 2;
// Level of detail for round parts: small spheres and rings are cut down to keep the characters
// near their budget; the big round forms (head, hair, body) keep their roundness.
const LOD = 0.62;
const sph = (r, w = 8, h = 6) => (r === 1 || r >= 0.035 ? G.sph(r, w, h) : G.sph(r, Math.max(4, Math.round(w * LOD)), Math.max(3, Math.round(h * LOD))));
const tor = (R, r, tube = 4, seg = 12, arc) => (arc === undefined ? G.tor(R, r, Math.max(3, Math.round(tube * 0.8)), Math.max(6, Math.round(seg * LOD))) : G.tor(R, r, Math.max(3, Math.round(tube * 0.8)), Math.max(4, Math.round(seg * LOD)), arc));
const FLAT = { noCast: true };

// ---------------------------------------------------------------- colours

export const HERO_COLORS = {
  skin: '#eab48a', skinDark: '#d99a70', cheek: '#ff9b8f',
  hair: '#5a3426', hairLight: '#7b4a33',
  hoodie: '#f6b42c', hoodieDark: '#d98f22', pocket: '#e2702f', string: '#fff3dc',
  jeans: '#3d6fc9', jeansDark: '#2f58a8', cuff: '#86aaf0',
  shoe: '#e4483c', shoeDark: '#b93a33', sole: '#fffaf0', sock: '#fffaf0',
  frame: '#3d2b35', pencil: '#ffcb47', wood: '#f3d2a2', lead: '#3d2b35', eraser: '#ff8fb0', ferrule: '#c9c6d6',
  pack: '#3fa0d8', packDark: '#2f7fb8', sky: '#a8e2f7', hill: '#5fc46a', sun: '#ffd24d',
};

export const WITCH_COLORS = {
  skin: '#f9dcc8', cheek: '#ffa3b8', freckle: '#d99079',
  hair: '#33287a', hairLight: '#4d3fa6',
  hat: '#7a4fd8', hatDark: '#5d3ab8', band: '#2fc4b0', patch: '#ffcb47', stitch: '#3d2b35', gold: '#ffc93c',
  dress: '#3c3489', dressDark: '#2d2768', trim: '#b79cff', bloomers: '#2a2050',
  scarf: '#2fc4b0', scarfDark: '#1f9e8f',
  stripeA: '#f2eaff', stripeB: '#7a4fd8', boot: '#2a2238', bootSole: '#5a3a2a', bootCuff: '#5d3ab8',
  handle: '#a0653f', handleDark: '#7c4a2e', straw: '#f0b85a', strawDark: '#d49a3c', band2: '#2fc4b0', leaf: '#5fc46a',
  cat: '#2a2433', catBelly: '#3a3346', catNose: '#ff9fc4', collar: '#e4483c',
};

const INK = '#2a1f2e';
const MOUTH = '#6b2238';
const TONGUE = '#ff7a95';
const WHITE = '#fffaf0';

// ---------------------------------------------------------------- shapes

/**
 * A jigsaw piece one unit square (its tabs reach 0.335 further out on +x and +y, its blanks bite
 * in on -x and -y), `depth` thick about z = 0, facing +z. Pieces laid side by side interlock.
 */
function pieceGeo(depth = 1, res = 9) {
  return geo(`stPiece|${depth}|${res}`, () => {
    const pts = [];
    const edge = (ax, ay, ux, uy, nx, ny, sign) => {
      const at = (pu, pv) => pts.push(new THREE.Vector2(ax + ux * pu + nx * pv * sign, ay + uy * pu + ny * pv * sign));
      const r = 0.135;
      const c = 0.2;
      const psi0 = Math.asin(0.085 / r);
      at(0, 0);
      at(0.415, 0);
      for (let i = 0; i <= res; i++) {
        const psi = psi0 + ((TAU - 2 * psi0) * i) / res;
        at(0.5 - r * Math.sin(psi), c - r * Math.cos(psi));
      }
      at(0.585, 0);
    };
    edge(-0.5, -0.5, 1, 0, 0, -1, -1);
    edge(0.5, -0.5, 0, 1, 1, 0, 1);
    edge(0.5, 0.5, -1, 0, 0, 1, 1);
    edge(-0.5, 0.5, 0, -1, -1, 0, -1);
    const shape = new THREE.Shape(pts);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/** A four-pointed sparkle, one unit across, in the XY plane. */
function sparkleGeo() {
  return geo('stSparkle', () => {
    const s = new THREE.Shape();
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + PI / 2;
      const r = i % 2 ? 0.16 : 0.5;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
    g.translate(0, 0, -0.06);
    return g;
  });
}

/** A flat shape from `make(shape)`, `depth` thick about z = 0, facing +z. */
function flat(key, depth, make) {
  return geo(`stFlat|${key}|${depth}`, () => {
    const s = new THREE.Shape();
    make(s);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/** A tube through [x, y, z] points whose radius runs from r0 at the first point to r1 at the last, closed at both ends. */
function taper(points, r0, r1, { sides = 6, seg = 0 } = {}) {
  return geo(`stTaper|${JSON.stringify(points)}|${r0}|${r1}|${sides}|${seg}`, () => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const n = seg || (points.length - 1) * 3;
    const frames = curve.computeFrenetFrames(n, false);
    const pos = [];
    const idx = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const p = curve.getPointAt(k);
      const r = r0 + (r1 - r0) * k;
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * TAU;
        const c = Math.cos(a) * r;
        const s = Math.sin(a) * r;
        pos.push(p.x + c * N.x + s * B.x, p.y + c * N.y + s * B.y, p.z + c * N.z + s * B.z);
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * sides + j;
        const b = i * sides + ((j + 1) % sides);
        const c = (i + 1) * sides + j;
        const d = (i + 1) * sides + ((j + 1) % sides);
        idx.push(a, b, c, b, d, c);
      }
    }
    const p0 = curve.getPointAt(0);
    const p1 = curve.getPointAt(1);
    const base = pos.length / 3;
    pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    for (let j = 0; j < sides; j++) {
      idx.push(base, (j + 1) % sides, j);
      idx.push(base + 1, n * sides + j, n * sides + ((j + 1) % sides));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

/** Meshes under `root`, each with its whole transform baked into its geometry: what `fuse` wants. */
function bake(root) {
  root.updateMatrixWorld(true);
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const m = new THREE.Mesh(g, o.material);
    m.castShadow = o.castShadow;
    out.push(m);
  });
  return out;
}

/** One moving part of a figure, as one mesh per colour. `build` returns a group laid out in the part's own space. */
const part = (key, build) => fuse(`st|${key}`, () => bake(build()));

const add = (g, ...meshes) => {
  for (const m of meshes) g.add(m);
  return g;
};

// ---------------------------------------------------------------- the face

/**
 * Eyes, mouth and brows on a round head of radius R centred at (0, cy, 0), facing +z. Every look
 * of an eye or a mouth is its own small figure, shown or hidden by setFace.
 */
function buildFace(head, key, F) {
  const { R, cy } = F;
  const face = { eyes: [], mouths: {}, brows: [], F };
  for (const side of [1, -1]) {
    const ex = F.eyeX * side;
    const ey = F.eyeY;
    const ez = Math.sqrt(1 - ex * ex - ey * ey);
    const holder = group(ex * R, cy + ey * R, ez * R);
    holder.rotation.set(-Math.asin(ey), Math.atan2(ex, ez), 0);
    head.add(holder);
    const eye = live(group());
    holder.add(eye);
    const lash = (g, up = 0.14) => {
      if (!F.lash) return;
      g.add(P(G.box(0.1 * R, 0.026 * R, 0.02 * R), INK, side * 0.13 * R, up * R, 0.03 * R, { r: [0, 0, side * 0.55], ...FLAT }));
      g.add(P(G.box(0.07 * R, 0.022 * R, 0.02 * R), INK, side * 0.17 * R, (up - 0.06) * R, 0.025 * R, { r: [0, 0, side * 0.2], ...FLAT }));
    };
    const looks = {
      open: part(`${key}|eyeOpen|${side}`, () => {
        const g = group();
        g.add(P(sph(1, 10, 8), INK, 0, 0, 0, { s: [0.13 * R, 0.19 * R, 0.08 * R], ...FLAT }));
        g.add(P(sph(0.048 * R, 6, 5), WHITE, 0.035 * R, 0.065 * R, 0.065 * R, FLAT));
        g.add(P(sph(0.024 * R, 5, 4), WHITE, -0.035 * R, -0.07 * R, 0.065 * R, FLAT));
        lash(g);
        return g;
      }),
      wide: part(`${key}|eyeWide|${side}`, () => {
        const g = group();
        g.add(P(sph(1, 10, 8), WHITE, 0, 0.01 * R, 0, { s: [0.17 * R, 0.235 * R, 0.07 * R], ...FLAT }));
        g.add(P(sph(1, 8, 6), INK, 0, 0, 0.045 * R, { s: [0.075 * R, 0.1 * R, 0.04 * R], ...FLAT }));
        g.add(P(sph(0.03 * R, 5, 4), WHITE, 0.025 * R, 0.035 * R, 0.085 * R, FLAT));
        lash(g, 0.2);
        return g;
      }),
      happy: part(`${key}|eyeHappy|${side}`, () => {
        const g = group();
        g.add(P(tor(0.12 * R, 0.028 * R, 4, 10, PI), INK, 0, -0.05 * R, 0.02 * R, FLAT));
        lash(g, 0.1);
        return g;
      }),
      shut: part(`${key}|eyeShut|${side}`, () => add(group(),
        P(tor(0.11 * R, 0.026 * R, 4, 10, PI), INK, 0, 0.05 * R, 0.02 * R, { r: [0, 0, PI], ...FLAT }))),
      squeeze: part(`${key}|eyeSqueeze|${side}`, () => add(group(),
        P(G.box(0.2 * R, 0.035 * R, 0.03 * R), INK, 0, 0.04 * R, 0.02 * R, { r: [0, 0, -side * 0.4], ...FLAT }),
        P(G.box(0.2 * R, 0.035 * R, 0.03 * R), INK, 0, -0.04 * R, 0.02 * R, { r: [0, 0, side * 0.4], ...FLAT }))),
      spiral: part(`${key}|eyeSpiral|${side}`, () => add(group(),
        P(tor(0.12 * R, 0.02 * R, 4, 12), INK, 0, 0, 0.015 * R, FLAT),
        P(tor(0.055 * R, 0.02 * R, 4, 10, PI * 1.4), INK, 0.01 * R, 0, 0.02 * R, FLAT),
        P(sph(0.025 * R, 4, 3), INK, 0, 0, 0.02 * R, FLAT))),
    };
    for (const k in looks) {
      looks[k].visible = k === 'open';
      eye.add(looks[k]);
    }
    face.eyes.push({ side, eye, looks, holder, base: holder.position.clone() });
    const bx = ex * 1.02;
    const brow = live(group(bx * R, cy + F.browY * R, Math.sqrt(Math.max(0, 1 - bx * bx - F.browY ** 2)) * R + 0.012 * R));
    brow.rotation.y = Math.atan2(ex, ez);
    brow.add(P(G.box(0.22 * R, 0.05 * R, 0.035 * R), F.brow, 0, 0, 0, FLAT));
    head.add(brow);
    face.brows.push({ side, g: brow, y: brow.position.y });
  }
  // The mouth, on a plane that touches the head below the nose.
  const my = F.mouthY;
  const mouth = group(0, cy + my * R, Math.sqrt(1 - my * my) * R);
  mouth.rotation.x = -Math.asin(my);
  head.add(mouth);
  const D = (w, h, d) => flat(`D|${w}|${h}`, d, (s) => {
    s.moveTo(-w, 0);
    s.lineTo(w, 0);
    s.absellipse(0, 0, w, h, 0, PI, true);
    s.closePath();
  });
  const looks = {
    smile: part(`${key}|mSmile`, () => add(group(),
      P(tor(0.15 * R, 0.027 * R, 4, 12, PI), MOUTH, 0, 0.08 * R, 0.01 * R, { r: [0, 0, PI], ...FLAT }))),
    grin: part(`${key}|mGrin`, () => add(group(),
      P(D(0.19 * R, 0.17 * R, 0.04 * R), MOUTH, 0, 0.06 * R, 0, FLAT),
      P(G.box(0.27 * R, 0.05 * R, 0.02 * R), WHITE, 0, 0.035 * R, 0.022 * R, FLAT),
      P(sph(1, 8, 5), TONGUE, 0, -0.045 * R, 0.018 * R, { s: [0.1 * R, 0.05 * R, 0.012 * R], ...FLAT }))),
    o: part(`${key}|mO`, () => add(group(),
      P(sph(1, 8, 6), MOUTH, 0, -0.01 * R, 0, { s: [0.07 * R, 0.095 * R, 0.035 * R], ...FLAT }))),
    flat: part(`${key}|mFlat`, () => add(group(),
      P(G.box(0.17 * R, 0.03 * R, 0.03 * R), MOUTH, 0, 0, 0.005 * R, FLAT),
      P(G.box(0.05 * R, 0.03 * R, 0.03 * R), MOUTH, 0.1 * R, 0.012 * R, 0.005 * R, { r: [0, 0, 0.5], ...FLAT }))),
    smirk: part(`${key}|mSmirk`, () => add(group(),
      P(tor(0.12 * R, 0.027 * R, 4, 10, 1.7), MOUTH, 0.03 * R, 0.07 * R, 0.01 * R, { r: [0, 0, PI + 0.55], ...FLAT }))),
    tongue: part(`${key}|mTongue`, () => add(group(),
      P(sph(1, 8, 5), MOUTH, 0, 0, 0, { s: [0.085 * R, 0.055 * R, 0.035 * R], ...FLAT }),
      P(sph(1, 8, 6), TONGUE, 0, -0.04 * R, 0.065 * R, { s: [0.075 * R, 0.04 * R, 0.1 * R], r: [0.35, 0, 0], ...FLAT }))),
    giggle: part(`${key}|mGiggle`, () => add(group(),
      P(D(0.13 * R, 0.13 * R, 0.04 * R), MOUTH, 0, 0.05 * R, 0, FLAT),
      P(sph(1, 8, 5), TONGUE, 0, -0.035 * R, 0.018 * R, { s: [0.07 * R, 0.04 * R, 0.012 * R], ...FLAT }))),
  };
  for (const k in looks) {
    looks[k].visible = k === 'smile';
    mouth.add(looks[k]);
  }
  face.mouths = looks;
  face.mouth = mouth;
  return face;
}

/** Blinks: a quick close every few seconds, a different rhythm for each phase. */
const blinkAt = (t, ph = 0) => {
  const c = (((t + ph * 1.7) % 3.7) + 3.7) % 3.7;
  return c < 0.14 ? Math.sin((c / 0.14) * PI) : 0;
};

function setFace(face, p) {
  const R = face.F.R;
  for (const e of face.eyes) {
    let look = p.eyes || 'open';
    if (p.wink && e.side === (p.wink > 0 ? 1 : -1)) look = 'shut';
    for (const k in e.looks) e.looks[k].visible = k === look;
    const b = look === 'open' || look === 'wide' ? clamp01(p.blink || 0) : 0;
    e.eye.scale.set(1, 1 - b * 0.9, 1);
    const lx = p.look ? p.look[0] : 0;
    const ly = p.look ? p.look[1] : 0;
    e.holder.position.set(e.base.x + lx * 0.07 * R, e.base.y + ly * 0.06 * R, e.base.z);
  }
  for (const b of face.brows) {
    b.g.position.y = b.y + (p.brow || 0) * 0.09 * R;
    b.g.rotation.z = b.side * (p.tilt || 0);
  }
  for (const k in face.mouths) face.mouths[k].visible = k === (p.mouth || 'smile');
}

// ---------------------------------------------------------------- the rig

const DIMS = { hipY: 0.3, spineY: 0.03, neckY: 0.262, shX: 0.118, shY: 0.205, upper: 0.11, fore: 0.105, legX: 0.062, thigh: 0.13, shin: 0.17, R: 0.2, cy: 0.19 };

function skeleton() {
  const d = DIMS;
  const root = live(group());
  const body = group();
  root.add(body);
  const hips = group(0, d.hipY, 0);
  body.add(hips);
  const spine = group(0, d.spineY, 0);
  hips.add(spine);
  const head = group(0, d.neckY, 0);
  spine.add(head);
  const arms = [1, -1].map((side) => {
    const sh = group(side * d.shX, d.shY, 0);
    spine.add(sh);
    const el = group(0, -d.upper, 0);
    sh.add(el);
    const hand = group(0, -d.fore, 0);
    el.add(hand);
    return { side, sh, el, hand };
  });
  const legs = [1, -1].map((side) => {
    const th = group(side * d.legX, 0, 0);
    hips.add(th);
    const kn = group(0, -d.thigh, 0);
    th.add(kn);
    const foot = group(0, -d.shin, 0.03);
    kn.add(foot);
    return { side, th, kn, foot };
  });
  return { root, body, hips, spine, head, arms, legs, dims: d };
}

// ---------------------------------------------------------------- the hero

function heroHead(H) {
  const g = group();
  const { R, cy } = DIMS;
  g.add(P(G.sph(R, 14, 10), H.skin, 0, cy, 0));
  for (const s of [1, -1]) {
    g.add(P(sph(0.036, 8, 6), H.skin, s * 0.196, cy - 0.015, -0.005, { s: [0.55, 1, 0.8] }));
    g.add(P(sph(1, 8, 6), H.cheek, s * 0.125, cy - 0.062, 0.148, { s: [0.03, 0.018, 0.01], r: [0, s * 0.7, 0], ...FLAT }));
  }
  g.add(P(sph(0.022, 8, 6), H.skinDark, 0, cy - 0.038, 0.197));
  // Hair: a cap pushed back, a swept fringe, a curl on top and tufts at the nape.
  g.add(P(G.dome(0.214, 13, 5), H.hair, 0, cy, 0, { r: [-0.4, 0, 0] }));
  g.add(P(sph(0.095, 9, 7), H.hair, -0.065, cy + 0.165, -0.03));
  g.add(P(sph(0.085, 9, 7), H.hair, 0.075, cy + 0.155, -0.065));
  g.add(P(sph(0.08, 9, 7), H.hairLight, 0.0, cy + 0.15, 0.07, { s: [1.3, 0.6, 1] }));
  for (const [x, len, rz, c] of [[-0.12, 0.095, 0.45, 0], [-0.065, 0.11, 0.35, 1], [-0.005, 0.105, 0.3, 0], [0.06, 0.09, 0.25, 1], [0.115, 0.075, 0.1, 0]]) {
    const y = cy + 0.075;
    const z = Math.sqrt(Math.max(0, 0.214 ** 2 - x * x - 0.075 ** 2)) - 0.012;
    g.add(P(G.cone(0.042, len, 5), c ? H.hairLight : H.hair, x, y - len * 0.28, z + 0.006, { r: [PI - 0.32, 0, rz], s: [1, 1, 0.55] }));
  }
  g.add(P(bar([[0, cy + 0.2, -0.01], [0.012, cy + 0.255, -0.035], [0.05, cy + 0.285, -0.02], [0.065, cy + 0.26, 0.012], [0.045, cy + 0.24, 0.02]], 0.014, { sides: 5 }), H.hair));
  for (const x of [-0.1, -0.02, 0.07]) g.add(P(G.cone(0.04, 0.09, 5), H.hair, x, cy - 0.05, -0.168, { r: [PI + 0.45, 0, x * 2.5] }));
  g.add(P(G.cone(0.026, 0.06, 5), H.hair, -0.192, cy - 0.005, 0.0, { r: [PI, 0, 0.12], s: [0.55, 1, 1] }));
  // Glasses: two rings, a bridge, the arms back to the ears.
  const gy = cy - 0.06 * R;
  for (const s of [1, -1]) {
    const ex = 0.37 * s;
    const ez = Math.sqrt(1 - 0.37 * 0.37 - 0.06 * 0.06);
    g.add(P(tor(0.049, 0.0065, 4, 14), H.frame, ex * R * 1.08, gy, ez * R * 1.08, { r: [0, Math.atan2(ex, ez) * 1.4, 0], ...FLAT }));
    g.add(P(bar([[s * 0.122, gy + 0.004, 0.176], [s * 0.178, gy + 0.004, 0.12], [s * 0.207, gy + 0.008, 0.035]], 0.005, { sides: 4 }), H.frame));
  }
  g.add(P(bar([[-0.036, gy + 0.008, 0.222], [0, gy + 0.016, 0.226], [0.036, gy + 0.008, 0.222]], 0.005, { sides: 4 }), H.frame));
  // The pencil, resting on the left ear.
  const pen = group(0.228, cy + 0.03, 0.005);
  pen.rotation.set(-0.16, 0, 0);
  pen.add(P(G.cyl(0.0105, 0.0105, 0.13, 6), H.pencil, 0, 0, 0, { r: [PI / 2, 0, 0] }));
  pen.add(P(G.cone(0.0105, 0.03, 6), H.wood, 0, 0, 0.08, { r: [PI / 2, 0, 0] }));
  pen.add(P(G.cone(0.004, 0.011, 5), H.lead, 0, 0, 0.0905, { r: [PI / 2, 0, 0], ...FLAT }));
  pen.add(P(G.cyl(0.011, 0.011, 0.016, 7), H.ferrule, 0, 0, -0.073, { r: [PI / 2, 0, 0] }));
  pen.add(P(G.cyl(0.0105, 0.0105, 0.016, 7), H.eraser, 0, 0, -0.089, { r: [PI / 2, 0, 0] }));
  g.add(pen);
  return g;
}

function heroTorso(H) {
  const g = group();
  const prof = [[0, -0.04], [0.128, -0.04], [0.138, -0.012], [0.141, 0.06], [0.134, 0.14], [0.118, 0.195], [0.088, 0.232], [0.045, 0.25], [0, 0.252]];
  g.add(P(turned(prof, 14), H.hoodie, 0, 0, 0, { s: [1, 1, 0.8] }));
  g.add(P(tor(0.131, 0.018, 5, 18), H.hoodieDark, 0, -0.028, 0, { r: [PI / 2, 0, 0], s: [1, 0.8, 1] }));
  g.add(P(pieceGeo(1, 6), H.pocket, -0.012, 0.04, 0.108, { s: [0.085, 0.085, 0.012], r: [-0.08, 0, 0] }));
  g.add(P(G.box(0.07, 0.006, 0.004), H.hoodieDark, -0.012, 0.075, 0.114, FLAT));
  for (const s of [1, -1]) {
    g.add(P(bar([[s * 0.03, 0.225, 0.086], [s * 0.034, 0.18, 0.103], [s * 0.038, 0.125, 0.114]], 0.005, { sides: 4 }), H.string));
    g.add(P(G.cyl(0.008, 0.008, 0.02, 5), H.shoeDark, s * 0.038, 0.112, 0.115, FLAT));
  }
  g.add(P(tor(0.072, 0.032, 6, 14), H.hoodieDark, 0, 0.238, -0.012, { r: [PI / 2, 0, 0], s: [1.15, 1, 1] }));
  g.add(P(sph(1, 10, 8), H.hoodie, 0, 0.205, -0.088, { s: [0.11, 0.065, 0.05] }));
  g.add(P(G.cyl(0.046, 0.05, 0.05, 10), H.skin, 0, 0.255, 0));
  return g;
}

function heroPack(H) {
  const g = group();
  g.add(P(G.box(0.17, 0.15, 0.08), H.pack, 0, 0.1, -0.152));
  g.add(P(G.box(0.182, 0.032, 0.092), H.packDark, 0, 0.18, -0.152));
  g.add(P(G.box(0.13, 0.1, 0.006), H.sky, 0, 0.1, -0.194, FLAT));
  g.add(P(flat('hill', 0.006, (s) => {
    s.moveTo(-0.065, 0);
    s.lineTo(0.065, 0);
    s.absellipse(0, 0, 0.065, 0.045, 0, PI, false);
    s.closePath();
  }), H.hill, 0, 0.05, -0.198, { r: [0, PI, 0], ...FLAT }));
  g.add(P(G.cyl(0.016, 0.016, 0.006, 10), H.sun, -0.035, 0.125, -0.198, { r: [PI / 2, 0, 0], ...FLAT }));
  g.add(P(pieceGeo(1, 6), H.packDark, 0.045, 0.13, -0.199, { s: [0.035, 0.035, 0.006], ...FLAT }));
  g.add(P(pieceGeo(1, 6), H.sun, 0.04, 0.215, -0.15, { s: [0.06, 0.06, 0.012], r: [0.15, 0.3, 0.55] }));
  g.add(P(bar([[-0.03, 0.196, -0.152], [0, 0.222, -0.152], [0.03, 0.196, -0.152]], 0.006, { sides: 4 }), H.packDark));
  for (const s of [1, -1]) {
    g.add(P(bar([[s * 0.06, 0.17, -0.12], [s * 0.075, 0.236, -0.07], [s * 0.085, 0.24, 0.0], [s * 0.098, 0.205, 0.07], [s * 0.112, 0.15, 0.092]], 0.011, { sides: 4 }), H.packDark));
  }
  return g;
}

/** The hero as a rig. `pack` false leaves the backpack off. */
function heroRig({ pack = true } = {}) {
  const H = HERO_COLORS;
  const rig = skeleton();
  rig.kind = 'hero';
  rig.hips.add(part('heroHips', () => add(group(),
    P(sph(1, 12, 8), H.jeans, 0, 0.012, 0, { s: [0.128, 0.075, 0.098] }),
    P(G.box(0.05, 0.035, 0.012), H.jeansDark, 0.05, 0.0, -0.088, { r: [0.25, 0, 0], ...FLAT }))));
  rig.spine.add(part('heroTorso', () => heroTorso(H)));
  rig.pack = part('heroPack', () => heroPack(H));
  rig.pack.visible = pack;
  rig.spine.add(rig.pack);
  rig.head.add(part('heroHead', () => heroHead(H)));
  rig.face = buildFace(rig.head, 'hero', { R: DIMS.R, cy: DIMS.cy, eyeX: 0.37, eyeY: -0.06, browY: 0.32, mouthY: -0.42, brow: H.hair, lash: false });
  for (const a of rig.arms) {
    a.sh.add(part('heroUpper', () => add(group(),
      P(sph(0.046, 10, 8), H.hoodie, 0, 0, 0),
      P(G.cyl(0.043, 0.039, 0.115, 9), H.hoodie, 0, -0.055, 0))));
    a.el.add(part(`heroFore|${a.side}`, () => add(group(),
      P(sph(0.039, 8, 6), H.hoodie, 0, 0, 0),
      P(G.cyl(0.039, 0.037, 0.07, 9), H.hoodie, 0, -0.035, 0),
      P(G.cyl(0.042, 0.042, 0.024, 10), H.hoodieDark, 0, -0.072, 0),
      P(sph(0.038, 10, 8), H.skin, 0, -0.105, 0),
      P(sph(0.016, 6, 5), H.skin, -a.side * 0.012, -0.094, 0.032))));
  }
  const right = rig.arms[1];
  rig.finger = live(group());
  rig.finger.add(P(G.cyl(0.012, 0.013, 0.05, 6), H.skin, 0, -0.145, 0.01));
  rig.finger.add(P(sph(0.012, 6, 4), H.skin, 0, -0.17, 0.01, FLAT));
  rig.finger.visible = false;
  right.el.add(rig.finger);
  // The glowing piece, held beyond the fist, and the ring of light it throws.
  rig.held = live(group(0, -0.16, 0.012));
  rig.held.add(P(pieceGeo(1, 6), glow('#8ff7ea', '#2fe0c8', 1.1), -0.01, -0.01, 0, { s: [0.075, 0.075, 0.016], ...FLAT }));
  rig.ring = P(tor(0.08, 0.006, 4, 24), glow('#bffcf3', '#2fe0c8', 1.4), 0, 0, 0, FLAT);
  rig.ring.visible = false;
  rig.held.add(rig.ring);
  rig.held.visible = false;
  right.el.add(rig.held);
  // A piece pinched under the right palm, lying flat: an ordinary one, or the glowing one.
  rig.carry = live(group());
  rig.carryPlain = P(pieceGeo(1, 6), '#e86f5a', 0, 0, 0, { s: [1, 1, 0.16], r: [-PI / 2, 0, 0] });
  rig.carryGlow = P(pieceGeo(1, 6), glow('#8ff7ea', '#2fe0c8', 1.1), 0, 0, 0, { s: [1, 1, 0.16], r: [-PI / 2, 0, 0], ...FLAT });
  rig.carry.add(rig.carryPlain, rig.carryGlow);
  rig.carry.visible = false;
  rig.root.add(rig.carry);
  for (const l of rig.legs) {
    l.th.add(part('heroThigh', () => add(group(),
      P(G.cyl(0.05, 0.047, 0.135, 9), H.jeans, 0, -0.065, 0))));
    l.kn.add(part('heroShin', () => {
      const g = group();
      g.add(P(sph(0.047, 8, 6), H.jeans, 0, 0, 0));
      g.add(P(G.cyl(0.047, 0.052, 0.075, 9), H.jeans, 0, -0.037, 0));
      g.add(P(G.cyl(0.058, 0.058, 0.03, 10), H.cuff, 0, -0.078, 0));
      g.add(P(G.cyl(0.032, 0.034, 0.03, 8), H.sock, 0, -0.098, 0));
      g.add(P(sph(1, 10, 8), H.shoe, 0, -0.122, 0.024, { s: [0.058, 0.048, 0.088] }));
      g.add(P(tor(0.034, 0.01, 4, 10), H.shoeDark, 0, -0.1, -0.004, { r: [PI / 2, 0, 0] }));
      g.add(P(sph(1, 8, 6), H.sole, 0, -0.142, 0.078, { s: [0.053, 0.034, 0.042] }));
      g.add(P(geo('stSole', () => slab(roundedRect(0.108, 0.18, 0.045), -0.172, 0.024)), H.sole, 0, 0, 0.024));
      g.add(P(G.box(0.11, 0.006, 0.17), H.shoe, 0, -0.152, 0.024, FLAT));
      g.add(P(G.box(0.03, 0.04, 0.012), H.shoeDark, 0, -0.112, -0.06));
      for (const [y, z, r] of [[-0.084, 0.03, 0.5], [-0.094, 0.058, 0.75]]) g.add(P(G.box(0.05, 0.008, 0.012), H.sole, 0, y, z, { r: [r, 0, 0], ...FLAT }));
      return g;
    }));
  }
  return rig;
}

// ---------------------------------------------------------------- the witch

function witchHead(W) {
  const g = group();
  const { R, cy } = DIMS;
  g.add(P(G.sph(R, 14, 10), W.skin, 0, cy, 0));
  for (const s of [1, -1]) {
    g.add(P(sph(1, 8, 6), W.cheek, s * 0.122, cy - 0.06, 0.15, { s: [0.032, 0.02, 0.01], r: [0, s * 0.7, 0], ...FLAT }));
    for (const [dx, dy] of [[-0.018, 0.012], [0.004, 0.02], [0.016, 0.004]]) {
      const x = s * 0.122 + dx;
      const y = cy - 0.045 + dy;
      const z = Math.sqrt(R * R - x * x - (y - cy) ** 2) + 0.004;
      g.add(P(sph(0.0055, 4, 3), W.freckle, x, y, z, FLAT));
    }
  }
  // A small turned-up nose.
  g.add(P(sph(1, 8, 6), W.skin, 0, cy - 0.035, 0.197, { s: [0.022, 0.02, 0.022], r: [-0.4, 0, 0] }));
  g.add(P(sph(0.012, 6, 4), W.cheek, 0, cy - 0.028, 0.214, FLAT));
  // Hair: a cap, blunt bangs, locks down the cheeks and a bob at the back.
  g.add(P(G.dome(0.214, 16, 6), W.hair, 0, cy, 0, { r: [-0.36, 0, 0] }));
  g.add(P(sph(1, 12, 8), W.hair, 0, cy - 0.04, -0.06, { s: [0.215, 0.17, 0.17] }));
  for (let i = 0; i < 6; i++) {
    const x = -0.125 + i * 0.05;
    const z = Math.sqrt(Math.max(0, 0.214 ** 2 - x * x - 0.08 ** 2)) - 0.01;
    g.add(P(G.cone(0.036, 0.075 + (i % 2) * 0.015, 5), i % 3 === 1 ? W.hairLight : W.hair, x, cy + 0.06, z + 0.005, { r: [PI - 0.32, 0, (i - 2.5) * 0.09], s: [1, 1, 0.55] }));
  }
  for (const s of [1, -1]) {
    g.add(P(taper([[s * 0.175, cy + 0.05, 0.08], [s * 0.2, cy - 0.04, 0.07], [s * 0.19, cy - 0.13, 0.06], [s * 0.205, cy - 0.17, 0.075]], 0.032, 0.008, { sides: 5 }), W.hair));
  }
  return g;
}

function witchHat(W) {
  const g = group();
  g.add(P(turned([[0, 0], [0.2, 0], [0.255, 0.012], [0.285, 0.04], [0.28, 0.05], [0.25, 0.026], [0.2, 0.014], [0, 0.014]], 14), W.hat));
  g.add(P(taper([[0, 0.005, 0], [0, 0.12, -0.012], [0.006, 0.235, -0.045], [0.032, 0.325, -0.105], [0.085, 0.355, -0.165], [0.125, 0.33, -0.195]], 0.152, 0.012, { sides: 10, seg: 15 }), W.hat));
  g.add(P(G.cyl(0.157, 0.16, 0.036, 16), W.band, 0, 0.032, 0));
  g.add(P(G.box(0.045, 0.038, 0.012), W.gold, 0, 0.032, 0.158));
  g.add(P(G.box(0.025, 0.02, 0.014), W.band, 0, 0.032, 0.159, FLAT));
  const patch = group(0.072, 0.15, 0.052);
  patch.rotation.set(-0.05, PI / 4, 0.1);
  patch.add(P(G.box(0.058, 0.052, 0.008), W.patch));
  for (const [x, y, r] of [[-0.026, 0.012, 0.6], [-0.026, -0.012, -0.6], [0.026, 0.014, -0.6], [0.026, -0.012, 0.6], [0, 0.024, 1.57], [0, -0.024, 1.57]]) {
    patch.add(P(G.box(0.014, 0.004, 0.004), W.stitch, x, y, 0.005, { r: [0, 0, r], ...FLAT }));
  }
  g.add(patch);
  g.add(P(pieceGeo(1, 6), glow('#d9b8ff', '#a05cff', 0.9), 0.128, 0.31, -0.2, { s: [0.045, 0.045, 0.012], r: [0, -0.5, 0.3], ...FLAT }));
  return g;
}

function witchTorso(W) {
  const g = group();
  const prof = [[0, -0.03], [0.108, -0.03], [0.113, 0.04], [0.11, 0.12], [0.1, 0.18], [0.075, 0.218], [0.04, 0.236], [0, 0.238]];
  g.add(P(turned(prof, 12), W.dress, 0, 0, 0, { s: [1, 1, 0.85] }));
  g.add(P(tor(0.112, 0.014, 4, 18), W.boot, 0, -0.002, 0, { r: [PI / 2, 0, 0], s: [1, 0.85, 1] }));
  g.add(P(G.box(0.04, 0.034, 0.012), W.gold, 0, -0.002, 0.1));
  for (const s of [1, -1]) g.add(P(G.cone(0.03, 0.07, 4), W.trim, s * 0.035, 0.2, 0.068, { r: [PI - 0.6, 0, s * 0.55], s: [1, 1, 0.35] }));
  for (const y of [0.13, 0.075]) g.add(P(sph(0.009, 6, 4), W.gold, 0, y, 0.096, FLAT));
  g.add(P(G.cyl(0.044, 0.048, 0.05, 10), W.skin, 0, 0.25, 0));
  g.add(P(tor(0.064, 0.031, 6, 14), W.scarf, 0, 0.232, 0, { r: [PI / 2, 0, 0], s: [1.1, 1, 1] }));
  g.add(P(sph(0.03, 8, 6), W.scarfDark, 0.045, 0.21, 0.066));
  for (let i = 0; i < 4; i++) g.add(P(G.box(0.046, 0.034, 0.014), i % 2 ? W.scarfDark : W.scarf, 0.055 + i * 0.002, 0.18 - i * 0.034, 0.097 + (i < 2 ? 0.004 : -0.001), { r: [-0.05, 0, 0.08] }));
  return g;
}

function witchSkirt(W) {
  const g = group();
  g.add(P(turned([[0, 0.075], [0.1, 0.075], [0.126, 0.04], [0.16, -0.01], [0.19, -0.05], [0.178, -0.056], [0.15, -0.02], [0.114, 0.022], [0, 0.022]], 13), W.dress));
  g.add(P(tor(0.186, 0.009, 4, 24), W.trim, 0, -0.052, 0, { r: [PI / 2, 0, 0] }));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    g.add(P(G.cone(0.034, 0.05, 4), W.dress, Math.cos(a) * 0.17, -0.072, Math.sin(a) * 0.17, { r: [PI, -a, 0] }));
  }
  return g;
}

function broomParts(W) {
  const g = group();
  g.add(P(taper([[0.36, 0, 0], [0.2, 0.007, 0.004], [0.02, 0, -0.003], [-0.18, -0.005, 0.004], [-0.34, 0, 0]], 0.016, 0.02, { sides: 7, seg: 16 }), W.handle));
  g.add(P(sph(0.023, 7, 5), W.handleDark, 0.365, 0.002, 0));
  g.add(P(sph(0.02, 6, 4), W.handleDark, 0.1, 0.006, 0, { s: [1.4, 1, 1] }));
  g.add(P(bar([[0.15, 0.012, 0], [0.18, 0.05, 0.01], [0.215, 0.07, 0.006]], 0.005, { sides: 4 }), W.handleDark));
  g.add(P(sph(1, 6, 4), W.leaf, 0.228, 0.078, 0.004, { s: [0.026, 0.008, 0.016], r: [0, 0, 0.5] }));
  g.add(P(G.cyl(0.032, 0.078, 0.2, 11), W.straw, -0.45, 0, 0, { r: [0, 0, PI / 2] }));
  for (const [x, r] of [[-0.33, 0.034], [-0.375, 0.044]]) g.add(P(tor(r, 0.009, 5, 12), W.band2, x, 0, 0, { r: [0, PI / 2, 0] }));
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const rr = 0.045 + dice(i) * 0.02;
    const len = 0.1 + dice(i + 7) * 0.05;
    g.add(P(G.cone(0.02, len, 4), i % 3 ? W.straw : W.strawDark, -0.55 - len * 0.35, Math.sin(a) * rr, Math.cos(a) * rr, { r: [a, 0, PI / 2 + Math.sin(a) * 0.25] }));
  }
  for (const [y, z, r1, r2, len] of [[0.05, 0.02, 0.5, 0.3, 0.13], [-0.04, -0.05, -0.6, 0.2, 0.11], [0.02, -0.06, 0.4, -0.5, 0.12], [-0.05, 0.04, -0.3, -0.4, 0.1]]) {
    g.add(P(G.cone(0.007, len, 3), W.strawDark, -0.52, y, z, { r: [r2, 0, PI / 2 + r1] }));
  }
  return g;
}

function catParts(W) {
  const g = group();
  g.add(P(sph(1, 10, 8), W.cat, 0, 0.056, -0.008, { s: [0.05, 0.056, 0.06] }));
  g.add(P(sph(1, 8, 6), W.catBelly, 0, 0.06, 0.03, { s: [0.032, 0.04, 0.025], ...FLAT }));
  g.add(P(sph(0.046, 10, 8), W.cat, 0, 0.128, 0.022, { s: [1.12, 0.95, 1] }));
  for (const s of [1, -1]) {
    g.add(P(G.cone(0.02, 0.045, 4), W.cat, s * 0.03, 0.172, 0.016, { r: [0, 0, -s * 0.35] }));
    g.add(P(G.cone(0.01, 0.025, 4), W.catNose, s * 0.03, 0.168, 0.024, { r: [0, 0, -s * 0.35], ...FLAT }));
    g.add(P(sph(1, 8, 6), glow('#ffe14d', '#ffc400', 0.55), s * 0.019, 0.132, 0.06, { s: [0.012, 0.015, 0.007], ...FLAT }));
    g.add(P(G.box(0.004, 0.017, 0.004), INK, s * 0.019, 0.132, 0.066, FLAT));
    for (const k of [-1, 1]) g.add(P(G.box(0.042, 0.002, 0.002), '#cfc6e0', s * 0.048, 0.116 + k * 0.006, 0.05, { r: [0, -s * 0.25, s * k * 0.15], ...FLAT }));
    g.add(P(sph(1, 6, 4), W.cat, s * 0.022, 0.012, 0.038, { s: [0.014, 0.012, 0.02] }));
  }
  g.add(P(sph(0.008, 5, 4), W.catNose, 0, 0.118, 0.068, FLAT));
  g.add(P(tor(0.032, 0.006, 4, 12), W.collar, 0, 0.088, 0.012, { r: [PI / 2 + 0.2, 0, 0] }));
  g.add(P(sph(0.008, 6, 4), W.gold, 0, 0.078, 0.046, FLAT));
  return g;
}

/** The black cat: sits facing +z on its origin; its tail sways (userData.tail). */
function catRig() {
  const W = WITCH_COLORS;
  const g = live(group());
  const body = part('cat', () => catParts(W));
  g.add(body);
  const tail = live(group(0, 0.03, -0.06));
  tail.add(part('catTail', () => add(group(), P(taper([[0, 0, 0], [0, 0.015, -0.04], [0.012, 0.06, -0.065], [0.024, 0.105, -0.05], [0.012, 0.12, -0.02]], 0.012, 0.008, { sides: 5 }), W.cat))));
  g.add(tail);
  g.userData.tail = tail;
  g.userData.body = body;
  return g;
}

/** The witch as a rig, with her broom (rig.broom), the cat (rig.cat) and her hat (rig.hat). */
function witchRig() {
  const W = WITCH_COLORS;
  const rig = skeleton();
  rig.kind = 'witch';
  rig.hips.add(part('witchHips', () => add(group(), P(sph(1, 12, 8), W.bloomers, 0, 0.012, 0, { s: [0.118, 0.07, 0.092] }))));
  rig.skirt = live(group());
  rig.skirt.add(part('witchSkirt', () => witchSkirt(W)));
  rig.hips.add(rig.skirt);
  rig.spine.add(part('witchTorso', () => witchTorso(W)));
  rig.scarf = live(group(-0.035, 0.225, -0.055));
  rig.scarf.add(part('witchScarf', () => {
    const g = group();
    for (let i = 0; i < 4; i++) g.add(P(G.box(0.044, 0.014, 0.036), i % 2 ? W.scarfDark : W.scarf, -0.004 * i, -0.012 * i, -0.018 - i * 0.034, { r: [0.25, 0, 0] }));
    g.add(P(G.cone(0.022, 0.03, 4), W.scarfDark, -0.016, -0.05, -0.16, { r: [-PI / 2 + 0.25, 0, 0], ...FLAT }));
    return g;
  }));
  rig.spine.add(rig.scarf);
  rig.head.add(part('witchHead', () => witchHead(W)));
  rig.face = buildFace(rig.head, 'witch', { R: DIMS.R, cy: DIMS.cy, eyeX: 0.36, eyeY: -0.05, browY: 0.25, mouthY: -0.43, brow: W.hair, lash: true });
  rig.tails = [1, -1].map((side) => {
    const t = live(group(side * 0.19, DIMS.cy + 0.02, -0.05));
    t.add(part(`witchTail|${side}`, () => add(group(),
      P(tor(0.022, 0.009, 4, 10), W.band, 0, 0, 0, { r: [0, PI / 2, 0] }),
      P(taper([[0, 0, 0], [side * 0.05, -0.02, -0.01], [side * 0.09, -0.07, 0.0], [side * 0.1, -0.12, 0.02]], 0.034, 0.01, { sides: 6 }), W.hair),
      P(taper([[0, 0, 0], [side * 0.06, 0.005, -0.03], [side * 0.11, -0.03, -0.05]], 0.022, 0.006, { sides: 5 }), W.hairLight))));
    rig.head.add(t);
    return t;
  });
  rig.hatBase = { pos: new THREE.Vector3(0, DIMS.cy + 0.125, -0.012), rot: new THREE.Euler(-0.14, 0, 0.13) };
  rig.hat = live(group());
  rig.hat.add(part('witchHat', () => witchHat(W)));
  rig.head.add(rig.hat);
  for (const a of rig.arms) {
    a.sh.add(part('witchUpper', () => add(group(),
      P(sph(0.043, 10, 8), W.dress, 0, 0, 0),
      P(G.cyl(0.038, 0.036, 0.11, 9), W.dress, 0, -0.053, 0))));
    a.el.add(part(`witchFore|${a.side}`, () => add(group(),
      P(sph(0.036, 8, 6), W.dress, 0, 0, 0),
      P(G.cyl(0.037, 0.058, 0.075, 10), W.dress, 0, -0.04, 0),
      P(G.cyl(0.05, 0.05, 0.004, 10), W.dressDark, 0, -0.078, 0, FLAT),
      P(tor(0.058, 0.008, 4, 12), W.trim, 0, -0.077, 0, { r: [PI / 2, 0, 0] }),
      P(sph(0.034, 10, 8), W.skin, 0, -0.1, 0),
      P(sph(0.014, 6, 5), W.skin, -a.side * 0.01, -0.09, 0.028))));
  }
  rig.wand = live(group());
  rig.wand.add(part('wand', () => add(group(),
    P(bar([[0, -0.1, 0.0], [0, -0.115, 0.07], [0, -0.13, 0.16]], 0.0065, { sides: 5 }), '#5a3a2a'),
    P(sph(0.01, 5, 4), W.gold, 0, -0.112, 0.06, FLAT),
    P(pieceGeo(1, 6), glow('#e2c8ff', '#a05cff', 1.2), 0, -0.135, 0.18, { s: [0.04, 0.04, 0.012], r: [0, 0, 0.4], ...FLAT }))));
  rig.arms[1].el.add(rig.wand);
  for (const l of rig.legs) {
    l.th.add(part('witchThigh', () => {
      const g = group();
      for (let i = 0; i < 4; i++) g.add(P(G.cyl(0.047 - i * 0.001, 0.046 - i * 0.001, 0.034, 8), i % 2 ? W.stripeB : W.stripeA, 0, -0.017 - i * 0.034, 0));
      return g;
    }));
    l.kn.add(part('witchShin', () => {
      const g = group();
      g.add(P(sph(0.045, 8, 6), W.stripeB, 0, 0, 0));
      for (let i = 0; i < 3; i++) g.add(P(G.cyl(0.043, 0.041, 0.03, 8), i % 2 ? W.stripeB : W.stripeA, 0, -0.015 - i * 0.03, 0));
      g.add(P(G.cyl(0.05, 0.048, 0.05, 9), W.boot, 0, -0.105, 0));
      g.add(P(G.cyl(0.057, 0.055, 0.018, 10), W.bootCuff, 0, -0.084, 0));
      g.add(P(sph(1, 9, 7), W.boot, 0, -0.14, 0.02, { s: [0.05, 0.035, 0.07] }));
      g.add(P(G.cone(0.034, 0.1, 7), W.boot, 0, -0.146, 0.1, { r: [PI / 2, 0, 0] }));
      g.add(P(tor(0.016, 0.007, 4, 8, PI * 1.25), W.boot, 0, -0.131, 0.152, { r: [0, -PI / 2, -0.4] }));
      g.add(P(sph(0.009, 5, 4), W.gold, 0, -0.115, 0.152, FLAT));
      g.add(P(G.box(0.08, 0.014, 0.14), W.bootSole, 0, -0.163, 0.035));
      g.add(P(G.box(0.032, 0.026, 0.008), W.gold, 0, -0.105, 0.05, FLAT));
      return g;
    }));
  }
  rig.broom = live(group());
  rig.broom.add(part('broom', () => broomParts(W)));
  rig.cat = catRig();
  return rig;
}

// ---------------------------------------------------------------- posing

/** The pose at rest. Angles in radians; arms [forward, out, elbow, twist], legs [forward, out, knee]. */
const REST = {
  x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sq: 1, lift: 0,
  hip: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0],
  armL: [0.05, 0.22, 0.25, 0], armR: [0.05, 0.22, 0.25, 0],
  legL: [0, 0.03, 0], legR: [0, 0.03, 0],
  eyes: 'open', mouth: 'smile', brow: 0, tilt: 0, blink: 0, wink: 0, look: [0, 0],
  held: 0, ring: 0, finger: 0, pack: 1, carry: 0, carrySize: 0.075, carryYaw: 0,
  broom: 'none', sit: 0, hatUp: 0, hatTilt: [0, 0, 0], hatAt: null, wand: 1, cat: 'sit', puff: 0, tails: [0, 0], scarf: 0,
  ikL: null, ikR: null,
};

const clonePose = (p) => {
  const o = {};
  for (const k in p) o[k] = Array.isArray(p[k]) ? p[k].slice() : p[k] && typeof p[k] === 'object' && !p[k].isObject3D ? { ...p[k] } : p[k];
  return o;
};

/** A pose between a and b (k from 0 to 1): numbers blend, words switch half way, reaches fade. */
function blendPose(a, b, k) {
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    const va = a[key] !== undefined ? a[key] : REST[key];
    const vb = b[key] !== undefined ? b[key] : REST[key];
    if (key === 'ikL' || key === 'ikR') {
      if (va && vb && va.space === vb.space) out[key] = { ...vb, at: va.at.map((v, i) => lerp(v, vb.at[i], k)), w: lerp(va.w ?? 1, vb.w ?? 1, k) };
      else if (va && (!vb || k < 0.5)) out[key] = { ...va, w: (va.w ?? 1) * (vb ? 1 - 2 * k : 1 - k) };
      else if (vb) out[key] = { ...vb, w: (vb.w ?? 1) * (va ? 2 * k - 1 : k) };
      else out[key] = null;
    } else if (key === 'hatAt') {
      out[key] = va && vb ? va.map((v, i) => lerp(v, vb[i], k)) : k < 0.5 ? va : vb;
    } else if (key === 'carry') out[key] = k < 0.5 ? va : vb;
    else if (Array.isArray(va) && Array.isArray(vb)) out[key] = va.map((v, i) => lerp(v, vb[i], k));
    else if (typeof va === 'number' && typeof vb === 'number') out[key] = lerp(va, vb, k);
    else out[key] = k < 0.5 ? va : vb;
  }
  return out;
}

const INV = new THREE.Matrix4();
const M4 = new THREE.Matrix4();

/** Where a reach aims, in world space: { space: 'world' | 'root' | 'head' | 'broom' | an Object3D, at: [x, y, z] }. */
function targetOf(rig, ik, out) {
  out.set(ik.at[0], ik.at[1], ik.at[2]);
  const space = ik.space === 'root' ? rig.root : ik.space === 'head' ? rig.head : ik.space === 'broom' ? rig.broom : ik.space && ik.space.isObject3D ? ik.space : null;
  if (space) {
    space.updateWorldMatrix(true, false);
    out.applyMatrix4(space.matrixWorld);
  }
  return out;
}

/** Turns arm i (0 left, 1 right) so that its palm reaches `target` (world), the elbow toward `pole` (root space), by weight w. */
function reach(rig, i, target, w = 1, pole = null) {
  const arm = rig.arms[i];
  const d = rig.dims;
  const parent = arm.sh.parent;
  parent.updateWorldMatrix(true, false);
  INV.copy(parent.matrixWorld).invert();
  const T = target.clone().applyMatrix4(INV);
  const S = arm.sh.position;
  const a = d.upper;
  const b = d.fore;
  const dir = T.clone().sub(S);
  const dist = THREE.MathUtils.clamp(dir.length(), Math.abs(a - b) + 0.005, (a + b) * 0.998);
  dir.normalize();
  const alpha = Math.acos(THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1));
  const beta = PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - dist * dist) / (2 * a * b), -1, 1));
  const pl = new THREE.Vector3(...(pole || [arm.side * 0.7, -0.6, -0.5]));
  rig.root.updateWorldMatrix(true, false);
  pl.transformDirection(rig.root.matrixWorld).transformDirection(INV);
  const perp = pl.clone().sub(dir.clone().multiplyScalar(pl.dot(dir)));
  if (perp.lengthSq() < 1e-8) perp.set(0, -1, 0);
  perp.normalize();
  const u = dir.clone().multiplyScalar(Math.cos(alpha)).add(perp.clone().multiplyScalar(Math.sin(alpha)));
  const E = S.clone().add(u.clone().multiplyScalar(a));
  const f = T.clone().sub(E).normalize();
  const yAx = u.clone().negate();
  const zAx = f.clone().sub(u.clone().multiplyScalar(f.dot(u)));
  if (zAx.lengthSq() < 1e-8) zAx.copy(perp).negate();
  zAx.normalize();
  const xAx = new THREE.Vector3().crossVectors(yAx, zAx);
  M4.makeBasis(xAx, yAx, zAx);
  const q0 = arm.sh.quaternion.clone();
  const q1 = new THREE.Quaternion().setFromRotationMatrix(M4);
  arm.sh.quaternion.slerpQuaternions(q0, q1, clamp01(w));
  arm.el.rotation.x = lerp(arm.el.rotation.x, -beta, clamp01(w));
}

/** Sets a rig to a pose. */
function applyPose(rig, pose) {
  const p = { ...REST, ...pose };
  const d = rig.dims;
  rig.root.position.set(p.x, p.y, p.z);
  rig.root.rotation.set(p.rx, p.ry, p.rz);
  const s = Math.max(0.5, p.sq);
  rig.body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
  rig.hips.position.set(0, d.hipY + p.lift, 0);
  rig.hips.rotation.set(p.hip[0], p.hip[1], p.hip[2]);
  rig.spine.rotation.set(p.spine[0], p.spine[1], p.spine[2]);
  rig.head.rotation.set(p.head[0], p.head[1], p.head[2]);
  rig.arms.forEach((a, i) => {
    const v = i === 0 ? p.armL : p.armR;
    a.sh.rotation.set(-v[0], a.side * (v[3] || 0), a.side * v[1]);
    a.el.rotation.set(-v[2], 0, 0);
  });
  rig.legs.forEach((l, i) => {
    const v = i === 0 ? p.legL : p.legR;
    l.th.rotation.set(-v[0], 0, l.side * v[1]);
    l.kn.rotation.set(v[2], 0, 0);
  });
  setFace(rig.face, p);
  if (rig.kind === 'hero') {
    rig.held.visible = p.held > 0.01;
    rig.held.scale.setScalar(Math.max(0.001, p.held));
    rig.ring.visible = p.ring > 0.01;
    rig.ring.scale.setScalar(0.6 + p.ring * 0.6);
    rig.finger.visible = p.finger > 0.5;
    rig.pack.visible = p.pack > 0.5;
  } else {
    poseWitchKit(rig, p);
  }
  rig.root.updateMatrixWorld(true);
  for (const [i, ik] of [[0, p.ikL], [1, p.ikR]]) {
    if (!ik || (ik.w ?? 1) <= 0.001) continue;
    reach(rig, i, targetOf(rig, ik, new THREE.Vector3()), ik.w ?? 1, ik.pole || null);
  }
  rig.root.updateMatrixWorld(true);
  if (rig.carry) {
    rig.carry.visible = p.carry > 0;
    if (p.carry > 0) {
      rig.carryPlain.visible = p.carry === 1;
      rig.carryGlow.visible = p.carry === 2;
      // Under the palm (the palm's world point brought into root space), flat, whatever the arm does.
      const at = rig.arms[1].hand.getWorldPosition(new THREE.Vector3());
      rig.root.worldToLocal(at);
      rig.carry.position.set(at.x, at.y - CARRY_DROP, at.z);
      rig.carry.rotation.set(0, p.carryYaw, 0);
      rig.carry.scale.set(p.carrySize, p.carrySize, p.carrySize);
      rig.carry.updateMatrixWorld(true);
    }
  }
}

/** How far under the palm's centre a carried piece lies (the hand's radius and half the piece). */
const CARRY_DROP = 0.046;

function poseWitchKit(rig, p) {
  const sit = clamp01(p.sit);
  rig.skirt.scale.set(1 + sit * 0.12, 1 - sit * 0.45, 1 + sit * 0.12);
  rig.skirt.rotation.x = -0.55 * sit;
  rig.scarf.rotation.set(-0.2 - p.scarf * 0.9, p.scarf * 0.3, 0);
  rig.tails[0].rotation.z = p.tails[0];
  rig.tails[1].rotation.z = -p.tails[1];
  rig.wand.visible = p.wand > 0.5;
  // The hat: on her head, lifted off it, or wherever a scene puts it (head space).
  const hb = rig.hatBase;
  if (p.hatAt) {
    rig.hat.position.set(p.hatAt[0], p.hatAt[1], p.hatAt[2]);
    rig.hat.rotation.set(p.hatAt[3] || 0, p.hatAt[4] || 0, p.hatAt[5] || 0);
  } else {
    rig.hat.position.set(hb.pos.x, hb.pos.y + p.hatUp, hb.pos.z);
    rig.hat.rotation.set(hb.rot.x + p.hatTilt[0], hb.rot.y + p.hatTilt[1], hb.rot.z + p.hatTilt[2]);
  }
  // The broom: ridden (under her, along her x, tip to her left), standing in her left hand, on the ground, or away.
  const b = rig.broom;
  b.visible = p.broom !== 'none';
  rig.cat.visible = p.broom !== 'none' && p.cat !== 'none';
  if (p.broom === 'ride') {
    rig.hips.add(b);
    b.position.set(0, -0.075, 0);
    b.rotation.set(0, 0, 0);
    b.add(rig.cat);
    rig.cat.position.set(-0.235, 0.017, 0);
    rig.cat.rotation.set(0, PI / 2, 0);
  } else if (p.broom === 'stand') {
    rig.body.add(b);
    b.position.set(0.26, 0.62, 0.04);
    b.rotation.set(0, 0, PI / 2);
    rig.body.add(rig.cat);
    rig.cat.position.set(-0.25, 0, 0.08);
    rig.cat.rotation.set(0, 0.35, 0);
  } else if (p.broom === 'ground') {
    rig.body.add(b);
    b.position.set(-0.36, 0.05, 0.1);
    b.rotation.set(0, 1.2, -0.05);
    rig.body.add(rig.cat);
    rig.cat.position.set(0.3, 0, 0.12);
    rig.cat.rotation.set(0, -0.5, 0);
  }
  const puff = clamp01(p.puff);
  rig.cat.userData.body.scale.set(1 + puff * 0.25, 1 + puff * 0.2, 1 + puff * 0.25);
  rig.cat.userData.tail.rotation.set(-puff * 0.9, 0, 0);
}

// ---------------------------------------------------------------- the poses

/** The hero's poses, each a function of the clock. `o` places the seat and the jigsaw for puzzling (root space). */
function heroPose(name, t, ph = 0, o = {}) {
  const p = clonePose(REST);
  const br = Math.sin(t * 2.2 + ph);
  p.spine[0] = 0.02 + br * 0.012;
  p.sq = 1 + br * 0.008;
  p.blink = blinkAt(t, ph);
  p.pack = o.pack === false ? 0 : 1;
  if (name === 'idle') {
    p.head[1] = 0.32 * Math.sin(t * 0.45 + ph);
    p.head[2] = 0.06 * Math.sin(t * 0.7 + ph);
    p.look = [Math.sin(t * 0.45 + ph) * 0.6, 0];
    p.hip[2] = 0.035 * Math.sin(t * 0.8 + ph);
    p.spine[2] = -0.05 * Math.sin(t * 0.8 + ph);
    p.legL = [0, 0.06, 0];
    p.legR = [0.04, 0.02, 0.06 + 0.05 * Math.max(0, Math.sin(t * 0.8 + ph))];
    // Every few seconds a push at the glasses.
    const k = smooth(hump(((t + ph) % 7 + 7) % 7, 4.2, 6.0) * 1.6);
    p.armR = [0.1, 0.25, 0.3, 0];
    if (k > 0) p.ikR = { space: 'head', at: [-0.02, DIMS.cy - 0.005, 0.255], w: k, pole: [-0.9, -0.5, 0.1] };
    p.eyes = k > 0.6 ? 'shut' : 'open';
    p.mouth = 'smile';
  } else if (name === 'puzzling') {
    // Seated (the seat's top at o.seat), bent over the jigsaw, the tongue out with effort.
    const seat = o.seat ?? 0.3;
    p.lift = seat + 0.063 - DIMS.hipY;
    const swing = Math.sin(t * 2.4 + ph);
    p.legL = [1.45, 0.06, 1.15 + swing * 0.15];
    p.legR = [1.45, 0.06, 1.15 - swing * 0.15];
    p.spine = [(o.lean ?? 0.26) + br * 0.01, 0.04 * Math.sin(t * 0.6), 0];
    p.head = [0.32, 0.12 * Math.sin(t * 0.9 + ph), 0.1 * Math.sin(t * 0.5 + ph)];
    p.look = [0, -1];
    p.mouth = 'tongue';
    p.tilt = 0.15;
    const ty = o.top ?? 0.52;
    const near = o.near ?? 0.145;
    const c = (((t + ph) % 4) + 4) % 4;
    // The left hand steadies the board; the right fetches a piece and fits it.
    p.armL = [0.9, 0.1, 1.3, 0];
    p.armR = [0.9, 0.1, 1.3, 0];
    // Hands rest on the board (`under`: the board and its pieces) or on the bare table.
    const under = o.under ?? 0.026;
    const pitch = o.pitch ?? 0.075;
    p.ikL = { space: 'root', at: [0.1, ty + under + 0.04, near + 0.06], w: 1, pole: [0.9, -0.4, -0.2] };
    const from = o.from || [-0.16, ty + 0.054, near + 0.08];
    const to = o.to || [-0.03, ty + 0.012 + 0.054, near + 0.12];
    const k = smooth((c - 0.6) / 1.0) - smooth((c - 3.0) / 0.8);
    const lift = hump(c, 0.6, 1.6) * 0.06 + hump(c, 3.0, 3.8) * 0.05 + hump(c, 1.6, 2.2) * 0.012;
    p.ikR = { space: 'root', at: [lerp(from[0], to[0], k), lerp(from[1], to[1], k) + lift, lerp(from[2], to[2], k)], w: 1, pole: [-0.9, -0.4, -0.2] };
    p.carry = c > 0.6 && c < 2.4 ? 1 : 0;
    p.carrySize = pitch;
    p.carryYaw = lerp(0.6, 0, smooth((c - 1.2) / 0.9));
    if (c > 2.3 && c < 3.3) {
      p.eyes = 'happy';
      p.mouth = 'grin';
      p.head[0] = 0.22;
    }
  } else if (name === 'cheer') {
    const c = ((t * 1.5 + ph) % 1 + 1) % 1;
    const up = Math.sin(c * PI);
    p.y = up * 0.11;
    p.sq = 1 + (up - 0.5) * 0.1;
    p.legL = [0.3 * up, 0.12, 0.7 * up];
    p.legR = [0.3 * up, 0.12, 0.7 * up];
    p.armL = [0.25, 2.55 + up * 0.25, 0.25, 0];
    p.armR = [0.25, 2.55 + up * 0.25, 0.25, 0];
    p.spine = [-0.08, 0, 0];
    p.head = [-0.18, 0, 0.1 * Math.sin(t * 3)];
    p.eyes = 'happy';
    p.mouth = 'grin';
    p.brow = 0.6;
  } else if (name === 'power') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4 + ph);
    p.armR = [0.12, 2.95, 0.05, 0];
    p.armL = [-0.25, 0.75, 1.9, 1.2];
    p.legL = [0.05, 0.17, 0];
    p.legR = [-0.05, 0.17, 0];
    p.lift = -0.004;
    p.spine = [-0.06, 0.15, 0.04];
    p.head = [-0.22, -0.25, 0.08];
    p.look = [-0.5, 1];
    p.mouth = 'grin';
    p.brow = -0.4;
    p.tilt = 0.32;
    p.held = 1.25;
    p.ring = 0.5 + pulse * 0.5;
  } else if (name === 'point') {
    const bob = Math.abs(Math.sin(t * 3 + ph));
    p.armR = [1.95, 0.22, 0.05, 0];
    p.armL = [-0.25, 0.75, 1.9, 1.2];
    p.finger = 1;
    p.spine = [0.08, -0.2, 0];
    p.head = [-0.1, 0.25, 0];
    p.legL = [-0.15, 0.08, 0.1];
    p.legR = [0.25, 0.04, 0.05];
    p.y = bob * 0.015;
    p.eyes = 'wide';
    p.mouth = 'grin';
    p.brow = 0.5;
  } else if (name === 'walk') {
    const f = t * 6 + ph;
    const s = Math.sin(f);
    p.legL = [s * 0.55, 0.03, Math.max(0, -Math.cos(f)) * 0.7 + 0.08];
    p.legR = [-s * 0.55, 0.03, Math.max(0, Math.cos(f)) * 0.7 + 0.08];
    p.armL = [-s * 0.5, 0.22, 0.45, 0];
    p.armR = [s * 0.5, 0.22, 0.45, 0];
    p.y = Math.abs(Math.cos(f)) * 0.022 - 0.004;
    p.lift = -0.012;
    p.spine = [0.08, s * 0.1, 0];
    p.head = [-0.02, -s * 0.08, 0];
    p.mouth = 'smile';
  }
  return p;
}

/** The witch's poses. `o.broom` overrides where her broom is (ride, stand, ground, none). */
function witchPose(name, t, ph = 0, o = {}) {
  const p = clonePose(REST);
  const br = Math.sin(t * 2.6 + ph);
  p.spine[0] = 0.02 + br * 0.012;
  p.blink = blinkAt(t, ph + 1.3);
  p.tails = [0.1 * Math.sin(t * 3 + ph), 0.1 * Math.sin(t * 3 + ph + 1)];
  p.scarf = 0.2 + 0.1 * Math.sin(t * 4 + ph);
  const ride = () => {
    p.broom = 'ride';
    p.sit = 1;
    p.y = 0.06;
    const kick = Math.sin(t * 2.2 + ph);
    p.legL = [1.42, 0.12, 1.0 + kick * 0.22];
    p.legR = [1.42, 0.12, 1.0 - kick * 0.22];
    p.ikL = { space: 'broom', at: [0.19, 0.05, 0.012], w: 1, pole: [0.9, -0.5, -0.3] };
  };
  if (name === 'fly') {
    ride();
    p.y += 0.25 + Math.sin(t * 2.4 + ph) * 0.025;
    p.rz = Math.sin(t * 2.4 + ph - 0.6) * 0.04;
    p.spine = [-0.08, 0.08, 0.05];
    p.head = [-0.05, 0.1 * Math.sin(t * 1.1 + ph), 0.12];
    const flick = Math.max(0, Math.sin(t * 1.6 + ph)) ** 2;
    p.armR = [1.0 + flick * 0.9, 0.55, 0.9 - flick * 0.5, 0.2];
    p.mouth = flick > 0.5 ? 'grin' : 'smirk';
    p.wink = flick > 0.7 ? 1 : 0;
    p.scarf = 0.7 + 0.2 * Math.sin(t * 9 + ph);
    p.tails = [0.3 + 0.15 * Math.sin(t * 8), 0.3 + 0.15 * Math.sin(t * 8 + 1)];
  } else if (name === 'giggle') {
    if ((o.broom || 'ride') === 'ride') {
      ride();
      p.y += 0.25 + Math.sin(t * 2.4 + ph) * 0.02;
    } else {
      p.broom = o.broom;
      p.ikL = { space: 'root', at: [0.205, 0.37, 0.04], w: 1, pole: [0.9, -0.4, -0.3] };
      p.legR = [-0.3, 0.05, 1.1 + 0.25 * Math.sin(t * 8)];
    }
    const shake = Math.sin(t * 22 + ph);
    p.spine = [0.18 + shake * 0.03, 0, shake * 0.04];
    p.head = [0.12, 0.15, 0.18 + shake * 0.05];
    p.sq = 1 + shake * 0.015;
    p.armR = [1.6, 0.3, 2.0, 0];
    p.ikR = { space: 'head', at: [-0.015, DIMS.cy - 0.09, 0.235], w: 1, pole: [-0.9, -0.7, 0] };
    p.wand = 0;
    p.eyes = 'happy';
    p.mouth = 'giggle';
    p.brow = 0.4;
    p.tails = [0.2 + shake * 0.15, 0.2 - shake * 0.15];
  } else if (name === 'peek') {
    p.broom = o.broom || 'none';
    const lean = 0.9 + 0.08 * Math.sin(t * 1.3 + ph);
    p.hip = [0, 0, 0.18 * lean];
    p.spine = [0.1, -0.15, 0.42 * lean];
    p.head = [0.05, -0.25, 0.35 * lean];
    p.legL = [0, 0.02, 0];
    p.legR = [0.1, 0.32, 0.2];
    p.armL = [1.2, 0.6, 1.4, 0];
    p.armR = [1.2, 0.2, 1.4, 0];
    p.ikL = { space: 'root', at: [0.34, 0.68, 0.13], w: 1, pole: [0.3, -0.9, -0.3] };
    p.ikR = { space: 'root', at: [0.32, 0.5, 0.15], w: 1, pole: [-0.3, -0.9, -0.3] };
    p.wand = 0;
    const r = ((t + ph) % 3 + 3) % 3;
    p.mouth = r < 1.6 ? 'tongue' : 'smirk';
    p.wink = r < 1.6 ? -1 : 0;
    p.look = [0.4, 0];
  } else if (name === 'startled') {
    if ((o.broom || 'ride') === 'ride') ride();
    else p.broom = o.broom;
    p.ikL = null;
    const j = Math.abs(Math.sin(t * 3 + ph));
    p.y += 0.06 + j * 0.06 + (p.broom === 'ride' ? 0.25 : 0);
    p.armL = [0.4, 2.45, 0.35, 0];
    p.armR = [0.4, 2.45, 0.35, 0];
    p.spine = [-0.15, 0, 0];
    p.head = [-0.15, 0, 0.05 * Math.sin(t * 20)];
    if (p.broom !== 'ride') {
      p.legL = [0.35, 0.2, 0.6];
      p.legR = [-0.15, 0.2, 0.9];
    }
    p.eyes = 'wide';
    p.mouth = 'o';
    p.brow = 1;
    p.tilt = -0.2;
    p.hatUp = 0.07 + j * 0.05;
    p.hatTilt = [-0.2, 0, -0.1];
    p.tails = [0.9, 0.9];
    p.puff = 1;
  } else if (name === 'crash') {
    p.broom = o.broom || 'ground';
    p.lift = 0.064 - DIMS.hipY;
    p.legL = [1.62, 0.42, 0.0];
    p.legR = [1.62, 0.32, 0.0];
    p.spine = [-0.3, 0, 0.1];
    p.armL = [-0.4, 0.4, 0.2, 0];
    p.armR = [-0.4, 0.4, 0.2, 0];
    p.ikL = { space: 'root', at: [0.2, 0.036, -0.2], w: 1, pole: [0.8, 0.2, -0.5] };
    p.ikR = { space: 'root', at: [-0.2, 0.036, -0.2], w: 1, pole: [-0.8, 0.2, -0.5] };
    p.head = [0.15 + 0.08 * Math.sin(t * 2.6), 0.15 * Math.sin(t * 1.3), 0.15 * Math.cos(t * 1.3)];
    p.eyes = 'spiral';
    p.mouth = 'o';
    p.hatUp = -0.03;
    p.hatTilt = [0.42, 0, -0.18];
    p.wand = 0;
    p.tails = [-0.3, 0.4];
  } else if (name === 'wave') {
    p.broom = o.broom || 'stand';
    p.ikL = { space: 'root', at: [0.205, 0.37, 0.04], w: 1, pole: [0.9, -0.4, -0.3] };
    const w = Math.sin(t * 7 + ph);
    p.armR = [0.35, 2.25, 0.55 + w * 0.35, 0.3];
    p.spine = [0, 0.08, -0.06];
    p.head = [-0.06, 0.1, 0.16 + 0.04 * w];
    p.hip = [0, 0, 0.03];
    p.legR = [0.08, 0.06, 0.15 + 0.15 * Math.max(0, Math.sin(t * 3))];
    p.mouth = 'grin';
    p.wink = ((t + ph) % 4 + 4) % 4 < 0.9 ? 1 : 0;
    p.brow = 0.3;
  }
  return p;
}

/** Sways the cat's tail: call after applyPose. */
function tickCat(rig, t, ph = 0) {
  const tail = rig.cat.userData.tail;
  tail.rotation.y = Math.sin(t * 1.8 + ph) * 0.5;
  tail.rotation.z = Math.sin(t * 1.1 + ph) * 0.15;
}

// ---------------------------------------------------------------- little set pieces

/** A picture for a jigsaw: a city at dusk, as the colour of the piece at (col, row), row 0 nearest. */
function pictureColor(col, row, cols, rows) {
  const v = row / Math.max(1, rows - 1);
  const towers = [0.55, 0.85, 0.35, 0.95, 0.5, 0.7, 0.4, 0.8];
  const h = towers[col % towers.length];
  if (v < 0.2) return ['#4cc27c', '#3fae6e'][col % 2];
  if (v <= h) return ['#e86f5a', '#ffb84d', '#7a6fd8', '#f28fb0', '#5fb0e8'][(col * 3 + row) % 5];
  return ['#ffd9a8', '#ffc2a8', '#ffe3b8'][(col + row) % 3];
}

/**
 * A jigsaw on a board, lying flat on y = 0: `cols` x `rows` pieces of side `pitch`, rows going
 * away along -z from z = 0. Returns { group, pieces: [{ mesh, x, y, z, col, row }] }. `skip(col, row)`
 * leaves a place empty.
 */
function jigsaw({ cols = 6, rows = 4, pitch = 0.08, thick = 0.012, skip = null, board = true, liveParts = false, res = 8 } = {}) {
  const g = group();
  const w = cols * pitch;
  const d = rows * pitch;
  if (board) {
    g.add(P(G.box(w + pitch * 0.8, 0.012, d + pitch * 0.8), '#2f8f6a', 0, 0.006, -d / 2, FLAT));
    g.add(P(G.box(w + pitch * 0.9, 0.008, d + pitch * 0.9), '#25705a', 0, 0.004, -d / 2, FLAT));
  }
  const pieces = [];
  const y = (board ? 0.012 : 0) + thick / 2;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (skip && skip(col, row)) continue;
      const x = (col - (cols - 1) / 2) * pitch;
      const z = -(row + 0.5) * pitch;
      const m = P(pieceGeo(1, res), pictureColor(col, row, cols, rows), x, y, z, { s: [pitch, pitch, thick], r: [-PI / 2, 0, 0] });
      if (liveParts) live(m);
      g.add(m);
      pieces.push({ mesh: m, x, y, z, col, row });
    }
  }
  return { group: g, pieces, w, d, y };
}

/** A little wooden table, top at `top`, `w` across (x) and `d` deep (z), its near edge at z = 0. */
function table({ w = 0.9, d = 0.55, top = 0.52, wood = '#c98d5a', dark = '#a8703f' } = {}) {
  const g = group();
  g.add(P(geo(`stTableTop|${w}|${d}|${top}`, () => slab(roundedRect(w, d, 0.04), top - 0.04, 0.04)), wood, 0, 0, d / 2));
  g.add(P(G.box(w - 0.02, 0.008, d - 0.02), dark, 0, top - 0.044, d / 2, FLAT));
  for (const sx of [-1, 1]) {
    for (const sz of [0, 1]) {
      const x = sx * (w / 2 - 0.06);
      const z = sz ? d - 0.06 : 0.06;
      g.add(P(turned([[0, 0], [0.022, 0], [0.026, 0.02], [0.018, 0.06], [0.024, top - 0.12], [0.03, top - 0.08], [0.03, top - 0.044], [0, top - 0.044]], 8), dark, x, 0, z));
    }
  }
  return g;
}

/** A round stool, seat top at `seat`. */
function stool({ seat = 0.3, r = 0.078, color = '#e4483c' } = {}) {
  const g = group();
  g.add(P(G.cyl(r, r * 0.95, 0.04, 14), color, 0, seat - 0.02, 0));
  g.add(P(tor(r * 0.92, 0.008, 4, 16), '#b93a33', 0, seat - 0.004, 0, { r: [PI / 2, 0, 0] }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    g.add(P(bar([[Math.cos(a) * r * 0.6, seat - 0.04, Math.sin(a) * r * 0.6], [Math.cos(a) * r * 1.05, 0.01, Math.sin(a) * r * 1.05]], 0.011, { sides: 5 }), '#8e5632'));
  }
  g.add(P(tor(r * 0.85, 0.007, 4, 12), '#8e5632', 0, seat * 0.35, 0, { r: [PI / 2, 0, 0] }));
  return g;
}

/** A desk lamp with a lit shade, standing on y = 0, the shade toward +z. */
function lamp({ color = '#2fb8a8' } = {}) {
  const g = group();
  g.add(P(G.cyl(0.05, 0.058, 0.02, 12), color, 0, 0.01, 0));
  g.add(P(bar([[0, 0.02, 0], [0.004, 0.14, -0.02], [0.01, 0.24, 0.02]], 0.007, { sides: 5 }), '#3d2b35'));
  g.add(P(sph(0.012, 6, 4), color, 0.004, 0.14, -0.02, FLAT));
  const head = group(0.01, 0.245, 0.04);
  head.rotation.x = 0.7;
  head.add(P(turned([[0.02, 0.03], [0.03, 0.02], [0.065, -0.04], [0.06, -0.045], [0.026, 0.014], [0.016, 0.026]], 14), color));
  head.add(P(sph(0.022, 8, 6), glow('#fff3c4', '#ffcf6a', 1.4), 0, -0.015, 0, FLAT));
  head.add(P(G.cyl(0.058, 0.058, 0.003, 14), glow('#fff0b0', '#ffc95a', 0.9), 0, -0.04, 0, FLAT));
  g.add(head);
  g.userData.bulb = new THREE.Vector3(0.01, 0.2, 0.08);
  return g;
}

/** A mug. */
function mug(color = '#ff8fb0') {
  const g = group();
  g.add(P(G.cyl(0.03, 0.028, 0.065, 12), color, 0, 0.0325, 0));
  g.add(P(G.cyl(0.025, 0.025, 0.004, 12), '#7a4a32', 0, 0.06, 0, FLAT));
  g.add(P(tor(0.018, 0.006, 4, 10, PI * 1.3), color, 0.032, 0.035, 0, { r: [0, 0, -PI * 0.65] }));
  return g;
}

/** Puffs of steam over a mug, live; userData.tick(t). */
function steam() {
  const g = ghost(live(group()));
  const puffs = [0, 1, 2].map(() => {
    const m = P(sph(0.014, 6, 4), '#ffffff', 0, 0, 0, FLAT);
    g.add(m);
    return m;
  });
  g.userData.tick = (t) => puffs.forEach((m, i) => {
    const c = ((t * 0.5 + i / 3) % 1);
    m.position.set(Math.sin(c * 6 + i) * 0.01, 0.075 + c * 0.11, 0);
    m.scale.setScalar(Math.max(0.001, 0.5 + c * 1.2 - Math.max(0, c - 0.7) * 3.5));
  });
  return g;
}

// ---------------------------------------------------------------- the props

/** Fits a rig into a prop: `size` is the height in tiles. */
function holder(rig, size, height) {
  const g = group();
  const scale = group();
  scale.scale.setScalar(size / height);
  scale.add(rig.root);
  g.add(scale);
  return { g, scale };
}

/**
 * The hero, `size` tiles tall, in one of their poses: idle, puzzling (on a stool at a little
 * table, fitting pieces into a jigsaw), cheer, power (the glowing piece held high), point, walk.
 */
export function stHero({ pose = 'idle', size = 0.24, pack = true, seed = 0 } = {}) {
  const rig = heroRig({ pack });
  const { g, scale } = holder(rig, size, 1.08);
  const ph = (seed | 0) * 1.37;
  const o = { pack };
  if (pose === 'puzzling') {
    Object.assign(o, { seat: 0.3, top: 0.52, near: 0.145, pack: false });
    scale.add(stool({ seat: 0.3 }));
    const tb = table({ w: 0.8, d: 0.5, top: 0.52 });
    tb.position.z = o.near;
    scale.add(tb);
    const jig = jigsaw({ cols: 6, rows: 4, pitch: 0.075, skip: (c, r) => (c === 2 && r === 0) || (r === 3 && c > 3) || (r === 2 && c === 5) });
    jig.group.position.set(0.02, 0.52, o.near + 0.36);
    scale.add(jig.group);
    for (const [x, z, a, c] of [[-0.24, 0.07, 0.4, '#e86f5a'], [-0.3, 0.18, 1.9, '#ffd9a8'], [-0.2, 0.25, 2.6, '#7a6fd8'], [0.3, 0.3, 0.9, '#ffb84d']]) {
      scale.add(P(pieceGeo(1, 6), c, x, 0.526, o.near + z, { s: [0.075, 0.075, 0.012], r: [-PI / 2, 0, a] }));
    }
    const m = mug();
    m.position.set(0.3, 0.52, o.near + 0.1);
    scale.add(m);
    const st = steam();
    st.position.copy(m.position);
    scale.add(st);
    g.userData.steam = st;
  }
  const tick = (env) => {
    const t = env && env.t != null ? env.t : 0;
    applyPose(rig, heroPose(pose, t, ph, o));
    if (g.userData.steam) g.userData.steam.userData.tick(t);
  };
  g.userData.tick = tick;
  g.userData.rig = rig;
  tick({ t: 0 });
  return g;
}

/**
 * The witch, `size` tiles tall to the tip of her hat, in one of her poses: fly (on her broom,
 * the cat on its tail), giggle, peek, startled, crash, wave. `broom` overrides where the broom is.
 */
export function stWitch({ pose = 'fly', size = 0.3, broom = null, seed = 0 } = {}) {
  const rig = witchRig();
  const { g } = holder(rig, size, 1.45);
  const ph = (seed | 0) * 1.37;
  const o = broom ? { broom } : {};
  if (pose === 'crash') {
    const stars = live(group());
    for (let i = 0; i < 3; i++) stars.add(P(sparkleGeo(), glow('#ffe27a', '#ffb300', 0.9), 0, 0, 0, { s: 0.07, ...FLAT }));
    rig.head.add(stars);
    rig.stars = stars;
  }
  const tick = (env) => {
    const t = env && env.t != null ? env.t : 0;
    applyPose(rig, witchPose(pose, t, ph, o));
    tickCat(rig, t, ph);
    if (rig.stars) {
      rig.stars.children.forEach((s, i) => {
        const a = t * 2.2 + (i / 3) * TAU;
        s.position.set(Math.cos(a) * 0.2, DIMS.cy + 0.4 + Math.sin(a * 2) * 0.02, Math.sin(a) * 0.2);
        s.rotation.set(0, -a, 0);
      });
    }
  };
  g.userData.tick = tick;
  g.userData.rig = rig;
  tick({ t: 0 });
  return g;
}

/** A keystone: a block narrower at the foot, `d` deep about z = 0. */
function keystone(w0, w1, h, d) {
  return geo(`stKey|${w0}|${w1}|${h}|${d}`, () => {
    const s = new THREE.Shape([new THREE.Vector2(-w0 / 2, 0), new THREE.Vector2(w0 / 2, 0), new THREE.Vector2(w1 / 2, h), new THREE.Vector2(-w1 / 2, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  });
}

/**
 * The hero's window in their brownstone, for the face that shows their home: a sash window `w`
 * wide and `h` tall, its front on z = 0 and its sill at y = 0, to be set into a wall (the room
 * goes back to z = -deep). Behind it the hero sits at the jigsaw table under a lamp, fitting
 * pieces; now and then they look up and wave.
 */
export function stHeroWindow({ w = 0.12, h = 0.16, deep = 0.1, frame = '#fff3dc', wall = '#8a4b3a' } = {}) {
  const g = group();
  const ft = w * 0.08;
  const lit = glow('#ffd8a0', '#ffb04d', 0.42);
  g.add(P(G.box(w * 1.3, h * 1.25, 0.004), lit, 0, h * 0.55, -deep, FLAT));
  for (const s of [1, -1]) g.add(P(G.box(0.004, h * 1.25, deep), glow('#ffcf90', '#ff9e3d', 0.32), s * w * 0.65, h * 0.55, -deep / 2, FLAT));
  g.add(P(G.box(w * 1.3, 0.004, deep), '#a8703f', 0, -h * 0.07, -deep / 2, FLAT));
  g.add(P(G.box(w * 1.3, 0.004, deep), glow('#ffe1b0', '#ffb04d', 0.3), 0, h * 1.17, -deep / 2, FLAT));
  g.add(P(G.box(w * 0.34, w * 0.26, 0.004), '#5fb0e8', -w * 0.3, h * 0.78, -deep + 0.004, FLAT));
  g.add(P(G.box(w * 0.16, w * 0.12, 0.004), '#4cc27c', -w * 0.34, h * 0.72, -deep + 0.006, FLAT));
  // The hero at the table, facing out, small enough to sit inside.
  const k = (h * 0.78) / 1.1;
  const inner = group(0, -h * 0.07, -deep * 0.62);
  inner.scale.setScalar(k);
  const rig = heroRig({ pack: false });
  inner.add(rig.root);
  inner.add(stool({ seat: 0.3 }));
  const tb = table({ w: 0.8, d: 0.42, top: 0.52 });
  tb.position.z = 0.145;
  inner.add(tb);
  const jig = jigsaw({ cols: 5, rows: 3, pitch: 0.075, skip: (c, r) => c === 2 && r === 0 });
  jig.group.position.set(0, 0.52, 0.145 + 0.3);
  inner.add(jig.group);
  const lp = lamp();
  lp.position.set(0.3, 0.52, 0.2);
  lp.rotation.y = -0.6;
  inner.add(lp);
  g.add(inner);
  // The window: frame, sash bars, sill, a lintel with a keystone, a plant on the sill.
  const fw = w + ft * 2;
  g.add(P(G.box(fw, ft, 0.02), frame, 0, h + ft / 2, 0.004));
  g.add(P(G.box(ft, h, 0.02), frame, -w / 2 - ft / 2, h / 2, 0.004));
  g.add(P(G.box(ft, h, 0.02), frame, w / 2 + ft / 2, h / 2, 0.004));
  // A transom rail high up, so that the hero's face shows clear below it.
  g.add(P(G.box(w, ft * 0.7, 0.012), frame, 0, h * 0.8, 0.006));
  g.add(P(G.box(ft * 0.45, h * 0.2, 0.01), frame, 0, h * 0.9, 0.006));
  g.add(P(G.box(fw * 1.15, ft * 0.9, 0.04), frame, 0, -ft * 0.45, 0.012));
  g.add(P(G.box(fw * 1.2, ft * 1.4, 0.03), wall, 0, h + ft * 1.7, 0.012));
  g.add(P(keystone(ft * 1.6, ft * 2.4, ft * 1.6, 0.034), frame, 0, h + ft * 1.0, 0.014));
  for (const s of [1, -1]) g.add(P(G.box(ft * 0.5, h * 1.02, 0.024), wall, s * (w / 2 + ft * 1.25), h / 2, 0.008));
  const pot = group(w * 0.3, 0, 0.02);
  pot.add(P(G.cyl(ft * 0.9, ft * 0.7, ft * 1.4, 8), '#e2702f', 0, ft * 0.7, 0));
  for (let i = 0; i < 3; i++) pot.add(P(sph(ft * 0.7, 6, 4), i % 2 ? '#3fae6e' : '#4cc27c', (i - 1) * ft * 0.5, ft * 1.8 + (i % 2) * ft * 0.4, 0, { s: [0.8, 1.2, 0.8] }));
  g.add(pot);
  g.add(P(G.box(w * 0.9, 0.002, 0.012), glow('#ffe7b8', '#ffb04d', 0.6), 0, 0.0015, 0.01, FLAT));
  const tick = (env) => {
    const t = env && env.t != null ? env.t : 0;
    const c = ((t % 11) + 11) % 11;
    const up = smooth((c - 7.5) / 0.4) - smooth((c - 9.8) / 0.4);
    let p = heroPose('puzzling', t, 0, { seat: 0.3, top: 0.52, near: 0.145, pack: false });
    if (up > 0) {
      const q = clonePose(p);
      q.head = [-0.12, 0, 0.12];
      q.spine = [0.1, 0, 0];
      q.look = [0, 0.3];
      q.eyes = 'happy';
      q.mouth = 'grin';
      q.ikR = null;
      q.armR = [1.2, 1.3, 1.2 + 0.4 * Math.sin(t * 10), 0];
      q.carry = 0;
      p = blendPose(p, q, up);
    }
    applyPose(rig, p);
  };
  g.userData.tick = tick;
  g.userData.rig = rig;
  tick({ t: 0 });
  return g;
}

/** What the demo page and the game's scenes use to stage the characters. Not a prop. */
export const STORY = {
  DIMS, REST, HERO_COLORS, WITCH_COLORS,
  heroRig, witchRig, catRig, applyPose, blendPose, clonePose, heroPose, witchPose, tickCat, reach, blinkAt,
  pieceGeo, sparkleGeo, taper, flat, jigsaw, pictureColor, table, stool, lamp, mug, steam, part, bake, keystone,
};
