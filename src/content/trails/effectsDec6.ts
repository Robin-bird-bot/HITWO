/**
 * What Muffin's steps do (52-gallery-dodge-biome-games-and-muffin.md, section
 * 8). His trees are in treesDec6.ts, his numbers in BALANCE.trails.muffin.
 *
 * - **In the Morning** means while it's Morning: Luck for scavenging and
 *   crafting, and the Morning's scavenging.
 * - **Another turn** is another action this phase (48, section 3), as Coco's
 *   Nocturnal IV gives it: once he's used his action, he gets it back, once.
 * - **Full** is his Energy at its maximum (10, unless something changes it).
 * - An upgrade keeps what the step it upgrades does, at that step's level.
 */
import { BALANCE } from '../../config/balance';
import type {
  CraftModifier,
  Hooks,
  QueryContext,
  ScavengeModifier,
  ScavengeQuery,
} from '../../engine/effects';
import { ITEMS } from '../items';
import { atLv, luckFrom, merge, type StepEffect } from './effects';
import { stepLevelOf } from './treeKit';

const MU = BALANCE.trails.muffin;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ── Scavenger: Early Cat Gets the Bird ──────────────────────────────────────

const EARLY = 'muffin-scavenger-t1';
const EARLY_II = 'muffin-scavenger-t2';
const EARLY_III = 'muffin-scavenger-t3';
const EARLY_IV = 'muffin-scavenger-t4';
const EARLY_NAMES = [
  'Early Cat Gets the Bird',
  'Early Cat Gets the Bird II',
  'Early Cat Gets the Bird III',
  'Early Cat Gets the Bird IV',
] as const;

/** The Morning's Luck: 1, or 2 from Early Cat Gets the Bird III's level 2. */
const morningLuck = (ctx: QueryContext, tier: number) =>
  tier >= 3 && stepLevelOf(ctx.self, EARLY_III) >= 2 ? MU.earlyCatIII.luck : MU.earlyCat.luck;

/**
 * Early Cat Gets the Bird: Luck in the Morning, and (level 2) Morale at the
 * start of each Morning. II: more cards in the Morning (level 3: keep 1
 * more); III: item finds likelier then (level 2: more Luck); IV: another turn
 * in the Morning.
 */
function earlyCat(tier: 1 | 2 | 3 | 4): Hooks {
  const label: string = EARLY_NAMES[tier - 1] ?? EARLY_NAMES[0];
  const luck = (ctx: QueryContext) => {
    const n = morningLuck(ctx, tier);
    return luckFrom(label, `${label}: +${n} Luck in the Morning`, n);
  };
  const scavenge = (q: ScavengeQuery, ctx: QueryContext): ScavengeModifier[] | undefined => {
    if (q.phase !== 'morning') return undefined;
    const out: ScavengeModifier[] = [luck(ctx)];
    if (tier >= 2) {
      const cards = atLv(ctx, EARLY_II, MU.earlyCatII.cards);
      const keep = atLv(ctx, EARLY_II, MU.earlyCatII.keep);
      out.push({
        source: label,
        label: `${label}: ${plural(cards, 'more card')}${keep ? `, keep ${keep} more` : ''}`,
        tone: 'bonus',
        cards,
        ...(keep ? { keep } : {}),
      });
    }
    if (tier >= 3) {
      out.push({
        source: label,
        label: `${label}: Item finds +${MU.earlyCatIII.itemPoints} points`,
        tone: 'bonus',
        itemPoints: MU.earlyCatIII.itemPoints,
      });
    }
    return out;
  };
  const craft = (ctx: QueryContext): CraftModifier | undefined =>
    ctx.state.phase === 'morning' ? luck(ctx) : undefined;
  const hooks: Hooks = {
    modifyScavenge: scavenge,
    modifyCraft: (_q, ctx) => craft(ctx),
    onPhaseStart: (e, ctx) => {
      if (e.phase !== 'morning') return;
      const n = atLv(ctx, EARLY, MU.earlyCat.morale);
      if (n > 0) ctx.changeStat(ctx.self, 'morale', n, label);
    },
  };
  if (tier < 4) return hooks;
  return {
    ...hooks,
    // Once his action's used in the Morning, it comes back, once a day.
    onAction: (_e, ctx) => {
      if (ctx.state.phase !== 'morning' || !ctx.self.acted) return;
      if (ctx.used(ctx.self, 'earlyCatTurn', 'day') > 0) return;
      ctx.tally(ctx.self, 'earlyCatTurn', 1, 'day');
      ctx.refundAction(ctx.self, label);
    },
  };
}

// ── Hardy: Food Finished, Catsumer, Restless ────────────────────────────────

const FINISHED = 'muffin-hardy-t1';
const RESTLESS = 'muffin-hardy-t3';
const RESTLESS_II = 'muffin-hardy-t4';

/**
 * Food Finished: when another hiker on Muffin's tile eats a food's last bite,
 * he gains that bite's Appetite. Level 2: their first bite gives him 1; level
 * 3: every bite but the last does. A drink's sips aren't a food's bites.
 * TODO(wyatt): 52 §8, Claude's reading: a food's only bite is its last, so a
 * one-bite food gives him its Appetite and not the level 2 bite as well.
 */
const foodFinished: Hooks = {
  onTileEat: (e, ctx) => {
    if (e.eaterId === ctx.self.id || !e.bites?.length) return;
    if (ITEMS[e.itemId]?.drink) return;
    const level = stepLevelOf(ctx.self, FINISHED);
    const F = MU.foodFinished;
    let n = 0;
    for (const bite of e.bites) {
      if (bite.last) n += bite.appetite;
      else if (level >= F.everyFrom || (level >= F.firstFrom && bite.first)) n += F.bite;
    }
    if (n > 0) ctx.changeStat(ctx.self, 'appetite', n, 'Food Finished');
  },
};

/** Catsumer, on: Appetite he would gain is Energy instead, 1 for 1, up to his maximum. */
const catsumerOn: Hooks = {
  gainsAs: (stat) => (stat === 'appetite' ? 'energy' : undefined),
};

/** His Energy is full: at its maximum, or (Restless at levels 2–4) at 9, 8 or 7 or more. */
function restlessNow(ctx: QueryContext): boolean {
  const energy = ctx.self.stats.energy;
  if (energy >= ctx.statMax(ctx.self, 'energy')) return true;
  const level = stepLevelOf(ctx.self, RESTLESS);
  if (level < 2) return false;
  return energy >= atLv(ctx, RESTLESS, [Infinity, ...MU.restless.atLeast]);
}

/** Restless: night events can't happen to Muffin while his Energy is full. */
const restless: Hooks = {
  guardsNight: (target, ctx) =>
    target.id === ctx.self.id && restlessNow(ctx) ? ['everything'] : undefined,
};

/** Restless II: a phase that starts with his Energy full gives him another turn in it, once. */
const restlessTurn: Hooks = {
  onPhaseStart: (_e, ctx) => {
    if (ctx.self.stats.energy >= ctx.statMax(ctx.self, 'energy')) {
      ctx.tally(ctx.self, 'restlessReady', 1, 'phase');
    }
  },
  onAction: (_e, ctx) => {
    if (!ctx.self.acted || ctx.used(ctx.self, 'restlessReady', 'phase') === 0) return;
    if (ctx.used(ctx.self, 'restlessTurn', 'phase') > 0) return;
    ctx.tally(ctx.self, 'restlessTurn', 1, 'phase');
    ctx.refundAction(ctx.self, 'Restless II');
  },
};

export const STEP_EFFECTS_DEC6: Readonly<Record<string, StepEffect>> = {
  [EARLY]: { hooks: earlyCat(1) },
  [EARLY_II]: { hooks: earlyCat(2) },
  [EARLY_III]: { hooks: earlyCat(3) },
  [EARLY_IV]: { hooks: earlyCat(4) },
  [FINISHED]: { hooks: foodFinished },
  'muffin-hardy-t2': { toggle: { on: catsumerOn, off: {} } },
  [RESTLESS]: { hooks: restless },
  [RESTLESS_II]: { hooks: merge(restless, restlessTurn) },
};
