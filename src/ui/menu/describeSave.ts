import { isHikeOver, type GameState } from '../../engine';
import { biome } from '../../content/biomes';

const PHASE = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;

/** "Day 3 · Afternoon · Meadow" (or "Hike over · Day 8 · Meadow"), for the Continue button. */
export function describeSave(game: GameState): string {
  const where = `Day ${game.day} · ${PHASE[game.phase]} · ${biome(game.section.biome).name}`;
  return isHikeOver(game)
    ? `Hike over · Day ${game.day} · ${biome(game.section.biome).name}`
    : where;
}

/** The short save line under the title's CONTINUE: "DAY 3 · MEADOW" (39-phase-12c.md, section 24). */
export function shortSave(game: GameState): string {
  const where = `DAY ${game.day} · ${biome(game.section.biome).caps}`;
  return isHikeOver(game) ? `HIKE OVER · ${where}` : where;
}
