/**
 * What cashing out a hike pays (95-injuries-and-cash-out.md, section 3.2):
 * what its end would pay the pass if it ended now as an abandoned one. The
 * same sum `recordEnd` does, so the button's number is the one that's paid.
 */
import { isHikeOver, validateAction, type GameState } from '../engine';
import { capsEarned, earnInputOf, type CapsAmount } from './goldenCaps';
import type { TrailPass } from './passes';
import { pastHikeOf } from './pastHikes';

/** Null when this hike can't be cashed out (it's over, or it reached the summit). */
export function cashOutCaps(pass: TrailPass, state: GameState): CapsAmount | null {
  if (isHikeOver(state) || validateAction(state, { type: 'cashOut' })) return null;
  const ended: GameState = { ...state, cashedOut: true };
  const hike = pastHikeOf(ended, '', pass.record.bestBlackDiamond);
  const { gold, prism } = capsEarned(earnInputOf(ended, hike));
  return { gold, prism };
}
