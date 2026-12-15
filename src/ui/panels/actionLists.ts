/**
 * The action lists, worked out once per game state and selection
 * (68-hike-lag-and-crashes.md, section 2). Each one checks every action
 * through the engine, so a render that changes nothing in the game (a pan's
 * end, a hover, a note) reuses the last answer. Game states are never
 * changed in place (an action makes a new one), so the same state object,
 * hiker and group means the same answer.
 */
import { groupActionStates, simpleActions } from './hikerInfo';

/** `fn` with a one-answer memory: the same arguments (by identity) as last time give the last answer. */
export function lastCall<A extends readonly unknown[], R>(
  fn: (...args: A) => R,
): (...args: A) => R {
  let last: { args: A; result: R } | null = null;
  return (...args: A) => {
    if (
      last &&
      last.args.length === args.length &&
      last.args.every((a, i) => Object.is(a, args[i]))
    ) {
      return last.result;
    }
    const result = fn(...args);
    last = { args, result };
    return result;
  };
}

/** The turn panel's action grid (TurnPanel's ActionGrid). */
export const actionGridFor = lastCall(groupActionStates);

/** Simple mode's buttons (SimpleTurn). */
export const simpleActionsFor = lastCall(simpleActions);
