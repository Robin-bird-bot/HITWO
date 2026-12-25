/** For tests: a co-op game played to its end by its bots. */
import { seedRng } from '../../engine/rng';
import type { CoopBot, CoopMemory, CoopRules } from './frame';

/** Plays until it's over, or `most` seconds. `bots[place]` is null for a player who does nothing. */
export function playOut<S, A>(
  start: S,
  rules: CoopRules<S, A>,
  bots: readonly (CoopBot<S, A> | null)[],
  { most = 600, seed = 1, each }: { most?: number; seed?: number; each?(s: S): S } = {},
): S {
  let s = start;
  const mems: CoopMemory[] = bots.map(() => ({}));
  const rngs = bots.map((_, i) => seedRng(seed * 101 + i));
  for (let t = 0; t < most && !rules.over(s); t += rules.sec) {
    bots.forEach((bot, place) => {
      const a = bot?.(s, place, mems[place]!, rngs[place]!, t);
      if (a !== null && a !== undefined) s = rules.act(s, a, place);
    });
    s = rules.step(s, rules.sec);
    if (each) s = each(s);
  }
  return s;
}
