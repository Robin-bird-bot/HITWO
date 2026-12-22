/**
 * What Showqueen Gdog's and Modern Art Erin's steps do
 * (77-new-hikers-citro-tub-and-sounds.md, sections 1 and 2). Their words are
 * in treesDec21.ts, their numbers in BALANCE.trails.showqueenGdog and
 * .modernArtErin. An upgrade replaces the step below in the hiker's traits,
 * so each one merges in what the steps under it do, at their own levels.
 */
import { BALANCE } from '../../config/balance';
import type {
  CraftModifier,
  EatHookEvent,
  EffectContext,
  Hooks,
  QueryContext,
  XpModifier,
} from '../../engine/effects';
import { PHASES, type Hiker } from '../../engine/types';
import { ITEMS } from '../items';
import { atLv, merge, others, type StepEffect } from './effects';
import { stepLevelOf } from './treeKit';
import { DEC21 } from './treesDec21';

const SQ = BALANCE.trails.showqueenGdog;
const MA = BALANCE.trails.modernArtErin;
const S = DEC21;

/** A value at a step's level from a list of anything (`atLv` is for numbers). */
const atLvOf = <T>(ctx: QueryContext, stepId: string, values: readonly T[]): T =>
  values[Math.min(Math.max(1, stepLevelOf(ctx.self, stepId)), values.length) - 1]!;

/**
 * Stat changes these steps make that their own line says already, so the log
 * shows one line, not two (We’ll Split It, Table Dancer, Lady Yummy Luck).
 */
export const FOLDED_STAT_CAUSES: ReadonlySet<string> = new Set([
  'We’ll Split It',
  'Table Dancer',
  'Lady Yummy Luck',
]);

/** "Mom", "Mom and Wyatt", "Mom, Wyatt and Finn". */
const names = (hs: readonly Hiker[]) =>
  hs.length > 1
    ? `${hs
        .slice(0, -1)
        .map((h) => h.name)
        .join(', ')} and ${hs.at(-1)!.name}`
    : (hs[0]?.name ?? '');

/** `n` of these at random (all of them for 0 or more than there are), by the seed. */
function pickSome<T>(ctx: EffectContext, from: readonly T[], n: number): T[] {
  if (n <= 0 || n >= from.length) return [...from];
  const left = [...from];
  const out: T[] = [];
  while (out.length < n && left.length) {
    const one = ctx.pick(left);
    out.push(one);
    left.splice(left.indexOf(one), 1);
  }
  return out;
}

// ── Showqueen Gdog: Showgirl, Victory Dance, II, III ────────────────────────

/**
 * Showgirl's bonus is for passing a challenge: its own XP, not an opportunity's or a craft's.
 * TODO(wyatt): 77 §13, passed challenges' XP only (removed or skipped ones count as passed).
 */
const passing = (source: string) => source === 'challenge';
const showgirlTimes = (times: number): XpModifier => ({ source: 'Showgirl', times });

/** Showgirl: Gdog's own challenge XP times Showgirl's. */
const showgirlI: Hooks = {
  modifyXp: (q, ctx) =>
    passing(q.source) ? showgirlTimes(atLv(ctx, S.showgirl, SQ.showgirl.times)) : undefined,
};

/**
 * Showgirl II and III: the bonus for every hiker on Gdog's tile (her too),
 * then every hiker in the party, at Showgirl II's level; II's bonus is
 * Showgirl's at its level, III's its own.
 */
function showgirlReach(times: (ctx: QueryContext) => number): Hooks {
  const party = (ctx: QueryContext) => atLvOf(ctx, S.showgirlII, SQ.showgirlII.reach) === 'party';
  const mod = (source: string, ctx: QueryContext) =>
    passing(source) ? showgirlTimes(times(ctx)) : undefined;
  return {
    modifyXp: (q, ctx) => (party(ctx) ? undefined : mod(q.source, ctx)),
    modifyTileXp: (q, _target, ctx) => (party(ctx) ? undefined : mod(q.source, ctx)),
    modifyPartyXp: (q, _target, ctx) => (party(ctx) ? mod(q.source, ctx) : undefined),
  };
}
const showgirlII = showgirlReach((ctx) => atLv(ctx, S.showgirl, SQ.showgirl.times));
const showgirlIII = showgirlReach((ctx) => atLv(ctx, S.showgirlIII, SQ.showgirlIII.times));

/**
 * Victory Dance: when Gdog passes a challenge of its tier or higher, she and
 * everyone on her tile who passed it are Inspired, for some phases or the
 * rest of the day (the phases left, this one counted).
 */
const victoryDance: Hooks = {
  onChallengeBeaten: (e, ctx) => {
    if (!e.hikerIds.includes(ctx.self.id)) return;
    if (e.tier < atLv(ctx, S.victoryDance, SQ.victoryDance.fromTier)) return;
    const who = [
      ctx.self,
      ...others(ctx).filter((h) => e.hikerIds.includes(h.id) && h.status === 'active'),
    ];
    const phases = atLv(ctx, S.victoryDance, SQ.victoryDance.phases);
    const left = PHASES.length - PHASES.indexOf(ctx.state.phase);
    for (const h of who) {
      if (phases > 0) ctx.addCondition(h, 'inspired', phases, 'phases', 'Victory Dance');
      else ctx.addCondition(h, 'inspired', left, 'phases', 'Victory Dance', { thisPhase: true });
    }
    ctx.note(ctx.self, 'Victory Dance', `${names(who)} Inspired.`);
  },
};

// ── Showqueen Gdog: We’ll Split It, II, III, IV ─────────────────────────────

type Share = 'appetite' | 'energy';

/**
 * The other hikers on Gdog's tile who can take a share of a stat: under the
 * line, and never plush for Appetite (77, section 1.2). A plush hiker's
 * Energy is their Stuffing, so they can take a sip.
 * TODO(wyatt): 77 §13, shares go to others, never Gdog.
 */
const sharers = (ctx: QueryContext, stat: Share) =>
  others(ctx).filter(
    (h) =>
      h.status === 'active' &&
      !(stat === 'appetite' && h.family === 'plush') &&
      h.stats[stat] < SQ.splitIt.below,
  );

/**
 * We’ll Split It III's extra on each share: the best of its level's lines
 * that the food or drink gave her more than.
 */
function extraOf(ctx: QueryContext, gave: number): number {
  if (stepLevelOf(ctx.self, S.splitItIII) < 1 && stepLevelOf(ctx.self, S.splitItIV) < 1) return 0;
  const lines = atLvOf(ctx, S.splitItIII, SQ.splitItIII.bonus);
  return Math.max(0, ...lines.filter((b) => gave > b.over).map((b) => b.extra));
}

/**
 * We’ll Split It at its tier: food shares Appetite (We’ll Split It's count),
 * drinks Energy (II's count), each with III's extra for what it gave her
 * (Appetite for food, Energy for drinks); IV shares both with either.
 */
function splitIt(tier: 1 | 2 | 3 | 4): Hooks {
  return {
    onEat: (e: EatHookEvent, ctx: EffectContext) => {
      const drink = !!e.drink;
      const both = tier >= 4;
      const gave = drink ? (e.gave?.energy ?? 0) : (e.gave?.appetite ?? 0);
      const extra = tier >= 3 ? extraOf(ctx, gave) : 0;
      const shares: Share[] = [];
      if (!drink || both) shares.push('appetite');
      if ((drink && tier >= 2) || (both && !drink)) shares.push('energy');
      for (const stat of shares) {
        const count =
          stat === 'appetite'
            ? atLv(ctx, S.splitIt, SQ.splitIt.count)
            : atLv(ctx, S.splitItII, SQ.splitItII.count);
        const n = SQ.splitIt.gain + extra;
        for (const h of pickSome(ctx, sharers(ctx, stat), count)) {
          ctx.changeStat(h, stat, n, 'We’ll Split It');
          ctx.note(
            ctx.self,
            'We’ll Split It',
            stat === 'appetite'
              ? `${ctx.self.name} shared a bite with ${h.name}: +${n} Appetite.`
              : `${ctx.self.name} shared a sip with ${h.name}: +${n} Energy.`,
            undefined,
            true,
          );
        }
      }
    },
  };
}

// ── Showqueen Gdog: Table Dancer, II, Lady Yummy Luck, II ───────────────────

/** Table Dancer: when Gdog drinks, everyone on her tile under the line (her too) gains Morale. */
function tableDancer(morale: (ctx: QueryContext) => number): Hooks {
  return {
    onEat: (e, ctx) => {
      if (!e.drink) return;
      const line = atLv(ctx, S.tableDancer, SQ.tableDancer.below);
      const n = morale(ctx);
      const who = [ctx.self, ...others(ctx)].filter(
        (h) => h.status === 'active' && h.stats.morale < line,
      );
      if (!who.length || n <= 0) return;
      for (const h of who) ctx.changeStat(h, 'morale', n, 'Table Dancer');
      ctx.note(ctx.self, 'Table Dancer', `+${n} Morale for ${names(who)}.`);
    },
  };
}
const tableDancerI = tableDancer(() => SQ.tableDancer.morale);
const tableDancerII = tableDancer((ctx) => atLv(ctx, S.tableDancerII, SQ.tableDancerII.morale));

/**
 * Lady Yummy Luck: each morning, each hiker on Gdog's tile with 10 Morale or
 * more (her too) has a chance of Appetite, rolled once each from the seed.
 * Plush have no Appetite, so they get nothing.
 */
function ladyYummyLuck(chance: (ctx: QueryContext) => number): Hooks {
  return {
    onStartOfDay: (ctx) => {
      if (ctx.self.status !== 'active') return;
      const n = atLv(ctx, S.ladyYummyLuck, SQ.ladyYummyLuck.appetite);
      for (const h of [ctx.self, ...others(ctx)]) {
        if (h.status !== 'active' || h.family === 'plush') continue;
        if (h.stats.morale < SQ.ladyYummyLuck.atLeast) continue;
        if (!ctx.roll(chance(ctx))) continue;
        ctx.changeStat(h, 'appetite', n, 'Lady Yummy Luck');
        ctx.note(ctx.self, 'Lady Yummy Luck', `+${n} Appetite for ${h.name}.`);
      }
    },
  };
}
const ladyYummyLuckI = ladyYummyLuck(() => SQ.ladyYummyLuck.chance);
const ladyYummyLuckII = ladyYummyLuck((ctx) =>
  atLv(ctx, S.ladyYummyLuckII, SQ.ladyYummyLuckII.chance),
);

// ── Modern Art Erin: Beautiful View, II, Gorgeous View, II ──────────────────

/** "Erin knows how to make": she crafts it whatever her tier, and its blueprint is hers. */
const knowsHow = (itemId: string, label: string): Hooks => ({
  blueprintAnyTier: (id) => id === itemId,
  onLearn: (ctx) => ctx.learnBlueprint(ctx.self, itemId, label),
});

/** Beautiful View: Binoculars, and from Level 2 fewer challenges in their guess when she uses them. */
const beautifulView: Hooks = merge(knowsHow('binoculars', 'Beautiful View'), {
  guessOptions: (itemId, ctx) => {
    if (itemId !== 'binoculars') return undefined;
    const n = atLv(ctx, S.beautifulView, MA.beautifulView.options);
    return n > 0 ? n : undefined;
  },
});

/** More uses on an item she crafts, shown on its card (Beautiful View II, Gorgeous View II). */
const moreUses = (itemId: string, uses: (ctx: QueryContext) => number): Hooks => ({
  onCraft: (e, ctx) => {
    if (e.itemId !== itemId || !e.item) return;
    const n = uses(ctx);
    if (n <= 0) return;
    e.item.madeUses = (e.item.madeUses ?? 0) + n;
    e.item.usesLeft = (e.item.usesLeft ?? 0) + n;
  },
});
const beautifulViewII = merge(
  beautifulView,
  moreUses('binoculars', (ctx) => atLv(ctx, S.beautifulViewII, MA.beautifulViewII.uses)),
);

/** Gorgeous View: the Linescan, with a shorter recipe from Level 2. */
const gorgeousView: Hooks = merge(knowsHow('linescan', 'Gorgeous View'), {
  blueprintDrops: (itemId, ctx) =>
    itemId === 'linescan' ? atLv(ctx, S.gorgeousView, MA.gorgeousView.drops) : 0,
});
const gorgeousViewII = merge(
  gorgeousView,
  moreUses('linescan', (ctx) => atLv(ctx, S.gorgeousViewII, MA.gorgeousViewII.uses)),
);

// ── Modern Art Erin: Art Gallery, Art Auction, II, Art Gallery II ───────────

/** Art Gallery (and II): cards that start face up, with II's chance and Quality on top. */
function artGallery(ii: boolean): Hooks {
  return {
    modifyCraft: (_q, ctx): CraftModifier => {
      const own = atLv(ctx, S.artGallery, MA.artGallery.chance);
      const more = ii ? atLv(ctx, S.artGalleryII, MA.artGalleryII.chance) : 0;
      const quality = ii ? atLv(ctx, S.artGalleryII, MA.artGalleryII.quality) : 0;
      const label = ii ? 'Art Gallery II' : 'Art Gallery';
      return {
        source: label,
        label: `${label}: some cards start face up`,
        tone: 'bonus',
        faceUp: { chance: Math.min(1, own + more), quality },
      };
    },
  };
}

/** Art Auction (and II): what Erin crafted sells for more, by type. */
function artAuction(caps: (ctx: QueryContext) => number): Hooks {
  return {
    madeSells: (q, ctx) => {
      const type = ITEMS[q.itemId]?.type;
      const level = Math.max(1, stepLevelOf(ctx.self, S.artAuction));
      const types: readonly string[] = MA.artAuction.types.slice(0, level);
      return type && types.includes(type) ? caps(ctx) : 0;
    },
  };
}
const artAuctionI = artAuction(() => MA.artAuction.caps);
const artAuctionII = artAuction((ctx) => atLv(ctx, S.artAuctionII, MA.artAuctionII.caps));

// ── Modern Art Erin: Up to Interpretation, II, III, IV ──────────────────────

/**
 * Up to Interpretation at its tier: 1 card (II: its count) turns into another
 * type at I's Quality change; III raises the other cards' chance of a tier
 * higher; IV raises the changed cards a tier, at Quality 5 from Level 2.
 */
function upToInterpretation(tier: 1 | 2 | 3 | 4): Hooks {
  return {
    modifyCraft: (_q, ctx): CraftModifier => {
      const count =
        tier >= 2 ? atLv(ctx, S.upToInterpretationII, MA.upToInterpretationII.count) : 1;
      const quality = atLv(ctx, S.upToInterpretation, MA.upToInterpretation.quality);
      const IV = MA.upToInterpretationIV;
      const quality5 = tier >= 4 && atLvOf(ctx, S.upToInterpretationIV, IV.quality5);
      const higherPlus =
        tier >= 3 ? atLv(ctx, S.upToInterpretationIII, MA.upToInterpretationIII.higher) : 0;
      return {
        source: 'Up to Interpretation',
        label: `Up to Interpretation: ${count} card${count === 1 ? '' : 's'} of another type`,
        tone: 'bonus',
        change: {
          count,
          quality,
          tiers: tier >= 4 ? IV.tiers : 0,
          ...(quality5 ? { quality5: true as const } : {}),
        },
        ...(higherPlus > 0 ? { higherPlus } : {}),
      };
    },
  };
}

export const STEP_EFFECTS_DEC21: Readonly<Record<string, StepEffect>> = {
  [S.showgirl]: { hooks: showgirlI },
  [S.victoryDance]: { hooks: victoryDance },
  [S.showgirlII]: { hooks: showgirlII },
  [S.showgirlIII]: { hooks: showgirlIII },
  [S.splitIt]: { hooks: splitIt(1) },
  [S.splitItII]: { hooks: splitIt(2) },
  [S.splitItIII]: { hooks: splitIt(3) },
  [S.splitItIV]: { hooks: splitIt(4) },
  [S.tableDancer]: { hooks: tableDancerI },
  [S.tableDancerII]: { hooks: tableDancerII },
  [S.ladyYummyLuck]: { hooks: ladyYummyLuckI },
  [S.ladyYummyLuckII]: { hooks: ladyYummyLuckII },
  [S.beautifulView]: { hooks: beautifulView },
  [S.beautifulViewII]: { hooks: beautifulViewII },
  [S.gorgeousView]: { hooks: gorgeousView },
  [S.gorgeousViewII]: { hooks: gorgeousViewII },
  [S.artGallery]: { hooks: artGallery(false) },
  [S.artAuction]: { hooks: artAuctionI },
  [S.artAuctionII]: { hooks: artAuctionII },
  [S.artGalleryII]: { hooks: artGallery(true) },
  [S.upToInterpretation]: { hooks: upToInterpretation(1) },
  [S.upToInterpretationII]: { hooks: upToInterpretation(2) },
  [S.upToInterpretationIII]: { hooks: upToInterpretation(3) },
  [S.upToInterpretationIV]: { hooks: upToInterpretation(4) },
};
