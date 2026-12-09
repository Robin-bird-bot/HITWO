/**
 * Custom's minigame helpers (56-custom-black-diamond-and-shop.md, sections
 * 2.6 and 9.7), on top of a challenge's prepared settings. Pure.
 *
 * - **Extra Heart:** every hiker gets one more heart, life or strike: the
 *   same lever as Prepare's +1 heart (`prep.lives`, one entry per hiker), in
 *   the games that have one.
 * - **Slower Minigames:** the games that take Prepare's "slower" share run
 *   at [0.8] of their speed (`BALANCE.custom.effects.slowerClock`), as
 *   Prepare's slowing levels do, added to any Prepare gave.
 *
 * TODO(wyatt): games without either lever aren't changed yet (the puzzle,
 * memory, search and luck games have no clock or lives to slow or add to;
 * a few action games read their own clocks). See the branch report.
 */
import { BALANCE } from '../config/balance';
import type { CustomRules } from '../engine/custom';
import type { MinigameSettings } from './types';

export interface MinigameMods {
  extraHeart?: boolean;
  /** The game's speed, below 1 (Slower Minigames: [0.8]). */
  speed?: number;
}

/** The games whose `prep.slower` is a share of speed (`slowerShare`, [0.1] a level). */
export const SLOWER_SHARE_GAMES: ReadonlySet<string> = new Set([
  'campCleanup',
  'birdsong',
  'dodge',
  'fallingRocks',
  'flyBlock',
  'crossing',
  'rafting',
  'train',
  'trailBlazes',
  'rememberPath',
  'trails',
  'whackoon',
]);

/** The games that read Prepare's +1 heart (`prep.lives`). */
export const EXTRA_HEART_GAMES: ReadonlySet<string> = new Set([
  'dodge',
  'fallingRocks',
  'train',
  'rafting',
  'crossing',
  'incomingBike',
]);

/** Prepare's slowing levels that make this speed ([0.1] a level: 0.8 is 2). */
export function slowerLevels(speed: number): number {
  const step = BALANCE.minigames.prepare.levelStep;
  return step > 0 ? Math.max(0, Math.round((1 - speed) / step)) : 0;
}

/** A hike's minigame helpers, from its Custom rules (none on a Standard hike). */
export function minigameModsOf(
  custom: Pick<CustomRules, 'helpers'> | undefined,
): MinigameMods | undefined {
  if (!custom) return undefined;
  const extraHeart = custom.helpers.includes('extraHeart');
  const slower = custom.helpers.includes('slowerMinigames');
  if (!extraHeart && !slower) return undefined;
  return {
    ...(extraHeart ? { extraHeart: true } : {}),
    ...(slower ? { speed: BALANCE.custom.effects.slowerClock } : {}),
  };
}

/** The settings with the hike's helpers on top (unchanged without any). */
export function withCustomMods(
  game: string,
  settings: MinigameSettings,
  hikerIds: readonly string[],
  mods: MinigameMods | undefined,
): MinigameSettings {
  if (!mods) return settings;
  const out: MinigameSettings = { ...settings };
  if (mods.extraHeart && EXTRA_HEART_GAMES.has(game)) {
    const had = Array.isArray(settings['prep.lives']) ? settings['prep.lives'] : [];
    // [1] more heart each: each hiker once a heart, as Prepare's +1 heart is.
    const more = Math.max(0, Math.round(BALANCE.custom.effects.extraHeart));
    out['prep.lives'] = [...had, ...Array.from({ length: more }, () => hikerIds).flat()];
  }
  if (mods.speed !== undefined && mods.speed < 1 && SLOWER_SHARE_GAMES.has(game)) {
    const had = typeof settings['prep.slower'] === 'number' ? settings['prep.slower'] : 0;
    out['prep.slower'] = had + slowerLevels(mods.speed);
  }
  return out;
}
