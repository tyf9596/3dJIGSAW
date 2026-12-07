// A tiny stand-in for the parts of Vitest the tests use, so they can run in a browser page.
const results = [];
const stack = [];

export function describe(name, fn) {
  stack.push(name);
  try {
    fn();
  } finally {
    stack.pop();
  }
}

export function it(name, fn) {
  const title = [...stack, name].join(' › ');
  try {
    fn();
    results.push({ title, ok: true });
  } catch (error) {
    results.push({ title, ok: false, message: error && error.message ? error.message : String(error) });
  }
}

export const test = it;

function same(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => same(a[k], b[k]));
}

const show = (v) => {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
};

export function expect(actual) {
  const build = (negate) => {
    const check = (pass, text) => {
      if (pass === negate) throw new Error(`expected ${show(actual)} ${negate ? 'not ' : ''}${text}`);
    };
    return {
      toBe: (v) => check(Object.is(actual, v), `to be ${show(v)}`),
      toEqual: (v) => check(same(actual, v), `to equal ${show(v)}`),
      toBeNull: () => check(actual === null, 'to be null'),
      toBeTruthy: () => check(!!actual, 'to be truthy'),
      toBeFalsy: () => check(!actual, 'to be falsy'),
      toHaveLength: (n) => check(actual != null && actual.length === n, `to have length ${n}`),
      toContain: (v) => check(actual != null && actual.includes(v), `to contain ${show(v)}`),
      toContainEqual: (v) => check(Array.isArray(actual) && actual.some((item) => same(item, v)), `to contain an item equal to ${show(v)}`),
      toBeGreaterThan: (n) => check(actual > n, `to be greater than ${n}`),
      toBeLessThan: (n) => check(actual < n, `to be less than ${n}`),
    };
  };
  const api = build(false);
  api.not = build(true);
  return api;
}

export function report() {
  return results.slice();
}
