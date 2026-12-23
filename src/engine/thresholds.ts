/**
 * Threshold states: Hungry, Famished, Fatigued and Exhausted. They are worked
 * out from the stats every time, never stored, and they plug into the same
 * hooks as traits.
 */
import { BALANCE } from '../config/balance';
import { difficultyOf } from '../config/difficulty';
import type { ActQuery, EffectSource } from './effects';
import { pushEvent } from './log';
import { moraleLuck } from './scavenge/rarity';
import type { Action, GameState, Hiker } from './types';

const T = BALANCE.thresholds;
const TE = BALANCE.thresholdEffects;

const P = BALANCE.plush;
const plush = (h: Hiker) => h.family === 'plush';

// A Plush hiker has Stuffing instead, with its own limits (lowStuffing, veryLowStuffing).
export const isHungry = (h: Hiker) => !plush(h) && h.stats.appetite <= T.hungry;
export const isFamished = (h: Hiker) => !plush(h) && h.stats.appetite <= T.famished;
export const isFatigued = (h: Hiker) => !plush(h) && h.stats.energy <= T.fatigued;
export const isExhausted = (h: Hiker) => !plush(h) && h.stats.energy <= T.exhausted;
/** A Plush hiker's Stuffing is low: only sleeps at night (a plush never moves the group; 55, section 27). */
export const isLowStuffing = (h: Hiker) => plush(h) && h.stats.energy <= P.low;
/** A Plush hiker's Stuffing is very low: can only sleep, and its traits are off. */
export const isVeryLowStuffing = (h: Hiker) => plush(h) && h.stats.energy <= P.veryLow;

/**
 * A plush at Very low Stuffing has every trait off (56-custom-black-diamond-
 * and-shop.md, section 24): its Skill Trails traits, its starting one
 * included. Passives stop counting, abilities can't be used, and toggles keep
 * their setting but do nothing, until its Stuffing is above `veryLow` again.
 */
export const traitsOff = (h: Hiker): boolean => isVeryLowStuffing(h);

/** Why a trait's action is refused while its traits are off. */
export const traitsOffReason = (h: Hiker): string =>
  `${h.name}’s Stuffing is too low to use their traits.`;

/**
 * The trail log's lines when a plush's traits go off or come back on, after
 * an action (56, section 24): "{Name} went floppy: …" and "{Name} perked back
 * up: …". A line of the trait kind, which the log shows as "{trait}: {text}".
 */
export function noteTraitsOff(before: GameState, after: GameState): void {
  for (const h of after.hikers) {
    const was = before.hikers.find((b) => b.id === h.id);
    if (!was || traitsOff(was) === traitsOff(h)) continue;
    pushEvent(
      after,
      traitsOff(h)
        ? {
            kind: 'trait',
            hikerId: h.id,
            trait: `${h.name} went floppy`,
            text: `their traits are off until their Stuffing is above ${P.veryLow}.`,
          }
        : {
            kind: 'trait',
            hikerId: h.id,
            trait: `${h.name} perked back up`,
            text: 'their traits are on again.',
          },
    );
  }
}

export type ThresholdState =
  'hungry' | 'famished' | 'fatigued' | 'exhausted' | 'lowStuffing' | 'veryLowStuffing';

export function thresholdStates(h: Hiker): ThresholdState[] {
  const out: ThresholdState[] = [];
  if (isLowStuffing(h)) out.push('lowStuffing');
  if (isVeryLowStuffing(h)) out.push('veryLowStuffing');
  if (isHungry(h)) out.push('hungry');
  if (isFamished(h)) out.push('famished');
  if (isFatigued(h)) out.push('fatigued');
  if (isExhausted(h)) out.push('exhausted');
  return out;
}

const isMove = (a: Action) => a.type === 'move' || a.type === 'moveAll';
/** Free actions (abilities, eating, using a tool) don't count: Exhausted only stops the phase's action. */
const FREE: readonly ActQuery['action']['type'][] = ['useAbility', 'eat', 'useItem'];
const usesAction = (q: ActQuery) => q.role === 'brought' || !FREE.includes(q.action.type);
const isSleep = (q: ActQuery) => q.role === 'actor' && q.action.type === 'sleep';
const canBeBrought = BALANCE.rules.exhaustedOrFatiguedCanBeBrought;

export function thresholdSources(
  h: Hiker,
  /** The Luck their Morale gives (Rotten turns it around). */
  luck: number = moraleLuck(h.stats.morale),
): EffectSource[] {
  const sources: EffectSource[] = [];

  if (isVeryLowStuffing(h)) {
    sources.push({
      id: 'threshold:veryLowStuffing',
      kind: 'threshold',
      name: 'Very low Stuffing',
      hooks: {
        canAct(q) {
          if (!usesAction(q) || isSleep(q)) return undefined;
          if (q.role === 'brought' && canBeBrought) return undefined;
          return `Very low Stuffing: can only sleep (${P.veryLow} or less).`;
        },
      },
    });
  } else if (isLowStuffing(h)) {
    sources.push({
      id: 'threshold:lowStuffing',
      kind: 'threshold',
      name: 'Low Stuffing',
      hooks: {
        canAct(q) {
          if (q.phase !== 'night' || !usesAction(q) || isSleep(q)) return undefined;
          if (q.role === 'brought' && canBeBrought) return undefined;
          return `Low Stuffing: at night, can only sleep (${P.low} or less).`;
        },
      },
    });
  }

  if (isExhausted(h)) {
    sources.push({
      id: 'threshold:exhausted',
      kind: 'threshold',
      name: 'Exhausted',
      hooks: {
        canAct(q) {
          if (!usesAction(q) || isSleep(q)) return undefined;
          if (q.role === 'brought' && canBeBrought) return undefined;
          return `Exhausted: can only sleep (Energy ${T.exhausted} or less).`;
        },
      },
    });
  } else if (isFatigued(h)) {
    sources.push({
      id: 'threshold:fatigued',
      kind: 'threshold',
      name: 'Fatigued',
      hooks: {
        canAct(q) {
          if (q.phase !== 'night' || !usesAction(q) || isSleep(q)) return undefined;
          if (q.role === 'brought' && canBeBrought) return undefined;
          return `Fatigued: can only sleep at night (Energy ${T.fatigued} or less).`;
        },
        // Energy actions are worse (42-phase-12e.md, section 13).
        tiredCards: (deal) =>
          deal === 'scavenge' ? TE.fatigued.scavengeGreyed : TE.fatigued.craftGreyed,
        modifyCraft: () => ({
          source: 'Fatigued',
          label: `Fatigued: ${TE.fatigued.craftQuality} Quality lower`,
          tone: 'warning',
          quality: -TE.fatigued.craftQuality,
        }),
        modifyGain: (q) =>
          q.key === 'tend.abundance'
            ? { source: 'Fatigued', flat: TE.fatigued.tendAbundance - BALANCE.abundance.tend }
            : undefined,
      },
    });
  }

  if (isFamished(h)) {
    sources.push({
      id: 'threshold:famished',
      kind: 'threshold',
      name: 'Famished',
      hooks: {
        canAct(q) {
          if (q.role !== 'actor') return undefined;
          if (q.action.type === 'scavenge') {
            return `Famished: too hungry to scavenge (Appetite ${T.famished} or less).`;
          }
          if (!isMove(q.action)) return undefined;
          return `Famished: too hungry to move (Appetite ${T.famished} or less).`;
        },
      },
    });
  }

  if (isHungry(h)) {
    sources.push({
      id: 'threshold:hungry',
      kind: 'threshold',
      name: 'Hungry',
      hooks: {
        // It no longer stops scavenging (42-phase-12e.md, section 13).
        canAct(q) {
          if (q.role !== 'actor' || q.action.type !== 'moveAll') return undefined;
          return `Hungry: can't move the group (Appetite ${T.hungry} or less).`;
        },
        modifyScavenge: () => ({
          source: 'Hungry',
          label: `Hungry: −${TE.hungry.luck} Luck`,
          tone: 'warning',
          luck: -TE.hungry.luck,
        }),
        modifyCraft: () => ({
          source: 'Hungry',
          label: `Hungry: −${TE.hungry.luck} Luck`,
          tone: 'warning',
          luck: -TE.hungry.luck,
        }),
      },
    });
  }

  // Morale sets a base Luck (Wyatt, Nov 5: −2 at 0, 0 at 5, +2 at 10).
  if (luck !== 0) {
    const high = luck > 0;
    sources.push({
      id: 'morale:luck',
      kind: 'threshold',
      name: high ? 'High Morale' : 'Low Morale',
      hooks: {
        modifyScavenge: () => ({
          source: high ? 'High Morale' : 'Low Morale',
          label: `Luck ${high ? '+' : '−'}${Math.abs(luck)} from Morale (${h.stats.morale})`,
          tone: high ? 'luck' : 'warning',
          luck,
        }),
        // The same Luck shifts a crafted item's Quality.
        modifyCraft: () => ({
          source: high ? 'High Morale' : 'Low Morale',
          label: `Luck ${high ? '+' : '−'}${Math.abs(luck)} from Morale (${h.stats.morale})`,
          tone: high ? 'luck' : 'warning',
          luck,
        }),
      },
    });
  }

  return sources;
}

/**
 * The level's Luck for every hiker's scavenging and crafting
 * (54-difficulty-storm-and-food.md, section 2): Easy +1, Black Diamond −1.
 */
export function levelLuckSource(state: Pick<GameState, 'difficulty'>): EffectSource | null {
  const d = difficultyOf(state);
  const luck = d.luckBonus;
  if (!luck) return null;
  const label = `${d.name}: ${luck > 0 ? '+' : '−'}${Math.abs(luck)} Luck`;
  const tone = luck > 0 ? ('luck' as const) : ('warning' as const);
  const mod = () => ({ source: d.name, label, tone, luck });
  return {
    id: 'level:luck',
    kind: 'level',
    name: d.name,
    hooks: { modifyScavenge: mod, modifyCraft: mod },
  };
}
