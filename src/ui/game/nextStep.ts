/**
 * When everyone has acted (36-phase-12b.md, section 7): a big button at the
 * lower middle of the map moves on to the next part of the day, and a device
 * setting can do it by itself. Pure, so it can be tested.
 */
import { hikersWhoHaventActed, isHikeOver, type GameState } from '../../engine';
import { awaitingOrder, isLastTurn } from '../../engine/coop';
import { deviceSetting, useDeviceSetting } from '../app/deviceSetting';
import type { IconName } from '../icons/paths';

export interface NextStep {
  /** What comes next: ON TO THE AFTERNOON, MAKE CAMP FOR THE NIGHT, START DAY 4. */
  label: string;
  icon: IconName;
}

/** The next part of the day, once every hiker who can act has acted; else none. */
export function nextStep(state: GameState): NextStep | null {
  if (isHikeOver(state) || state.station) return null;
  if (!state.hikers.some((h) => h.status === 'active')) return null;
  // Pass and play: only once the last turn is done (and Chosen's order is set).
  if (state.coop && (awaitingOrder(state) || !isLastTurn(state))) return null;
  if (hikersWhoHaventActed(state).length) return null;
  if (state.phase === 'morning') return { label: 'ON TO THE AFTERNOON', icon: 'sun' };
  if (state.phase === 'afternoon') return { label: 'MAKE CAMP FOR THE NIGHT', icon: 'moon' };
  return { label: `START DAY ${state.day + 1}`, icon: 'sunrise' };
}

/**
 * Moves on by itself: the setting is on, everyone has acted, and nothing is
 * open over the map (opening anything stops it).
 */
export const movesOnNow = (s: { on: boolean; next: NextStep | null; covered: boolean }): boolean =>
  s.on && !!s.next && !s.covered;

/** "Move on when everyone has acted" (off by default), remembered on this device. */
export const MOVE_ON_SETTING = deviceSetting<'on' | 'off'>(
  'hike-in-the-woods/move-on',
  ['on', 'off'],
  'off',
);
export const useMoveOn = (): boolean => useDeviceSetting(MOVE_ON_SETTING) === 'on';
