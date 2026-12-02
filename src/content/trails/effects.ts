/**
 * What each Skill Trails step does (09-hikers.md, "The first 6 hikers" and
 * "Rules that need care"), by step id. Each one plugs into the engine's hook
 * points; the engine never checks for a step by name. Numbers are in
 * BALANCE.trails.
 *
 * - **Move All:** "brought along" means moved by someone else's Move All. It
 *   covers the leader's Appetite for that hiker and the hiker's own (a muddy
 *   line, the night). Cost cuts come first, then chances; nothing goes below 0.
 * - **First and last** (Copydog): on the hiker's tile this phase. First:
 *   nobody scavenged it earlier this phase. Last: everyone else on the tile has
 *   acted. Alone, they're both.
 * - **Usable steps** share an id with their upgrade, so uses carry over.
 */
import { BALANCE } from '../../config/balance';
import type {
  AbilityDef,
  CraftModifier,
  EffectContext,
  Hooks,
  ItemType,
  QueryContext,
  TraitDef,
} from '../../engine/effects';
import type { Hiker, Tile } from '../../engine/types';
import { CARDS } from '../challenges';
import { OFFERED_ITEMS } from '../items';
import { RESOURCES } from '../resources';
import { stepLevelOf } from './trees';

export type StepEffect = Pick<TraitDef, 'hooks' | 'ability' | 'toggle' | 'waitsOn'>;

const B = BALANCE.trails;
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** A step's value at a hiker's level of it, from a BALANCE array (level 1 is the first). */
const atLv = (ctx: QueryContext, stepId: string, values: readonly number[]): number =>
  values[Math.min(Math.max(1, stepLevelOf(ctx.self, stepId)), values.length) - 1] ?? 0;

/** Number hooks that take the best of two, not the sum, when merged. */
const PICK: Readonly<Record<string, 'max' | 'min'>> = {
  craftTier: 'max',
  craftQualityLimit: 'min',
  fireReach: 'max',
  eatsBites: 'max',
  dayNapEnergy: 'max',
  watchReach: 'max',
  bringReach: 'max',
};

/** Merges hooks: a step that upgrades another keeps the earlier one's hooks (38, rule 4). */
function merge(...all: Hooks[]): Hooks {
  const out: Record<string, unknown> = {};
  for (const h of all) {
    for (const [k, fn] of Object.entries(h)) {
      const was = out[k] as ((...a: unknown[]) => unknown) | undefined;
      if (!was || typeof fn !== 'function') {
        out[k] = fn;
        continue;
      }
      // Two of the same hook: modifiers are combined, side effects both run.
      out[k] = (...a: unknown[]) => {
        const x = was(...a);
        const y = (fn as (...b: unknown[]) => unknown)(...a);
        if (x === undefined) return y;
        if (y === undefined) return x;
        if (Array.isArray(x) || Array.isArray(y)) return [x, y].flat();
        if (typeof x === 'boolean' || typeof y === 'boolean') return !!x || !!y;
        if (typeof x === 'number' && typeof y === 'number') {
          const how = PICK[k];
          return how === 'max' ? Math.max(x, y) : how === 'min' ? Math.min(x, y) : x + y;
        }
        return [x, y];
      };
    }
  }
  return out as Hooks;
}

/** A Move All led by someone (MoveHookEvent.leaderId), and who led it. */
const leaderOf = (ctx: QueryContext, id: string | undefined) =>
  ctx.state.hikers.find((h) => h.id === id);

/** Does a tile have a River node? */
const riverHere = (ctx: QueryContext, tileId: string) =>
  (ctx.state.section.tiles[tileId]?.nodes ?? []).some((n) => n.type === 'river');

// ── Helpers ────────────────────────────────────────────────────────────────

/** Other hikers still hiking on this hiker's tile. */
const others = (ctx: QueryContext): Hiker[] =>
  ctx.hikersOnTile(ctx.self.tileId).filter((h) => h.id !== ctx.self.id);

/** Being brought along costs this hiker no Appetite: the leader's part for them, and their own. */
const broughtFree =
  (source: string): Hooks['modifyCost'] =>
  (q, ctx) =>
    q.subjectId === ctx.self.id &&
    (q.key === 'moveAll.perHiker' || (q.key === 'move.appetite' && q.role === 'brought'))
      ? { source, percent: -100 }
      : undefined;

/** Weather that isn't Clear (Rain Lover). */
const weatherOut = (ctx: QueryContext) => (ctx.state.weather?.today ?? 'clear') !== 'clear';

const resourcesOf = (node: string) => RESOURCES.filter((r) => r.node === node).map((r) => r.id);

/** Hikers who scavenged this tile earlier this phase (Copydog), not counting this one. */
function earlierThisPhase(ctx: QueryContext, tileId: string): number {
  const ids = ctx.state.scavengedToday
    .filter((r) => r.tileId === tileId && r.phase === ctx.state.phase && r.hikerId !== ctx.self.id)
    .map((r) => r.hikerId);
  return new Set(ids).size;
}

/** Everyone else on this hiker's tile has acted this phase (alone counts). */
const scavengesLast = (ctx: QueryContext) => others(ctx).every((h) => h.acted);

// ── Finn ───────────────────────────────────────────────────────────────────

const LEASH = 'finn-leader-t1';
const LEASH_II = 'finn-leader-t2';
const LEASH_III = 'finn-leader-t3';

/** Leash Puller on: Finn's Move All costs him Energy instead of Appetite (level 3: a coin flip after). */
const leashOn: Hooks = {
  pullsGroup: (ctx) => ({
    energy:
      stepLevelOf(ctx.self, LEASH) >= 3
        ? B.leashPuller.flipHigh
        : atLv(ctx, LEASH, B.leashPuller.energy),
    everyone: true,
  }),
  onMove: (e, ctx) => {
    if (e.via !== 'moveAll' || e.role !== 'actor' || stepLevelOf(ctx.self, LEASH) < 3) return;
    // The coin flip: half the time it costs the low number instead.
    if (ctx.roll(0.5)) {
      ctx.changeStat(
        ctx.self,
        'energy',
        B.leashPuller.flipHigh - B.leashPuller.flipLow,
        'Leash Puller',
      );
    }
  },
};
/** Leash Puller II off: each hiker brought rolls at II's level. */
const leashOffII: Hooks = {
  broughtWaive: (_e, ctx) =>
    ctx.roll(atLv(ctx, LEASH_II, B.leashPuller.offChance))
      ? { appetite: true, keepAction: true }
      : undefined,
};
/** Leash Puller III: brings hikers who already acted, on or off; from level 2 they may get their action back. */
const leashIII: Hooks = {
  bringsActed: () => true,
  onMove: (e, ctx) => {
    if (e.via !== 'moveAll' || e.role !== 'actor') return;
    const chance = atLv(ctx, LEASH_III, B.leashPuller.actionBack);
    if (!chance) return;
    for (const id of e.group ?? []) {
      const h = ctx.state.hikers.find((x) => x.id === id);
      if (h && h.id !== ctx.self.id && h.acted && ctx.roll(chance))
        ctx.refundAction(h, 'Leash Puller III');
    }
  },
};

const WHATCHA = 'finn-follower-t1';
const whatcha = (name: string): Hooks => ({
  modifyCost: broughtFree(name),
  onMove: (e, ctx) => {
    if (e.role !== 'brought') return;
    const chance = atLv(ctx, WHATCHA, B.whatchaUpTo.sated);
    const mover = leaderOf(ctx, e.leaderId);
    if (mover && chance && ctx.roll(chance)) {
      ctx.addCondition(mover, 'sated', B.whatchaUpTo.phases, 'phases', name);
    }
  },
});

const NEVER_ALONE = 'finn-follower-t3';
const neverAlone: Hooks = {
  freeMove: (q, ctx) =>
    ctx.hikersOnTile(q.toTileId).some((h) => h.id !== ctx.self.id)
      ? { key: 'neverAlone', per: 'phase', discount: 'all', unlimited: true }
      : undefined,
  onMove: (e, ctx) => {
    if (stepLevelOf(ctx.self, NEVER_ALONE) < 2 || e.role !== 'actor') return;
    if (ctx.hikersOnTile(e.to).some((h) => h.id !== ctx.self.id)) {
      ctx.addCondition(ctx.self, 'motivated', B.neverAlone.motivated, 'phases', 'Never Alone');
    }
  },
};

// ── Copydog ────────────────────────────────────────────────────────────────

function copydog(name: string, tier: 1 | 2 | 3): Hooks {
  return {
    modifyScavenge(q, ctx) {
      const out = [];
      const n = earlierThisPhase(ctx, q.tileId);
      if (n > 0) {
        out.push({
          source: name,
          label: `${name}: +${n} of the resource kept (${n === 1 ? '1 hiker' : `${n} hikers`} scavenged here this phase)`,
          tone: 'bonus' as const,
          bonus: { count: n, appetiteEach: 0 },
        });
      }
      const first = n === 0;
      const extra = tier === 2 ? first : tier === 3 ? scavengesLast(ctx) : false;
      if (extra) {
        out.push({
          source: name,
          label: `${name}: ${B.copydog.cards} more cards (${tier === 2 ? 'first' : 'last'} to scavenge here)`,
          tone: 'bonus' as const,
          cards: B.copydog.cards,
        });
      }
      return out;
    },
    // III: scavenging first costs no Energy (29-core-loop.md, section 1).
    ...(tier === 3
      ? {
          modifyCost: (q, ctx) =>
            q.key === 'scavenge.energy' &&
            q.subjectId === ctx.self.id &&
            earlierThisPhase(ctx, ctx.self.tileId) === 0
              ? { source: name, percent: -100 }
              : undefined,
        }
      : {}),
  };
}

// ── Ellie ──────────────────────────────────────────────────────────────────

const GARBAGE = 'ellie-chef-t1';
const GARBAGE_II = 'ellie-chef-t2';
const GARBAGE_III = 'ellie-chef-t3';

/** The Garbage recipe: Metal, Stone or Flint for the key; Quality shifts at Garbage Connoisseur's level. */
const garbage: Hooks = {
  recipeSubs: (type: ItemType, ctx) =>
    type === 'food'
      ? {
          for: ['meat', 'fish', 'mushroom'],
          with: ['metal', 'stone', 'flint'],
          quality: atLv(ctx, GARBAGE, B.garbage.quality),
        }
      : undefined,
};
const garbageFlips: Hooks = {
  modifyCraft: (q, ctx): CraftModifier | undefined => {
    if (q.type !== 'food') return undefined;
    const n = atLv(ctx, GARBAGE_II, B.garbage.flips);
    return {
      source: 'Garbage Connoisseur II',
      label: `Garbage Connoisseur II: +${n} flip${n === 1 ? '' : 's'}`,
      tone: 'bonus',
      cards: n,
    };
  },
};
const garbageTier: Hooks = {
  craftTier: (type, ctx) => (type === 'food' ? atLv(ctx, GARBAGE_III, B.garbage.tier) : undefined),
};

const FURRAGER = 'ellie-scavenger-t1';
const FUR_TRADE_ID = 'ellie-scavenger-t2';
const FURRAGER_II = 'ellie-scavenger-t3';
const furrager: Hooks = {
  modifyScavenge: (_q, ctx) => {
    const w = atLv(ctx, FURRAGER, B.furrager.weight);
    return {
      source: 'Furrager',
      label: `Furrager: Fur ×${w} as likely`,
      tone: 'bonus',
      resourceWeight: { fur: w },
    };
  },
};
/** Furrager II: every Fur comes with 1 more, and now and then 1 more on top (a ×2 or ×3 card). */
const furragerII: Hooks = {
  modifyScavenge: (_q, ctx) => ({
    source: 'Furrager II',
    label: 'Furrager II: Fur comes with 1 more',
    tone: 'bonus',
    multiply: { resource: 'fur', x2: 1 - atLv(ctx, FURRAGER_II, B.furragerII.extra) },
  }),
};

const furTradeFur = (ctx: QueryContext) => atLv(ctx, FUR_TRADE_ID, B.furTrade.fur);
const FUR_TRADE: AbilityDef = {
  id: 'furTrade',
  label: 'Fur Trade',
  limit: { per: 'phase', uses: Infinity },
  usesAction: true,
  choices: RESOURCES.map((r) => ({ id: r.id, label: r.name })),
  validate: (ctx) =>
    (ctx.self.inventory.resources.fur ?? 0) < furTradeFur(ctx)
      ? `Needs ${furTradeFur(ctx)} Fur.`
      : undefined,
  apply(ctx, choice) {
    if (!choice) return;
    ctx.spendResources(
      ctx.self,
      Array.from({ length: furTradeFur(ctx) }, () => 'fur'),
      'Fur Trade',
    );
    ctx.gain(ctx.self, [choice], 'Fur Trade');
  },
};

const SINGER_ID = 'ellie-entertainer-t1';
const SINGER_II_ID = 'ellie-entertainer-t3';
function singer(label: string, reach: 0 | 1): AbilityDef {
  return {
    id: 'singer',
    label,
    limit: { per: 'day', uses: 1 },
    validate: (ctx) => {
      const energy = atLv(ctx, SINGER_ID, B.singer.energy);
      return ctx.self.stats.energy < energy ? `Needs ${energy} Energy.` : undefined;
    },
    apply(ctx) {
      const energy = atLv(ctx, SINGER_ID, B.singer.energy);
      if (energy) ctx.changeStat(ctx.self, 'energy', -energy, label);
      const morale = atLv(ctx, SINGER_ID, B.singer.morale);
      const luck = reach === 1 && stepLevelOf(ctx.self, SINGER_II_ID) >= 2;
      const near = ctx.state.hikers.filter(
        (h) => h.status === 'active' && ctx.distance(h.tileId, ctx.self.tileId) <= reach,
      );
      for (const h of near) {
        ctx.changeStat(h, 'morale', morale, label, 'a song');
        if (luck) ctx.addCondition(h, 'lucky', 1, 'phases', label);
      }
    },
  };
}

// ── Mom (42-phase-12e.md, section 20) ──────────────────────────────────────

const DOG_MOM = 'mom-support-t1';
const AGILITY = 'mom-support-t2';
const AGILITY_II = 'mom-support-t3';
const dogMom: Hooks = {
  onTileScavenged(e, ctx) {
    const dog = ctx.state.hikers.find((h) => h.id === e.scavengerId);
    if (dog?.family !== 'dog' || dog.id === ctx.self.id) return;
    const chance = atLv(ctx, DOG_MOM, B.dogMom.chance);
    if (chance < 1 && !ctx.roll(chance)) return;
    const tile = ctx.state.section.tiles[ctx.self.tileId];
    const nodes = (tile?.nodes ?? []).filter((n) => n.type !== 'caps');
    if (!nodes.length) return;
    ctx.gain(ctx.self, [ctx.pick(resourcesOf(ctx.pick(nodes).type))], 'Dog Mom');
  },
};

function agilityClass(label: string, energyOf: (ctx: QueryContext) => number): AbilityDef {
  return {
    id: 'agilityClass',
    label,
    limit: { per: 'day', uses: 1 },
    choicesFor: (ctx) =>
      others(ctx)
        .filter((h) => h.family === 'dog' && h.acted)
        .map((h) => ({ id: h.id, label: h.name })),
    validate: (ctx) => {
      const energy = energyOf(ctx);
      return energy && ctx.self.stats.energy < energy ? `Needs ${energy} Energy.` : undefined;
    },
    apply(ctx, choice) {
      const dog = ctx.state.hikers.find((h) => h.id === choice);
      if (!dog) return;
      const energy = energyOf(ctx);
      if (energy) ctx.changeStat(ctx.self, 'energy', -energy, label);
      ctx.refundAction(dog, label);
    },
  };
}

/** Luck for scavenging and crafting, from a step, with its label. */
const luckFrom = (source: string, label: string, luck: number) => ({
  source,
  label,
  tone: 'luck' as const,
  luck,
});

/** Agility Class II: Mom's Luck while a Dog is on her tile. */
const agilityLuck: Hooks = {
  modifyScavenge: (_q, ctx) => {
    if (!others(ctx).some((h) => h.family === 'dog')) return undefined;
    const n = atLv(ctx, AGILITY_II, B.agilityClassII.luck);
    return luckFrom('Agility Class II', `Agility Class II: +${n} Luck with a Dog here`, n);
  },
  modifyCraft: (_q, ctx) => {
    if (!others(ctx).some((h) => h.family === 'dog')) return undefined;
    const n = atLv(ctx, AGILITY_II, B.agilityClassII.luck);
    return luckFrom('Agility Class II', `Agility Class II: +${n} Luck with a Dog here`, n);
  },
};

const MBA_I = 'mom-merchant-t1';
const MBA_II = 'mom-merchant-t2';
const MBA_III = 'mom-merchant-t3';
function mba(name: string, tier: 1 | 2 | 3): Hooks {
  return {
    modifyScavenge: (_q, ctx) => {
      const weight = atLv(ctx, MBA_I, B.mba.capsWeight);
      const bonus = tier >= 2 ? atLv(ctx, MBA_II, B.mbaII.capsBonus) : 0;
      const draws = tier === 3 ? atLv(ctx, MBA_III, B.mbaIII.draws) : 0;
      const twice = stepLevelOf(ctx.self, MBA_I) >= B.mba.rollTwiceFrom;
      const parts = [
        `Caps ×${weight} as likely`,
        ...(bonus ? [`Caps cards give ${bonus} more`] : []),
        ...(tier === 3 ? ['kept at once'] : []),
      ];
      return {
        source: name,
        label: `${name}: ${parts.join(', ')}`,
        tone: 'bonus',
        typeWeight: { caps: weight },
        ...(twice ? { capsRollTwice: true as const } : {}),
        ...(bonus ? { capsBonus: bonus } : {}),
        ...(tier === 3 ? { autoKeep: 'caps' as const } : {}),
        ...(draws ? { autoKeepDraws: draws } : {}),
      };
    },
  };
}

const PLAN = 'mom-packer-t1';
const PLAN_II = 'mom-packer-t2';
const PLAN_III = 'mom-packer-t3';
const ALL_RESOURCES = RESOURCES.map((r) => r.id);
/** Travel Planner: random resources, and (II) a random item of a tier or higher. */
function plan(ctx: EffectContext, cause: string): void {
  const n = atLv(ctx, PLAN, B.travelPlanner.resources);
  ctx.gain(
    ctx.self,
    Array.from({ length: n }, () => ctx.pick(ALL_RESOURCES)),
    cause,
  );
  if (!stepLevelOf(ctx.self, PLAN_II)) return;
  const chance = atLv(ctx, PLAN_II, B.travelPlannerII.itemChance);
  if (chance < 1 && !ctx.roll(chance)) return;
  const min = atLv(ctx, PLAN_II, B.travelPlannerII.minTier);
  const pool = OFFERED_ITEMS.filter(
    (d) => d.tier >= min && d.tier <= 4 && d.type !== 'present' && !d.placeholder,
  );
  if (pool.length) ctx.giveItem(ctx.self, ctx.pick(pool).id, cause);
}
const travelPlanner: Hooks = { onBiomeStart: (ctx) => plan(ctx, 'Travel Planner') };
/** Travel Planner III: a chance on each tile Mom enters for the first time this section. */
const travelPlannerIII: Hooks = {
  onMove: (e, ctx) => {
    const key = `planner:${e.to}`;
    if (ctx.used(ctx.self, key, 'biome') > 0) return;
    ctx.tally(ctx.self, key, 1, 'biome');
    const chance = atLv(ctx, PLAN_III, B.travelPlannerIII.tileChance);
    if (chance >= 1 || ctx.roll(chance)) plan(ctx, 'Travel Planner III');
  },
};

// ── Gdog and Wink: Chef and Architect Paths ────────────────────────────────

/**
 * A tier of a type with a Quality limit by the step's level (37-item-tiers.md,
 * section 3). An upgrade keeps the steps below it: their tiers keep their limits.
 */
function craftPath(type: ItemType, ids: readonly string[]): Hooks[] {
  return ids.map((id, i) => ({
    craftTier: (t, ctx) => (t === type && stepLevelOf(ctx.self, id) > 0 ? i + 2 : undefined),
    craftQualityLimit: (q, ctx) =>
      q.type === type && q.tier === i + 2 ? atLv(ctx, id, B.qualityLimit) : undefined,
  }));
}
const CHEF = ['gdog-chef-t1', 'gdog-chef-t2', 'gdog-chef-t3'];
const TAILOR = ['gdog-tailor-t1', 'gdog-tailor-t2', 'gdog-tailor-t3'];
const SMITH = ['wink-smith-t1', 'wink-smith-t2', 'wink-smith-t3'];
const chef = craftPath('food', CHEF);
const tailor = craftPath('clothes', TAILOR);
const smith = craftPath('tool', SMITH);

const EFFICIENT = 'gdog-crafter-t1';
const EFFICIENT_II = 'gdog-crafter-t2';
const EFFICIENT_III = 'gdog-crafter-t3';
/** Efficient Crafter: a chance crafting costs no Energy (given back), never at its last level. */
const efficient: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'craft.energy' &&
    q.subjectId === ctx.self.id &&
    atLv(ctx, EFFICIENT, B.efficientCrafter.free) >= 1
      ? { source: 'Efficient Crafter', percent: -100 }
      : undefined,
  onCraft: (_e, ctx) => {
    const chance = atLv(ctx, EFFICIENT, B.efficientCrafter.free);
    if (chance < 1 && ctx.roll(chance)) {
      ctx.changeStat(
        ctx.self,
        'energy',
        BALANCE.items.craft.energy,
        'Efficient Crafter',
        'crafted for free',
      );
    }
  },
};
const efficientFlips: Hooks = {
  modifyCraft: (_q, ctx) => {
    const n = atLv(ctx, EFFICIENT_II, B.efficientCrafter.flips);
    return {
      source: 'Efficient Crafter II',
      label: `Efficient Crafter II: +${n} flip${n === 1 ? '' : 's'}`,
      tone: 'bonus',
      cards: n,
    };
  },
};
const efficientQuality: Hooks = {
  modifyCraft: (_q, ctx) => {
    const n = atLv(ctx, EFFICIENT_III, B.efficientCrafter.quality);
    return {
      source: 'Efficient Crafter III',
      label: `Efficient Crafter III: +${n} Quality`,
      tone: 'bonus',
      quality: n,
    };
  },
};

// ── Wink ───────────────────────────────────────────────────────────────────

const LEAD = 'wink-leader-t1';
const leadTheWay: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'moveAll.appetite' && q.actorId === ctx.self.id
      ? { source: 'Lead the Way', flat: -atLv(ctx, LEAD, B.leadTheWay.discount) }
      : undefined,
};
const JUST_AROUND_ID = 'wink-leader-t3';
const JUST_AROUND: Hooks = {
  // Rolled once they've arrived, so each hiker's tile is where they moved to.
  waiveForGroup: (e, ctx) => {
    const h = ctx.state.hikers.find((x) => x.id === e.payerId);
    const near =
      !!h &&
      ctx.distance(h.tileId, ctx.state.section.checkpointId) <= B.justAroundTheNextCorner.tiles;
    const chance = atLv(ctx, JUST_AROUND_ID, B.justAroundTheNextCorner.chance);
    return near && (chance >= 1 || ctx.roll(chance));
  },
};

const PREPPER = 'wink-packer-t1';
const PREPPER_II = 'wink-packer-t3';
/** Prepper: at the start of each biome, random challenges (and at level 3 an opportunity) are revealed. */
const prepper: Hooks = {
  onBiomeStart: (ctx) => {
    const hidden = (kind: string) =>
      Object.values(ctx.state.section.tiles).filter(
        (t) => !t.visited && t.revealedCard?.hidden && CARDS[t.revealedCard.cardId]?.kind === kind,
      );
    const show = (kind: string, n: number) => {
      const pool = [...hidden(kind)];
      for (let i = 0; i < n && pool.length; i++) {
        const t = ctx.pick(pool);
        pool.splice(pool.indexOf(t), 1);
        // Prepper II rolls when a challenge is shown (prepperII, below).
        ctx.showCard(t.id, 'Prepper');
      }
    };
    show('challenge', atLv(ctx, PREPPER, B.prepper.challenges));
    show('opportunity', atLv(ctx, PREPPER, B.prepper.opportunities));
  },
};
/**
 * Prepper II (42-phase-12e.md, section 15): every challenge Wink reveals,
 * however he reveals it (Prepper, a tool or trinket he uses, his own
 * Infoboard check), has its one roll to drop a tier.
 */
const prepperII: Hooks = {
  onRevealChallenge: (e, ctx) =>
    ctx.lowerOnce(e.tileId, atLv(ctx, PREPPER_II, B.prepperII.lower), 'Prepper II'),
};
/** Tinkerer: 1 random Tier I tool blueprint Wink doesn't know, each time it's learned or pressed again. */
const tinkerer: Hooks = {
  onLearn: (ctx) => ctx.learnBlueprints(ctx.self, 'tool', 1, 1, 'Tinkerer'),
};

// ── Rule Changer ───────────────────────────────────────────────────────────

/** "Row 3: Bear Encounter", or "Row 3, 2nd from the left" for a tile with nothing shown. */
function tileLabel(ctx: QueryContext, tile: Tile): string {
  const shown =
    tile.revealedCard && !tile.revealedCard.hidden ? CARDS[tile.revealedCard.cardId] : undefined;
  if (shown) return `Row ${tile.row + 1}: ${shown.name}`;
  const row = Object.values(ctx.state.section.tiles)
    .filter((t) => t.row === tile.row)
    .sort((a, b) => a.col - b.col);
  const at = row.indexOf(tile) + 1;
  const nth = at === 1 ? '1st' : at === 2 ? '2nd' : at === 3 ? '3rd' : `${at}th`;
  return row.length === 1 ? `Row ${tile.row + 1}` : `Row ${tile.row + 1}, ${nth} from the left`;
}

// Wyatt's Daredevil Loop and Scout Trail (26-fixes-and-wyatt-trees.md, sections 5.2 and 5.3).
const RULE_CHANGER = 'wyatt-daredevil-t1';
const RULE_CHANGER_II = 'wyatt-daredevil-t2';
const MINIGAME_MASTER = 'wyatt-daredevil-t3';
const GAME_SIGHT = 'wyatt-scout-t1';
const GAME_SIGHT_II = 'wyatt-scout-t2';
const GAME_SIGHT_III = 'wyatt-scout-t3';

/**
 * Rule Changer (and II, at Rule Changer's level): switch a revealed minigame
 * challenge on a tile next to the hiker. Level 1 switches to a random one;
 * levels 2 and 3 pick 1 of 2 or 4.
 */
function ruleChanger(label: string): AbilityDef {
  return {
    id: 'ruleChanger',
    label,
    limit: { per: 'biome', uses: B.ruleChanger.uses },
    tileChoices: true,
    choicesFor(ctx) {
      return Object.values(ctx.state.section.tiles)
        .filter(
          (t) => ctx.distance(t.id, ctx.self.tileId) === 1 && ctx.switchOptions(t.id, 1).length > 0,
        )
        .map((t) => ({ id: t.id, label: tileLabel(ctx, t) }));
    },
    optionsFor(ctx, tileId) {
      const picks = B.ruleChanger.picks[stepLevelOf(ctx.self, RULE_CHANGER) - 1] ?? 1;
      if (picks <= 1) return [];
      return ctx.switchOptions(tileId, picks).map((id) => ({ id, label: CARDS[id]?.name ?? id }));
    },
    apply(ctx, choice) {
      const [tileId, to] = (choice ?? '').split('|');
      if (tileId) ctx.switchChallenge(tileId, to || undefined, label);
    },
  };
}

/** Rule Changer II: the first Prepare slot (two at level 2) costs nothing. */
const freeSlots: Hooks['freePrepareSlots'] = (ctx) =>
  B.ruleChanger.freeSlots[stepLevelOf(ctx.self, RULE_CHANGER_II) - 1] ?? 0;

/**
 * Minigame Master, when on: the next minigame challenge the hiker lands on
 * passes for everyone without playing, for Energy. Then it turns off. If the
 * hiker hasn't the Energy (or its uses this biome are spent), it waits, on.
 */
const minigameMaster: Hooks['onMinigameOpen'] = (_e, ctx) => {
  const at = Math.max(1, stepLevelOf(ctx.self, MINIGAME_MASTER)) - 1;
  const energy = B.minigameMaster.energy[at] ?? B.minigameMaster.energy[0]!;
  const uses = B.minigameMaster.uses[at] ?? 1;
  if (ctx.used(ctx.self, 'minigameMaster', 'biome') >= uses) return false;
  if (ctx.self.stats.energy < energy) return false;
  ctx.changeStat(ctx.self, 'energy', -energy, 'Minigame Master');
  ctx.tally(ctx.self, 'minigameMaster', 1, 'biome');
  ctx.switchOff(MINIGAME_MASTER);
  ctx.note(ctx.self, 'Minigame Master', 'Passed the minigame challenge without playing.');
  return true;
};

/** Can Game Sight show this tile's card: a minigame challenge, then (III) cost cards and opportunities. */
function sightFinds(tile: Tile, third: number): boolean {
  const card = tile.revealedCard;
  if (card && !card.hidden) return false;
  const def = card ? CARDS[card.cardId] : undefined;
  if (def?.kind === 'challenge') return !!def.minigame || third >= 1;
  if (def?.kind === 'opportunity') return third >= 2;
  return !card && third >= 2 && (!!tile.opportunity || tile.special === 'opportunity');
}

/**
 * Game Sight (II, III): at the start of each phase, each card it can see
 * within reach is revealed at Game Sight's chance. Its chance is Game
 * Sight's level; its reach, Game Sight II's; what it sees, Game Sight III's.
 */
const gameSight: Hooks['onPhaseStart'] = (_e, ctx) => {
  const chance = B.gameSight.chance[stepLevelOf(ctx.self, GAME_SIGHT) - 1] ?? 0;
  const reach = B.gameSight.reach[stepLevelOf(ctx.self, GAME_SIGHT_II)] ?? 1;
  const third = stepLevelOf(ctx.self, GAME_SIGHT_III);
  for (const tile of Object.values(ctx.state.section.tiles)) {
    if (tile.visited || !sightFinds(tile, third)) continue;
    const d = ctx.distance(ctx.self.tileId, tile.id);
    if (d < 1 || d > reach) continue;
    if (chance >= 1 || ctx.roll(chance)) ctx.showCard(tile.id, 'Game Sight');
  }
};

const RAIN = 'wyatt-naturalist-t1';
const RAIN_II = 'wyatt-naturalist-t2';
const rainLover: Hooks = {
  modifyScavenge: (_q, ctx) => {
    if (!weatherOut(ctx)) return undefined;
    const luck = atLv(ctx, RAIN, B.rainLover.luck);
    const cards = atLv(ctx, RAIN, B.rainLover.cards);
    return {
      source: 'Rain Lover',
      label: `Rain Lover: +${luck} Luck and ${cards} more card${cards === 1 ? '' : 's'} in this weather`,
      tone: 'luck',
      luck,
      cards,
    };
  },
};
/** Rain Lover II: XP in weather; at level 3, the whole party's. */
const rainLoverII: Hooks = {
  modifyXp: (_q, ctx) =>
    weatherOut(ctx) && stepLevelOf(ctx.self, RAIN_II) < 3
      ? { source: 'Rain Lover II', percent: atLv(ctx, RAIN_II, B.rainLover.xpPercent) }
      : undefined,
  modifyPartyXp: (_q, _target, ctx) =>
    weatherOut(ctx) && stepLevelOf(ctx.self, RAIN_II) >= 3
      ? { source: 'Rain Lover II', percent: atLv(ctx, RAIN_II, B.rainLover.xpPercent) }
      : undefined,
};
const rainLoverIII: Hooks = {
  onLearn: (ctx) => ctx.learnBlueprint(ctx.self, 'weatherTotem', 'Rain Lover III'),
};

// ── Cody ───────────────────────────────────────────────────────────────────

const ALPHA = 'cody-leader-t1';
const ALPHA_II = 'cody-leader-t2';
/** Alpha Dog: a Move All onto a challenge costs less, given back once the challenge opens. */
const alphaDog: Hooks = {
  onMove: (e, ctx) => {
    if (e.via !== 'moveAll' || e.role !== 'actor') return;
    const tile = ctx.state.section.tiles[e.to];
    const card = tile?.revealedCard ? CARDS[tile.revealedCard.cardId] : undefined;
    if (!tile || tile.quiet || card?.kind !== 'challenge') return;
    ctx.changeStat(ctx.self, 'appetite', atLv(ctx, ALPHA, B.alphaDog.discount), 'Alpha Dog');
  },
};
/** Alpha Dog II, levels 1–3: each hiker Cody brings onto a challenge may sit it out. */
const alphaSkip: Hooks = {
  bringsPast: (ctx) => {
    const lvl = stepLevelOf(ctx.self, ALPHA_II);
    return lvl >= 1 && lvl <= B.alphaDogII.skip.length ? atLv(ctx, ALPHA_II, B.alphaDogII.skip) : 0;
  },
};
/** Alpha Dog II (level 4) and III: Cody takes the harm for the hikers on his tile. */
const alphaHarm: Hooks = {
  takesGroupHarm: (ctx) =>
    stepLevelOf(ctx.self, ALPHA_II) >= 4 || stepLevelOf(ctx.self, 'cody-leader-t3') > 0,
};

const FIEND = 'cody-hardy-t1';
const foodFiend = (two: boolean): Hooks => ({
  eatsBites: () => (two ? 2 : 1),
  eatBonus: (ctx) => atLv(ctx, FIEND, B.foodFiend.bonus),
  lastBiteBonus: (ctx) => (stepLevelOf(ctx.self, FIEND) >= 3 ? B.foodFiend.lastBite : 0),
});
const BELLY = 'cody-hardy-t2';
const biggerBelly: Hooks = {
  modifyStatMax: (stat, ctx) =>
    stat === 'appetite' ? { delta: atLv(ctx, BELLY, B.biggerBelly.max) } : undefined,
};

const WATER = 'cody-naturalist-t1';
const waterDog: Hooks = {
  modifyScavenge: (q, ctx) => {
    if (!riverHere(ctx, q.tileId)) return undefined;
    const cards = stepLevelOf(ctx.self, WATER) >= 2 ? B.waterDog.cards : 0;
    return {
      source: 'Water Dog',
      label: `Water Dog: +${B.waterDog.luck} Luck${cards ? ` and ${cards} more card` : ''} by the river`,
      tone: 'luck',
      luck: B.waterDog.luck,
      ...(cards ? { cards } : {}),
    };
  },
  // Level 3: his scavenges by the river don't lower Abundance.
  modifyCost: (q, ctx) =>
    q.key === 'scavenge.drain' &&
    q.subjectId === ctx.self.id &&
    stepLevelOf(ctx.self, WATER) >= 3 &&
    riverHere(ctx, ctx.self.tileId)
      ? { source: 'Water Dog', percent: -100 }
      : undefined,
};
const waterDogII: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'move.appetite' &&
    q.subjectId === ctx.self.id &&
    q.role === 'actor' &&
    !!q.toTileId &&
    riverHere(ctx, q.toTileId)
      ? { source: 'Water Dog II', percent: -100 }
      : undefined,
};
const waterDogIII: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'scavenge.energy' && q.subjectId === ctx.self.id && riverHere(ctx, ctx.self.tileId)
      ? { source: 'Water Dog III', percent: -100 }
      : undefined,
};

// ── Grandpa Sherman ────────────────────────────────────────────────────────

const TRESPASS = 'sherman-trekker-t1';
const TRESPASS_II = 'sherman-trekker-t2';
/**
 * Trespasser (42-phase-12e.md, section 15): Sherman can cross to a tile beside
 * his with no line, moving alone, for extra Appetite; Trespasser III's Move
 * All crosses too, each hiker paying their own extra.
 */
const trespasser = (group: boolean): Hooks => ({
  crossesOffTrail: (via, ctx) =>
    via === 'move' || group ? atLv(ctx, TRESPASS, B.trespasser.appetite) : undefined,
});
/** Trespasser II: moving alone, a chance not to set off the challenge where he lands. */
const trespasserII: Hooks = {
  slipsPast: (_e, ctx) => {
    const chance = atLv(ctx, TRESPASS_II, B.trespasserII.skip);
    return chance >= 1 || ctx.roll(chance);
  },
};

const TANK = 'sherman-leader-t1';
const TANK_III = 'sherman-leader-t3';
const tankButt: Hooks = {
  bringsActed: () => true,
  modifyCost: (q, ctx) => {
    if (q.key !== 'moveAll.perHiker' || q.actorId !== ctx.self.id) return undefined;
    const h = ctx.state.hikers.find((x) => x.id === q.subjectId);
    if (!h?.acted) return undefined;
    return atLv(ctx, TANK, B.tankButt.free) >= 1
      ? { source: 'Tank Butt', percent: -100 }
      : { source: 'Tank Butt', flat: B.tankButt.appetite };
  },
  broughtWaive: (e, ctx) => {
    const h = ctx.state.hikers.find((x) => x.id === e.hikerId);
    const free = atLv(ctx, TANK, B.tankButt.free);
    return h?.acted && free > 0 && free < 1 && ctx.roll(free) ? { appetite: true } : undefined;
  },
};
const tankButtII: Hooks = {
  modifyCost: (q, ctx) => {
    if (q.key !== 'moveAll.perHiker' || q.actorId !== ctx.self.id) return undefined;
    const h = ctx.state.hikers.find((x) => x.id === q.subjectId);
    return h && !h.acted ? { source: 'Tank Butt II', percent: -100 } : undefined;
  },
};
const tankButtIII: Hooks = {
  onMove: (e, ctx) => {
    if (e.via !== 'moveAll' || e.role !== 'actor') return;
    const chance = atLv(ctx, TANK_III, B.tankButtIII.action);
    for (const id of e.group ?? []) {
      const h = ctx.state.hikers.find((x) => x.id === id);
      if (h && h.id !== ctx.self.id && h.acted && ctx.roll(chance))
        ctx.refundAction(h, 'Tank Butt III');
    }
  },
};

const NAPPER = 'sherman-hardy-t1';
const NAPPER_II = 'sherman-hardy-t2';
const NAPPER_III = 'sherman-hardy-t3';
const dayNapper = (afternoon: boolean): Hooks => ({
  sleepsByDay: (ctx) =>
    ctx.state.phase === 'morning' || (afternoon && ctx.state.phase === 'afternoon'),
  dayNapEnergy: (ctx) =>
    atLv(ctx, NAPPER, B.dayNapper.energy) +
    (ctx.state.phase === 'afternoon' ? atLv(ctx, NAPPER_II, B.dayNapper.afternoonExtra) : 0),
});
const dayNapperIII: Hooks = {
  onSleep: (ctx) => {
    if (ctx.state.phase === 'night') return;
    ctx.addCondition(
      ctx.self,
      'refreshed',
      atLv(ctx, NAPPER_III, B.dayNapperIII.phases),
      'phases',
      'Day Napper III',
    );
  },
};

// ── Pearl ──────────────────────────────────────────────────────────────────

const WANDERER = 'pearl-trekker-t1';
const wanderer: Hooks = {
  nightShield: (ctx) => (ctx.isAlone(ctx.self) ? atLv(ctx, WANDERER, B.wanderer.shield) : 0),
};
/** Leaving a shared tile for an empty one. */
const toEmpty = (ctx: QueryContext, from: string | undefined, to: string | undefined) =>
  !!from &&
  !!to &&
  ctx.hikersOnTile(from).some((h) => h.id !== ctx.self.id) &&
  !ctx.hikersOnTile(to).some((h) => h.id !== ctx.self.id);
const wandererII: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'move.appetite' &&
    q.via === 'move' &&
    q.subjectId === ctx.self.id &&
    toEmpty(ctx, q.fromTileId, q.toTileId)
      ? { source: 'Wanderer II', flat: -B.wanderer.discount }
      : undefined,
};
const wandererIII: Hooks = {
  freeMove: (q, ctx) =>
    toEmpty(ctx, q.fromTileId, q.toTileId) ? { key: 'wanderer', per: 'phase' } : undefined,
};

const PIRATE_III = 'pearl-scavenger-t3';
const pirate = (anyNode: boolean): Hooks => ({
  modifyScavenge: (q, ctx) =>
    anyNode || riverHere(ctx, q.tileId)
      ? {
          source: 'Pirate',
          label: `Pirate: Item finds +${atLv(ctx, 'pearl-scavenger-t1', B.pirate.points)} points`,
          tone: 'bonus',
          itemPoints: atLv(ctx, 'pearl-scavenger-t1', B.pirate.points),
        }
      : undefined,
});
const pirateIII: Hooks = {
  modifyScavenge: (_q, ctx) => ({
    source: 'Pirate III',
    label: `Pirate III: items found are Quality ${atLv(ctx, PIRATE_III, B.pirateIII.quality)}`,
    tone: 'bonus',
    itemQuality: atLv(ctx, PIRATE_III, B.pirateIII.quality),
  }),
};

const PHARAOH = 'pearl-entertainer-t1';
const PHARAOH_III = 'pearl-entertainer-t3';
const pharaohOn = (ctx: QueryContext) => others(ctx).length >= atLv(ctx, PHARAOH, B.pharaoh.others);
const pharaoh = (tier: 1 | 2 | 3): Hooks => ({
  modifyScavenge: (_q, ctx) => {
    if (!pharaohOn(ctx)) return undefined;
    const luck =
      tier === 3 && stepLevelOf(ctx.self, PHARAOH_III) >= 2 ? B.pharaoh.luckII : B.pharaoh.luck;
    const cards = tier >= 2 ? B.pharaoh.cards : 0;
    return {
      source: 'Pharaoh',
      label: `Pharaoh: +${luck} Luck${cards ? ` and ${cards} more card` : ''}`,
      tone: 'luck',
      luck,
      ...(cards ? { cards } : {}),
    };
  },
  ...(tier === 3
    ? {
        modifyTileScavenge: (_q, target, ctx) =>
          target.id !== ctx.self.id && pharaohOn(ctx)
            ? {
                source: 'Pharaoh III',
                label: `Pharaoh III: +${B.pharaoh.luck} Luck`,
                tone: 'luck',
                luck: B.pharaoh.luck,
              }
            : undefined,
      }
    : {}),
});

// ── Scarlet ────────────────────────────────────────────────────────────────

const FIERY = 'scarlet-entertainer-t1';
const FIRESIDE = 'scarlet-entertainer-t2';
const fiery: Hooks = {
  onSitByFire: (ctx) => {
    const chance = atLv(ctx, FIERY, B.fiery.chance);
    if (!(chance >= 1 || ctx.roll(chance))) return;
    const n = atLv(ctx, FIERY, B.fiery.morale);
    for (const h of ctx.hikersOnTile(ctx.self.tileId)) {
      if (h.byFire) ctx.changeStat(h, 'morale', n, 'Fiery');
    }
  },
};
const fireside: Hooks = {
  fireReach: () => 1,
  fireShare: (ctx) => stepLevelOf(ctx.self, FIRESIDE) >= 2,
};
const fireKeeper: Hooks = { sitsByFireFree: () => true };

const BEGGAR = 'scarlet-hardy-t1';
const beggar = (tier: 1 | 2 | 3): Hooks => ({
  onTileEat: (e, ctx) => {
    if (e.eaterId === ctx.self.id) return;
    const chance = atLv(ctx, BEGGAR, B.beggar.chance);
    if (!(chance >= 1 || ctx.roll(chance))) return;
    const n = atLv(ctx, BEGGAR, B.beggar.gain);
    // Beggar II: switched off, she gains Energy instead.
    const stat =
      tier >= 2 && !ctx.toggleOn(tier === 3 ? 'scarlet-hardy-t3' : 'scarlet-hardy-t2')
        ? 'energy'
        : 'appetite';
    const who = [ctx.self];
    if (tier === 3) {
      for (const h of ctx.hikersOnTile(ctx.self.tileId)) {
        if (h.characterId === 'cody' || h.characterId === 'duke') who.push(h);
      }
    }
    for (const h of who) ctx.changeStat(h, stat, n, 'Beggar', 'begging');
  },
});

const RED = 'scarlet-follower-t1';
const RED_II = 'scarlet-follower-t2';
const redMover = (ctx: QueryContext, leaderId: string | undefined, anyone: boolean) => {
  const leader = leaderOf(ctx, leaderId);
  return leader && (anyone || leader.characterId === 'cody' || leader.characterId === 'duke')
    ? leader
    : undefined;
};
const redPack = (tier: 1 | 2 | 3): Hooks => ({
  modifyCost: (q, ctx) =>
    q.key === 'moveAll.perHiker' &&
    q.subjectId === ctx.self.id &&
    !!redMover(ctx, q.actorId, tier === 3)
      ? { source: 'Red Pack', flat: -B.redPack.discount }
      : undefined,
  ...(tier >= 2
    ? {
        // Whoever else comes along, and in whatever order they were picked (42, section 15).
        keepsActionWhenBrought: (ctx: QueryContext, e: { leaderId: string }) =>
          !!redMover(ctx, e.leaderId, tier === 3),
      }
    : {}),
  onMove: (e, ctx) => {
    if (e.role !== 'brought') return;
    const mover = redMover(ctx, e.leaderId, tier === 3);
    if (!mover) return;
    const lvl = stepLevelOf(ctx.self, RED);
    if (lvl >= 2) ctx.changeStat(mover, 'morale', 1, 'Red Pack');
    if (lvl >= 3) ctx.addCondition(mover, 'sated', 1, 'phases', 'Red Pack');
    if (tier < 2) return;
    const lv2 = stepLevelOf(ctx.self, RED_II);
    if (lv2 === 2) ctx.addCondition(ctx.self, 'energized', 1, 'phases', 'Red Pack II');
    if (lv2 >= 3) ctx.addCondition(ctx.self, 'refreshed', 1, 'phases', 'Red Pack II');
    if (lv2 >= 4) ctx.addCondition(ctx.self, 'motivated', 1, 'days', 'Red Pack II');
  },
});

// ── Duke (42-phase-12e.md, section 20) ─────────────────────────────────────

const DELICATE = 'duke-naturalist-t1';
const DELICATE_II = 'duke-naturalist-t2';
const DELICATE_III = 'duke-naturalist-t3';
/** Delicate: a chance Abundance doesn't drop when Duke scavenges; II: it rises instead. */
const delicate = (up: boolean): Hooks => ({
  keepsAbundance: (ctx) => ({
    chance: atLv(ctx, DELICATE, B.delicate.keep),
    rise: up ? atLv(ctx, DELICATE_II, B.delicateII.rise) : 0,
  }),
});
/** Delicate III: Luck while Abundance is high. */
const delicateLuck = (ctx: QueryContext) => {
  const above = atLv(ctx, DELICATE_III, B.delicateIII.above);
  if (ctx.state.abundance <= above * BALANCE.abundance.max) return undefined;
  const n = atLv(ctx, DELICATE_III, B.delicateIII.luck);
  return luckFrom('Delicate III', `Delicate III: +${n} Luck while Abundance is high`, n);
};
const delicateIII: Hooks = {
  modifyScavenge: (_q, ctx) => delicateLuck(ctx),
  modifyCraft: (_q, ctx) => delicateLuck(ctx),
};

const NOSE = 'duke-scout-t1';
const NOSE_II = 'duke-scout-t2';
const NOSE_III = 'duke-scout-t3';
/** A tile with no challenge waiting: no card, or a card that isn't a challenge. */
function noChallenge(t: Tile): boolean {
  if (t.revealedCard) return CARDS[t.revealedCard.cardId]?.kind !== 'challenge';
  return !!t.quiet || !!t.opportunity || t.kind !== 'normal';
}
/** Nose for Trouble: at the start of each phase, tiles near Duke with no challenge may be marked safe. */
const nose = (far: boolean): Hooks => ({
  onPhaseStart: (_e, ctx) => {
    const reach = far ? atLv(ctx, NOSE_II, B.noseForTroubleII.reach) : 1;
    const chance = atLv(ctx, NOSE, B.noseForTrouble.chance);
    let marked = 0;
    for (const t of Object.values(ctx.state.section.tiles)) {
      if (t.visited || t.scan || t.kind !== 'normal' || !noChallenge(t)) continue;
      const d = ctx.distance(ctx.self.tileId, t.id);
      if (d < 1 || d > reach) continue;
      if (chance >= 1 || ctx.roll(chance)) {
        ctx.markSafe(t.id);
        marked += 1;
      }
    }
    if (marked) {
      ctx.note(
        ctx.self,
        'Nose for Trouble',
        `${ctx.self.name} sniffed out ${marked} safe tile${marked === 1 ? '' : 's'}.`,
      );
    }
  },
});
/** Nose for Trouble III: moving onto a marked tile costs less, for Duke, then his reds, then everyone. */
const noseIII: Hooks = {
  modifyPartyCost: (q, ctx) => {
    if (q.key !== 'move.appetite' || !q.toTileId) return undefined;
    if (!ctx.state.section.tiles[q.toTileId]?.scan?.nose) return undefined;
    const who = ctx.state.hikers.find((h) => h.id === q.subjectId);
    const lvl = stepLevelOf(ctx.self, NOSE_III);
    const ok =
      !!who &&
      (who.id === ctx.self.id ||
        lvl >= 3 ||
        (lvl >= 2 && (who.characterId === 'cody' || who.characterId === 'scarlet')));
    return ok ? { source: 'Nose for Trouble III', flat: -B.noseForTroubleIII.discount } : undefined;
  },
};

const RED_I = 'duke-packer-t1';
const RED_II_D = 'duke-packer-t2';
const RED_III_D = 'duke-packer-t3';
const REDS = ['cody', 'scarlet'];
/**
 * Middle Red's condition at a level: Cody or Scarlet on Duke's tile (levels 1
 * and 2), on it or next to it (3), then any hiker on it or next to it (4).
 */
function redsNear(ctx: QueryContext, level: number): boolean {
  return ctx.state.hikers.some((h) => {
    if (h.id === ctx.self.id || h.status !== 'active') return false;
    if (level < 4 && !REDS.includes(h.characterId ?? '')) return false;
    const d = h.tileId === ctx.self.tileId ? 0 : ctx.distance(ctx.self.tileId, h.tileId);
    return level >= 3 ? d <= 1 : d === 0;
  });
}
const middleRed: Hooks = {
  modifyCapacity: (q, ctx) =>
    q.key === 'bag.slots' && redsNear(ctx, stepLevelOf(ctx.self, RED_I))
      ? { source: 'Middle Red', flat: atLv(ctx, RED_I, B.middleRed.slots) }
      : undefined,
};
const middleRedII: Hooks = {
  modifyCapacity: (q, ctx) =>
    q.key === 'resources' && redsNear(ctx, stepLevelOf(ctx.self, RED_II_D))
      ? { source: 'Middle Red II', flat: atLv(ctx, RED_II_D, B.middleRedII.resources) }
      : undefined,
};
/** Middle Red III: more cards (and at level 3, no Energy) with Cody or Scarlet (level 4: anyone) on his tile. */
const redHere = (ctx: QueryContext) => {
  const lvl = stepLevelOf(ctx.self, RED_III_D);
  return others(ctx).some((h) => lvl >= 4 || REDS.includes(h.characterId ?? ''));
};
const middleRedIII: Hooks = {
  modifyScavenge: (_q, ctx) => {
    if (!redHere(ctx)) return undefined;
    const n = atLv(ctx, RED_III_D, B.middleRedIII.cards);
    return {
      source: 'Middle Red III',
      label: `Middle Red III: ${n} more card${n === 1 ? '' : 's'}`,
      tone: 'bonus',
      cards: n,
    };
  },
  modifyCost: (q, ctx) =>
    q.key === 'scavenge.energy' &&
    q.subjectId === ctx.self.id &&
    stepLevelOf(ctx.self, RED_III_D) >= 3 &&
    redHere(ctx)
      ? { source: 'Middle Red III', percent: -100 }
      : undefined,
};

// ── Brutus ─────────────────────────────────────────────────────────────────

const CHAOS = 'brutus-crafter-t1';
const CHAOS_II = 'brutus-crafter-t2';
const CHAOS_III = 'brutus-crafter-t3';
/** Chaotic Crafter: lower Quality, but a chance each card is another type (III: better). */
const chaotic = (tier: 1 | 2 | 3): Hooks => ({
  modifyCraft: (_q, ctx) => {
    const lower = atLv(ctx, CHAOS, B.chaoticCrafter.quality);
    const chance =
      tier >= 2 ? atLv(ctx, CHAOS_II, B.chaoticCrafterII.chance) : B.chaoticCrafter.chance;
    const quality = tier === 3 ? atLv(ctx, CHAOS_III, B.chaoticCrafterIII.quality) : 0;
    const tiers = tier === 3 ? atLv(ctx, CHAOS_III, B.chaoticCrafterIII.tiers) : 0;
    return {
      source: 'Chaotic Crafter',
      label: `Chaotic Crafter: ${lower ? `−${lower} Quality, ` : ''}${pct(chance)} a card is another type`,
      tone: lower ? 'warning' : 'bonus',
      ...(lower ? { quality: -lower } : {}),
      otherType: { chance, quality, tiers },
    };
  },
});

const LOST = 'brutus-scavenger-t1';
const LOST_II = 'brutus-scavenger-t2';
const LOST_III = 'brutus-scavenger-t3';
/** Lost: each card may come from a random node (III: and become a set card); II: more cards. */
const lost = (tier: 1 | 2 | 3): Hooks => ({
  modifyScavenge: (_q, ctx) => {
    const chance = atLv(ctx, LOST, B.lost.chance);
    const cards = tier >= 2 ? atLv(ctx, LOST_II, B.lostII.cards) : 0;
    const becomes =
      tier === 3
        ? B.lostIII.becomes[Math.min(stepLevelOf(ctx.self, LOST_III), B.lostIII.becomes.length) - 1]
        : undefined;
    return {
      source: 'Lost',
      label: `Lost: ${pct(chance)} a card comes from a random node${cards ? `, ${cards} more card${cards === 1 ? '' : 's'}` : ''}`,
      tone: 'bonus',
      lost: { chance, ...(becomes ? { becomes } : {}) },
      ...(cards ? { cards } : {}),
    };
  },
});

const CONFUSED = 'brutus-jack-t1';
const CONFUSED_II = 'brutus-jack-t2';
const CONFUSED_III = 'brutus-jack-t3';
const STATS = ['energy', 'appetite', 'morale'] as const;
/** Confused: a chance Brutus gains a random stat; III: hikers near him get the same. */
function confusedRoll(ctx: EffectContext, tier: 1 | 2 | 3): void {
  if (!ctx.roll(atLv(ctx, CONFUSED, B.confused.chance))) return;
  const stat = ctx.pick(STATS);
  const n = tier >= 2 ? atLv(ctx, CONFUSED_II, B.confusedII.amount) : 1;
  ctx.changeStat(ctx.self, stat, n, 'Confused');
  if (tier < 3) return;
  const lvl = stepLevelOf(ctx.self, CONFUSED_III);
  const near = ctx.state.hikers.filter(
    (h) =>
      h.id !== ctx.self.id &&
      h.status === 'active' &&
      (h.tileId === ctx.self.tileId || (lvl >= 3 && ctx.distance(ctx.self.tileId, h.tileId) <= 1)),
  );
  const who = lvl >= 2 ? near : near.length ? [ctx.pick(near)] : [];
  for (const h of who) ctx.changeStat(h, stat, n, 'Confused III');
}

// ── Every step ─────────────────────────────────────────────────────────────

export const STEP_EFFECTS: Readonly<Record<string, StepEffect>> = {
  // Finn
  [LEASH]: { toggle: { on: leashOn, off: {} } },
  [LEASH_II]: { toggle: { on: leashOn, off: leashOffII } },
  [LEASH_III]: { toggle: { on: merge(leashOn, leashIII), off: merge(leashOffII, leashIII) } },
  [WHATCHA]: { hooks: whatcha('Whatcha Up To?') },
  'finn-follower-t2': {
    hooks: merge(whatcha('Whatcha Up To? II'), { keepsActionWhenBrought: () => true }),
  },
  [NEVER_ALONE]: { hooks: neverAlone },
  'finn-scavenger-t1': { hooks: copydog('Copydog', 1) },
  'finn-scavenger-t2': { hooks: copydog('Copydog II', 2) },
  'finn-scavenger-t3': { hooks: copydog('Copydog III', 3) },

  // Ellie
  [GARBAGE]: { hooks: garbage },
  [GARBAGE_II]: { hooks: merge(garbage, garbageFlips) },
  [GARBAGE_III]: { hooks: merge(garbage, garbageFlips, garbageTier) },
  [FURRAGER]: { hooks: furrager },
  [FUR_TRADE_ID]: { ability: FUR_TRADE },
  [FURRAGER_II]: { hooks: merge(furrager, furragerII) },
  [SINGER_ID]: { ability: singer('Singer', 0) },
  'ellie-entertainer-t2': { hooks: { watchReach: () => 1 } },
  [SINGER_II_ID]: { ability: singer('Singer II', 1) },

  // Mom
  [DOG_MOM]: { hooks: dogMom },
  [AGILITY]: {
    ability: agilityClass('Agility Class', (ctx) => atLv(ctx, AGILITY, B.agilityClass.energy)),
  },
  [AGILITY_II]: { ability: agilityClass('Agility Class II', () => 0), hooks: agilityLuck },
  [MBA_I]: { hooks: mba('MBA', 1) },
  [MBA_II]: { hooks: mba('MBA II', 2) },
  [MBA_III]: { hooks: mba('MBA III', 3) },
  [PLAN]: { hooks: travelPlanner },
  [PLAN_II]: { hooks: travelPlanner },
  [PLAN_III]: { hooks: merge(travelPlanner, travelPlannerIII) },

  // Gdog
  'gdog-chef-t1': { hooks: chef[0]! },
  'gdog-chef-t2': { hooks: merge(chef[0]!, chef[1]!) },
  'gdog-chef-t3': { hooks: merge(chef[0]!, chef[1]!, chef[2]!) },
  [EFFICIENT]: { hooks: efficient },
  [EFFICIENT_II]: { hooks: merge(efficient, efficientFlips) },
  [EFFICIENT_III]: { hooks: merge(efficient, efficientFlips, efficientQuality) },
  'gdog-tailor-t1': { hooks: tailor[0]! },
  'gdog-tailor-t2': { hooks: merge(tailor[0]!, tailor[1]!) },
  'gdog-tailor-t3': { hooks: merge(tailor[0]!, tailor[1]!, tailor[2]!) },

  // Wink
  [LEAD]: { hooks: leadTheWay },
  'wink-leader-t2': { hooks: merge(leadTheWay, { broughtKeepAction: () => true }) },
  [JUST_AROUND_ID]: { hooks: JUST_AROUND },
  'wink-smith-t1': { hooks: smith[0]! },
  'wink-smith-t2': { hooks: merge(smith[0]!, smith[1]!) },
  'wink-smith-t3': { hooks: merge(smith[0]!, smith[1]!, smith[2]!) },
  [PREPPER]: { hooks: prepper },
  'wink-packer-t2': { hooks: tinkerer },
  [PREPPER_II]: { hooks: merge(prepper, prepperII) },

  // Wyatt
  [RAIN]: { hooks: rainLover },
  [RAIN_II]: { hooks: merge(rainLover, rainLoverII) },
  'wyatt-naturalist-t3': { hooks: merge(rainLover, rainLoverII, rainLoverIII) },
  [RULE_CHANGER]: { ability: ruleChanger('Rule Changer') },
  [RULE_CHANGER_II]: {
    ability: ruleChanger('Rule Changer II'),
    hooks: { freePrepareSlots: freeSlots },
  },
  [MINIGAME_MASTER]: { toggle: { on: { onMinigameOpen: minigameMaster }, off: {} } },
  [GAME_SIGHT]: { hooks: { onPhaseStart: gameSight } },
  [GAME_SIGHT_II]: { hooks: { onPhaseStart: gameSight } },
  [GAME_SIGHT_III]: { hooks: { onPhaseStart: gameSight } },

  // Cody
  [ALPHA]: { hooks: alphaDog },
  [ALPHA_II]: { toggle: { on: merge(alphaDog, alphaSkip, alphaHarm), off: alphaDog } },
  'cody-leader-t3': { toggle: { on: merge(alphaDog, alphaSkip, alphaHarm), off: alphaDog } },
  [FIEND]: { hooks: foodFiend(true) },
  [BELLY]: { hooks: biggerBelly },
  'cody-hardy-t3': { hooks: foodFiend(false) },
  [WATER]: { hooks: waterDog },
  'cody-naturalist-t2': { hooks: merge(waterDog, waterDogII) },
  'cody-naturalist-t3': { hooks: merge(waterDog, waterDogII, waterDogIII) },

  // Grandpa Sherman
  [TANK]: { hooks: tankButt },
  'sherman-leader-t2': { hooks: merge(tankButt, tankButtII) },
  [TANK_III]: { hooks: merge(tankButt, tankButtII, tankButtIII) },
  [TRESPASS]: { hooks: trespasser(false) },
  [TRESPASS_II]: { hooks: merge(trespasser(false), trespasserII) },
  'sherman-trekker-t3': { hooks: merge(trespasser(true), trespasserII) },
  [NAPPER]: { hooks: dayNapper(false) },
  [NAPPER_II]: { hooks: dayNapper(true) },
  [NAPPER_III]: { hooks: merge(dayNapper(true), dayNapperIII) },

  // Pearl
  [WANDERER]: { hooks: wanderer },
  'pearl-trekker-t2': { hooks: merge(wanderer, wandererII) },
  'pearl-trekker-t3': { hooks: merge(wanderer, wandererII, wandererIII) },
  'pearl-scavenger-t1': { hooks: pirate(false) },
  'pearl-scavenger-t2': { hooks: pirate(true) },
  [PIRATE_III]: { hooks: merge(pirate(true), pirateIII) },
  [PHARAOH]: { hooks: pharaoh(1) },
  'pearl-entertainer-t2': { hooks: pharaoh(2) },
  [PHARAOH_III]: { hooks: pharaoh(3) },

  // Scarlet
  [FIERY]: { hooks: fiery },
  [FIRESIDE]: { hooks: fireside },
  'scarlet-entertainer-t3': { hooks: fireKeeper },
  [BEGGAR]: { hooks: beggar(1) },
  'scarlet-hardy-t2': { toggle: { on: beggar(2), off: beggar(2) } },
  'scarlet-hardy-t3': { toggle: { on: beggar(3), off: beggar(3) } },
  [RED]: { hooks: redPack(1) },
  [RED_II]: { hooks: redPack(2) },
  'scarlet-follower-t3': { hooks: redPack(3) },

  // Duke
  [DELICATE]: { hooks: delicate(false) },
  [DELICATE_II]: { hooks: delicate(true) },
  [DELICATE_III]: { hooks: merge(delicate(true), delicateIII) },
  [NOSE]: { hooks: nose(false) },
  [NOSE_II]: { hooks: nose(true) },
  [NOSE_III]: { hooks: merge(nose(true), noseIII) },
  [RED_I]: { hooks: middleRed },
  [RED_II_D]: { hooks: merge(middleRed, middleRedII) },
  [RED_III_D]: { hooks: merge(middleRed, middleRedII, middleRedIII) },

  // Brutus
  [CHAOS]: { hooks: chaotic(1) },
  [CHAOS_II]: { hooks: chaotic(2) },
  [CHAOS_III]: { hooks: chaotic(3) },
  [LOST]: { hooks: lost(1) },
  [LOST_II]: { hooks: lost(2) },
  [LOST_III]: { hooks: lost(3) },
  [CONFUSED]: { hooks: { onStartOfDay: (ctx) => confusedRoll(ctx, 1) } },
  [CONFUSED_II]: { hooks: { onPhaseStart: (_e, ctx) => confusedRoll(ctx, 2) } },
  [CONFUSED_III]: { hooks: { onPhaseStart: (_e, ctx) => confusedRoll(ctx, 3) } },
};
