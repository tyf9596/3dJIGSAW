// Little scenes for the Heart and the East (see finales.js for what a little scene is). Each is a
// prop placed in a level's scene and a plain function of `env.since`, so that the copies of it on
// neighbouring tiles show the same moment. Everything exported from here is a prop.
import { G, P, group, mat, glow } from '../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, along, pathLength, span,
  runAlong, flight, perched, burst, burstPose, dogParts, duckParts, mouseParts, lerp, cycle, WATER_DROPS, trot,
} from './act.js';
import { train as buildTrain } from './parisMore.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const FLAT = { noCast: true };
const hide = (o) => {
  o.visible = false;
  return o;
};
const PUFF = () => mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false });
const at = { x: 0, y: 0, z: 0, heading: 0 };

// ---------------------------------------------------------------- Concorde: the flypast

/**
 * The fourteenth of July: three jets cross the square along local X, trailing blue, white and
 * red. They come over when the face is finished and again every `every` seconds, from either end
 * in turn.
 */
export function flypast({ h = 1.3, length = 2.4, every = 9 } = {}) {
  const g = group();
  const half = length / 2;
  const WING = [[0.07, 0], [-0.05, -0.12], [-0.05, 0.12]];
  const lane = live(group());
  const jets = ghost(fuse('flypast|jets', () => WING.flatMap(([x, z]) => [
    box(0.13, 0.02, 0.024, '#eef1f6', x, 0, z),
    P(G.cone(0.012, 0.04, 5), '#eef1f6', x + 0.085, 0, z, { r: [0, 0, -RIGHT], noCast: true }),
    box(0.04, 0.006, 0.11, '#c3cde0', x - 0.01, 0, z, FLAT),
    box(0.022, 0.006, 0.05, '#c3cde0', x - 0.058, 0, z, FLAT),
    box(0.026, 0.03, 0.005, '#3a6fd4', x - 0.056, 0.018, z, FLAT),
  ])));
  jets.position.y = h;
  jets.scale.set(1.5, 1.5, 1);
  lane.add(jets);
  const trails = ['#fffaf0', '#3a6fd4', '#e4483c'].map((tint, i) => {
    const m = ghost(P(G.box(1, 0.012, 0.03), glow(tint, tint, 0.35), 0, h, WING[i][1], FLAT));
    m.receiveShadow = false;
    // As built it stands for the whole run, so that every tile under the run gets its copy.
    m.scale.x = length;
    lane.add(m);
    return m;
  });
  g.add(lane);
  const T = 2.6;
  const LAG = 1.3;
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.4, every);
    const on = c >= 0 && c < T + LAG;
    jets.visible = on && c < T;
    for (const m of trails) m.visible = on;
    if (!on) return;
    lane.rotation.y = Math.floor((s - 0.4) / every) % 2 ? Math.PI : 0;
    const head = -half + length * Math.min(1, c / T);
    const tail = -half + length * clamp01((c - LAG) / T);
    jets.position.x = head;
    trails.forEach((m, i) => {
      const front = Math.max(tail, head + WING[i][0] - 0.07);
      m.scale.x = Math.max(0.001, front - tail);
      m.position.x = (front + tail) / 2;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Notre-Dame: the bell-ringer

/**
 * For the cathedral (stand it on the cathedral's own spot): a bell in a frame between the towers
 * and the ringer hanging on its rope down the south side. When the face is finished he swings
 * out over the river and back along the nave, the bell throws rings of sound, and the pigeons
 * leave the roof ridge, wheel round the spire and settle again. He rings again every twenty seconds.
 */
export function bellRinger() {
  const g = group();
  const X = -0.48;
  const wood = '#8a5a3c';
  g.add(box(0.04, 0.035, 0.22, wood, X, 0.905, 0));
  for (const sz of [-1, 1]) g.add(box(0.022, 0.2, 0.022, wood, X, 1.02, sz * 0.075));
  g.add(box(0.03, 0.026, 0.19, wood, X, 1.13, 0));
  const bell = live(group(X, 1.115, 0));
  bell.add(cyl(0.022, 0.052, 0.075, 8, glow('#ffcb47', '#ffab00', 0.45), 0, -0.05, 0));
  bell.add(P(G.sph(0.014, 6, 4), '#7d4a12', 0, -0.098, 0, FLAT));
  g.add(bell);
  // The rope comes down outside the south tower, off a jib: hung between the towers he would
  // swing where nobody can see him.
  const OUT = 0.37;
  const LONG = 0.36;
  g.add(box(0.03, 0.03, 0.46, wood, X, 1.0, OUT - 0.2));
  const rope = live(group(X, 0.988, OUT));
  rope.add(box(0.008, LONG, 0.008, '#f1e3c2', 0, -LONG / 2, 0, FLAT));
  const ringer = fuse('ringer', () => [
    ...personParts('#3f8f5a', { head: SKIN[1], hat: '#7a4a2a' }),
    box(0.012, 0.06, 0.012, '#3f8f5a', -0.024, 0.13, 0, FLAT),
    box(0.012, 0.06, 0.012, '#3f8f5a', 0.024, 0.13, 0, FLAT),
  ]);
  ringer.scale.setScalar(1.25);
  ringer.position.y = -LONG - 0.19;
  rope.add(ringer);
  ghost(rope);
  g.add(rope);
  const rings = [0, 1, 2].map(() => {
    const ring = ghost(live(P(G.tor(0.1, 0.008, 4, 20), glow('#ffe27a', '#ffb300', 0.9), X, 1.05, 0, { r: [RIGHT, 0, 0], noCast: true })));
    ring.receiveShadow = false;
    ring.visible = false;
    g.add(ring);
    return ring;
  });
  // The pigeons: along the ridge of the nave, either side of the spire.
  const roost = perched('nave', [-0.3, -0.21, -0.1, -0.02, 0.24, 0.33].map((x, i) => [x, 0.505, i % 2 ? 0.006 : -0.006]));
  g.add(roost);
  const flocks = [0, 1].map((k) => {
    const f = flight({ key: 'pigeons', n: 3, spread: 0.07, size: 1.5 });
    f.visible = false;
    g.add(f);
    return f;
  });
  span(g, [[-0.6, 1.3, -0.5], [0.6, 1.3, 0.5]]);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.5, 20);
    const ringing = c >= 0 && c < 7.6;
    const amp = ringing ? smooth(c / 0.8) * (1 - smooth((c - 5.8) / 1.8)) : 0;
    const swing = ringing ? Math.sin(c * 4.2) * (0.06 + amp * 0.85) : Math.sin(env.t * 1.1 + ph) * 0.06;
    rope.rotation.z = swing;
    bell.rotation.z = -swing * 0.75;
    rings.forEach((ring, k) => {
      const u = (c * 0.95 + k / 3) % 1;
      ring.visible = amp > 0.35 && u < 0.85;
      if (!ring.visible) return;
      ring.scale.setScalar(0.3 + u * 2.8);
      ring.position.y = 1.06 + u * 0.12;
    });
    const away = c >= 0.4 && c < 7.6;
    roost.visible = !away;
    flocks.forEach((f, k) => {
      f.visible = away;
      if (!away) return;
      const u = (c - 0.4) / 7.2;
      const rise = Math.sin(u * Math.PI);
      const a = u * TAU * 2.2 + k * 2.6;
      const r = 0.1 + 0.34 * Math.min(1, rise * 1.7);
      f.position.set(0.1 + Math.sin(a) * r, 0.56 + rise * (0.5 + k * 0.16), Math.cos(a) * r);
      f.rotation.set(0, a + RIGHT, 0.3);
      f.userData.flap(env.t + k * 0.06);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Luxembourg: the dog in the pond

/**
 * For the boat pond (stand it on the pond's middle): a duck and her ducklings paddle round the
 * rim. When the face is finished a dog runs up and jumps in after them; they take off and circle
 * overhead while it paddles across, climbs out, shakes itself dry and runs away, its owner
 * running round the pond after it. It all happens again every `every` seconds.
 */
export function pondChase({ every = 17 } = {}) {
  const g = group();
  const WATER = 0.07;
  const RING = 0.3;
  const family = ghost(fuse('duck-family', () => [
    ...duckParts('#fffaf0', 0, 0, 1.3),
    ...[-0.1, -0.165, -0.23].flatMap((x, i) => duckParts('#ffe27a', x, i % 2 ? 0.012 : -0.012, 0.72)),
  ]));
  g.add(family);
  const flying = flight({ key: 'ducks', n: 4, spread: 0.09, body: '#fffaf0', wing: '#e6dcc6', size: 1.6 });
  flying.visible = false;
  g.add(flying);
  const dog = ghost(fuse('dog|terrier', () => dogParts()));
  dog.scale.setScalar(1.5);
  dog.rotation.order = 'YXZ';
  dog.visible = false;
  g.add(dog);
  const kid = ghost(fuse('kid|pink', () => personParts('#ff8fb0', { head: SKIN[0], hat: '#ffcb47' })));
  kid.scale.setScalar(1.2);
  kid.rotation.order = 'YXZ';
  kid.visible = false;
  g.add(kid);
  const splashes = [0, 1, 2].map(() => {
    const sp = burst('water', WATER_DROPS, 0.22);
    g.add(sp);
    return sp;
  });
  const dogIn = [[0.98, 0.32], [0.53, 0.09]];
  const dogOut = [[-0.53, 0.05], [-0.98, 0.32]];
  const kidRound = [[0.98, 0.4], [0.62, 0.34], [0.3, 0.58], [-0.3, 0.58], [-0.62, 0.34], [-0.98, 0.4]];
  const kidLength = pathLength(kidRound);
  const SWIM = WATER - 0.105; // its back and its head out of the water
  span(g, [[-0.98, 0.8, -0.5], [0.98, 0.8, 0.6]]);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.6, every);
    // The ducks' place on the rim keeps going round whether they are on the water or not.
    const a = env.t * 0.4 + ph;
    const fx = Math.sin(a) * RING;
    const fz = Math.cos(a) * RING;
    const up = c >= 1.6 && c < 9.4;
    family.visible = !up;
    family.position.set(fx, WATER + Math.sin(env.t * 3 + ph) * 0.003, fz);
    family.rotation.y = a;
    flying.visible = up;
    if (up) {
      // Up off the water, round over the pond, and down onto it again.
      const k = smooth((c - 1.6) / 0.7) * (1 - smooth((c - 8.5) / 0.9));
      const b = a + (c - 1.6) * 1.5;
      flying.position.set(lerp(fx, Math.sin(b) * 0.46, k), WATER + 0.03 + k * (0.5 + Math.sin(c * 1.3) * 0.1), lerp(fz, Math.cos(b) * 0.46, k));
      flying.rotation.set(0, b + RIGHT, 0.25 * k);
      flying.userData.flap(env.t);
    }
    dog.visible = c >= 0 && c < 7.6;
    if (dog.visible) {
      if (c < 1.3) {
        trot(dog, dogIn, (c / 1.3) * pathLength(dogIn));
      } else if (c < 1.75) {
        const k = (c - 1.3) / 0.45;
        dog.position.set(lerp(0.53, 0.22, k), lerp(0, SWIM, k) + Math.sin(k * Math.PI) * 0.17, lerp(0.09, 0, k));
        dog.rotation.set(0, Math.PI, 0.5 - k * 1.1);
      } else if (c < 4.2) {
        const k = (c - 1.75) / 2.45;
        // round the stone in the middle
        dog.position.set(lerp(0.22, -0.3, k), SWIM + Math.sin(c * 9) * 0.006, Math.sin(k * Math.PI) * 0.13);
        dog.rotation.set(0, Math.PI - Math.cos(k * Math.PI) * 0.5 + Math.sin(c * 5) * 0.1, 0.08);
      } else if (c < 4.6) {
        const k = (c - 4.2) / 0.4;
        dog.position.set(lerp(-0.3, -0.53, k), lerp(SWIM, 0, k) + Math.sin(k * Math.PI) * 0.12, lerp(0, 0.05, k));
        dog.rotation.set(0, Math.PI, -0.3 + k * 0.3);
      } else if (c < 6.2) {
        // Shaking itself dry.
        dog.position.set(-0.53, 0, 0.05);
        dog.rotation.set(Math.sin(c * 38) * 0.32, Math.PI + Math.sin(c * 38) * 0.2, 0);
      } else {
        trot(dog, dogOut, ((c - 6.2) / 1.4) * pathLength(dogOut));
      }
    }
    burstPose(splashes[0], (c - 1.72) / 0.55, 0.22, WATER, 0, { size: 0.17, height: 0.16 });
    burstPose(splashes[1], c < 0 ? -1 : (c - 4.7) / 0.45, -0.53, 0.12, 0.05, { size: 0.13, height: 0.05 });
    burstPose(splashes[2], c < 0 ? -1 : (c - 5.4) / 0.45, -0.53, 0.12, 0.05, { size: 0.15, height: 0.05 });
    const dKid = (c - 1.0) * 0.32;
    kid.visible = c >= 1.0 && dKid < kidLength;
    if (kid.visible) runAlong(kid, kidRound, dKid, 0.026, 0.24);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Bercy: the cheese and the cork

/**
 * For the table at Bercy, in the face's own coordinates. When the face is finished the bottle's
 * cork goes off and lands on the quay, and three mice come out from behind the barrel, line up
 * along the cheese, eat, and carry a piece of it home. They come back for more every `every`
 * seconds.
 */
export function cheeseHeist({ every = 15 } = {}) {
  const g = group();
  const BOARD = 0.04;
  const onBoard = (x, z) => (Math.hypot(x, z + 0.12) < 0.63 ? BOARD : 0);
  const route = [[-0.74, 0.5], [-0.3, 0.54], [0.1, 0.46], [0.184, 0.34]];
  const total = pathLength(route);
  const mice = [0, 1, 2].map((i) => {
    const m = group();
    m.rotation.order = 'YXZ';
    const body = fuse('mouse', () => mouseParts());
    m.add(body);
    if (i === 1) {
      const loot = live(box(0.07, 0.05, 0.06, '#ffd257', 0, 0.075, 0, { r: [0, 0.4, 0] }));
      m.add(loot);
      m.userData.loot = loot;
    }
    m.scale.setScalar(2.3);
    m.visible = false;
    g.add(ghost(live(m)));
    return m;
  });
  // The cork in its red capsule (the bottle is built `open`, without one): on the bottle until
  // the face is done, then out of it, over the table, and two bounces on the quay.
  const MOUTH = [-0.22, 0.84, -0.26];
  const DOWN = 0.056;
  const HOPS = [[0.52, 0.5, 1.05, 0.75], [0.6, 0.53, 0.4, 0.14], [0.63, 0.54, 0.25, 0.05]];
  const cork = ghost(fuse('cork', () => [
    cyl(0.054, 0.054, 0.12, 10, '#dc2f5a', 0, 0, 0),
    cyl(0.036, 0.036, 0.07, 8, '#d9b382', 0, -0.09, 0),
  ]));
  cork.position.set(MOUTH[0], MOUTH[1], MOUTH[2]);
  g.add(cork);
  const pop = ghost(live(P(G.sph(1, 8, 6), PUFF(), MOUTH[0], MOUTH[1] + 0.06, MOUTH[2], FLAT)));
  pop.receiveShadow = false;
  pop.visible = false;
  g.add(pop);
  const spray = burst('water', WATER_DROPS, 0.22);
  g.add(spray);
  span(g, [[0.66, 0.02, 0.56], [-0.76, 0.02, 0.56]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    // The cork.
    if (s < 0.5) {
      // A tremble before it goes.
      cork.position.set(MOUTH[0], MOUTH[1] + (s > 0 ? Math.abs(Math.sin(s * 40)) * 0.012 : 0), MOUTH[2]);
      cork.rotation.set(0, 0, 0);
    } else {
      let u = s - 0.5;
      let from = MOUTH;
      let done = true;
      for (const hop of HOPS) {
        if (u < hop[2]) {
          const k = u / hop[2];
          cork.position.set(lerp(from[0], hop[0], k), lerp(from[1], DOWN, k) + Math.sin(k * Math.PI) * hop[3], lerp(from[2], hop[1], k));
          cork.rotation.set(s * 9, 0, s * 7);
          done = false;
          break;
        }
        u -= hop[2];
        from = [hop[0], DOWN, hop[1]];
      }
      if (done) {
        cork.position.set(from[0], DOWN, from[2]);
        cork.rotation.set(0, 0.6, RIGHT);
      }
    }
    const p = (s - 0.5) / 0.6;
    pop.visible = p > 0 && p < 1;
    if (pop.visible) {
      pop.scale.setScalar(0.04 + easeOut(p) * 0.16);
      pop.position.y = MOUTH[1] + 0.06 + p * 0.14;
    }
    burstPose(spray, (s - 0.5) / 0.9, MOUTH[0], MOUTH[1] + 0.02, MOUTH[2], { size: 0.2, height: 0.24 });
    // The mice.
    const c = cycle(s, 1.4, every);
    mice.forEach((m, i) => {
      const post = total - i * 0.085;
      const dIn = c * 0.5 - i * 0.11;
      const dOut = post - (c - 4.6 - (2 - i) * 0.13) * 0.5;
      const out = c >= 4.6 + (2 - i) * 0.13;
      const d = out ? dOut : Math.min(post, dIn);
      m.visible = c >= 0 && d > 0;
      if (!m.visible) return;
      along(route, d, at);
      const nibbling = !out && dIn >= post;
      const scamper = nibbling ? 0 : Math.abs(Math.sin(d * 46)) * 0.016;
      m.position.set(at.x, onBoard(at.x, at.z) + scamper, at.z);
      m.rotation.set(0, at.heading - RIGHT + (out ? Math.PI : 0), nibbling ? -Math.abs(Math.sin(c * 13 + i * 2)) * 0.4 : 0);
      if (m.userData.loot) m.userData.loot.visible = out;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Gare de Lyon: the last train

/**
 * For the station, in the face's own coordinates: the blue train on the south track. When the
 * face is finished it pulls out to the east, and somebody comes running down the platform a
 * moment too late: he hops with rage and his suitcase bursts. The next train rolls in, he gets
 * on, and `every` seconds after the first it leaves without the next one who is late.
 */
export function lastTrain({ every = 16 } = {}) {
  const g = group();
  const Z = 0.33;
  const HOME = 0.67;
  const train = ghost(fuse('train|blue|2', () => buildTrain({ color: '#3a6fd4', cars: 2 }).children.slice()));
  train.position.set(HOME, 0.005, Z);
  g.add(train);
  const steam = ghost(live(P(G.sph(1, 8, 6), PUFF(), HOME + 0.3, 0.2, Z, FLAT)));
  steam.receiveShadow = false;
  steam.visible = false;
  g.add(steam);
  const late = ghost(fuse('late-passenger', () => [
    ...personParts('#ffcb47', { head: SKIN[0], hat: '#4b3f52' }),
    box(0.05, 0.042, 0.022, '#8a5a3c', 0.046, 0.034, 0),
    box(0.012, 0.012, 0.022, '#5d3f2c', 0.046, 0.06, 0, FLAT),
  ]));
  late.scale.setScalar(1.45);
  late.rotation.order = 'YXZ';
  late.visible = false;
  g.add(late);
  const platform = [[0.47, 0.1], [0.56, 0.18], [0.93, 0.18]];
  const run = pathLength(platform);
  late.position.set(platform[0][0], 0, platform[0][1]);
  const clothes = burst('clothes', ['#e4483c', '#3a6fd4', '#fffaf0', '#ff8fb0', '#2fb85a', '#ffcb47'], 0.26);
  g.add(clothes);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.5, every);
    // The train: away, and back in for the next departure.
    let x = HOME;
    if (c >= 0 && c < 8) x = HOME + 0.3 * c * c;
    else if (c >= 8 && c < 10.5) x = HOME + 1.3 * (1 - easeOut((c - 8) / 2.5));
    train.visible = x < HOME + 1.3;
    train.position.x = x;
    const puff = c < 0 ? -1 : c / 0.9;
    steam.visible = puff > 0 && puff < 1;
    if (steam.visible) {
      steam.position.set(x + 0.3, 0.16 + puff * 0.3, Z);
      steam.scale.setScalar(0.04 + Math.sin(puff * Math.PI) * 0.09);
    }
    // The one who is late.
    const T0 = 1.3;
    const arrive = T0 + run / 0.42;
    late.visible = c >= T0 && c < 10.9;
    if (late.visible) {
      if (c < arrive) {
        runAlong(late, platform, (c - T0) * 0.42, 0.024, 0.24);
      } else if (c < 6.2) {
        const rage = 1 - smooth((c - 5) / 1.2);
        late.position.set(0.93, rage * 0.055 * Math.abs(Math.sin(c * 11)), 0.18);
        late.rotation.set(0, RIGHT + Math.sin(c * 6) * 0.5 * rage, 0);
      } else {
        // Waiting for the next one, looking up at the clock and down the line.
        late.position.set(0.93, 0, 0.18);
        late.rotation.set(0, RIGHT + Math.sin(c * 1.3) * 1.1, 0);
      }
    }
    burstPose(clothes, c < 10.9 ? (c - arrive - 0.4) / 0.6 : -1, 0.78, 0.02, 0.14, { size: 0.15, height: 0.22, stay: true });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Latin Quarter: the owl

/**
 * For the stack of books (stand it on the books' own spot, turned as they are): an owl in a
 * scholar's cap, asleep on the open book. When the face is finished it wakes and looks about, the
 * pages of the book go up round it in a whirl and it rises with them, then it settles and hoots.
 * The pages go up again every `every` seconds.
 */
export function wiseOwl({ perch = 0.66, every = 14 } = {}) {
  const y = perch;
  const g = group();
  const brown = '#9a6b4a';
  const dark = '#7d4f33';
  const owlParts = (awake) => [
    P(G.sph(1, 9, 6), brown, 0, 0.058, 0, { s: [0.046, 0.058, 0.04] }),
    P(G.sph(1, 8, 5), '#ecd9b4', 0, 0.05, 0.022, { s: [0.034, 0.042, 0.024], noCast: true }),
    P(G.sph(1, 9, 6), dark, 0, 0.124, 0.004, { s: [0.046, 0.038, 0.04] }),
    ...[-1, 1].map((sx) => P(G.cone(0.012, 0.03, 4), dark, sx * 0.03, 0.162, 0)),
    ...[-1, 1].flatMap((sx) => (awake
      ? [cyl(0.017, 0.017, 0.004, 10, '#fffaf0', sx * 0.019, 0.13, 0.04, { r: [RIGHT, 0, 0], noCast: true }),
        cyl(0.008, 0.008, 0.005, 8, '#1d1a26', sx * 0.019, 0.13, 0.042, { r: [RIGHT, 0, 0], noCast: true })]
      : [box(0.026, 0.005, 0.004, '#4a2f1f', sx * 0.019, 0.128, 0.041, FLAT)])),
    P(G.cone(0.009, 0.022, 4), '#ffb43d', 0, 0.112, 0.046, { r: [RIGHT, 0, 0], noCast: true }),
    // the scholar's cap and its tassel
    box(0.085, 0.006, 0.085, '#27376b', 0, 0.167, 0),
    cyl(0.026, 0.03, 0.014, 8, '#27376b', 0, 0.158, 0, FLAT),
    box(0.006, 0.03, 0.006, '#ffcb47', 0.04, 0.152, 0.04, FLAT),
  ];
  const owl = group(0, y, 0);
  owl.rotation.order = 'YXZ';
  const asleep = fuse('owl|asleep', () => owlParts(false));
  const awake = fuse('owl|awake', () => owlParts(true));
  awake.visible = false;
  owl.add(asleep, awake);
  const wings = [-1, 1].map((side) => {
    const wing = live(group(side * 0.044, 0.1, 0));
    wing.add(box(0.014, 0.07, 0.046, dark, 0, -0.035, 0));
    owl.add(wing);
    return wing;
  });
  owl.scale.setScalar(1.5);
  g.add(ghost(live(owl)));
  const sheets = [0, 1, 2].map((k) => {
    const set = ghost(fuse(`pages|${k}`, () => [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * TAU + dice(i + k * 7) * 0.8;
      const r = 0.62 + dice(i * 3 + k) * 0.38;
      return box(0.2, 0.008, 0.14, '#fffaf0', Math.cos(a) * r, dice(i * 5 + k * 3) - 0.5, Math.sin(a) * r,
        { r: [dice(i + k) * 2, a, dice(i * 2 + k) * 2 - 1], noCast: true });
    })));
    set.visible = false;
    g.add(set);
    return set;
  });
  span(g, [[-0.5, 1.5, -0.5], [0.5, 1.5, 0.5]]);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.4, every);
    asleep.visible = s < 0;
    awake.visible = s >= 0;
    const rise = c < 0 ? 0 : smooth((c - 1.2) / 1.2) * (1 - smooth((c - 5.2) / 1.3));
    let lift = 0;
    let turn = 0;
    let nod = 0;
    let flap = 0.08;
    let breath = 1 + Math.sin(env.t * 1.6 + ph) * 0.025;
    if (c >= 0 && c < 1.2) {
      // Awake: a look over one shoulder and the other, as owls do.
      turn = Math.sin(c * 5.2) * 1.5;
      lift = hump(c, 0, 0.3) * 0.03;
      breath = 1;
    } else if (rise > 0.02) {
      lift = rise * 0.24 + Math.sin(c * 6) * 0.012;
      turn = (c - 1.2) * 1.4;
      flap = 0.5 + Math.sin(env.t * 24) * 0.7;
      breath = 1;
    } else if (c >= 6.5 && c < 8.6) {
      // Three hoots.
      const h = hump((c - 6.5) % 0.7, 0, 0.45);
      lift = h * 0.035;
      nod = -h * 0.3;
      breath = 1 + h * 0.12;
    } else if (c >= 8.6) {
      turn = Math.sin(env.t * 0.7 + ph) * 0.7;
    }
    owl.position.y = y + lift;
    owl.rotation.set(nod, turn, 0);
    owl.scale.set(1.5, 1.5 * breath, 1.5);
    wings.forEach((wing, i) => {
      wing.rotation.z = (i ? 1 : -1) * flap;
    });
    sheets.forEach((set, k) => {
      set.visible = rise > 0.02;
      if (!set.visible) return;
      set.scale.setScalar(0.1 + rise * (0.3 + k * 0.1));
      set.position.y = y + 0.1 + rise * (0.28 + k * 0.2) + Math.sin(c * 2 + k) * 0.03;
      set.rotation.y = -c * (3.2 - k * 0.7) + k * 2;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Pompidou: the bubble man

/**
 * For the square in front of the Centre Pompidou, in the face's own coordinates. A man makes
 * soap bubbles with two sticks and a loop of string. When the face is finished he makes one as
 * big as himself; a dog runs up, jumps at it and ends up inside, and floats off over the square
 * until it bursts. And the pipes on the roof (at `roofZ`, `roofY` up) play like an organ.
 */
export function bubbleShow({ every = 15, roofZ = -0.25, roofY = 0.84 } = {}) {
  const g = group();
  // South of the white funnels that stand on the square (they are part of the building).
  const HERE = [-0.3, 0.84];
  const WAND = [-0.18, 0.3, 0.88];
  const film = () => mat('#e8fbff', { transparent: true, opacity: 0.3, depthWrite: false, emissive: '#9be8ff', emissiveIntensity: 0.35 });
  const man = ghost(fuse('bubble-man', () => [
    ...personParts('#e4483c', { head: SKIN[1], hat: '#2f2b3d' }),
    box(0.008, 0.11, 0.008, '#8a5a3c', 0.04, 0.15, 0.04, { r: [0.5, 0, -0.5], noCast: true }),
    box(0.008, 0.11, 0.008, '#8a5a3c', -0.04, 0.15, 0.04, { r: [0.5, 0, 0.5], noCast: true }),
    cyl(0.03, 0.026, 0.035, 8, '#3a6fd4', 0.07, 0.018, 0.02),
  ]));
  man.scale.setScalar(1.5);
  man.position.set(HERE[0], 0, HERE[1]);
  man.rotation.y = 0.9;
  g.add(man);
  const small = [0, 1, 2, 3].map(() => {
    const b = ghost(live(P(G.sph(1, 10, 7), film(), WAND[0], WAND[1], WAND[2], FLAT)));
    b.receiveShadow = false;
    g.add(b);
    return b;
  });
  const big = ghost(live(P(G.sph(1, 14, 10), film(), WAND[0], WAND[1], WAND[2], FLAT)));
  big.receiveShadow = false;
  big.visible = false;
  g.add(big);
  const dog = ghost(fuse('dog|spotty', () => dogParts('#fffaf0', '#2f2b3d')));
  dog.scale.setScalar(1.5);
  dog.rotation.order = 'YXZ';
  dog.visible = false;
  g.add(dog);
  const drops = burst('water', WATER_DROPS, 0.22);
  g.add(drops);
  const notes = [glow('#ff5a4f', '#e4483c', 0.6), glow('#ffd24d', '#ffab00', 0.6), glow('#4fd07a', '#2fb85a', 0.6), glow('#5a92f0', '#3a6fd4', 0.6)].map((tint, i) => {
    const n = ghost(live(P(G.sph(1, 8, 6), tint, [-0.5, -0.2, 0.2, 0.5][i], roofY, roofZ, FLAT)));
    n.receiveShadow = false;
    n.visible = false;
    g.add(n);
    return n;
  });
  const LEAP = [0.24, 0.88];
  const START = [-0.02, 0.17, 0.86];
  const END = [0.08, 0.74, 0.84];
  const dogIn = [[0.98, 0.9], LEAP];
  const dogOut = [[END[0], END[2]], [-0.1, 0.95], [-0.98, 0.95]];
  span(g, [[-0.98, 1, 0.94], [0.98, 1, 0.94]]);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const t = env.t + ph;
    small.forEach((b, i) => {
      const u = (((t * 0.16 + i / 4) % 1) + 1) % 1;
      b.visible = u < 0.9;
      b.position.set(WAND[0] + u * (0.2 + 0.3 * dice(i)), WAND[1] + u * (0.45 + 0.25 * dice(i + 5)) + Math.sin(t * 2 + i) * 0.015, WAND[2] - dice(i + 9) * 0.3 * u);
      b.scale.setScalar((0.025 + 0.045 * smooth(u * 4)) * (1 + Math.sin(t * 7 + i) * 0.06));
    });
    const c = cycle(s, 0.8, every);
    // The big one: blown, entered, afloat, gone.
    const POP = 6.6;
    big.visible = c >= 0 && c < POP;
    let bx = START[0];
    let by = START[1];
    let bz = START[2];
    if (c >= 1.9) {
      const k = smooth((c - 1.9) / 4);
      bx = lerp(START[0], END[0], k) + Math.sin(c * 1.1) * 0.03 * (1 - k);
      by = lerp(START[1], END[1], k) + Math.sin(c * 2.3) * 0.02;
      bz = lerp(START[2], END[2], k);
    }
    if (big.visible) {
      const r = 0.17 * smooth(c / 1.5);
      big.position.set(bx, by, bz);
      big.scale.set(r * (1 + Math.sin(c * 5) * 0.05), r * (1 - Math.sin(c * 5) * 0.05), r);
    }
    burstPose(drops, c < 0 ? -1 : (c - POP) / 0.5, bx, by, bz, { size: 0.2, height: 0.04 });
    dog.visible = c >= 0.2 && c < 9.9;
    if (dog.visible) {
      if (c < 1.5) {
        trot(dog, dogIn, ((c - 0.2) / 1.3) * pathLength(dogIn));
      } else if (c < 1.9) {
        const k = (c - 1.5) / 0.4;
        dog.position.set(lerp(LEAP[0], START[0], k), lerp(0, START[1] - 0.09, k) + Math.sin(k * Math.PI) * 0.1, lerp(LEAP[1], START[2], k));
        dog.rotation.set(0, Math.PI, 0.4 - k * 0.4);
      } else if (c < POP) {
        // Inside it, turning over slowly, legs going.
        dog.position.set(bx, by - 0.09, bz);
        dog.rotation.set(Math.sin(c * 1.7) * 0.5, Math.PI + (c - 1.9) * 0.9, Math.sin(c * 16) * 0.2);
      } else if (c < POP + 0.42) {
        const k = (c - POP) / 0.42;
        dog.position.set(END[0], (END[1] - 0.09) * (1 - k * k), END[2]);
        dog.rotation.set(0, Math.PI, 0);
      } else if (c < 8.4) {
        dog.position.set(END[0], 0, END[2]);
        dog.rotation.set(Math.sin(c * 38) * 0.3, Math.PI + Math.sin(c * 38) * 0.2, 0);
      } else {
        trot(dog, dogOut, ((c - 8.4) / 1.5) * pathLength(dogOut));
      }
    }
    // He takes a bow when it bursts.
    man.position.y = c >= POP && c < POP + 1.8 ? Math.abs(Math.sin((c - POP) * 9)) * 0.04 : 0;
    notes.forEach((n, i) => {
      n.visible = s >= 0;
      if (!n.visible) return;
      const u = (((s * 1.5 - i * 0.25) % 1) + 1) % 1;
      n.position.y = roofY + u * 0.42;
      n.scale.setScalar(Math.max(0.001, Math.sin(u * Math.PI) * 0.055));
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- somebody who comes running

/**
 * Somebody who comes running along `path` (in the prop's own coordinates) `start` seconds after
 * the face is finished, hops with rage where the path ends, shaking a rake, then gives up and
 * stands there, and walks back. He comes again every `every` seconds. For the gardener whose palm
 * the giraffe is eating; any other keeper will do with other colours.
 */
export function keeper({ path = [[0, 0], [0.3, 0]], start = 2, speed = 0.42, every = 13, stay = 6, body = '#3f8f5a', hat = '#f1e3c2', look = 0 } = {}) {
  const g = group();
  const total = pathLength(path);
  const man = ghost(fuse(`keeper|${body}|${hat}`, () => [
    ...personParts(body, { head: SKIN[0], hat }),
    box(0.008, 0.2, 0.008, '#8a5a3c', 0.04, 0.13, 0.01, { r: [0, 0, -0.25], noCast: true }),
    box(0.05, 0.012, 0.012, '#9aa0ad', 0.065, 0.225, 0.01, { r: [0, 0, -0.25], noCast: true }),
  ]));
  man.scale.setScalar(1.45);
  man.rotation.order = 'YXZ';
  man.position.set(path[0][0], 0, path[0][1]);
  man.visible = false;
  g.add(man);
  const end = path[path.length - 1];
  span(g, [[end[0], 0.2, end[1]]]);
  const there = total / speed;
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, start, every);
    const back = c - there - stay;
    man.visible = c >= 0 && back * speed < total;
    if (!man.visible) return;
    if (c < there) {
      runAlong(man, path, c * speed, 0.024, 0.22);
    } else if (back < 0) {
      const rage = 1 - smooth((c - there - stay * 0.55) / (stay * 0.3));
      man.position.set(end[0], rage * 0.055 * Math.abs(Math.sin(c * 11)), end[1]);
      man.rotation.set(0, look + Math.sin(c * (1 + rage * 6)) * (0.35 - rage * 0.1), rage * Math.sin(c * 14) * 0.12);
    } else {
      const here = runAlong(man, path, total - back * speed * 0.6, 0.012, 0.05);
      man.rotation.y = here.heading + Math.PI;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Vincennes: the dragon

/**
 * For the castle (stand it on the keep's own spot). The watch paces the south wall. When the face
 * is finished a dragon comes in over the walls, circles the keep breathing fire while the watch
 * runs up and down, lands on the roof and goes to sleep there, smoke at its nostrils. Every
 * `every` seconds it wakes and flies its round again.
 */
export function dragon({ every = 18, roof = 1.1, wall = 0.22 } = {}) {
  const g = group();
  const green = '#3fae5a';
  const deep = '#2f8f5b';
  const red = '#e4483c';
  const d = group();
  d.rotation.order = 'YXZ';
  d.add(fuse('dragon', () => [
    box(0.15, 0.06, 0.07, green, 0, 0, 0),
    box(0.13, 0.012, 0.05, '#ffe08a', 0, -0.034, 0, FLAT),
    box(0.04, 0.085, 0.042, green, 0.085, 0.045, 0, { r: [0, 0, -0.6] }),
    box(0.06, 0.042, 0.048, green, 0.132, 0.088, 0),
    box(0.036, 0.026, 0.036, green, 0.174, 0.08, 0),
    ...[-1, 1].flatMap((sz) => [
      P(G.cone(0.008, 0.03, 4), '#ffcb47', 0.116, 0.122, sz * 0.015, FLAT),
      P(G.sph(0.008, 5, 4), '#fffaf0', 0.15, 0.1, sz * 0.024, FLAT),
      box(0.018, 0.035, 0.018, green, 0.045, -0.045, sz * 0.026),
      box(0.018, 0.035, 0.018, green, -0.045, -0.045, sz * 0.026),
    ]),
    box(0.08, 0.036, 0.042, green, -0.105, 0.004, 0),
    box(0.07, 0.022, 0.026, green, -0.172, 0.012, 0, { r: [0, 0, -0.15] }),
    P(G.cone(0.015, 0.045, 4), red, -0.222, 0.022, 0, { r: [0, 0, RIGHT] }),
    ...[-0.05, -0.01, 0.03].map((x) => P(G.cone(0.011, 0.028, 4), red, x, 0.042, 0, FLAT)),
  ]));
  const wings = [-1, 1].map((side) => {
    const wing = live(group(0.012, 0.03, side * 0.034));
    wing.add(box(0.1, 0.005, 0.14, deep, -0.008, 0, side * 0.07));
    wing.add(box(0.014, 0.01, 0.15, green, 0.04, 0.003, side * 0.075, FLAT));
    d.add(wing);
    return wing;
  });
  const fire = live(P(G.cone(0.034, 0.17, 6), glow('#ffb43d', '#ff5a1f', 1.2), 0.285, 0.076, 0, { r: [0, 0, RIGHT], noCast: true }));
  fire.receiveShadow = false;
  d.add(fire);
  const smoke = [0, 1].map(() => {
    const p = live(P(G.sph(1, 7, 5), PUFF(), 0.2, 0.1, 0, FLAT));
    p.receiveShadow = false;
    d.add(p);
    return p;
  });
  d.scale.setScalar(1.7);
  d.visible = false;
  g.add(ghost(live(d)));
  // a watch on the south wall and one on the north, so that one is in sight from either side
  const watches = [0.62, -0.62].map((z) => {
    const watch = ghost(fuse('watch', () => [-0.09, 0, 0.09].flatMap((x, i) => personParts('#3a6fd4', { head: SKIN[i], hat: '#c9d2e3', x }))));
    watch.scale.setScalar(1.25);
    watch.position.set(0, wall, z);
    g.add(watch);
    return watch;
  });
  span(g, [[-1, 1.5, -1], [1, 1.5, 1]]);
  const A0 = 1.98; // so that it comes down on the roof facing south
  const W = 1.7;
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.5, every);
    const first = s - 0.5 < every;
    d.visible = c >= 0;
    const flying = c >= 0 && c < 9;
    if (d.visible) {
      const a = A0 + W * Math.min(c, 9);
      let r = 0.55;
      let y = 1.14 + Math.sin(c * 1.3) * 0.1;
      let rest = 0;
      if (c < 2) {
        const k = smooth(c / 2);
        r = lerp(first ? 1.3 : 0, 0.55, k);
        y = lerp(first ? 1.6 : roof, y, k);
        rest = first ? 0 : 1 - k;
      } else if (c >= 7.5) {
        const k = smooth((c - 7.5) / 1.5);
        r = lerp(0.55, 0, k);
        y = lerp(y, roof, k);
        rest = k;
      }
      const asleep = c >= 9;
      d.position.set(Math.sin(a) * r, y + (asleep ? Math.sin(env.t * 1.4) * 0.004 : 0), Math.cos(a) * r);
      d.rotation.set(flying ? 0.38 * (1 - rest) : 0, a, flying ? Math.sin(c * 2) * 0.1 : 0);
      const beat = asleep ? -1.25 : Math.sin(env.t * 13) * 0.75 + 0.15;
      wings.forEach((wing, i) => {
        wing.rotation.x = (i ? -1 : 1) * beat;
      });
      const burning = (c >= 3.2 && c < 4.2) || (c >= 5.6 && c < 6.6);
      fire.visible = burning;
      if (burning) fire.scale.set(1 + Math.sin(env.t * 31) * 0.25, 1 + Math.sin(env.t * 23) * 0.3, 1 + Math.sin(env.t * 27) * 0.25);
      smoke.forEach((p, i) => {
        const u = (((env.t * 0.45 + i * 0.5) % 1) + 1) % 1;
        p.visible = asleep;
        p.position.set(0.2 + u * 0.03, 0.1 + u * 0.14, (i ? 1 : -1) * 0.012);
        p.scale.setScalar(Math.max(0.001, Math.sin(u * Math.PI) * 0.026));
      });
    }
    // The watch: at a walk, and at a run while it is in the air.
    const x = flying ? Math.sin(c * 3.4) * 0.34 : Math.sin(env.t * 0.5 + ph) * 0.3;
    watches.forEach((watch, i) => {
      watch.position.x = i ? -x : x;
      watch.position.y = wall + (flying ? Math.abs(Math.sin(c * 13 + i)) * 0.03 : 0);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
