/**
 * The run's biomes (43-phase-12f.md, section 4): a new hike picks one biome
 * per slot from `BALANCE.run.slots`, on the seed's own stream, and keeps the
 * list in the state. Everything that asks "which biome is section N" or
 * "is this the last section" reads it here.
 */
import { BALANCE } from '../config/balance';
import { DIFFICULTY, lengthFor, type DifficultyId, type HikeLength } from '../config/difficulty';
import { seedRng, weightedPick } from './rng';
import type { CustomRules } from './custom';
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

/**
 * A Custom hike's length, for anything that still asks (56, section 9.2):
 * full at 3 biomes, normal at 1 or 2.
 */
export const customLength = (rules: Pick<CustomRules, 'biomes'>): HikeLength =>
  rules.biomes.length >= 3 ? 'full' : 'normal';

/**
 * The slots a Custom hike's places pick a Random biome from (56, section
 * 2.1): as Standard at 2 or 3 biomes; with 1, the peaks' slot. So a hike of
 * Randoms still ends on a peak.
 */
export function customSlots(count: number): readonly (readonly BiomeId[])[] {
  if (count >= 3) return slotsFor('full');
  if (count === 2) return slotsFor('normal');
  const slots = BALANCE.run.slots;
  return [slots[slots.length - 1] ?? []];
}

/**
 * A Custom hike's biomes (56, section 2.1): picked biomes in their order (a
 * repeat and the Nightmare Lands allowed), and each Random rolled on the
 * seed's stream from its place's slot. Random never gives the Nightmare
 * Lands: it's in no slot.
 */
export function pickCustomBiomes(seed: number, rules: Pick<CustomRules, 'biomes'>): BiomeId[] {
  const rng = seedRng(hash(`${seed}|run:biomes`));
  const slots = customSlots(rules.biomes.length);
  return rules.biomes.map((b, i) => {
    if (b !== 'random') return b;
    const slot = slots[Math.min(i, slots.length - 1)] ?? [];
    if (!slot.length) return 'meadow';
    return weightedPick(
      rng,
      slot.map((item) => ({ item, weight: BALANCE.run.slotWeights[item] ?? 1 })),
    );
  });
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
  state: Pick<GameState, 'difficulty' | 'sectionRows' | 'custom'>,
): { rows: number; difficulty?: DifficultyId; custom?: CustomRules } => ({
  rows: state.sectionRows,
  ...(state.difficulty ? { difficulty: state.difficulty } : {}),
  // A Custom hike's dials: its challenge share, opportunities and Merchant (56, section 9.1).
  ...(state.custom ? { custom: state.custom } : {}),
});
