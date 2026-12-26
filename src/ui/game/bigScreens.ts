/**
 * The big screens: the night camp recap, the hiker picker, Skill Trails and
 * a level-up's trait pick (36-phase-12b.md, section 13). Nothing full-screen
 * opens over the Ranger Station: one that's due when the party checks in
 * plays first, on the map, and one that comes up inside the station waits
 * until the map is back.
 */
import { owedRoll, partyOf, pointsFor, rollersFor, treesOf, type GameState } from '../../engine';
import { playerOf } from '../../engine/coop';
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

/**
 * The new day's weather screen (53-dec-7, section 1.4): like the other big
 * screens it waits for the map (never over the station, during a spotlight
 * or under the next biome's loading screen), and for a recap or level-up
 * that's up first. After Rest & Go: the station, the spotlight, the loading
 * screen, then the weather.
 */
export function weatherCanShow(s: {
  /** A weather change waits to be shown. */
  pending: boolean;
  /** A big screen may open (`canOpenBigScreen`). */
  bigOk: boolean;
  /** The night camp recap, the picker or Skill Trails is up. */
  camp: boolean;
}): boolean {
  return s.pending && s.bigOk && !s.camp;
}

export type DueScreen = 'traitPick' | 'recap' | 'picker' | null;

/**
 * The party reached a level the recap hasn't shown yet, or a level still
 * waits for its roll (44-phase-12g.md, section 14: the recap plays the reel).
 */
const unseenLevel = (state: GameState): boolean =>
  partyOf(state).level > lastRecap(state).level ||
  // Or the free trinket still needs a carrier (53, section 1.5).
  rollersFor(state).some((p) => owedRoll(state, p));

/**
 * When the party checks in: a trait pick waiting, a level-up not shown yet
 * (the recap), or points to spend (the picker: at a station they can be
 * spent) plays on the map first.
 */
export function dueBeforeCheckIn(state: GameState): DueScreen {
  if (state.traitPick) return 'traitPick';
  if (unseenLevel(state)) return 'recap';
  // In co-op, anyone with points whose reel spins here (97, section 7).
  const here = rollersFor(state);
  const canLearn = state.hikers.some(
    (h) =>
      h.status !== 'abandoned' &&
      !!treesOf(h) &&
      (!state.coop || here.includes(playerOf(state, h.id))) &&
      pointsFor(state, h.id) > 0,
  );
  if (canLearn) return 'picker';
  return null;
}

/** After leaving the station: a trait pick or a level-up that came up in there. */
export function dueAfterStation(state: GameState): DueScreen {
  if (state.traitPick) return 'traitPick';
  if (unseenLevel(state)) return 'recap';
  return null;
}

/**
 * The spotlight that changes the screen (35-ui-overhaul.md, section 10):
 * Rest & Go's (the next biome), checking in at a station, or any other
 * (back to the map, or the hike's end). None while one is running or a
 * check-in waits for what it found. A change asked for while one runs is
 * made once it's done (the screen asks again then), so a hike that ends
 * during a spotlight still gets its end screen.
 */
export type ScreenChange = 'section' | 'station' | 'screen';

export function screenChange(s: {
  /** What the game says should fill the screen. */
  target: ScreenView;
  /** What fills it now. */
  view: ScreenView;
  /** The game is on a biome the screen hasn't shown yet (Rest & Go). */
  newSection: boolean;
  /** A spotlight is running. */
  changing: boolean;
  /** A check-in waits for a level-up or picks to close. */
  holdCheckIn: boolean;
}): ScreenChange | null {
  if (s.changing || (s.target === s.view && !s.newSection)) return null;
  if (s.target === 'station' && s.holdCheckIn) return null;
  if (s.newSection) return 'section';
  return s.target === 'station' ? 'station' : 'screen';
}
