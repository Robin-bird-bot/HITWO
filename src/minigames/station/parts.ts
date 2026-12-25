/** A station several hikers are in, taken apart into theirs and everyone's (88-minigames-online.md, section 3). */

/** An object with only these keys. */
export function only<T extends object, K extends keyof T>(
  from: T,
  ...keys: readonly K[]
): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of keys) out[k] = from[k];
  return out;
}

/** An object without these keys. */
export function without<T extends object, K extends keyof T>(
  from: T,
  ...keys: readonly K[]
): Omit<T, K> {
  const out = { ...from };
  for (const k of keys) delete out[k];
  return out;
}
