/**
 * The run's biomes (43-phase-12f.md, section 4): a new hike picks one biome
 * per slot from `BALANCE.run.slots`, on the seed's own stream, and keeps the
 * list in the state. Everything that asks "which biome is section N" or
 * "is this the last section" reads it here.
 */
import { BALANCE } from '../config/balance';
import { DIFFICULTY, lengthFor, type DifficultyId, type HikeLength } from '../config/difficulty';
import { seedRng, weightedPick } from './rng';
import type { BiomeId, GameState } from './types';

/** A save from before Phase 12f: the Meadow, the Boreal Forest and the Alpine. */
export const CLASSIC_RUN: readonly BiomeId[] = ['meadow', 'borealForest', 'alpine'];

/** A small, steady hash of a string (FNV-1a), to seed a stream of its own. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * The run's biomes, from the seed's own stream (54-difficulty-storm-and-food.md,
 * section 3.1). Each pick is weighted by `slotWeights` (missing: 1).
 * - **Full length** (Hard, Black Diamond, a hike made without a level): one
 *   biome per slot.
 * - **Normal length** (Easy or Medium): Biome 1 from slots 1 and 2 together,
 *   and Biome 2 from the last slot, so the hike still ends on a peak.
 * - **A fixed trail** (Black Diamond): the level's own biomes.
 */
export function pickRunBiomes(
  seed: number,
  difficulty?: DifficultyId,
  length?: HikeLength,
): BiomeId[] {
  // A fixed trail (Black Diamond's Nightmare Lands; 56, section 11.1).
  const fixed = difficulty ? DIFFICULTY[difficulty].trail : undefined;
  if (fixed) return [...fixed.biomes];
  const rng = seedRng(hash(`${seed}|run:biomes`));
  const weighed = (slot: readonly BiomeId[]) =>
    weightedPick(
      rng,
      slot.map((item) => ({ item, weight: BALANCE.run.slotWeights[item] ?? 1 })),
    );
  const full = (difficulty ? lengthFor(difficulty, length) : (length ?? 'full')) === 'full';
  return slotsFor(full ? 'full' : 'normal').map(weighed);
}

/**
 * The biomes each section can be, by length: full is `BALANCE.run.slots`;
 * normal is slots 1 and 2 together, then the last slot (54, section 3.1).
 */
export function slotsFor(length: HikeLength): readonly (readonly BiomeId[])[] {
  const slots = BALANCE.run.slots;
  if (length === 'full' || slots.length < 3) return slots;
  return [slots.slice(0, -1).flat(), slots[slots.length - 1] ?? []];
}

/** This run's biomes, in order (an old save without them: the classic run). */
export const runBiomes = (state: Pick<GameState, 'runBiomes'>): readonly BiomeId[] =>
  state.runBiomes?.length ? state.runBiomes : CLASSIC_RUN;

/** Section `index`'s biome (past the end: the last one). */
export function biomeOfSection(state: Pick<GameState, 'runBiomes'>, index: number): BiomeId {
  const list = runBiomes(state);
  return list[Math.max(0, Math.min(list.length - 1, index))] ?? 'meadow';
}

/** The last section's index: its checkpoint is the summit. */
export const lastSectionIndex = (state: Pick<GameState, 'runBiomes'>): number =>
  runBiomes(state).length - 1;

/**
 * What this hike's next section is made with (54-difficulty-storm-and-food.md,
 * section 2): its level and the middle rows it saved when it was made.
 */
export const sectionShape = (
  state: Pick<GameState, 'difficulty' | 'sectionRows'>,
): { rows: number; difficulty?: DifficultyId } => ({
  rows: state.sectionRows,
  ...(state.difficulty ? { difficulty: state.difficulty } : {}),
});
