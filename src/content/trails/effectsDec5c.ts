/**
 * What the Dec 5 hikers' steps do (48-hikers-games-and-gallery.md, section
 * 4): Madeline, Ben and Coco. Their trees are in treesDec5c.ts, their
 * numbers in BALANCE.trails.madeline, .ben and .coco.
 *
 * - **Another turn** is another action this phase (section 3), as Mom's
 *   Agility Class gives it: a hiker who has acted gets their action back.
 * - **"+1 Luck while X"** holds only while X does.
 * - An upgrade keeps what the step it upgrades does, at that step's level.
 */
import { BALANCE } from '../../config/balance';
import type {
  AbilityDef,
  ChallengeResultEvent,
  EffectContext,
  Hooks,
  NightGuard,
  QueryContext,
} from '../../engine/effects';
import { PHASES, type Hiker } from '../../engine/types';
import { CARDS } from '../challenges';
import { CONDITIONS } from '../conditions';
import { atLv, craftPath, luckFrom, merge, others, type StepEffect } from './effects';
import { stepLevelOf } from './treeKit';

const M = BALANCE.trails.madeline;
const BEN = BALANCE.trails.ben;
const C = BALANCE.trails.coco;

/** A count of phases since the hike began, for "every 2 phases". */
const phaseNo = (ctx: QueryContext) =>
  ctx.state.day * PHASES.length + PHASES.indexOf(ctx.state.phase);

const hikerById = (ctx: QueryContext, id: string | undefined): Hiker | undefined =>
  ctx.state.hikers.find((h) => h.id === id);

/** Gives a hiker another action this phase, if they've used theirs. */
const anotherTurn = (ctx: EffectContext, h: Hiker, cause: string) => ctx.refundAction(h, cause);

// ── Madeline: Therapist, Psychologist, Family Trip ──────────────────────────

const THERAPIST = 'madeline-support-t1';
const THERAPIST_II = 'madeline-support-t2';
const THERAPIST_III = 'madeline-support-t3';
/** When Therapist was last used, as a phase count (Therapist III: every 2 phases). */
const THERAPY_MEMO = 'therapy';

/**
 * Therapist: everyone on her tile gains Morale for hers. II: a chance it also
 * shortens their bad conditions; III: every 2 phases, and (level 2) Happy.
 */
function therapist(label: string, tier: 1 | 2 | 3): AbilityDef {
  const cost = (ctx: QueryContext) => atLv(ctx, THERAPIST, M.therapist.morale);
  return {
    id: 'therapy',
    label,
    limit: tier === 3 ? { per: 'phase', uses: 1 } : { per: 'day', uses: 1 },
    validate(ctx) {
      if (tier === 3) {
        const last = ctx.memo(ctx.self, THERAPY_MEMO);
        if (last !== undefined && phaseNo(ctx) - last < M.therapistIII.everyPhases) {
          return `${label} is ready again next phase.`;
        }
      }
      const morale = cost(ctx);
      return ctx.self.stats.morale < morale ? `Needs ${morale} Morale.` : undefined;
    },
    apply(ctx) {
      ctx.setMemo(ctx.self, THERAPY_MEMO, phaseNo(ctx));
      ctx.changeStat(ctx.self, 'morale', -cost(ctx), label);
      const here = ctx.hikersOnTile(ctx.self.tileId);
      const gain = atLv(ctx, THERAPIST, M.therapist.gain);
      const happy = tier === 3 && stepLevelOf(ctx.self, THERAPIST_III) >= 2;
      for (const h of here) {
        ctx.changeStat(h, 'morale', gain, label);
        if (happy) ctx.addCondition(h, 'happy', M.therapistIII.happyPhases, 'phases', label);
      }
      if (tier < 2) return;
      const chance = atLv(ctx, THERAPIST_II, M.therapistII.chance);
      if (chance < 1 && !ctx.roll(chance)) return;
      // Every bad condition loses 1 of its own unit: a phase, or a day (Claude's call).
      for (const h of here) {
        for (const c of [...h.conditions]) {
          if (CONDITIONS[c.id]?.kind !== 'negative' || c.unit === 'weather') continue;
          ctx.shortenCondition(h, c.id, 1, label);
        }
      }
    },
  };
}

const PSYCH = 'madeline-academic-t1';
const PSYCH_II = 'madeline-academic-t2';
const PSYCH_III = 'madeline-academic-t3';

/** Psychologist: XP for everyone on her tile. II: less Energy, then not her action; III: Inspired. */
function psychologist(label: string, tier: 1 | 2 | 3): AbilityDef {
  const energy = (ctx: QueryContext) =>
    tier === 1 ? M.psychologist.energy : atLv(ctx, PSYCH_II, M.psychologistII.energy);
  return {
    id: 'psychologist',
    label,
    limit: { per: 'day', uses: 1 },
    ...(tier === 1
      ? { usesAction: true as const }
      : {
          usesActionNow: (ctx: QueryContext) =>
            stepLevelOf(ctx.self, PSYCH_II) < M.psychologistII.freeFrom,
        }),
    validate: (ctx) => {
      const e = energy(ctx);
      return ctx.spendable(ctx.self) < e ? `Needs ${e} Energy.` : undefined;
    },
    apply(ctx) {
      ctx.payEnergy(ctx.self, energy(ctx), label);
      const here = ctx.hikersOnTile(ctx.self.tileId);
      const xp = atLv(ctx, PSYCH, M.psychologist.xp);
      // The XP first, then Inspired for what comes after (Claude's call).
      for (const h of here) ctx.gainXp(h, xp, label);
      if (tier < 3) return;
      const all = M.psychologistIII.inspired;
      const t = all[Math.min(Math.max(1, stepLevelOf(ctx.self, PSYCH_III)), all.length) - 1];
      if (t) for (const h of here) ctx.addCondition(h, 'inspired', t.n, t.unit, label);
    },
  };
}

const TRIP = 'madeline-follower-t1';
const TRIP_II = 'madeline-follower-t2';
const TRIP_III = 'madeline-follower-t3';

/** A Move All of this size (the mover included) is big enough for Family Trip. */
const tripCounts = (ctx: QueryContext, size: number | undefined) =>
  size !== undefined && size - 1 >= atLv(ctx, TRIP, M.familyTrip.others);

/** Family Trip: bringing Madeline in a big enough Move All costs the mover less. */
const familyTrip: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'moveAll.perHiker' && q.subjectId === ctx.self.id && tripCounts(ctx, q.size)
      ? { source: 'Family Trip', flat: -M.familyTrip.discount }
      : undefined,
};

/** Family Trip II and III, once she's arrived: the others brought gain Appetite; the leader keeps their action. */
function tripArrives(tier: 2 | 3): Hooks {
  const label = tier === 3 ? 'Family Trip III' : 'Family Trip II';
  return {
    onMove(e, ctx) {
      if (e.via !== 'moveAll' || e.role !== 'brought' || !e.group) return;
      if (!tripCounts(ctx, e.group.length)) return;
      const more = atLv(ctx, TRIP_II, M.familyTripII.more);
      for (const id of e.group) {
        if (id === e.leaderId || id === ctx.self.id) continue;
        const h = hikerById(ctx, id);
        if (!h) continue;
        const extra = more > 0 && (more >= 1 || ctx.roll(more)) ? 1 : 0;
        ctx.changeStat(h, 'appetite', M.familyTripII.appetite + extra, label);
      }
      if (tier < 3) return;
      const per = stepLevelOf(ctx.self, TRIP_III) >= M.familyTripIII.perPhaseFrom ? 'phase' : 'day';
      const leader = hikerById(ctx, e.leaderId);
      if (!leader?.acted || ctx.used(ctx.self, 'familyTrip', per) > 0) return;
      ctx.tally(ctx.self, 'familyTrip', 1, per);
      anotherTurn(ctx, leader, label);
    },
  };
}

// ── Ben: Dare Devil, Brat and Willpower, Smith ──────────────────────────────

const DD = 'ben-challenger-t1';
const DD_II = 'ben-challenger-t2';
const DD_IV = 'ben-challenger-t4';
const DD_NAMES = ['Dare Devil', 'Dare Devil II', 'Dare Devil III', 'Dare Devil IV'] as const;

/** The open challenge's tier (I to V) and whether it's a challenge, while it's being settled. */
function openChallenge(ctx: QueryContext): { tier: number } | undefined {
  const open = ctx.state.challenge;
  if (!open || CARDS[open.cardId]?.kind !== 'challenge') return undefined;
  return { tier: open.shownTier ?? open.tier };
}
const bigChallenge = (ctx: QueryContext) =>
  (openChallenge(ctx)?.tier ?? 0) >= BEN.dareDevil.minTier;

const passedIds = (e: ChallengeResultEvent): readonly string[] =>
  e.passedIds ?? (e.passed ? e.hikerIds : []);

/**
 * Dare Devil, after Ben beats a Tier III or higher challenge: a chance of
 * Motivated for a day; II: another turn (level 2: for everyone who passed
 * with him); III: a free Prepare slot at those challenges; IV: it can happen
 * once or twice a phase instead of once a day.
 */
function dareDevil(tier: 1 | 2 | 3 | 4): Hooks {
  const label = DD_NAMES[tier - 1] ?? 'Dare Devil';
  return {
    onChallengeResult(e, ctx) {
      const passed = passedIds(e);
      if (!passed.includes(ctx.self.id) || !bigChallenge(ctx)) return;
      const per = tier === 4 ? 'phase' : 'day';
      const limit = tier === 4 ? atLv(ctx, DD_IV, BEN.dareDevilIV.perPhase) : 1;
      if (ctx.used(ctx.self, 'dareDevil', per) >= limit) return;
      ctx.tally(ctx.self, 'dareDevil', 1, per);
      const chance = atLv(ctx, DD, BEN.dareDevil.chance);
      if (chance >= 1 || ctx.roll(chance)) {
        ctx.addCondition(ctx.self, 'motivated', BEN.dareDevil.motivatedDays, 'days', label);
      }
      if (tier < 2) return;
      const everyone = stepLevelOf(ctx.self, DD_II) >= 2;
      for (const id of everyone ? passed : [ctx.self.id]) {
        const h = hikerById(ctx, id);
        if (h) anotherTurn(ctx, h, label);
      }
    },
    ...(tier >= 3
      ? {
          freePrepareSlots: (ctx: QueryContext) =>
            bigChallenge(ctx) ? BEN.dareDevilIII.freeSlots : 0,
        }
      : {}),
  };
}

const BRAT = 'ben-hardy-t1';
const BRAT_II = 'ben-hardy-t4';

/** Brat: at the start of each phase, on a busy tile, the others lose Morale and Ben gains it. */
function brat(second: boolean): Hooks {
  const label = second ? 'Brat II' : 'Brat';
  return {
    onPhaseStart(_e, ctx) {
      const need = second ? atLv(ctx, BRAT_II, BEN.bratII.others) : BEN.brat.others;
      const them = others(ctx);
      if (them.length < need) return;
      const loss = atLv(ctx, BRAT, BEN.brat.loss);
      for (const h of them) ctx.changeStat(h, 'morale', -loss, label);
      ctx.changeStat(ctx.self, 'morale', atLv(ctx, BRAT, BEN.brat.gain), label);
    },
  };
}

const WILL = 'ben-hardy-t2';
const WILL_II = 'ben-hardy-t3';

/** Willpower: Morale for Energy and Appetite, once a phase. II: Motivated after it (level 4: his tile). */
function willpower(label: string, second: boolean): AbilityDef {
  const W = BEN.willpower;
  return {
    id: 'willpower',
    label,
    limit: { per: 'phase', uses: 1 },
    validate(ctx) {
      const morale = atLv(ctx, WILL, W.morale);
      return ctx.self.stats.morale < morale ? `Needs ${morale} Morale.` : undefined;
    },
    apply(ctx) {
      ctx.changeStat(ctx.self, 'morale', -atLv(ctx, WILL, W.morale), label);
      ctx.changeStat(ctx.self, 'energy', atLv(ctx, WILL, W.energy), label);
      const appetite = atLv(ctx, WILL, W.appetite);
      if (appetite) ctx.changeStat(ctx.self, 'appetite', appetite, label);
      if (!second) return;
      const level = stepLevelOf(ctx.self, WILL_II);
      const W2 = BEN.willpowerII;
      if (level < W2.motivatedFrom) return;
      const who = level >= W2.everyoneFrom ? ctx.hikersOnTile(ctx.self.tileId) : [ctx.self];
      for (const h of who) ctx.addCondition(h, 'motivated', W2.motivatedPhases, 'phases', label);
    },
  };
}

/** Willpower II: Luck while Ben's Morale is at 10. */
const willLuck = (n: (ctx: QueryContext) => number): Hooks => {
  const luck = (ctx: QueryContext) =>
    ctx.self.stats.morale >= BEN.willpowerII.atMorale
      ? luckFrom(
          'Willpower II',
          `Willpower II: +${n(ctx)} Luck at ${BEN.willpowerII.atMorale} Morale`,
          n(ctx),
        )
      : undefined;
  return { modifyScavenge: (_q, ctx) => luck(ctx), modifyCraft: (_q, ctx) => luck(ctx) };
};

const BEN_SMITH = ['ben-smith-t1', 'ben-smith-t2', 'ben-smith-t3'];
const benSmith = craftPath('tool', BEN_SMITH);

// ── Coco: Nocturnal and Mouser ──────────────────────────────────────────────

const NOCTURNAL = 'coco-hardy-t1';
const NOCTURNAL_II = 'coco-hardy-t2';

/** Nocturnal: Luck at night. */
const nightLuck: Hooks = (() => {
  const luck = (ctx: QueryContext) => {
    if (ctx.state.phase !== 'night') return undefined;
    const n = atLv(ctx, NOCTURNAL, C.nocturnal.luck);
    return luckFrom('Nocturnal', `Nocturnal: +${n} Luck at night`, n);
  };
  return { modifyScavenge: (_q, ctx) => luck(ctx), modifyCraft: (_q, ctx) => luck(ctx) };
})();

/** Nocturnal II: a chance a night without sleep costs her nothing. */
const noSleepFree: Hooks = {
  skipsNoSleep: (ctx) => {
    const chance = atLv(ctx, NOCTURNAL_II, C.nocturnalII.chance);
    return chance >= 1 || ctx.roll(chance);
  },
};

/** Nocturnal III: Motivated when the night begins. */
const nightMotivated: Hooks = {
  onPhaseStart: (e, ctx) => {
    if (e.phase === 'night') {
      ctx.addCondition(ctx.self, 'motivated', C.nocturnalIII.phases, 'phases', 'Nocturnal III');
    }
  },
};

/** Nocturnal IV: once a night, her action comes back after she uses it. */
const nightTurn: Hooks = {
  onAction: (_e, ctx) => {
    if (ctx.state.phase !== 'night' || !ctx.self.acted) return;
    if (ctx.used(ctx.self, 'nocturnalIV', 'phase') > 0) return;
    ctx.tally(ctx.self, 'nocturnalIV', 1, 'phase');
    anotherTurn(ctx, ctx.self, 'Nocturnal IV');
  },
};

const MOUSER = 'coco-support-t1';
const MOUSER_II = 'coco-support-t2';
const MOUSER_IV = 'coco-support-t4';

/**
 * Mouser: night events can't take resources (level 2: or items) on Coco's
 * tile; II: or give injuries (level 2: or conditions); III: on the tiles next
 * to her too; IV: Energy when it stops one.
 */
function mouser(tier: 1 | 2 | 3 | 4): Hooks {
  const hooks: Hooks = {
    guardsNight(target, ctx) {
      const reach = tier >= 3 ? C.mouserIII.reach : 0;
      if (ctx.distance(target.tileId, ctx.self.tileId) > reach) return undefined;
      const out: NightGuard[] = ['resources'];
      if (stepLevelOf(ctx.self, MOUSER) >= 2) out.push('items');
      if (tier >= 2) {
        out.push('injuries');
        if (stepLevelOf(ctx.self, MOUSER_II) >= 2) out.push('conditions');
      }
      return out;
    },
  };
  if (tier < 4) return hooks;
  return {
    ...hooks,
    onNightGuard(e, ctx) {
      const energy = atLv(ctx, MOUSER_IV, C.mouserIV.energy);
      const saved = atLv(ctx, MOUSER_IV, C.mouserIV.saved);
      ctx.changeStat(ctx.self, 'energy', energy, 'Mouser IV');
      const target = hikerById(ctx, e.targetId);
      if (saved > 0 && target && target.id !== ctx.self.id) {
        ctx.changeStat(target, 'energy', saved, 'Mouser IV');
      }
    },
  };
}

export const STEP_EFFECTS_DEC5_C: Readonly<Record<string, StepEffect>> = {
  // Madeline
  [THERAPIST]: { ability: therapist('Therapist', 1) },
  [THERAPIST_II]: { ability: therapist('Therapist II', 2) },
  [THERAPIST_III]: { ability: therapist('Therapist III', 3) },
  [PSYCH]: { ability: psychologist('Psychologist', 1) },
  [PSYCH_II]: { ability: psychologist('Psychologist II', 2) },
  [PSYCH_III]: { ability: psychologist('Psychologist III', 3) },
  [TRIP]: { hooks: familyTrip },
  [TRIP_II]: { hooks: merge(familyTrip, tripArrives(2)) },
  [TRIP_III]: { hooks: merge(familyTrip, tripArrives(3)) },
  // Ben
  [DD]: { hooks: dareDevil(1) },
  [DD_II]: { hooks: dareDevil(2) },
  'ben-challenger-t3': { hooks: dareDevil(3) },
  [DD_IV]: { hooks: dareDevil(4) },
  [BRAT]: { hooks: brat(false) },
  [WILL]: { ability: willpower('Willpower', false) },
  [WILL_II]: {
    ability: willpower('Willpower II', true),
    hooks: willLuck((ctx) => atLv(ctx, WILL_II, BEN.willpowerII.luck)),
  },
  [BRAT_II]: { hooks: brat(true) },
  'ben-smith-t1': { hooks: benSmith[0]! },
  'ben-smith-t2': { hooks: merge(benSmith[0]!, benSmith[1]!) },
  'ben-smith-t3': { hooks: merge(benSmith[0]!, benSmith[1]!, benSmith[2]!) },
  // Coco
  [NOCTURNAL]: { hooks: nightLuck },
  [NOCTURNAL_II]: { hooks: merge(nightLuck, noSleepFree) },
  'coco-hardy-t3': { hooks: merge(nightLuck, noSleepFree, nightMotivated) },
  'coco-hardy-t4': { hooks: merge(nightLuck, noSleepFree, nightMotivated, nightTurn) },
  [MOUSER]: { hooks: mouser(1) },
  [MOUSER_II]: { hooks: mouser(2) },
  'coco-support-t3': { hooks: mouser(3) },
  [MOUSER_IV]: { hooks: mouser(4) },
};
