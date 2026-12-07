// Shared building blocks for the code-built art: geometry is cached per shape, materials are
// shared per colour. Everything is built in one of two looks, chosen by setStyle() before a level
// is built:
//   ''      flat-shaded low-poly: hard boxes and prisms, every facet its own tone;
//   'clay'  modelling clay: the same shapes with their edges rounded off, round things truly
//           round, and a matte surface that shades smoothly.
// The props do not know which look they are in: they ask for G.box, G.cyl and so on, and get the
// version that belongs to the look.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Heights inside a tile: the land surface, the water surface, and the top of the stone block. */
export const TOP_Y = 0.06;
export const WATER_Y = -0.02;
export const BED_Y = -0.024;

let style = '';

/** Chooses the look for whatever is built next, and returns it. */
export function setStyle(name) {
  style = name === 'clay' ? 'clay' : '';
  return style;
}

export function getStyle() {
  return style;
}

/**
 * How far a tile's content stops short of the tile's edge. Nothing, in both looks: a gap here
 * slices every cup and tower that stands across a seam. (Tried at 0.012 for clay and dropped; the
 * clay tiles show as pats of their own through their rounded edges instead.)
 */
export function tileInset() {
  return 0;
}

const geoCache = new Map();
const matCache = new Map();

export function geo(key, make) {
  const full = `${style}:${key}`;
  let g = geoCache.get(full);
  if (!g) {
    g = make();
    geoCache.set(full, g);
  }
  return g;
}

/** A shared material for a colour, in the current look. */
export function mat(color, extra) {
  const key = `${style}:${extra ? `${color}|${JSON.stringify(extra)}` : color}`;
  let m = matCache.get(key);
  if (!m) {
    m = style === 'clay'
      ? clayMaterial({ color, ...extra })
      : new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
    matCache.set(key, m);
  }
  return m;
}

/**
 * A material that glows and flickers (lantern panes, flames, lit windows). userData.base marks
 * it: each tile collects its clipped copies of these and the layer pulses them.
 */
export function glow(color, emissive, base = 1) {
  const key = `${style}:glow|${color}|${emissive}|${base}`;
  let m = matCache.get(key);
  if (!m) {
    m = style === 'clay'
      ? clayMaterial({ color, emissive, emissiveIntensity: base, roughness: 0.8 })
      : new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: base, flatShading: true });
    m.userData.base = base;
    matCache.set(key, m);
  }
  return m;
}

// ---------------------------------------------------------------- clay surface and shapes

/**
 * Worked by hand, clay is never quite even. The shader leans every normal a little, by a slow
 * wobble through the model's own space, so light falls on a surface as on something pressed and
 * smoothed with thumbs. It moves no vertex and needs no texture.
 */
export function clayShader(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
varying vec3 vClayAt;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vClayAt = position;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
varying vec3 vClayAt;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 clayQ = vClayAt * 11.0;
normal = normalize( normal + 0.06 * vec3(
  sin( clayQ.x * 1.3 + clayQ.y * 2.1 + sin( clayQ.z * 0.9 ) ),
  sin( clayQ.y * 1.7 + clayQ.z * 1.1 + sin( clayQ.x * 1.3 ) ),
  sin( clayQ.z * 1.9 + clayQ.x * 0.7 + sin( clayQ.y * 1.1 ) ) ) );`);
}

/** A matte clay material: any MeshStandardMaterial settings, with the hand-made surface. */
export function clayMaterial(settings) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0, ...settings });
  m.userData.clay = true;
  m.onBeforeCompile = clayShader;
  m.customProgramCacheKey = () => 'clay';
  return m;
}


/** The same geometry with every facet flat, for the few shapes that stay sharp in clay (pyramids, prisms). */
function faceted(g) {
  const out = g.index ? g.toNonIndexed() : g;
  out.computeVertexNormals();
  return out;
}

/** A solid of revolution from a profile of [radius, y] points, bottom to top. */
function lathe(profile, segments, start = 0, arc = Math.PI * 2) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), segments, start, arc);
}

function clayBox(w, h, d) {
  const least = Math.min(w, h, d);
  // Slivers (window panes, painted lines) stay as they are: there is nothing to round.
  if (least < 0.03) return new THREE.BoxGeometry(w, h, d);
  return new RoundedBoxGeometry(w, h, d, least >= 0.1 ? 2 : 1, Math.min(least * 0.42, 0.07));
}

function clayCyl(rt, rb, h, seg, arc) {
  const wide = Math.max(rt, rb);
  // Prisms (few sides), wedges and wafers keep their shape; so does anything too thin to round.
  if (seg < 6) return faceted(new THREE.CylinderGeometry(rt, rb, h, seg, 1, false, 0, arc));
  if (arc < Math.PI * 2 - 1e-6 || h < 0.02 || wide < 0.015) return new THREE.CylinderGeometry(rt, rb, h, Math.max(seg, 16), 1, false, 0, arc);
  const e = Math.min(h * 0.28, wide * 0.3, 0.035);
  const y = h / 2;
  const profile = [[0, -y]];
  if (rb > e) profile.push([rb - e, -y], [rb - e * 0.3, -y + e * 0.3], [rb, -y + e]);
  else profile.push([rb, -y]);
  if (rt > e) profile.push([rt, y - e], [rt - e * 0.3, y - e * 0.3], [rt - e, y]);
  else profile.push([rt, y]);
  profile.push([0, y]);
  return lathe(profile, Math.max(seg, 20));
}

function clayCone(r, h, seg) {
  if (seg < 6) return faceted(new THREE.ConeGeometry(r, h, seg));
  const e = Math.min(h * 0.2, r * 0.3, 0.03);
  const y = h / 2;
  const tip = Math.min(r * 0.16, 0.02);
  return lathe([[0, -y], [r - e, -y], [r - e * 0.3, -y + e * 0.3], [r, -y + e], [tip, y - tip * 1.4], [tip * 0.6, y - tip * 0.4], [0, y]], Math.max(seg, 18));
}

export const G = {
  box: (w, h, d) => geo(`box|${w}|${h}|${d}`, () => (style === 'clay' ? clayBox(w, h, d) : new THREE.BoxGeometry(w, h, d))),
  cyl: (rt, rb, h, seg = 8, arc = Math.PI * 2) =>
    geo(`cyl|${rt}|${rb}|${h}|${seg}|${arc}`, () => (style === 'clay' ? clayCyl(rt, rb, h, seg, arc) : new THREE.CylinderGeometry(rt, rb, h, seg, 1, false, 0, arc))),
  cone: (r, h, seg = 6) => geo(`cone|${r}|${h}|${seg}`, () => (style === 'clay' ? clayCone(r, h, seg) : new THREE.ConeGeometry(r, h, seg))),
  sph: (r, w = 8, h = 6) => geo(`sph|${r}|${w}|${h}`, () => (style === 'clay' ? new THREE.SphereGeometry(r, Math.max(w, 16), Math.max(h, 10)) : new THREE.SphereGeometry(r, w, h))),
  /** Gore i of n: one vertical slice of a sphere's skin, for striped balloons. */
  gore: (r, i, n) => geo(`gore|${r}|${i}|${n}`, () => new THREE.SphereGeometry(r, style === 'clay' ? 4 : 2, style === 'clay' ? 12 : 8, (i / n) * Math.PI * 2, (Math.PI * 2) / n)),
  dome: (r, w = 8, h = 4) =>
    geo(`dome|${r}|${w}|${h}`, () => (style === 'clay'
      ? new THREE.SphereGeometry(r, Math.max(w, 16), Math.max(h, 6), 0, Math.PI * 2, 0, Math.PI / 2)
      : new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2))),
  // In clay the faceted lumps (tree crowns, rocks) become soft balls.
  ico: (r, detail = 1) => geo(`ico|${r}|${detail}`, () => new THREE.IcosahedronGeometry(r, style === 'clay' ? Math.max(detail, r >= 0.1 ? 2 : 1) : detail)),
  dod: (r) => geo(`dod|${r}`, () => (style === 'clay' ? new THREE.IcosahedronGeometry(r, 1) : new THREE.DodecahedronGeometry(r, 0))),
  tor: (R, r, tube = 5, seg = 10, arc = Math.PI * 2) =>
    geo(`tor|${R}|${r}|${tube}|${seg}|${arc}`, () => (style === 'clay'
      ? new THREE.TorusGeometry(R, r, Math.max(tube, 8), Math.max(seg, 20), arc)
      : new THREE.TorusGeometry(R, r, tube, seg, arc))),
};

/**
 * One mesh. `color` is a hex string (shared material) or a material.
 * Options: r [x, y, z] rotation, s scale (number or [x, y, z]), noCast to skip shadow casting.
 */
export function P(geometry, color, x = 0, y = 0, z = 0, o) {
  const m = new THREE.Mesh(geometry, typeof color === 'string' ? mat(color) : color);
  m.position.set(x, y, z);
  if (o) {
    if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
    if (o.s != null) {
      if (typeof o.s === 'number') m.scale.setScalar(o.s);
      else m.scale.set(o.s[0], o.s[1], o.s[2]);
    }
  }
  m.castShadow = !(o && o.noCast);
  m.receiveShadow = true;
  return m;
}

export function group(x = 0, y = 0, z = 0, ...children) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const c of children) g.add(c);
  return g;
}

/** A rounded square outline in the XY plane, centred on the origin. */
export function roundedSquare(size, radius, target = new THREE.Shape()) {
  const h = size / 2;
  const r = Math.min(radius, h);
  target.moveTo(-h + r, -h);
  target.lineTo(h - r, -h);
  target.quadraticCurveTo(h, -h, h, -h + r);
  target.lineTo(h, h - r);
  target.quadraticCurveTo(h, h, h - r, h);
  target.lineTo(-h + r, h);
  target.quadraticCurveTo(-h, h, -h, h - r);
  target.lineTo(-h, -h + r);
  target.quadraticCurveTo(-h, -h, -h + r, -h);
  return target;
}

export function roundedRect(w, d, radius, target = new THREE.Shape()) {
  const hx = w / 2;
  const hy = d / 2;
  const r = Math.min(radius, hx, hy);
  target.moveTo(-hx + r, -hy);
  target.lineTo(hx - r, -hy);
  target.quadraticCurveTo(hx, -hy, hx, -hy + r);
  target.lineTo(hx, hy - r);
  target.quadraticCurveTo(hx, hy, hx - r, hy);
  target.lineTo(-hx + r, hy);
  target.quadraticCurveTo(-hx, hy, -hx, hy - r);
  target.lineTo(-hx, -hy + r);
  target.quadraticCurveTo(-hx, -hy, -hx + r, -hy);
  return target;
}

/** Extrudes a shape upward: the slab spans y0 .. y0 + height. */
export function slab(shape, y0, height, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: bevel ? height - bevel * 2 : height,
    curveSegments: 5,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bevel, 0);
  return g;
}

// ---------------------------------------------------------------- cut rendering
// A tile shows only the part of its props that lies inside its footprint. Clipping alone would
// leave the cut meshes looking hollow, so the cut copy of a material also draws back faces, in
// one flat darker tone: through a cut you then see a filled, solid-looking section.

function cutShader(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    'if ( ! gl_FrontFacing ) outgoingLight = diffuseColor.rgb * 0.6;\n\t#include <opaque_fragment>',
  );
}

/** For textured models: the far wall's texture is noise, so the section is one warm stone tone. */
function cutShaderPlain(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    'if ( ! gl_FrontFacing ) outgoingLight = vec3( 0.56, 0.42, 0.29 );\n\t#include <opaque_fragment>',
  );
}

/** A copy of `base` that is clipped by `planes` (kept in world space by the layer). */
export function cutMaterial(base, planes) {
  const m = base.clone();
  m.clippingPlanes = planes;
  m.clipShadows = true;
  m.side = THREE.DoubleSide;
  m.shadowSide = THREE.BackSide;
  const cut = base.map ? cutShaderPlain : cutShader;
  m.onBeforeCompile = base.userData.clay
    ? (shader) => {
      clayShader(shader);
      cut(shader);
    }
    : cut;
  m.customProgramCacheKey = () => `${base.map ? 'cut-plain' : 'cut'}${base.userData.clay ? ':clay' : ''}`;
  return m;
}

// ---------------------------------------------------------------- more solids

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/** Eight corners (bottom ring a b c d, top ring e f g h, both counter-clockwise from above) to a closed solid. */
function hexahedron(a, b, c, d, e, f, g, h) {
  const quads = [[a, b, f, e], [b, c, g, f], [c, d, h, g], [d, a, e, h], [e, f, g, h], [d, c, b, a]];
  const out = [];
  for (const [p, q, r, s] of quads) out.push(...p, ...q, ...r, ...p, ...r, ...s);
  return solid(out);
}

/**
 * A block whose base is a w0 × d0 rectangle on y = 0 and whose top is a w1 × d1 rectangle at
 * height h, shifted by (ox, oz): mansard roofs, tapered columns, leaning legs.
 */
export function frustum(w0, d0, w1, d1, h, ox = 0, oz = 0) {
  return geo(`frustum|${w0}|${d0}|${w1}|${d1}|${h}|${ox}|${oz}`, () => {
    if (style === 'clay' && Math.min(w0, d0, h) >= 0.05) {
      // The same block, cut from a rounded box: each level of it is scaled and shifted from the
      // base's size to the top's.
      const mw = (w0 + w1) / 2 || w0;
      const md = (d0 + d1) / 2 || d0;
      const g = new RoundedBoxGeometry(mw, h, md, 2, Math.min(mw * 0.3, md * 0.3, h * 0.3, 0.05));
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / h + 0.5;
        p.setXYZ(i, p.getX(i) * ((w0 + (w1 - w0) * t) / mw) + ox * t, p.getY(i) + h / 2, p.getZ(i) * ((d0 + (d1 - d0) * t) / md) + oz * t);
      }
      g.computeVertexNormals();
      return g;
    }
    const x0 = w0 / 2;
    const z0 = d0 / 2;
    const x1 = w1 / 2;
    const z1 = d1 / 2;
    return hexahedron(
      [-x0, 0, z0], [x0, 0, z0], [x0, 0, -z0], [-x0, 0, -z0],
      [ox - x1, h, oz + z1], [ox + x1, h, oz + z1], [ox + x1, h, oz - z1], [ox - x1, h, oz - z1],
    );
  });
}

/**
 * A wall seen from the front (XY), `length` wide from y0 up to y1 and `depth` thick, with round
 * arches cut up from its foot: bridges and triumphal arches. Each arch is [centreX, radius, springY].
 */
export function archWall(length, y0, y1, depth, arches) {
  return geo(`arch|${length}|${y0}|${y1}|${depth}|${JSON.stringify(arches)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-length / 2, y0);
    for (const [cx, r, spring] of arches) {
      s.lineTo(cx - r, y0);
      s.lineTo(cx - r, spring);
      s.absarc(cx, spring, r, Math.PI, 0, true);
      s.lineTo(cx + r, y0);
    }
    s.lineTo(length / 2, y0);
    s.lineTo(length / 2, y1);
    s.lineTo(-length / 2, y1);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/**
 * A flat polygon given as board-plane points [x, z], extruded from y0 up by `height`.
 * With `smooth` the outline is a spline through the points.
 */
export function polySlab(points, y0, height, smooth = false) {
  const s = new THREE.Shape();
  const pts = points.map(([x, z]) => new THREE.Vector2(x, -z));
  if (smooth) {
    s.moveTo(pts[0].x, pts[0].y);
    s.splineThru(pts.slice(1));
    s.closePath();
  } else {
    s.setFromPoints(pts);
  }
  return slab(s, y0, height);
}

// ---------------------------------------------------------------- finer parts
// What a building is told apart by at a glance is its outline and its openings, not its surface.
// These are the parts for that: walls with real openings, mouldings, turned shapes, iron. They
// keep to few faces; the detail is in the shape. Buildings that have a finer version use it while
// crafted() holds (the page turns it off with ?craft=0, to compare with the plain version).

let craft = true;

export function setCraft(on) {
  craft = !!on;
  return craft;
}

export const crafted = () => craft;

/**
 * A wall front in XY with openings through it: `w` wide about x = 0, from y = 0 up to `h`, and
 * `depth` thick toward +z from z = 0. Each hole is [x, y, width, height, kind]: x its middle, y
 * its foot, height up to where the head begins; kind 0 a square head, 1 a round arch on top,
 * 2 a round window (y is its lowest point, height unused). `crown` is the top edge as points
 * [x, y] from right to left, for gables and pediments; without it the top is level.
 * Set in front of something dark, the openings read as windows with depth.
 */
export function pierced(w, h, depth, holes = [], crown = null) {
  return geo(`pierced|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}`, () => {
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
        p.absarc(x, y + r, r, 0, Math.PI * 2, true);
      } else {
        p.moveTo(x - r, y);
        p.lineTo(x - r, y + tall);
        if (kind === 1) p.absarc(x, y + tall, r, Math.PI, 0, true);
        else p.lineTo(x + r, y + tall);
        p.lineTo(x + r, y);
        p.closePath();
      }
      s.holes.push(p);
    }
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 });
  });
}

/**
 * A solid of revolution about Y from a profile of [radius, y] points, foot to top: domes with
 * their lanterns, columns, urns, bollards. `arc` under a full turn leaves it open (a dome's slit).
 */
export function turned(profile, seg = 10, arc = Math.PI * 2, start = 0) {
  return geo(`turned|${JSON.stringify(profile)}|${seg}|${arc}|${start}`, () => lathe(profile, seg, start, arc));
}

/**
 * A curved roof over a w × d rectangle: the profile of [reach, y] points (reach 1 at the eaves,
 * 0 on the axis) swept round four sides. Bell roofs, pavilion domes, the caps of turrets.
 */
export function squareDome(w, d, profile) {
  return geo(`squareDome|${w}|${d}|${JSON.stringify(profile)}`, () => {
    const g = lathe(profile.map(([r, y]) => [r * Math.SQRT2, y]), 4).toNonIndexed();
    g.rotateY(Math.PI / 4);
    g.scale(w / 2, 1, d / 2);
    g.computeVertexNormals();
    return g;
  });
}

/** A thin round bar through [x, y, z] points: railings, hoops, the iron of a balcony or a sign. */
export function bar(points, r = 0.004, { closed = false, sides = 4, seg = 0 } = {}) {
  return geo(`bar|${JSON.stringify(points)}|${r}|${closed}|${sides}|${seg}`, () => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed, 'catmullrom', 0.5);
    return new THREE.TubeGeometry(curve, seg || (points.length - (closed ? 0 : 1)) * 4, r, sides, closed);
  });
}

/**
 * A moulding round a w × d block, its underside at `y`: thin slabs, each standing out a little
 * further than the one under it. Returns the meshes.
 */
export function cornice(w, d, y, color, { steps = 2, out = 0.012, h = 0.011, x = 0, z = 0 } = {}) {
  const parts = [];
  for (let i = 0; i < steps; i++) {
    const grow = (out * 2 * (i + 1)) / steps;
    const m = P(G.box(round3(w + grow), h, round3(d + grow)), color, x, y + h * (i + 0.5), z);
    parts.push(m);
  }
  return parts;
}

/** Dentils: a row of little blocks along X under a cornice, about `pitch` apart. Returns the meshes. */
export function dentils(length, y, z, color, { size = 0.011, pitch = 0.024, x = 0 } = {}) {
  const n = Math.max(2, Math.round(length / pitch));
  const parts = [];
  for (let i = 0; i < n; i++) {
    parts.push(P(G.box(size, size, size), color, x + (i - (n - 1) / 2) * (length / n), y, z, { noCast: true }));
  }
  return parts;
}

/**
 * A railing along X, standing on y = 0: a hand rail, a foot rail and uprights about `pitch`
 * apart. Returns the meshes.
 */
export function railing(length, h, color, { pitch = 0.016, bar: t = 0.004, x = 0, y = 0, z = 0 } = {}) {
  const parts = [
    P(G.box(length, t, t * 1.4), color, x, y + h - t / 2, z, { noCast: true }),
    P(G.box(length, t * 0.8, t), color, x, y + t * 0.6, z, { noCast: true }),
  ];
  const n = Math.max(2, Math.round(length / pitch));
  for (let i = 0; i <= n; i++) {
    parts.push(P(G.box(t * 0.7, h, t * 0.7), color, x + (i / n - 0.5) * (length - t), y + h / 2, z, { noCast: true }));
  }
  return parts;
}

const round3 = (v) => Math.round(v * 1000) / 1000;

/**
 * A ridge roof standing on y = 0: `w` wide (X) and `d` long (Z), `h` high, its ridge along Z.
 * `hip` pulls each end of the ridge in by that much (0 leaves plain gable ends).
 */
export function ridgeRoof(w, d, h, hip = 0) {
  return geo(`ridgeRoof|${w}|${d}|${h}|${hip}`, () => {
    const x = w / 2;
    const z = d / 2;
    const r = z - hip;
    const a = [-x, 0, z];
    const b = [x, 0, z];
    const c = [x, 0, -z];
    const e = [-x, 0, -z];
    const f = [0, h, r];
    const k = [0, h, -r];
    return solid([
      ...a, ...b, ...f, // front end
      ...c, ...e, ...k, // back end
      ...b, ...c, ...k, ...b, ...k, ...f, // east slope
      ...e, ...a, ...f, ...e, ...f, ...k, // west slope
      ...a, ...e, ...c, ...a, ...c, ...b, // underside
    ]);
  });
}

/**
 * The holes of a wall with windows in rows, for `pierced`: `cols` across a wall `w` wide (a
 * `margin` left at either end), `rows` up from `y` every `pitch`. `kinds` gives the head of each
 * row from the lowest up (0 square, 1 arched, 2 round), the last one repeating.
 */
export function openings(w, cols, rows, { y = 0.05, pitch = 0.07, wide = 0.03, tall = 0.04, kinds = [0], margin = 0.03, skip = null } = {}) {
  const holes = [];
  const step = cols > 1 ? (w - margin * 2 - wide) / (cols - 1) : 0;
  for (let row = 0; row < rows; row++) {
    const kind = kinds[Math.min(row, kinds.length - 1)];
    for (let col = 0; col < cols; col++) {
      if (skip && skip(col, row)) continue;
      const x = cols > 1 ? -w / 2 + margin + wide / 2 + col * step : 0;
      holes.push([round3(x), round3(y + row * pitch), wide, tall, kind]);
    }
  }
  return holes;
}

/**
 * A classical column standing on y = 0 at (x, z): a base, a shaft that narrows a little toward
 * the top, a capital. `r` is the shaft's foot radius. Returns the mesh.
 */
export function column(h, r, color, { x = 0, y = 0, z = 0, seg = 8, square = false } = {}) {
  const profile = [
    [0, 0], [r * 1.45, 0], [r * 1.45, h * 0.035], [r * 1.12, h * 0.06], [r, h * 0.08],
    [r * 0.84, h * 0.9], [r * 1.05, h * 0.925], [r * 1.4, h * 0.96], [r * 1.4, h], [0, h],
  ].map(([a, b]) => [round3(a), round3(b)]);
  const m = P(turned(profile, square ? 4 : seg), color, x, y, z);
  if (square) m.rotation.y = Math.PI / 4;
  return m;
}

const warpAt = new THREE.Vector3();
const warpBy = new THREE.Matrix4();

/**
 * Pushes a building out of true: every mesh under `root` gets a geometry of its own, laid out in
 * root's frame, with each point moved by `bend` (a Vector3, changed in place). A house that
 * leans, swells toward its roof or sags is what a hand-made model looks like.
 */
export function warp(root, bend) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  for (const o of meshes) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(warpBy.multiplyMatrices(inverse, o.matrixWorld));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      warpAt.fromBufferAttribute(p, i);
      bend(warpAt);
      p.setXYZ(i, warpAt.x, warpAt.y, warpAt.z);
    }
    g.computeVertexNormals();
    o.geometry = g;
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 1, 1);
    root.add(o);
  }
  return root;
}

export const C = {
  // paris
  lime: '#f3e6cc', limeShade: '#e2d1b1', limeDark: '#c9b694', slate: '#7186a6', slateDark: '#5a6d8c',
  windowBlue: '#52658a', awning: '#e5564b', awningAlt: '#3f8f7a', terracotta: '#cf7d5d',
  eiffel: '#946f52', eiffelDark: '#73533c', glass: '#a6e4f0', paving: '#efe0c4', road: '#d3c6ae',
  lawn: '#93d36e', lawnDark: '#78bf5c', hull: '#fffaf0', blossom: '#ffa9c6', blossomDark: '#f58bb0',
  // nature
  trunk: '#a0653f', trunkDark: '#7c4a2e',
  leaf: '#33c653', leafDark: '#1c9c48', leafLight: '#86e04f',
  pine: '#2f9b78', pineDark: '#25806a', pineLight: '#4fb98a',
  rock: '#bcb6cc', rockDark: '#9c95b3',
  stem: '#5fae58',
  petalPink: '#ff86ad', petalYellow: '#ffd24d', petalWhite: '#fffaf0', petalViolet: '#b594ff',
  capRed: '#ef5d4e', cream: '#fff1d6', reed: '#63b765', cattail: '#8a5330',
  pad: '#4cc27c', padDark: '#35a86c',
  // built
  wood: '#dba15f', woodMid: '#bd7b45', woodDark: '#8e5632',
  roof: '#ee6450', roofDark: '#cf4c42',
  wall: '#fff1d6', wallShade: '#f2dcb8',
  stone: '#cdc8d8', stoneDark: '#aaa4ba', sand: '#ecd9b6', sandDark: '#d9c19a',
  iron: '#4b3f52', gold: '#ffc93c',
  pumpkin: '#ff9a3c', pumpkinDark: '#f07f2c',
  flame: '#ff8a3c', flameCore: '#ffe07a', lamp: '#ffe08a',
  // characters
  fox: '#f2823a', foxDark: '#d96a2b', white: '#fffaf0', dark: '#3d2b35', scarf: '#2fb8a8',
  owl: '#a8734c', owlDark: '#855638', owlBelly: '#f4ddb4', beak: '#ffab3a',
  frog: '#6fce58', frogDark: '#55b548', frogBelly: '#dcf4a6',
  hog: '#7b5a45', hogDark: '#5f4334', hogFace: '#f4d5ae',
  duck: '#ffd94d', duckDark: '#f5c234',
};
