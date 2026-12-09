/**
 * Abundance: one bar for the whole biome, 0 to BALANCE.abundance.max (Nov 14
 * update; it was a meter per node). Scavenging any node lowers it, and its
 * level sets one thing: the chance a resource card comes up Empty.
 */
import { BALANCE } from '../config/balance';
import { customTwist } from './custom';
import { pushEvent } from './log';
import type { BiomeId, GameState } from './types';

const A = BALANCE.abundance;

/**
 * The bar at the start of each biome: a biome with an effect may start it
 * elsewhere (the Nightmare Lands full; 56-custom-black-diamond-and-shop.md,
 * section 10.2).
 */
export function freshAbundance(biome?: BiomeId): number {
  const start = biome ? BALANCE.biomes.effects[biome]?.abundanceStart : undefined;
  return clampAbundance(start ?? A.start);
}

/**
 * What a scavenge's drain is multiplied by in this biome, before
 * Eco-conscious, Delicate and the rest (56, section 10.2): ×2 in the
 * Nightmare Lands, 1 elsewhere.
 */
export const abundanceDrainOf = (biome: BiomeId): number =>
  BALANCE.biomes.effects[biome]?.abundanceDrain ?? 1;

/**
 * A scavenge's drain multiplier on this hike: the biome's, or Custom's
 * Burned Woods (×[2]; Scorched ×[3]) in every biome, whichever is more
 * (56, section 9.7).
 */
export function scavengeDrainOf(state: Pick<GameState, 'section' | 'custom'>): number {
  const step = customTwist(state, 'burnedWoods');
  const twist = step ? (BALANCE.custom.effects.burnedDrain[step - 1] ?? 1) : 1;
  return Math.max(abundanceDrainOf(state.section.biome), twist);
}

/** Keeps a level between 0 and the maximum. */
export function clampAbundance(level: number): number {
  return Math.max(0, Math.min(A.max, level));
}

/** Changes the bar, keeping it between 0 and the maximum. */
export function changeAbundance(state: GameState, delta: number): void {
  state.abundance = clampAbundance(state.abundance + delta);
}

/**
 * The chance each resource card dealt comes up Empty at this level: the
 * full-bar chance at the maximum, rising evenly to the empty-bar chance at 0.
 * The scavenger's Luck scales it (Wyatt, Nov 14): a tenth less per point of
 * Luck, a tenth more per point below 0.
 */
export function emptyChance(level: number, luck = 0): number {
  const { atFull, atZero, perLuck } = A.emptyChance;
  const share = clampAbundance(level) / A.max;
  const base = atZero + (atFull - atZero) * share;
  // Luck: a tenth less for each point above 0, a tenth more for each below.
  return Math.max(0, Math.min(1, base * (1 - perLuck * luck)));
}

/** At camp: the bar recovers a little. */
export function recoverOvernight(state: GameState): void {
  const from = state.abundance;
  changeAbundance(state, A.nightRecovery);
  if (state.abundance !== from) pushEvent(state, { kind: 'recovered', from, to: state.abundance });
}
