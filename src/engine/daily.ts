/**
 * A Daily Challenge's own rules in the hike (74-stamps-daily-and-pass-and-play.md,
 * section 4.5). Each is read where it acts, by its id, never by the theme
 * (CLAUDE.md, rule 4): No Shelters in crafting (its items are off through
 * Custom's switches), Stuck at Level 1 in party XP, One Game in the trail's
 * cards, Cap Toll at each checkpoint and Stormy in the weather. The numbers
 * are in `BALANCE.daily`.
 */
import { BALANCE } from '../config/balance';
import type { DailyRuleId, GameState, TileId } from './types';

/** Is this daily rule on for the hike (never on a hike that isn't a daily)? */
export const dailyRule = (state: Pick<GameState, 'daily'>, id: DailyRuleId): boolean =>
  !!state.daily?.rules.includes(id);

/** One Game's game (74, section 4.4): the game every challenge tile holds. */
export const oneGame = (state: Pick<GameState, 'daily'>): string | undefined =>
  state.daily?.oneGame;

/** Cap Toll: caps to hold to check in at a biome's checkpoint, [20] × its number. */
export const capToll = (biomeNumber: number): number => BALANCE.daily.capToll * biomeNumber;

/**
 * Cap Toll at this tile (74, section 4.5; Wyatt: hold, not pay): the caps
 * still needed to step onto this section's checkpoint, or 0.
 */
export function tollShort(
  state: Pick<GameState, 'daily' | 'section' | 'sectionIndex' | 'caps'>,
  tileId: TileId,
): { toll: number; short: number } | undefined {
  if (!dailyRule(state, 'capToll') || tileId !== state.section.checkpointId) return undefined;
  const toll = capToll(state.sectionIndex + 1);
  const short = toll - state.caps;
  return short > 0 ? { toll, short } : undefined;
}

/** The checkpoint's line while short of the toll (74-game-text.md, "In the hike"). */
export const tollLine = (toll: number, caps: number): string =>
  `The toll is ${toll} caps. You have ${caps}.`;

/** The move button's words while short of the toll. */
export const tollButton = (short: number): string => `NEED ${short} MORE CAPS`;

/** No Shelters' refusal (74-game-text.md, "In the hike"). */
export const NO_SHELTERS = 'Not today: No Shelters.';
