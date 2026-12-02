/**
 * The run's biomes (43-phase-12f.md, section 4): a new hike picks one biome
 * per slot from `BALANCE.run.slots`, on the seed's own stream, and keeps the
 * list in the state. Everything that asks "which biome is section N" or
 * "is this the last section" reads it here.
 */
import { BALANCE } from '../config/balance';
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

/** One biome per slot, each weighted by `slotWeights` (missing: 1), from the run's seed. */
export function pickRunBiomes(seed: number): BiomeId[] {
  const rng = seedRng(hash(`${seed}|run:biomes`));
  return BALANCE.run.slots.map((slot) =>
    weightedPick(
      rng,
      slot.map((item) => ({ item, weight: BALANCE.run.slotWeights[item] ?? 1 })),
    ),
  );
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
