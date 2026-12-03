/**
 * The big screens: the night camp recap, the hiker picker, Skill Trails and
 * a level-up's trait pick (36-phase-12b.md, section 13). Nothing full-screen
 * opens over the Ranger Station: one that's due when the party checks in
 * plays first, on the map, and one that comes up inside the station waits
 * until the map is back.
 */
import { partyOf, treesOf, type GameState } from '../../engine';
import { lastRecap } from '../trails/partyProgress';

/** What fills the screen: the map, the ranger station, or the hike's end. */
export type ScreenView = 'map' | 'station' | 'over';

/** Can a big screen open now? Only on the map, with no change of screen or loading under way. */
export function canOpenBigScreen(s: {
  view: ScreenView;
  /** A spotlight is running. */
  moving: boolean;
  /** A loading screen is up. */
  loading: boolean;
}): boolean {
  return s.view === 'map' && !s.moving && !s.loading;
}

export type DueScreen = 'traitPick' | 'recap' | 'picker' | null;

/**
 * The party reached a level the recap hasn't shown yet, or a level still
 * waits for its roll (44-phase-12g.md, section 14: the recap plays the reel).
 */
const unseenLevel = (state: GameState): boolean =>
  partyOf(state).level > lastRecap(state).level || !!partyOf(state).rolls?.length;

/**
 * When the party checks in: a trait pick waiting, a level-up not shown yet
 * (the recap), or points to spend (the picker: at a station they can be
 * spent) plays on the map first.
 */
export function dueBeforeCheckIn(state: GameState): DueScreen {
  if (state.traitPick) return 'traitPick';
  if (unseenLevel(state)) return 'recap';
  const canLearn = state.hikers.some((h) => h.status !== 'abandoned' && !!treesOf(h));
  if (partyOf(state).points > 0 && canLearn) return 'picker';
  return null;
}

/** After leaving the station: a trait pick or a level-up that came up in there. */
export function dueAfterStation(state: GameState): DueScreen {
  if (state.traitPick) return 'traitPick';
  if (unseenLevel(state)) return 'recap';
  return null;
}
