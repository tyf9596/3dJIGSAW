// The prop catalogue: code-built props and terrain, plus the generated landmark models.
import * as nature from './nature.js';
import * as built from './built.js';
import * as characters from './characters.js';
import * as paris from './paris.js';
import * as parisCube from './parisCube.js';
import * as parisMore from './parisMore.js';
import * as parisCulture from './parisCulture.js';
import * as finales from './finales.js';
import * as parisCity from './parisCity.js';
import * as finalesCentre from './finalesCentre.js';
import * as finalesOuter from './finalesOuter.js';
import { isModel, buildModel } from './models.js';
import { crafted } from '../kit.js';

// The finer models and the second city are loaded one file at a time, so that a file that fails
// (a slip in one prop) costs the game that file's props and nothing else. The paths are written
// out in full: tools/pack.py finds a module by its literal path.
const part = (loading, file) => loading.catch((error) => {
  console.warn(`[props] ${file} did not load: ${error.message}`);
  return {};
});
const PARTS = await Promise.all([
  part(import('./fine/parisMonuments.js'), 'fine/parisMonuments.js'),
  part(import('./fine/parisBuildings.js'), 'fine/parisBuildings.js'),
  part(import('./fine/parisModern.js'), 'fine/parisModern.js'),
  part(import('./fine/parisParks.js'), 'fine/parisParks.js'),
  part(import('./fine/parisFair.js'), 'fine/parisFair.js'),
  part(import('./fine/street.js'), 'fine/street.js'),
  part(import('./fine/garden.js'), 'fine/garden.js'),
  part(import('./fine/tableFood.js'), 'fine/tableFood.js'),
  part(import('./fine/tableArts.js'), 'fine/tableArts.js'),
  part(import('./fine/parkLife.js'), 'fine/parkLife.js'),
  part(import('./fine/sport.js'), 'fine/sport.js'),
  part(import('./fine/heart.js'), 'fine/heart.js'),
  part(import('./fine/east.js'), 'fine/east.js'),
  part(import('./fine/west.js'), 'fine/west.js'),
  part(import('./fine/south.js'), 'fine/south.js'),
  part(import('./fine/north.js'), 'fine/north.js'),
  part(import('./fine/places.js'), 'fine/places.js'),
  part(import('./fine/versailles.js'), 'fine/versailles.js'),
  part(import('./fine/versailles2.js'), 'fine/versailles2.js'),
  part(import('./fine/versailles3.js'), 'fine/versailles3.js'),
  part(import('./story/story.js'), 'story/story.js'),
  part(import('./newyork/common.js'), 'newyork/common.js'),
  part(import('./newyork/manhattan.js'), 'newyork/manhattan.js'),
  part(import('./newyork/manhattan2.js'), 'newyork/manhattan2.js'),
  part(import('./japan/common.js'), 'japan/common.js'),
  part(import('./japan/tokyo.js'), 'japan/tokyo.js'),
  part(import('./japan/tokyo2.js'), 'japan/tokyo2.js'),
  part(import('./japan/kyoto.js'), 'japan/kyoto.js'),
  part(import('./japan/kyoto2.js'), 'japan/kyoto2.js'),
  part(import('./london/common.js'), 'london/common.js'),
  part(import('./london/squares.js'), 'london/squares.js'),
  part(import('./london/westminster.js'), 'london/westminster.js'),
  part(import('./london/westminster2.js'), 'london/westminster2.js'),
  part(import('./london/city.js'), 'london/city.js'),
  part(import('./london/city2.js'), 'london/city2.js'),
  part(import('./london/kensington.js'), 'london/kensington.js'),
  part(import('./london/kensington2.js'), 'london/kensington2.js'),
  part(import('./london/westend.js'), 'london/westend.js'),
  part(import('./london/westend2.js'), 'london/westend2.js'),
  part(import('./london/north.js'), 'london/north.js'),
  part(import('./london/north2.js'), 'london/north2.js'),
  part(import('./london/south.js'), 'london/south.js'),
  part(import('./london/south2.js'), 'london/south2.js'),
  part(import('./london/greenwich.js'), 'london/greenwich.js'),
  part(import('./london/greenwich2.js'), 'london/greenwich2.js'),
]);

const BASE = {
  ...nature, ...built, ...characters, ...paris, ...parisCube, ...parisMore, ...parisCulture, ...finales, ...parisCity,
  ...finalesCentre,
  ...finalesOuter,
};
// The finer models (docs/modelling.md). A kind built there takes the place of the older builder
// of the same name; ?craft=0 gives the older ones back where there is one, to compare.
// Later files win where two define the same kind; they are told not to (docs/london.md).
const FINE = Object.assign({}, ...PARTS);
const builder = (kind) => {
  const fine = typeof FINE[kind] === 'function' ? FINE[kind] : null;
  const base = typeof BASE[kind] === 'function' ? BASE[kind] : null;
  return crafted() ? fine || base : base || fine;
};

/**
 * Where a kind stands: 'abs' builds in absolute tile heights (terrain), 'water' floats on the
 * water surface, 'span' stays at land level even on a water tile, anything else stands on land.
 */
const LEVEL = {
  banks: 'abs', land: 'abs', patch: 'abs', strip: 'abs', disc: 'abs',
  boat: 'water', duck: 'water', lilyPad: 'water', rowboat: 'water',
  bridge: 'span',
};

export function levelOf(kind) {
  // A finer prop says where it stands on itself: `barge.level = 'water'` after the function.
  const make = builder(kind);
  return LEVEL[kind] || (make && make.level) || 'land';
}

export function hasProp(kind) {
  return isModel(kind) || !!builder(kind);
}

/**
 * Builds one prop, or returns null for an unknown kind (the caller skips it). `rect` is the
 * tile's footprint in the prop's own coordinates; terrain uses it to cut itself to the tile.
 */
export function buildProp(kind, args, rect) {
  let g = null;
  const make = isModel(kind) ? null : builder(kind);
  if (isModel(kind)) g = buildModel(kind);
  else if (make) g = make(args || {}, rect);
  if (!g) return null;
  g.name = kind;
  return g;
}
