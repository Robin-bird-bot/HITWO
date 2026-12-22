/**
 * What the Dec 9 hikers' steps do (58-hikers-unlocks-and-crafters.md,
 * sections 1 to 4): Nathan, Mitchell, Leah and Prepared Wink. Their trees are
 * in treesDec9.ts, their numbers in BALANCE.trails.
 *
 * - **Another action** is a hiker's action back this phase
 *   (`ctx.refundAction`, a `freeAction` event), as Erin's Instructor gives it.
 * - **"Once every 2 phases"** remembers the phase it was last used, as
 *   Madeline's Therapist III does.
 * - An upgrade keeps what the step it upgrades does, at that step's level.
 */
import { BALANCE } from '../../config/balance';
import type {
  AbilityChoice,
  AbilityDef,
  CraftModifier,
  EffectContext,
  Hooks,
  QueryContext,
  ScavengeModifier,
} from '../../engine/effects';
import { PHASES, type Hiker, type ResourceId, type TileId } from '../../engine/types';
import { CARDS } from '../challenges';
import { CONDITIONS } from '../conditions';
import { RESOURCES } from '../resources';
import { atLv, merge, others, tileLabel, type StepEffect } from './effects';
import { ALL_KNOWN, stepLevelOf } from './treeKit';
import { DEC9 } from './treesDec9';

const N = BALANCE.trails.nathan;
const MI = BALANCE.trails.mitchell;
const L = BALANCE.trails.leah;
const PW = BALANCE.trails.preparedWink;
const S = DEC9;

type Once = 'day' | 'twoPhases' | 'phase';

/** A value at a level (at least 1) from a list of numbers. */
const at = (values: readonly number[], level: number) =>
  values[Math.min(Math.max(1, level), values.length) - 1] ?? 0;

/** A value at a step's level from a list of anything (`atLv` is for numbers). */
const atLvOf = <T>(ctx: QueryContext, stepId: string, values: readonly T[]): T =>
  values[Math.min(Math.max(1, stepLevelOf(ctx.self, stepId)), values.length) - 1]!;

/** A count of phases since the hike began, for "every 2 phases". */
const phaseNo = (ctx: QueryContext) =>
  ctx.state.day * PHASES.length + PHASES.indexOf(ctx.state.phase);

/** An ability's limit for how often it works now. */
const limitOf = (once: Once): AbilityDef['limit'] =>
  once === 'day' ? { per: 'day', uses: 1 } : { per: 'phase', uses: 1 };

/** "Every 2 phases": why it can't be used yet, if it was used too lately. */
function tooSoon(ctx: QueryContext, once: Once, memo: string, every: number, label: string) {
  if (once !== 'twoPhases') return undefined;
  const last = ctx.memo(ctx.self, memo);
  return last !== undefined && phaseNo(ctx) - last < every
    ? `${label} is ready again next phase.`
    : undefined;
}

const needsEnergy = (ctx: QueryContext, energy: number) =>
  ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ── Nathan: Singer, Choir, Singer III ──────────────────────────────────────

const SINGER_MEMO = 'singer';

/**
 * Singer: every hiker on Nathan's tile gains Morale. Choir: for each human
 * there (Nathan too), and Happy at his level 2 when he has the Morale. Singer
 * III: it reaches the tiles next to him, and gives Luck for the phase.
 */
function singer(label: string, tier: 1 | 2 | 3): AbilityDef {
  const SI = N.singer;
  const once = (ctx: QueryContext) => atLvOf(ctx, S.singer, SI.once);
  const energy = (ctx: QueryContext) => atLv(ctx, S.singer, SI.energy);
  return {
    id: 'singer',
    label,
    limit: { per: 'day', uses: 1 },
    limitFor: (ctx) => limitOf(once(ctx)),
    validate: (ctx) =>
      tooSoon(ctx, once(ctx), SINGER_MEMO, SI.everyPhases, label) ?? needsEnergy(ctx, energy(ctx)),
    apply(ctx) {
      ctx.setMemo(ctx.self, SINGER_MEMO, phaseNo(ctx));
      const e = energy(ctx);
      if (e > 0) ctx.payEnergy(ctx.self, e, label);
      const here = ctx.hikersOnTile(ctx.self.tileId);
      // Choir: dogs, cats and plush gain it, but only humans raise it (58, section 1).
      const humans = here.filter((h) => h.family === 'human').length;
      const gain = tier >= 2 ? N.choir.perHuman * humans : SI.morale;
      // Happy when Nathan has the Morale as he sings (Claude's call: before the gain).
      const happy =
        tier >= 2 &&
        stepLevelOf(ctx.self, S.choir) >= 2 &&
        ctx.self.stats.morale >= N.choir.happyAt;
      const near =
        tier >= 3
          ? ctx.state.hikers.filter(
              (h) =>
                h.status === 'active' &&
                h.tileId !== ctx.self.tileId &&
                ctx.distance(ctx.self.tileId, h.tileId) <= N.singerIII.reach,
            )
          : [];
      const luck = tier >= 3 ? atLv(ctx, S.singerIII, N.singerIII.luck) : 0;
      // The hikers next to him gain what those on his tile do (Claude's call).
      for (const h of [...here, ...near]) {
        if (gain > 0) ctx.changeStat(h, 'morale', gain, label);
        if (happy) ctx.addCondition(h, 'happy', N.choir.happyPhases, 'phases', label);
        // Everyone it reaches gets the Luck (Claude's call).
        if (luck > 0) ctx.addLuck(h, luck, label);
      }
    },
  };
}

// ── Nathan: Strong Starter, II, III ────────────────────────────────────────

/**
 * Is Strong Starter working now: the first biome (Black Diamond's first
 * area), and with Strong Starter III the mornings of later ones, then all day.
 */
function strongStarterOn(ctx: QueryContext): boolean {
  const biome = ctx.biomeIndex();
  if (biome <= 0) return true;
  const third = stepLevelOf(ctx.self, S.strongStarterIII);
  if (!third) return false;
  if (third >= N.strongStarterIII.everywhereAt) return true;
  return ctx.state.phase === 'morning' && biome <= at(N.strongStarterIII.morningsThrough, third);
}
const strongStarter: Hooks = {
  modifyStatMax: (stat, ctx) => {
    if (!strongStarterOn(ctx)) return undefined;
    const SS = N.strongStarter;
    const delta =
      stat === 'energy'
        ? atLv(ctx, S.strongStarter, SS.energy)
        : stat === 'appetite'
          ? atLv(ctx, S.strongStarter, SS.appetite)
          : 0;
    return delta > 0 ? { delta } : undefined;
  },
};
/** Strong Starter II's Quality and higher-tier points, while it works. */
function strongStarterII(label: string): Hooks {
  const parts = (ctx: QueryContext) => {
    const quality = atLv(ctx, S.strongStarterII, N.strongStarterII.quality);
    const higher = atLv(ctx, S.strongStarterII, N.strongStarterII.higher);
    const words = `${label}: +${quality} Quality${higher > 0 ? ', more often a tier higher' : ''}`;
    return { quality, higher, words };
  };
  return {
    modifyCraft: (_q, ctx): CraftModifier | undefined => {
      if (!strongStarterOn(ctx)) return undefined;
      const { quality, higher, words } = parts(ctx);
      return {
        source: label,
        label: words,
        tone: 'bonus',
        quality,
        ...(higher > 0 ? { higherPlus: higher } : {}),
      };
    },
    modifyScavenge: (_q, ctx): ScavengeModifier | undefined => {
      if (!strongStarterOn(ctx)) return undefined;
      const { quality, higher, words } = parts(ctx);
      return {
        source: label,
        label: words,
        tone: 'bonus',
        itemQualityPlus: quality,
        ...(higher > 0 ? { findHigher: higher } : {}),
      };
    },
  };
}

// ── Nathan: Software Engineer, II, III ─────────────────────────────────────

/** Tool deals: more flips and Quality; II a card a tier up; III higher cards, two tiers up. */
function softwareEngineer(label: string, tier: 1 | 2 | 3): Hooks {
  return {
    modifyCraft: (q, ctx): CraftModifier | undefined => {
      if (q.type !== 'tool') return undefined;
      const SE = N.softwareEngineer;
      const quality = atLv(ctx, S.softwareEngineer, SE.quality);
      const swapUp = tier >= 2 ? atLv(ctx, S.softwareEngineerII, N.softwareEngineerII.chance) : 0;
      const higher = tier >= 3 ? atLv(ctx, S.softwareEngineerIII, N.softwareEngineerIII.higher) : 0;
      const twoUp = tier >= 3 ? atLv(ctx, S.softwareEngineerIII, N.softwareEngineerIII.twoUp) : 0;
      const parts = [
        plural(SE.flips, 'more flip', 'more flips'),
        ...(quality > 0 ? [`+${quality} Quality`] : []),
        ...(swapUp > 0 ? ['a tool a tier up'] : []),
        ...(higher > 0 ? ['more often a tier higher'] : []),
      ];
      return {
        source: label,
        label: `${label}: ${parts.join(', ')}`,
        tone: 'bonus',
        cards: SE.flips,
        ...(quality > 0 ? { quality } : {}),
        ...(swapUp > 0 ? { swapUp } : {}),
        ...(higher > 0 ? { higher } : {}),
        ...(twoUp > 0 ? { twoUp } : {}),
      };
    },
  };
}

// ── Mitchell: Soccer Player, II, Soccer President ──────────────────────────

/**
 * Beating a challenge: Appetite and Energy at Soccer Player's level, and
 * with II another action from a high enough tier. Soccer President: the
 * hikers on Mitchell's tile too, then every hiker (58, section 2: his levels).
 */
function soccerPlayer(label: string, tier: 1 | 2 | 3): Hooks {
  return {
    onChallengeBeaten: (e, ctx) => {
      const president = tier >= 3 ? stepLevelOf(ctx.self, S.soccerPresident) : 0;
      const appetite = atLv(ctx, S.soccerPlayer, MI.soccerPlayer.appetite);
      const energy = atLv(ctx, S.soccerPlayer, MI.soccerPlayer.energy);
      const fromTier = atLv(ctx, S.soccerPlayerII, MI.soccerPlayerII.fromTier);
      for (const id of e.hikerIds) {
        const h = ctx.state.hikers.find((x) => x.id === id);
        if (!h || h.status === 'abandoned') continue;
        const covered =
          h.id === ctx.self.id ||
          president >= 2 ||
          (president >= 1 && h.tileId === ctx.self.tileId);
        if (!covered) continue;
        if (appetite > 0) ctx.changeStat(h, 'appetite', appetite, label);
        if (energy > 0) ctx.changeStat(h, 'energy', energy, label);
        if (tier >= 2 && e.tier >= fromTier) ctx.refundAction(h, label);
      }
    },
  };
}

// ── Mitchell: Customer Service Voice, II, Knows a Guy ──────────────────────

/** Mitchell buying: resources (then items, then blueprints) cost less, never below 1 cap. */
function customerService(label: string, tier: 1 | 2): Hooks {
  return {
    modifyCost: (q, ctx) => {
      if (q.key !== 'buy.caps' || q.actorId !== ctx.self.id || !q.offer) return undefined;
      const blueprints = tier >= 2 && stepLevelOf(ctx.self, S.customerServiceII) >= 2;
      const covers =
        q.offer === 'resource' ||
        (q.offer === 'item' && tier >= 2) ||
        (q.offer === 'blueprint' && blueprints);
      if (!covers) return undefined;
      const less = Math.min(
        atLv(ctx, S.customerService, MI.customerService.less),
        Math.max(0, (q.listed ?? 0) - 1),
      );
      return less > 0 ? { source: label, flat: -less } : undefined;
    },
  };
}

const KNOWS_A_GUY = 'Knows a Guy';
/**
 * Knows a Guy: the first merchant Mitchell reaches in a biome has a random
 * item free (counted only when one could be: Claude's call); and free
 * NEW STOCK or ↻ while he's at a merchant.
 */
const knowsAGuy: Hooks = {
  onMove: (e, ctx) => {
    if (ctx.state.section.tiles[e.to]?.feature !== 'merchant') return;
    if (ctx.used(ctx.self, 'knowsAGuy', 'biome') >= MI.knowsAGuy.perBiome) return;
    if (ctx.freeItemAt(e.to, KNOWS_A_GUY)) ctx.tally(ctx.self, 'knowsAGuy', 1, 'biome');
  },
  freeShopRefreshes: (ctx) => atLv(ctx, S.knowsAGuy, MI.knowsAGuy.refreshes),
};

// ── Mitchell: Wine Tasting, II, III ────────────────────────────────────────

/** Mitchell's Wine: he crafts it whatever his tier, at more Quality (5 with the Morale). */
function wineTasting(label: string): Hooks {
  return {
    blueprintAnyTier: (itemId) => itemId === 'wine',
    modifyCraft: (q, ctx): CraftModifier | undefined => {
      if (q.type !== 'food') return undefined;
      const WT = MI.wineTasting;
      const five = atLv(ctx, S.wineTasting, WT.fiveAtMorale);
      const top = five > 0 && ctx.self.stats.morale >= five;
      const quality = top ? WT.topQuality : atLv(ctx, S.wineTasting, WT.quality);
      return {
        source: label,
        label: top
          ? `${label}: Wine at Quality ${WT.topQuality}`
          : `${label}: Wine +${quality} Quality`,
        tone: 'bonus',
        itemQuality: { wine: quality },
      };
    },
  };
}
/**
 * Wine Tasting II (77-new-hikers-citro-tub-and-sounds.md, section 5.2): his
 * Wine sells for more caps, at Wine Tasting II's learned level from either
 * step.
 */
const wineTastingII: Hooks = {
  madeSells: (q, ctx) =>
    q.itemId === 'wine' ? atLv(ctx, S.wineTastingII, MI.wineTastingII.caps) : 0,
};
/** Wine Tasting III (the old II): whoever drinks his Wine is Lucky more often, and gains Morale and Energy each sip. */
function wineTastingIII(label: string): Hooks {
  return {
    eatMade: (q, ctx) => {
      if (q.itemId !== 'wine') return undefined;
      const WT3 = MI.wineTastingIII;
      const energy = atLv(ctx, S.wineTastingIII, WT3.energy);
      return {
        source: label,
        // Wine's "good" is its Lucky chance out of 100.
        values: { good: Math.round(atLv(ctx, S.wineTastingIII, WT3.lucky) * 100) },
        stats: {
          morale: atLv(ctx, S.wineTastingIII, WT3.morale),
          ...(energy > 0 ? { energy } : {}),
        },
      };
    },
  };
}

// ── Leah: Short, Tiny, Short II ────────────────────────────────────────────

/** Short: the mover pays no Appetite for her in a Move All. */
const short: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'moveAll.perHiker' && q.subjectId === ctx.self.id
      ? { source: 'Short', percent: -100 }
      : undefined,
};
/** Tiny, when on: her chance to sit out each challenge she lands on (engine: challenges/reveal.ts). */
const tiny: Hooks = {
  sitOutChance: (ctx) => atLv(ctx, S.tiny, L.tiny.chance),
};
/** Short II: being brought keeps her turn; then she can be brought after it; then gets another. */
const shortII: Hooks = merge(short, {
  keepsActionWhenBrought: () => true,
  broughtActed: (ctx) => stepLevelOf(ctx.self, S.shortII) >= 2,
  onMove: (e, ctx) => {
    if (e.role !== 'brought' || e.via !== 'moveAll') return;
    if (stepLevelOf(ctx.self, S.shortII) < 3 || !ctx.self.acted) return;
    if (ctx.used(ctx.self, 'shortII', 'phase') >= L.shortII.freeActions) return;
    ctx.tally(ctx.self, 'shortII', 1, 'phase');
    ctx.refundAction(ctx.self, 'Short II');
  },
});

// ── Leah: Chiropractic Assistant, II, III ──────────────────────────────────

const CHIRO_MEMO = 'chiropractic';
const badConditions = (h: Hiker) =>
  h.conditions.filter((c) => CONDITIONS[c.id]?.kind === 'negative');
const conditionName = (id: string) => CONDITIONS[id]?.name ?? id;

/**
 * Chiropractic Assistant: for Energy, Leah removes a bad condition she picks
 * from a hiker on her tile; II: more often; III: herself too, then (level 2)
 * the condition she picks from everyone on her tile who has it (Claude's call).
 */
function chiropractic(label: string, tier: 1 | 2 | 3): AbilityDef {
  const CA = L.chiropractic;
  const energy = (ctx: QueryContext) => atLv(ctx, S.chiropractic, CA.energy);
  const once = (ctx: QueryContext): Once => atLvOf(ctx, S.chiropracticII, CA.once);
  const everyone = (ctx: QueryContext) =>
    tier >= 3 && stepLevelOf(ctx.self, S.chiropracticIII) >= 2;
  const patients = (ctx: QueryContext) =>
    ctx.hikersOnTile(ctx.self.tileId).filter((h) => tier >= 3 || h.id !== ctx.self.id);
  const choicesFor = (ctx: QueryContext): AbilityChoice[] => {
    if (everyone(ctx)) {
      const ids = [...new Set(patients(ctx).flatMap((h) => badConditions(h).map((c) => c.id)))];
      return ids.map((id) => ({ id, label: conditionName(id) }));
    }
    return patients(ctx).flatMap((h) =>
      badConditions(h).map((c) => ({
        id: `${h.id}|${c.id}`,
        label: `${h.name}: ${conditionName(c.id)}`,
      })),
    );
  };
  return {
    id: 'chiropractic',
    label,
    limit: tier === 1 ? { per: 'biome', uses: 1 } : { per: 'day', uses: 1 },
    ...(tier >= 2 ? { limitFor: (ctx: QueryContext) => limitOf(once(ctx)) } : {}),
    choicesFor,
    unavailable: (ctx) => (choicesFor(ctx).length ? undefined : 'Nobody here has a bad condition.'),
    validate(ctx, choice) {
      const soon =
        tier >= 2 ? tooSoon(ctx, once(ctx), CHIRO_MEMO, CA.everyPhases, label) : undefined;
      if (soon) return soon;
      if (choice !== undefined && !choicesFor(ctx).some((c) => c.id === choice)) {
        return 'Pick a bad condition on a hiker here.';
      }
      return needsEnergy(ctx, energy(ctx));
    },
    apply(ctx, choice) {
      if (!choice) return;
      ctx.setMemo(ctx.self, CHIRO_MEMO, phaseNo(ctx));
      ctx.payEnergy(ctx.self, energy(ctx), label);
      if (everyone(ctx)) {
        for (const h of patients(ctx)) ctx.cure(h, choice, label);
        return;
      }
      const [hikerId, conditionId] = choice.split('|');
      const h = ctx.state.hikers.find((x) => x.id === hikerId);
      if (h && conditionId) ctx.cure(h, conditionId, label);
    },
  };
}

// ── Leah: Acts of Service, II, III ─────────────────────────────────────────

/**
 * Acts of Service: for Energy (and, at first, her turn), another hiker on
 * Leah's tile gains Morale (Claude's call: not herself). II: not her turn,
 * but once a day, then once a phase. III: free, then a chance for the others.
 */
function actsOfService(label: string, tier: 1 | 2 | 3): AbilityDef {
  const AS = L.actsOfService;
  const energy = (ctx: QueryContext) => (tier >= 3 ? 0 : atLv(ctx, S.actsOfService, AS.energy));
  const choicesFor = (ctx: QueryContext): AbilityChoice[] =>
    others(ctx).map((h) => ({ id: h.id, label: h.name }));
  return {
    id: 'actsOfService',
    label,
    limit: tier === 1 ? { per: 'phase', uses: Infinity } : { per: 'day', uses: 1 },
    ...(tier >= 2
      ? {
          limitFor: (ctx: QueryContext) => limitOf(atLvOf(ctx, S.actsOfServiceII, AS.once)),
        }
      : { usesAction: true as const }),
    choicesFor,
    unavailable: (ctx) => (others(ctx).length ? undefined : 'Nobody else is on Leah’s tile.'),
    validate(ctx, choice) {
      if (choice !== undefined && !choicesFor(ctx).some((c) => c.id === choice)) {
        return 'Pick a hiker on Leah’s tile.';
      }
      return needsEnergy(ctx, energy(ctx));
    },
    apply(ctx, choice) {
      const who = others(ctx).find((h) => h.id === choice);
      if (!who) return;
      const e = energy(ctx);
      if (e > 0) ctx.payEnergy(ctx.self, e, label);
      ctx.changeStat(who, 'morale', atLv(ctx, S.actsOfService, AS.morale), label);
      if (tier < 3 || stepLevelOf(ctx.self, S.actsOfServiceIII) < 2) return;
      for (const h of others(ctx)) {
        if (h.id !== who.id && ctx.roll(AS.othersChance)) {
          ctx.changeStat(h, 'morale', AS.othersMorale, label);
        }
      }
    },
  };
}

// ── Prepared Wink: Coming Prepared, II, No One Left Behind, II ─────────────

const COMING = 'Coming Prepared';
/**
 * Coming Prepared: moving (or leading a Move All) onto a tile whose challenge
 * shows gives Energy; from level 2, a Move All onto a challenge gives back
 * Appetite, as Cody's Alpha Dog does.
 */
const comingPrepared: Hooks = {
  onMove: (e, ctx) => {
    if (e.role !== 'actor') return;
    const tile = ctx.state.section.tiles[e.to];
    const card = tile?.revealedCard;
    if (!tile || !card || tile.quiet || CARDS[card.cardId]?.kind !== 'challenge') return;
    if (!card.hidden) ctx.changeStat(ctx.self, 'energy', PW.comingPrepared.energy, COMING);
    const back = atLv(ctx, S.comingPrepared, PW.comingPrepared.appetite);
    if (e.via === 'moveAll' && back > 0) ctx.changeStat(ctx.self, 'appetite', back, COMING);
  },
};
const comingPreparedII: Hooks = merge(comingPrepared, {
  freePrepareSlots: (ctx) => atLv(ctx, S.comingPreparedII, PW.comingPreparedII.free),
});

/**
 * No One Left Behind: a challenge Wink's Move All led onto (the hikers he
 * brought and Wink): those who fail stay, and lose less at its later levels;
 * II: they get a share of its XP.
 */
function noOneLeftBehind(label: string, tier: 1 | 2): Hooks {
  return {
    easesFail: (_e, ctx) => {
      const NO = PW.noOneLeftBehind;
      const less = {
        energy: atLv(ctx, S.noOneLeftBehind, NO.energy),
        appetite: atLv(ctx, S.noOneLeftBehind, NO.appetite),
        resources: atLv(ctx, S.noOneLeftBehind, NO.resources),
      };
      const any = less.energy || less.appetite || less.resources;
      const xpShare = tier >= 2 ? atLv(ctx, S.noOneLeftBehindII, PW.noOneLeftBehindII.xpShare) : 0;
      return {
        source: label,
        stays: true,
        ...(any ? { less } : {}),
        ...(xpShare > 0 ? { xpShare } : {}),
      };
    },
  };
}

// ── Prepared Wink: Always Prepared, II, III, IV ────────────────────────────

/** Tiles next to Wink nobody has reached: Always Prepared I and II pick one. */
const nextTiles = (ctx: QueryContext) =>
  Object.values(ctx.state.section.tiles).filter(
    (t) => !t.visited && ctx.distance(ctx.self.tileId, t.id) === 1,
  );

/**
 * Always Prepared: for Energy, Wink looks at a connected tile and shows its
 * challenge (I: without its tier); III: every challenge within reach, no
 * pick; IV: each one it shows may drop a tier (its one roll, as Prepper II's).
 * Not his action. Only challenges are shown (Claude's call).
 */
function alwaysPrepared(label: string, tier: 1 | 2 | 3 | 4): AbilityDef {
  const AP = PW.alwaysPrepared;
  const energy = (ctx: QueryContext) => atLv(ctx, S.alwaysPrepared, AP.energy);
  const picks = tier <= 2;
  const choicesFor = (ctx: QueryContext): AbilityChoice[] =>
    nextTiles(ctx).map((t) => ({ id: t.id, label: tileLabel(ctx, t) }));
  const reached = (ctx: QueryContext): TileId[] => {
    const reach = atLv(ctx, S.alwaysPreparedIII, AP.reach);
    return Object.values(ctx.state.section.tiles)
      .filter((t) => !t.visited && ctx.distance(ctx.self.tileId, t.id) <= reach)
      .map((t) => t.id);
  };
  return {
    id: 'alwaysPrepared',
    label,
    limit: { per: 'day', uses: 1 },
    ...(tier >= 2
      ? {
          limitFor: (ctx: QueryContext) => {
            const l = stepLevelOf(ctx.self, S.alwaysPreparedII);
            const once = atLvOf(ctx, S.alwaysPreparedII, AP.once);
            return { per: once === 'phase' ? 'phase' : 'day', uses: at(AP.uses, l) };
          },
        }
      : {}),
    ...(picks ? { tileChoices: true as const, choicesFor } : {}),
    unavailable: (ctx) =>
      (picks ? choicesFor(ctx).length : reached(ctx).length)
        ? undefined
        : 'Every tile next to Wink has been reached.',
    validate(ctx, choice) {
      if (picks && choice !== undefined && !choicesFor(ctx).some((c) => c.id === choice)) {
        return 'Pick a tile next to Wink.';
      }
      return needsEnergy(ctx, energy(ctx));
    },
    apply(ctx, choice) {
      const tiles = picks ? (choice ? [choice] : []) : reached(ctx);
      if (!tiles.length) return;
      ctx.payEnergy(ctx.self, energy(ctx), label);
      let found = 0;
      for (const tileId of tiles) {
        if (ctx.peekCard(tileId).kind !== 'challenge') continue;
        found++;
        ctx.showCard(tileId, label, tier >= 2 ? undefined : { tierHidden: true });
        if (tier >= 4) ctx.lowerOnce(tileId, atLv(ctx, S.alwaysPreparedIV, AP.lower), label);
      }
      if (!found) ctx.note(ctx.self, label, 'No challenge here.');
    },
  };
}

// ── Prepared Wink: Follows the Instructions, II, III, IV ───────────────────

const RESOURCE_IDS: readonly ResourceId[] = RESOURCES.map((r) => r.id);

/**
 * Follows the Instructions: Quality on what Wink crafts from a blueprint
 * (IV: Quality 5); II and III drop a blueprint recipe's last resources; I to
 * III's later levels each learn a blueprint of their tier he doesn't know,
 * until none are left (ALL KNOWN); IV: a resource for each tool use.
 */
function followsInstructions(label: string, tier: 1 | 2 | 3 | 4, stepId: string): Hooks {
  const FI = PW.followsInstructions;
  const quality = tier >= 4 ? FI.topQuality : (FI.quality[tier - 1] ?? 0);
  const drops = FI.drops[Math.min(tier, 3) - 1] ?? 0;
  const hooks: Hooks = {
    modifyCraft: (q): CraftModifier | undefined =>
      q.blueprint
        ? {
            source: label,
            label: tier >= 4 ? `${label}: Quality ${quality}` : `${label}: +${quality} Quality`,
            tone: 'bonus',
            quality,
          }
        : undefined,
    ...(drops > 0 ? { blueprintDrops: () => drops } : {}),
    ...(tier >= 4
      ? {
          onToolUse: (_e, ctx: EffectContext) =>
            ctx.gain(ctx.self, [ctx.pick(RESOURCE_IDS)], label),
        }
      : {}),
  };
  if (tier >= 4) return hooks;
  return {
    ...hooks,
    // Its later levels: a blueprint he doesn't know, of the step's tier.
    onRaise: (ctx) => ctx.learnBlueprints(ctx.self, 'any', tier, 1, label),
    learnBlock: (ctx) =>
      stepLevelOf(ctx.self, stepId) >= 1 && ctx.unknownBlueprints(ctx.self, tier) === 0
        ? ALL_KNOWN
        : undefined,
  };
}

// ── The steps ──────────────────────────────────────────────────────────────

export const STEP_EFFECTS_DEC9: Readonly<Record<string, StepEffect>> = {
  [S.singer]: { ability: singer('Singer', 1) },
  [S.choir]: { ability: singer('Choir', 2) },
  [S.singerIII]: { ability: singer('Singer III', 3) },
  [S.strongStarter]: { hooks: strongStarter },
  [S.strongStarterII]: { hooks: merge(strongStarter, strongStarterII('Strong Starter II')) },
  [S.strongStarterIII]: { hooks: merge(strongStarter, strongStarterII('Strong Starter III')) },
  [S.softwareEngineer]: { hooks: softwareEngineer('Software Engineer', 1) },
  [S.softwareEngineerII]: { hooks: softwareEngineer('Software Engineer II', 2) },
  [S.softwareEngineerIII]: { hooks: softwareEngineer('Software Engineer III', 3) },
  [S.soccerPlayer]: { hooks: soccerPlayer('Soccer Player', 1) },
  [S.soccerPlayerII]: { hooks: soccerPlayer('Soccer Player II', 2) },
  [S.soccerPresident]: { hooks: soccerPlayer('Soccer President', 3) },
  [S.customerService]: { hooks: customerService('Customer Service Voice', 1) },
  [S.customerServiceII]: { hooks: customerService('Customer Service Voice II', 2) },
  [S.knowsAGuy]: { hooks: knowsAGuy },
  [S.wineTasting]: {
    hooks: merge(wineTasting('Wine Tasting'), {
      onLearn: (ctx) => ctx.learnBlueprint(ctx.self, 'wine', 'Wine Tasting'),
    }),
  },
  [S.wineTastingII]: {
    hooks: merge(wineTasting('Wine Tasting'), wineTastingII),
  },
  [S.wineTastingIII]: {
    hooks: merge(wineTasting('Wine Tasting'), wineTastingII, wineTastingIII('Wine Tasting III')),
  },
  [S.short]: { hooks: short },
  [S.tiny]: { toggle: { on: tiny, off: {} } },
  [S.shortII]: { hooks: shortII },
  [S.chiropractic]: { ability: chiropractic('Chiropractic Assistant', 1) },
  [S.chiropracticII]: { ability: chiropractic('Chiropractic Assistant II', 2) },
  [S.chiropracticIII]: { ability: chiropractic('Chiropractic Assistant III', 3) },
  [S.actsOfService]: { ability: actsOfService('Acts of Service', 1) },
  [S.actsOfServiceII]: { ability: actsOfService('Acts of Service II', 2) },
  [S.actsOfServiceIII]: { ability: actsOfService('Acts of Service III', 3) },
  [S.comingPrepared]: { hooks: comingPrepared },
  [S.comingPreparedII]: { hooks: comingPreparedII },
  [S.noOneLeftBehind]: { hooks: noOneLeftBehind('No One Left Behind', 1) },
  [S.noOneLeftBehindII]: { hooks: noOneLeftBehind('No One Left Behind II', 2) },
  [S.alwaysPrepared]: { ability: alwaysPrepared('Always Prepared', 1) },
  [S.alwaysPreparedII]: { ability: alwaysPrepared('Always Prepared II', 2) },
  [S.alwaysPreparedIII]: { ability: alwaysPrepared('Always Prepared III', 3) },
  [S.alwaysPreparedIV]: { ability: alwaysPrepared('Always Prepared IV', 4) },
  [S.followsInstructions]: {
    hooks: followsInstructions('Follows the Instructions', 1, S.followsInstructions),
  },
  [S.followsInstructionsII]: {
    hooks: followsInstructions('Follows the Instructions II', 2, S.followsInstructionsII),
  },
  [S.followsInstructionsIII]: {
    hooks: followsInstructions('Follows the Instructions III', 3, S.followsInstructionsIII),
  },
  [S.followsInstructionsIV]: {
    hooks: followsInstructions('Follows the Instructions IV', 4, S.followsInstructionsIV),
  },
};
