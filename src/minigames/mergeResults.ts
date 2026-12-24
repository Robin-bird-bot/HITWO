/**
 * One result from several (88-minigames-online.md, section 1): online, each
 * player plays their own hikers on their own device, and the game's result is
 * all of theirs together, in the order they played.
 */
import type { MinigameResult } from './types';

const joined = <T>(all: readonly (Readonly<Record<string, T>> | undefined)[]) => {
  const out = Object.assign({}, ...all) as Record<string, T>;
  return Object.keys(out).length ? out : undefined;
};

export function mergeResults(results: readonly MinigameResult[]): MinigameResult {
  const order = results.flatMap((r) => r.order ?? [...r.safe, ...r.hit.map((h) => h.hikerId)]);
  const hits = joined(results.map((r) => r.hits));
  const pays = joined(results.map((r) => r.pays));
  const wins = joined(results.map((r) => r.wins));
  const found = joined(results.map((r) => r.found));
  const fell = results.flatMap((r) => r.fell ?? []);
  const passing = results.flatMap((r) => (r.passing ? [r.passing] : []));
  const wording = results.find((r) => r.wording)?.wording;
  // The first one through (Find the Path) is the first player's.
  const energy = results.find((r) => r.energy)?.energy;
  return {
    safe: results.flatMap((r) => r.safe),
    hit: results.flatMap((r) => r.hit),
    order,
    ...(wording ? { wording } : {}),
    ...(energy ? { energy } : {}),
    ...(hits ? { hits } : {}),
    ...(pays ? { pays } : {}),
    ...(wins ? { wins } : {}),
    ...(found ? { found } : {}),
    ...(fell.length ? { fell } : {}),
    ...(results.length && results.every((r) => r.clean) ? { clean: true as const } : {}),
    ...(passing.length
      ? {
          passing: {
            moveOn: passing.flatMap((p) => p.moveOn),
            goBack: passing.flatMap((p) => p.goBack),
            // It's still in the way only when nobody got past.
            stays: passing.every((p) => p.stays),
          },
        }
      : {}),
  };
}
