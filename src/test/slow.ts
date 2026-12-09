/**
 * The slowest tests check a few samples by default and every sample when
 * `SLOW_TESTS=1` is set (`SLOW_TESTS=1 npm test`): run that before changing
 * what they cover.
 */
export const SLOW_TESTS = import.meta.env.SLOW_TESTS === '1';

/** Every item when SLOW_TESTS is on; otherwise `count` of them, spread evenly, first and last kept. */
export function samples<T>(all: readonly T[], count: number): T[] {
  if (SLOW_TESTS || all.length <= count) return [...all];
  if (count <= 1) return all.slice(0, Math.max(0, count));
  return Array.from(
    { length: count },
    (_, i) => all[Math.round((i * (all.length - 1)) / (count - 1))]!,
  );
}
