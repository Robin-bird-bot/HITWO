import { isHikeOver, type GameState } from '../../engine';

const PHASE = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;
/** Each biome's name. */
export const BIOME_NAMES = {
  meadow: 'Meadow',
  temperateRainforest: 'Temperate Rainforest',
  alpine: 'Alpine',
} as const;

/** "Day 3 · Afternoon · Meadow" (or "Hike over · Day 8 · Meadow"), for the Continue button. */
export function describeSave(game: GameState): string {
  const where = `Day ${game.day} · ${PHASE[game.phase]} · ${BIOME_NAMES[game.section.biome]}`;
  return isHikeOver(game)
    ? `Hike over · Day ${game.day} · ${BIOME_NAMES[game.section.biome]}`
    : where;
}

/** The short save line under the title's CONTINUE: "DAY 3 · MEADOW" (39-phase-12c.md, section 24). */
export function shortSave(game: GameState): string {
  const where = `DAY ${game.day} · ${BIOME_NAMES[game.section.biome].toUpperCase()}`;
  return isHikeOver(game) ? `HIKE OVER · ${where}` : where;
}
