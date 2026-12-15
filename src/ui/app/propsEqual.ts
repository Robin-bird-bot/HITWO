/**
 * React.memo's comparison, one level deeper (68-hike-lag-and-crashes.md,
 * section 2): props are equal when each is the same value, or a plain
 * object or array whose entries are each the same value. So a parent can
 * pass a fresh `{ x, y }` or `['a', 'b']` with the same contents without
 * re-rendering the child. Functions and elements still compare by identity.
 */
export function propsEqual<P extends object>(a: Readonly<P>, b: Readonly<P>): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  return ka.every((k) => Object.prototype.hasOwnProperty.call(rb, k) && sameValue(ra[k], rb[k]));
}

function sameValue(x: unknown, y: unknown): boolean {
  if (Object.is(x, y)) return true;
  if (Array.isArray(x) && Array.isArray(y)) {
    return x.length === y.length && x.every((v, i) => Object.is(v, y[i]));
  }
  if (!isPlain(x) || !isPlain(y)) return false;
  const kx = Object.keys(x);
  if (kx.length !== Object.keys(y).length) return false;
  return kx.every((k) => Object.prototype.hasOwnProperty.call(y, k) && Object.is(x[k], y[k]));
}

function isPlain(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null) return false;
  const proto = Object.getPrototypeOf(v) as unknown;
  return proto === Object.prototype || proto === null;
}
