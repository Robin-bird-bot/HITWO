/**
 * What the Dec 5 hikers' steps do, group B (48-hikers-games-and-gallery.md,
 * sections 3 and 4.4–4.7): Melissa, Jackson, Nosework Ellie and Agility Finn.
 * Their trees are in treesDec5b.ts, their numbers in BALANCE.trails.
 *
 * - **Another turn** is another action this phase (section 3): a hiker who
 *   has acted gets their action back (refundAction), as Agility Class does.
 * - **Energized** gives stacks; **"+N Luck"** holds only while its condition
 *   does (Mother Nature) or for the phase it's given (Bossy II).
 * - An upgrade replaces the trait it upgrades, so its hooks include the
 *   earlier step's, and it reads the earlier step's level.
 * - Nosework Ellie's Scout path is Duke's, so its steps are Duke's
 *   (trails/effects.ts), relative to whoever holds them.
 */
import { BALANCE } from '../../config/balance';
import type {
  AbilityDef,
  CraftModifier,
  Hooks,
  QueryContext,
  ScavengeModifier,
  StepRecipe,
} from '../../engine/effects';
import type { GameState, Hiker, ScavengeCardType } from '../../engine/types';
import type { Recipe } from '../../engine/items/recipe';
import { CARDS } from '../challenges';
import type { StepEffect } from './effects';
import { stepLevelOf } from './treeKit';

const MB = BALANCE.trails.melissa;
const JK = BALANCE.trails.jackson;
const NE = BALANCE.trails.noseworkEllie;
const AF = BALANCE.trails.agilityFinn;

// ── Helpers ────────────────────────────────────────────────────────────────

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** A step's value at a hiker's level of it, from a BALANCE array (level 1 is the first). */
const atLv = (ctx: QueryContext, stepId: string, values: readonly number[]): number =>
  values[Math.min(Math.max(1, stepLevelOf(ctx.self, stepId)), values.length) - 1] ?? 0;

/** Merges hooks: an upgrade keeps the earlier step's hooks (as trails/effects.ts does). */
function merge(...all: Hooks[]): Hooks {
  const out: Record<string, unknown> = {};
  for (const h of all) {
    for (const [k, fn] of Object.entries(h)) {
      const was = out[k] as ((...a: unknown[]) => unknown) | undefined;
      if (!was || typeof fn !== 'function') {
        out[k] = fn;
        continue;
      }
      out[k] = (...a: unknown[]) => {
        const x = was(...a);
        const y = (fn as (...b: unknown[]) => unknown)(...a);
        if (x === undefined) return y;
        if (y === undefined) return x;
        return [x, y].flat();
      };
    }
  }
  return out as Hooks;
}

const PHASES = ['morning', 'afternoon', 'night'] as const;
/** This phase, counted from the start of the run (Day 1 Morning is 0). */
const phaseNo = (s: Readonly<GameState>): number =>
  (s.day - 1) * PHASES.length + PHASES.indexOf(s.phase);

/** The challenge just played on the tile (not an opportunity), and the tier it showed. */
function challengeTier(ctx: QueryContext): number | undefined {
  const open = ctx.state.challenge;
  if (!open || CARDS[open.cardId]?.kind !== 'challenge') return undefined;
  return open.shownTier ?? open.tier;
}

/** Hikers still hiking, by id. */
const active = (ctx: QueryContext) => ctx.state.hikers.filter((h) => h.status === 'active');
const named = (h: Hiker) => ({ id: h.id, label: h.name });

/** Luck for scavenging and crafting, with its label. */
const luckFrom = (source: string, label: string, luck: number) => ({
  source,
  label,
  tone: 'luck' as const,
  luck,
});

// ── Melissa ────────────────────────────────────────────────────────────────

const BOSSY = 'melissa-bossy-t1';
const BOSSY_II = 'melissa-bossy-t2';
const BOSSY_III = 'melissa-bossy-t3';
/** Memo on the hiker Bossy II gave a turn to: the phase their Luck is for (+1, so 0 is never it). */
const BOSSY_LUCK = 'melissa-bossy-luck';

/** Bossy: Melissa gives her turn (her action) to another hiker who has acted, anywhere. */
function bossy(tier: 1 | 2 | 3): AbilityDef {
  const label = ['', 'Bossy', 'Bossy II', 'Bossy III'][tier]!;
  const energyOf = (ctx: QueryContext) => atLv(ctx, BOSSY, MB.bossy.energy);
  return {
    id: 'melissaBossy',
    label,
    limit: { per: 'day', uses: 1 },
    // Bossy III: it doesn't use her turn.
    ...(tier < 3 ? { usesAction: true as const } : {}),
    choicesFor: (ctx) =>
      active(ctx)
        .filter((h) => h.id !== ctx.self.id && h.acted)
        .map(named),
    validate: (ctx) => {
      const energy = energyOf(ctx);
      return energy && ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;
    },
    apply(ctx, choice) {
      const to = ctx.state.hikers.find((h) => h.id === choice);
      if (!to) return;
      const energy = energyOf(ctx);
      if (energy) ctx.payEnergy(ctx.self, energy, label);
      ctx.refundAction(to, label);
      if (tier >= 2) {
        ctx.setMemo(to, BOSSY_LUCK, phaseNo(ctx.state) + 1);
        const e = atLv(ctx, BOSSY_II, MB.bossyII.energy);
        const a = atLv(ctx, BOSSY_II, MB.bossyII.appetite);
        if (e) ctx.changeStat(to, 'energy', e, label);
        if (a) ctx.changeStat(to, 'appetite', a, label);
      }
      if (tier === 3 && stepLevelOf(ctx.self, BOSSY_III) >= 2) {
        ctx.addCondition(ctx.self, 'motivated', MB.bossyIII.motivatedPhases, 'phases', label);
      }
    },
  };
}
/** Bossy II: the hiker given her turn has Luck for that phase. */
const bossyLuck = (target: Hiker, ctx: QueryContext) => {
  if (ctx.memo(target, BOSSY_LUCK) !== phaseNo(ctx.state) + 1) return undefined;
  const n = atLv(ctx, BOSSY_II, MB.bossyII.luck);
  return luckFrom('Bossy II', `Bossy II: +${n} Luck this phase`, n);
};
const bossyLuckHooks: Hooks = {
  modifyPartyScavenge: (_q, target, ctx) => bossyLuck(target, ctx),
  modifyPartyCraft: (_q, target, ctx) => bossyLuck(target, ctx),
};

const SOCCER = 'melissa-soccermom-t1';
const COACH = 'melissa-soccermom-t2';
const SOCCER_II = 'melissa-soccermom-t3';
/** Memo: the phase Soccer Mom II was last used. */
const SOCCER_LAST = 'melissa-soccermom-last';

/** Soccer Mom: a human on her tile who has acted gets another turn, for Energy. */
function soccerMom(upgraded: boolean): AbilityDef {
  const label = upgraded ? 'Soccer Mom II' : 'Soccer Mom';
  // Soccer Mom II costs what Soccer Mom does at its level.
  const energyOf = (ctx: QueryContext) => atLv(ctx, SOCCER, MB.soccerMom.energy);
  return {
    id: 'melissaSoccerMom',
    label,
    limit: { per: upgraded ? 'phase' : 'day', uses: 1 },
    choicesFor: (ctx) =>
      ctx
        .hikersOnTile(ctx.self.tileId)
        .filter((h) => h.family === 'human' && h.acted)
        .map(named),
    validate: (ctx) => {
      if (upgraded) {
        const last = ctx.memo(ctx.self, SOCCER_LAST);
        const every = atLv(ctx, SOCCER_II, MB.soccerMomII.every);
        if (last !== undefined && phaseNo(ctx.state) - last < every) {
          return `${label} is ready again next phase.`;
        }
      }
      const energy = energyOf(ctx);
      return ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;
    },
    apply(ctx, choice) {
      const to = ctx.state.hikers.find((h) => h.id === choice);
      if (!to) return;
      ctx.payEnergy(ctx.self, energyOf(ctx), label);
      ctx.refundAction(to, label);
      ctx.setMemo(ctx.self, SOCCER_LAST, phaseNo(ctx.state));
    },
  };
}

/** Coach: after Melissa beats a challenge, everyone on her tile is Energized (level 5: and Motivated after Tier III+). */
const coach: Hooks = {
  onChallengeResult: (e, ctx) => {
    if (!e.passed || !e.hikerIds.includes(ctx.self.id)) return;
    const tier = challengeTier(ctx);
    if (tier === undefined) return;
    const level = stepLevelOf(ctx.self, COACH);
    const how = MB.coach.energized[Math.min(Math.max(1, level), MB.coach.energized.length) - 1]!;
    const from = MB.coach.motivatedFrom;
    const motivated = level >= from.level && tier >= from.tier;
    for (const h of ctx.hikersOnTile(ctx.self.tileId)) {
      ctx.addCondition(h, 'energized', how.n, how.unit, 'Coach', { stacks: how.stacks });
      if (motivated) ctx.addCondition(h, 'motivated', from.days, 'days', 'Coach');
    }
  },
};

const D1 = 'melissa-trekker-t1';
const D1_II = 'melissa-trekker-t2';
const D1_III = 'melissa-trekker-t3';
/** Memo: the phase D1 Athlete II gave her action back. */
const D1_BACK = 'melissa-d1-back';

/** D1 Athlete: her own crossing in the Morning is free; her Move All costs less. */
const d1: Hooks = {
  modifyCost: (q, ctx) => {
    if (q.phase !== 'morning' || q.actorId !== ctx.self.id) return undefined;
    if (q.key === 'move.appetite' && q.role === 'actor' && q.subjectId === ctx.self.id) {
      return { source: 'D1 Athlete', percent: -100 };
    }
    const off = atLv(ctx, D1, MB.d1Athlete.moveAllOff);
    return q.key === 'moveAll.appetite' && off ? { source: 'D1 Athlete', flat: -off } : undefined;
  },
};
/** D1 Athlete II: her first Morning move gives her action back (level 1: for anything but a move). */
const d1II: Hooks = {
  onMove: (e, ctx) => {
    if (e.role !== 'actor' || ctx.state.phase !== 'morning') return;
    if (ctx.used(ctx.self, D1_II, 'day') > 0) return;
    ctx.tally(ctx.self, D1_II, 1, 'day');
    // A move that didn't use her action (shoes, Motivated) has nothing to give back.
    if (!ctx.self.acted) return;
    ctx.refundAction(ctx.self, 'D1 Athlete II');
    ctx.setMemo(ctx.self, D1_BACK, phaseNo(ctx.state));
    if (stepLevelOf(ctx.self, D1_II) >= 3) {
      ctx.addCondition(
        ctx.self,
        'motivated',
        MB.d1AthleteII.motivatedPhases,
        'phases',
        'D1 Athlete II',
      );
    }
  },
  canAct: (q, ctx) => {
    if (q.role !== 'actor' || (q.action.type !== 'move' && q.action.type !== 'moveAll')) {
      return undefined;
    }
    if (ctx.self.acted || stepLevelOf(ctx.self, D1_II) >= 2) return undefined;
    return ctx.memo(ctx.self, D1_BACK) === phaseNo(ctx.state)
      ? `${ctx.self.name} can do anything but move again this Morning.`
      : undefined;
  },
};
/** D1 Athlete III: Energy every Morning. */
const d1III: Hooks = {
  onPhaseStart: (e, ctx) => {
    if (e.phase !== 'morning') return;
    ctx.changeStat(ctx.self, 'energy', atLv(ctx, D1_III, MB.d1AthleteIII.energy), 'D1 Athlete III');
  },
};

// ── Jackson ────────────────────────────────────────────────────────────────

const ARCH = 'jackson-scavenger-t1';
const ARCH_II = 'jackson-scavenger-t2';
const ARCH_III = 'jackson-scavenger-t3';
/** Item finds and item cards (not Choice item cards). */
const ITEM_CARDS: readonly ScavengeCardType[] = [
  'toolFind',
  'foodFind',
  'clothesFind',
  'shelterFind',
  'trinketFind',
  'toolCard',
  'foodCard',
  'clothesCard',
  'shelterCard',
  'trinketCard',
];
const itemWeights = (w: number) =>
  Object.fromEntries(ITEM_CARDS.map((t) => [t, w])) as Partial<Record<ScavengeCardType, number>>;

/** Archeologist: items likelier on Mountain nodes (III: on every node). */
const archeologist =
  (everyNode: boolean): Hooks['modifyScavenge'] =>
  (_q, ctx) => {
    const w = atLv(ctx, ARCH, JK.archeologist.itemWeight);
    const source = everyNode ? 'Archeologist III' : 'Archeologist';
    return everyNode
      ? {
          source,
          label: `${source}: items ×${w} as likely`,
          tone: 'bonus',
          typeWeight: itemWeights(w),
        }
      : {
          source,
          label: `${source}: items ×${w} as likely on Mountain nodes`,
          tone: 'bonus',
          nodeTypeWeight: { mountain: itemWeights(w) },
        };
  };
/** Archeologist II: items he scavenges are more Quality, and higher tiers. */
const archeologistII: Hooks['modifyScavenge'] = (_q, ctx) => {
  const quality = atLv(ctx, ARCH_II, JK.archeologistII.quality);
  const tiers = atLv(ctx, ARCH_II, JK.archeologistII.tiers);
  return {
    source: 'Archeologist II',
    label: `Archeologist II: items +${quality} Quality${tiers ? `, +${tiers} tier${tiers === 1 ? '' : 's'}` : ''}`,
    tone: 'bonus',
    itemQualityPlus: quality,
    ...(tiers ? { itemTiers: tiers } : {}),
  };
};

const PALEO = 'jackson-naturalist-t1';
const PALEO_II = 'jackson-naturalist-t2';
const MOTHER = 'jackson-naturalist-t3';
const MOTHER_II = 'jackson-naturalist-t4';
/** Paleontologist: his Tending adds more Abundance. */
const paleontologist: Hooks = {
  modifyGain: (q, ctx) =>
    q.key === 'tend.abundance' && q.subjectId === ctx.self.id
      ? { source: 'Paleontologist', flat: atLv(ctx, PALEO, JK.paleontologist.tend) }
      : undefined,
};
/** Paleontologist II: his scavenging takes no Abundance (level 2: adds some). */
const paleontologistII: Hooks = {
  keepsAbundance: (ctx) => ({ chance: 1, rise: atLv(ctx, PALEO_II, JK.paleontologistII.rise) }),
};

/** Mother Nature's Luck, cards and Quality, at Jackson's level of it. */
function motherNature(ctx: QueryContext, source: string) {
  const luck = atLv(ctx, MOTHER, JK.motherNature.luck);
  const cards = atLv(ctx, MOTHER, JK.motherNature.cards);
  const quality = atLv(ctx, MOTHER, JK.motherNature.quality);
  const label = `${source}: +${luck} Luck${cards ? ` and ${cards} more card${cards === 1 ? '' : 's'}` : ''}${quality ? `, +${quality} Quality` : ''} with Abundance high`;
  const scavenge: ScavengeModifier = {
    ...luckFrom(source, label, luck),
    ...(cards ? { cards } : {}),
    ...(quality ? { itemQualityPlus: quality } : {}),
  };
  const craft: CraftModifier = {
    ...luckFrom(source, label, luck),
    ...(cards ? { cards } : {}),
    ...(quality ? { quality } : {}),
  };
  return { scavenge, craft };
}
const abundanceAtLeast = (ctx: QueryContext, share: number) =>
  ctx.state.abundance >= share * BALANCE.abundance.max;
/** Mother Nature: Jackson's, while Abundance is at 75% or more. */
const motherNatureHooks: Hooks = {
  modifyScavenge: (_q, ctx) =>
    abundanceAtLeast(ctx, JK.motherNature.atLeast)
      ? motherNature(ctx, 'Mother Nature').scavenge
      : undefined,
  modifyCraft: (_q, ctx) =>
    abundanceAtLeast(ctx, JK.motherNature.atLeast)
      ? motherNature(ctx, 'Mother Nature').craft
      : undefined,
  workingNow: (ctx) => abundanceAtLeast(ctx, JK.motherNature.atLeast),
};
/** Mother Nature II: every hiker's, Jackson's too, at a lower Abundance by level. */
const motherNatureIIOn = (ctx: QueryContext) =>
  abundanceAtLeast(ctx, atLv(ctx, MOTHER_II, JK.motherNatureII.atLeast));
const motherNatureIIHooks: Hooks = {
  modifyPartyScavenge: (_q, _target, ctx) =>
    motherNatureIIOn(ctx) ? motherNature(ctx, 'Mother Nature II').scavenge : undefined,
  modifyPartyCraft: (_q, _target, ctx) =>
    motherNatureIIOn(ctx) ? motherNature(ctx, 'Mother Nature II').craft : undefined,
  workingNow: motherNatureIIOn,
};

const SURV = 'jackson-survivalist-t1';
const SURV_II = 'jackson-survivalist-t2';
const SURV_III = 'jackson-survivalist-t3';
/** Survivalist: Meat, Mushrooms and Fish likelier. */
const survivalist: Hooks['modifyScavenge'] = (_q, ctx) => {
  const w = atLv(ctx, SURV, JK.survivalist.weight);
  return {
    source: 'Survivalist',
    label: `Survivalist: Meat, Mushrooms and Fish ×${w} as likely`,
    tone: 'bonus',
    resourceWeight: { meat: w, mushroom: w, fish: w },
  };
};
/** Survivalist II: a chance of Meat on cards from other nodes; level 3: Meat shows another card. */
const survivalistII: Hooks['modifyScavenge'] = (_q, ctx) => {
  const chance = atLv(ctx, SURV_II, JK.survivalistII.meatChance);
  const draws = atLv(ctx, SURV_II, JK.survivalistII.draws);
  return {
    source: 'Survivalist II',
    label: `Survivalist II: a ${pct(chance)} chance of Meat off Wildlife nodes`,
    tone: 'bonus',
    resourceSwap: { resource: 'meat', chance, byNode: true },
    ...(draws ? { findDraws: { resource: 'meat', draws } } : {}),
  };
};
/** Survivalist III: room for more resources. */
const survivalistIII: Hooks = {
  modifyCapacity: (q, ctx) =>
    q.key === 'resources'
      ? { source: 'Survivalist III', flat: atLv(ctx, SURV_III, JK.survivalistIII.resources) }
      : undefined,
};

// ── Nosework Ellie ─────────────────────────────────────────────────────────

const TRUFFLE = 'noseworkEllie-scavenger-t1';
const TRUFFLE_II = 'noseworkEllie-scavenger-t2';
const TRUFFLE_III = 'noseworkEllie-scavenger-t3';
/** Truffle Hunter: a chance of Mushrooms on cards from nodes that aren't Forest. */
const truffleHunter: Hooks['modifyScavenge'] = (_q, ctx) => {
  const chance = atLv(ctx, TRUFFLE, NE.truffleHunter.chance);
  return {
    source: 'Truffle Hunter',
    label: `Truffle Hunter: a ${pct(chance)} chance of Mushrooms off Forest nodes`,
    tone: 'bonus',
    resourceSwap: { resource: 'mushroom', chance, byNode: true },
  };
};
/** Truffle Hunter II: Mushrooms likelier; level 3: Appetite after taking them. */
const truffleHunterII: Hooks['modifyScavenge'] = (_q, ctx) => {
  const w = atLv(ctx, TRUFFLE_II, NE.truffleHunterII.weight);
  const appetite = atLv(ctx, TRUFFLE_II, NE.truffleHunterII.appetite);
  return {
    source: 'Truffle Hunter II',
    label: `Truffle Hunter II: Mushrooms ×${w} as likely`,
    tone: 'bonus',
    resourceWeight: { mushroom: w },
    ...(appetite ? { takeBonus: { resource: 'mushroom', appetite } } : {}),
  };
};
/** Truffle Hunter III: Mushrooms come in pairs (level 3: or threes); level 2: keep 1 more card. */
const truffleHunterIII: Hooks = {
  modifyScavenge: (_q, ctx) => {
    const T = NE.truffleHunterIII;
    const chance = atLv(ctx, TRUFFLE_III, T.chance);
    const keep = atLv(ctx, TRUFFLE_III, T.keep);
    return {
      source: 'Truffle Hunter III',
      label: `Truffle Hunter III: a ${pct(chance)} chance Mushrooms come as more`,
      tone: 'bonus',
      multiply: { resource: 'mushroom', chance, x2: 1 - atLv(ctx, TRUFFLE_III, T.threes) },
      ...(keep ? { takeBonus: { resource: 'mushroom', keep } } : {}),
    };
  },
};

const FOOD = 'noseworkEllie-chef-t1';
const FOOD_II = 'noseworkEllie-chef-t2';
const FOOD_III = 'noseworkEllie-chef-t3';
interface TruffleTable {
  meatOrFish: readonly number[];
  mushroom: readonly number[];
  oil: number;
  quality: readonly number[];
}
/**
 * A Truffle Food recipe at a level. "Meat or Fish" is a key part, all one of
 * them, like the general recipes' "Metal or Wood". TODO(wyatt): or any mix?
 */
function truffleRecipe(t: TruffleTable, level: number): Recipe {
  const at = (values: readonly number[]) =>
    values[Math.min(Math.max(1, level), values.length) - 1] ?? 0;
  const meatOrFish = at(t.meatOrFish);
  return [
    ...(meatOrFish ? [{ n: meatOrFish, ids: ['meat', 'fish'] }] : []),
    { n: at(t.mushroom), ids: ['mushroom'] },
    { n: t.oil, ids: ['oil'] },
  ];
}
/** Truffle Food III: more Quality on both recipes. */
const truffleExtra = (ctx: QueryContext) =>
  stepLevelOf(ctx.self, FOOD_III) ? atLv(ctx, FOOD_III, NE.truffleFoodIII.quality) : 0;
/** Truffle Food (Tier I) and Truffle Food II (Tier II, whatever her craft tier). */
const truffleFood = (
  stepId: string,
  recipe: Pick<StepRecipe, 'id' | 'name' | 'tier'>,
  t: TruffleTable,
): Hooks => ({
  stepRecipes: (ctx) => [
    {
      ...recipe,
      type: 'food',
      recipe: truffleRecipe(t, stepLevelOf(ctx.self, stepId)),
      quality: atLv(ctx, stepId, t.quality) + truffleExtra(ctx),
    },
  ],
});

// ── Agility Finn ───────────────────────────────────────────────────────────

const DOG = 'agilityFinn-trekker-t1';
const HEEL = 'agilityFinn-trekker-t3';
/** Tally: moves Dogility gave this phase. Each is spent by its own key (`agilityFinn-dogility:0`, …). */
const DOG_EARNED = 'agilityFinn-dogility';

/** Dogility: after a challenge, a chance of another move (II: it costs no Appetite). */
const dogility = (free: boolean): Hooks => ({
  onChallengeResult: (e, ctx) => {
    if (!e.hikerIds.includes(ctx.self.id) || challengeTier(ctx) === undefined) return;
    if (ctx.used(ctx.self, DOG_EARNED, 'phase') >= atLv(ctx, DOG, AF.dogility.perPhase)) return;
    const chance = atLv(ctx, DOG, AF.dogility.chance);
    if (chance < 1 && !ctx.roll(chance)) return;
    ctx.tally(ctx.self, DOG_EARNED, 1, 'phase');
    ctx.note(ctx.self, free ? 'Dogility II' : 'Dogility', `${ctx.self.name} can move again.`);
  },
  freeMove: (_q, ctx) => {
    const earned = ctx.used(ctx.self, DOG_EARNED, 'phase');
    for (let i = 0; i < earned; i++) {
      const key = `${DOG_EARNED}:${i}`;
      if (ctx.used(ctx.self, key, 'phase') === 0) {
        return { key, per: 'phase', ...(free ? { discount: 'all' as const } : {}) };
      }
    }
    return undefined;
  },
});

/** Heel: Finn goes to a tile with a human on it, for Appetite. It uses his action. */
const heel: AbilityDef = {
  id: 'agilityFinnHeel',
  label: 'Heel',
  limit: { per: 'day', uses: 1 },
  usesAction: true,
  tileChoices: true,
  choicesFor: (ctx) => {
    const humans = active(ctx).filter(
      (h) => h.id !== ctx.self.id && h.family === 'human' && h.tileId !== ctx.self.tileId,
    );
    return [...new Set(humans.map((h) => h.tileId))].map((id) => ({
      id,
      label: humans
        .filter((h) => h.tileId === id)
        .map((h) => h.name)
        .join(', '),
    }));
  },
  validate: (ctx) => {
    const appetite = atLv(ctx, HEEL, AF.heel.appetite);
    return ctx.self.stats.appetite < appetite ? `Needs ${appetite} Appetite.` : undefined;
  },
  apply(ctx, choice) {
    if (!choice) return;
    ctx.changeStat(ctx.self, 'appetite', -atLv(ctx, HEEL, AF.heel.appetite), 'Heel');
    ctx.moveHiker(ctx.self, choice, 'Heel');
  },
};

const SPEED = 'agilityFinn-challenger-t1';
const SPEED_II = 'agilityFinn-challenger-t2';
const SPEED_III = 'agilityFinn-challenger-t3';
/** Speed Racer: Finn faster in Dodge; II: everyone in it with him (level 2: everyone, always). */
const speedRacer = (upgraded: boolean): Hooks => ({
  dodgeSpeed: (e, ctx) => {
    const faster = atLv(ctx, SPEED, AF.speedRacer.faster);
    if (e.target.id === ctx.self.id) return faster;
    if (!upgraded) return undefined;
    return e.with || stepLevelOf(ctx.self, SPEED_II) >= 2 ? faster : undefined;
  },
});
/** Speed Racer III: a free Prepare slot in Dodge, alone (level 2: or not). */
const speedRacerIII: Hooks = {
  freePrepareSlots: (ctx, e) =>
    e?.game === 'dodge' && (e.hikerIds.length === 1 || stepLevelOf(ctx.self, SPEED_III) >= 2)
      ? AF.speedRacerIII.slots
      : undefined,
};

const SEXY = 'agilityFinn-moneymaker-t1';
const SEXY_II = 'agilityFinn-moneymaker-t2';
const SEXY_III = 'agilityFinn-moneymaker-t3';
/** Be Sexy: Energy and his action for caps; III: more when his Energy is low (or full). */
function beSexy(tier: 1 | 2 | 3): AbilityDef {
  const label = ['', 'Be Sexy', 'Be Sexy II', 'Be Sexy III'][tier]!;
  const energyOf = (ctx: QueryContext) => atLv(ctx, SEXY, AF.beSexy.energy);
  return {
    id: 'agilityFinnBeSexy',
    label,
    limit: { per: 'phase', uses: 1 },
    usesAction: true,
    validate: (ctx) => {
      const energy = energyOf(ctx);
      return ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;
    },
    apply(ctx) {
      // His Energy before he pays (Be Sexy III).
      const had = ctx.self.stats.energy;
      let caps = tier === 1 ? AF.beSexy.caps : atLv(ctx, SEXY_II, AF.beSexyII.caps);
      if (tier === 3) {
        const T = AF.beSexyIII;
        const full = stepLevelOf(ctx.self, SEXY_III) >= T.atFrom && had >= T.atOrAbove;
        if (had < T.below || full) caps += atLv(ctx, SEXY_III, T.more);
      }
      ctx.payEnergy(ctx.self, energyOf(ctx), label);
      ctx.gainCaps(caps, label);
    },
  };
}

export const STEP_EFFECTS_DEC5_B: Readonly<Record<string, StepEffect>> = {
  // Melissa
  [BOSSY]: { ability: bossy(1) },
  [BOSSY_II]: { ability: bossy(2), hooks: bossyLuckHooks },
  [BOSSY_III]: { ability: bossy(3), hooks: bossyLuckHooks },
  [SOCCER]: { ability: soccerMom(false) },
  [COACH]: { hooks: coach },
  [SOCCER_II]: { ability: soccerMom(true) },
  [D1]: { hooks: d1 },
  [D1_II]: { hooks: merge(d1, d1II) },
  [D1_III]: { hooks: merge(d1, d1II, d1III) },
  // Jackson
  [ARCH]: { hooks: { modifyScavenge: archeologist(false) } },
  [ARCH_II]: {
    hooks: merge({ modifyScavenge: archeologist(false) }, { modifyScavenge: archeologistII }),
  },
  [ARCH_III]: {
    hooks: merge({ modifyScavenge: archeologist(true) }, { modifyScavenge: archeologistII }),
  },
  [PALEO]: { hooks: paleontologist },
  [PALEO_II]: { hooks: merge(paleontologist, paleontologistII) },
  [MOTHER]: { hooks: motherNatureHooks },
  // Every hiker's, Jackson's included: in place of his own (not on top of it).
  [MOTHER_II]: { hooks: motherNatureIIHooks },
  [SURV]: { hooks: { modifyScavenge: survivalist } },
  [SURV_II]: { hooks: merge({ modifyScavenge: survivalist }, { modifyScavenge: survivalistII }) },
  [SURV_III]: {
    hooks: merge(
      { modifyScavenge: survivalist },
      { modifyScavenge: survivalistII },
      survivalistIII,
    ),
  },
  // Nosework Ellie (her Scout path is Duke's: duke-scout-t1 to t3)
  [TRUFFLE]: { hooks: { modifyScavenge: truffleHunter } },
  [TRUFFLE_II]: {
    hooks: merge({ modifyScavenge: truffleHunter }, { modifyScavenge: truffleHunterII }),
  },
  [TRUFFLE_III]: { hooks: truffleHunterIII },
  [FOOD]: {
    hooks: truffleFood(FOOD, { id: 'truffleFood', name: 'Truffle Food', tier: 1 }, NE.truffleFood),
  },
  [FOOD_II]: {
    hooks: truffleFood(
      FOOD_II,
      { id: 'truffleFoodII', name: 'Tier II Truffle Food', tier: 2 },
      NE.truffleFoodII,
    ),
  },
  // Truffle Food III adds to both recipes (truffleExtra); it does nothing of its own.
  [FOOD_III]: {},
  // Agility Finn
  [DOG]: { hooks: dogility(false) },
  'agilityFinn-trekker-t2': { hooks: dogility(true) },
  [HEEL]: { ability: heel },
  [SPEED]: { hooks: speedRacer(false) },
  [SPEED_II]: { hooks: speedRacer(true) },
  [SPEED_III]: { hooks: merge(speedRacer(true), speedRacerIII) },
  [SEXY]: { ability: beSexy(1) },
  [SEXY_II]: { ability: beSexy(2) },
  [SEXY_III]: { ability: beSexy(3) },
};
