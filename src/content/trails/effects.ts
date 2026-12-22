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
import type { Hiker, ResourceId, Tile } from '../../engine/types';
import { CARDS } from '../challenges';
import { offeredItems } from '../items';
import { generalRecipe } from '../items/basicRecipes';
import { RESOURCES } from '../resources';
import { stepLevelOf } from './trees';

export type StepEffect = Pick<TraitDef, 'hooks' | 'ability' | 'toggle' | 'waitsOn'>;

const B = BALANCE.trails;
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** A step's value at a hiker's level of it, from a BALANCE array (level 1 is the first). */
export const atLv = (ctx: QueryContext, stepId: string, values: readonly number[]): number =>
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
  moveReach: 'max',
};

/** Merges hooks: a step that upgrades another keeps the earlier one's hooks (38, rule 4). */
export function merge(...all: Hooks[]): Hooks {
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
export const others = (ctx: QueryContext): Hiker[] =>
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
          name: 'Garbage recipe',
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
      return ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;
    },
    apply(ctx) {
      const energy = atLv(ctx, SINGER_ID, B.singer.energy);
      if (energy) ctx.payEnergy(ctx.self, energy, label);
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
      return energy && ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;
    },
    apply(ctx, choice) {
      const dog = ctx.state.hikers.find((h) => h.id === choice);
      if (!dog) return;
      const energy = energyOf(ctx);
      if (energy) ctx.payEnergy(ctx.self, energy, label);
      ctx.refundAction(dog, label);
    },
  };
}

/** Luck for scavenging and crafting, from a step, with its label. */
export const luckFrom = (source: string, label: string, luck: number) => ({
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
  const pool = offeredItems(ctx.state).filter(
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
export function craftPath(type: ItemType, ids: readonly string[]): Hooks[] {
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
const JA = B.justAroundTheNextCorner;
/** A tile this many steps from the checkpoint or fewer (the checkpoint itself too). */
const nearCheckpoint = (ctx: QueryContext, tileId: string) =>
  ctx.distance(tileId, ctx.state.section.checkpointId) <= JA.steps;
/** Level 3: Wink's Luck for scavenging and crafting while he's on such a tile. */
const justAroundLuck = (ctx: QueryContext) =>
  stepLevelOf(ctx.self, JUST_AROUND_ID) >= 3 && nearCheckpoint(ctx, ctx.self.tileId)
    ? luckFrom(
        'Just Around the Next Corner',
        `Just Around the Next Corner: +${JA.luck} Luck near the checkpoint`,
        JA.luck,
      )
    : undefined;
/**
 * Just Around the Next Corner (53-dec-7, section 19): Morale for Wink when he
 * moves onto a tile near the checkpoint, however he moves; at level 2 for
 * every hiker who does (TODO(wyatt): Claude's reading of "all hikers"); at
 * level 3, Luck while he's on one.
 */
const JUST_AROUND: Hooks = {
  onMove: (e, ctx) => {
    if (nearCheckpoint(ctx, e.to)) {
      ctx.changeStat(ctx.self, 'morale', JA.morale, 'Just Around the Next Corner');
    }
  },
  onPartyMove: (e, ctx) => {
    if (stepLevelOf(ctx.self, JUST_AROUND_ID) < 2 || !nearCheckpoint(ctx, e.to)) return;
    const mover = ctx.state.hikers.find((h) => h.id === e.hikerId);
    if (mover) ctx.changeStat(mover, 'morale', JA.morale, 'Just Around the Next Corner');
  },
  modifyScavenge: (_q, ctx) => justAroundLuck(ctx),
  modifyCraft: (_q, ctx) => justAroundLuck(ctx),
};

// Grandpa Wink's Architect Path (58, section 8): Erin's shelter path, in place of Packer.
const WINK_ARCHITECT = ['wink-architect-t1', 'wink-architect-t2', 'wink-architect-t3'];
const winkArchitect = craftPath('shelter', WINK_ARCHITECT);

// ── Rule Changer ───────────────────────────────────────────────────────────

/**
 * "Row 3: Bear Encounter", or "Row 3, 2nd from the left" for a tile with
 * nothing shown (or covered by smog: 56, section 14.3).
 */
export function tileLabel(ctx: QueryContext, tile: Tile): string {
  const shown =
    tile.revealedCard && !tile.revealedCard.hidden && ctx.visibleTile(tile.id)
      ? CARDS[tile.revealedCard.cardId]
      : undefined;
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
  if (ctx.spendable(ctx.self) < energy) return false;
  ctx.payEnergy(ctx.self, energy, 'Minigame Master');
  ctx.tally(ctx.self, 'minigameMaster', 1, 'biome');
  ctx.switchOff(MINIGAME_MASTER);
  ctx.note(ctx.self, 'Minigame Master', 'Passed the minigame challenge without playing.');
  return true;
};

/** Can Game Sight show this tile's card: a minigame challenge not shown yet (58, section 7). */
function sightFinds(tile: Tile): boolean {
  const card = tile.revealedCard;
  if (!card?.hidden) return false;
  const def = CARDS[card.cardId];
  return def?.kind === 'challenge' && !!def.minigame;
}

/**
 * Game Sight (II, III; 58-hikers-unlocks-and-crafters.md, section 7): at the
 * start of each phase, each minigame challenge within reach is revealed at
 * its chance. The chance is Game Sight's level, or Game Sight III's once
 * learned; the reach, Game Sight II's.
 */
const gameSight: Hooks['onPhaseStart'] = (_e, ctx) => {
  const third = stepLevelOf(ctx.self, GAME_SIGHT_III);
  const chance = third
    ? atLv(ctx, GAME_SIGHT_III, B.gameSight.chanceIII)
    : atLv(ctx, GAME_SIGHT, B.gameSight.chance);
  const reach = B.gameSight.reach[stepLevelOf(ctx.self, GAME_SIGHT_II)] ?? 1;
  for (const tile of Object.values(ctx.state.section.tiles)) {
    if (tile.visited || !sightFinds(tile)) continue;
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
  onLearn: (ctx) => ctx.learnBlueprint(ctx.self, 'weatherApp', 'Rain Lover III'),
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
    const to = ctx.state.section.tiles[q.toTileId];
    // A mark the smog hid still counts (56, section 14.4).
    if (!to?.scan?.nose && !to?.noseSafe) return undefined;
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

// ── Phase 12g: Hershal, Sinjon, Erin, Anni and Catie (44-phase-12g.md, section 13) ──

const MAX_MORALE = 10;
const pctOf = (share: number) => Math.round(share * 100);
/** Active hikers on the tiles next to this hiker's, the busiest tiles first, `n` tiles of them. */
function nextTiles(ctx: QueryContext, n: number): Set<string> {
  const counts = new Map<string, number>();
  for (const h of ctx.state.hikers) {
    if (h.status !== 'active' || ctx.distance(ctx.self.tileId, h.tileId) !== 1) continue;
    counts.set(h.tileId, (counts.get(h.tileId) ?? 0) + 1);
  }
  return new Set(
    [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, n)
      .map(([id]) => id),
  );
}

// Hershal: Guard Dog (a shield at night), Wise (XP), Peacekeeper and Uplifting (Morale).
const GUARD = 'hershal-watcher-t1';
const GUARD_II = 'hershal-watcher-t2';
const GUARD_III = 'hershal-watcher-t3';
/** Guarding tonight: the night it was used. */
const guardedTonight = (ctx: QueryContext) => ctx.memo(ctx.self, 'guardDog') === ctx.state.day;
function guardDog(label: string, appetiteOf: (ctx: QueryContext) => number | null): AbilityDef {
  return {
    id: 'guardDog',
    label,
    limit: { per: 'day', uses: 1 },
    validate: (ctx) => {
      const appetite = appetiteOf(ctx);
      if (appetite === null) return 'Guard Dog is always on now.';
      if (ctx.state.phase !== 'night') return 'Only at night.';
      return appetite && ctx.self.stats.appetite < appetite
        ? `Needs ${appetite} Appetite.`
        : undefined;
    },
    apply(ctx) {
      const appetite = appetiteOf(ctx) ?? 0;
      if (appetite) ctx.changeStat(ctx.self, 'appetite', -appetite, label);
      ctx.setMemo(ctx.self, 'guardDog', ctx.state.day);
      ctx.note(ctx.self, label, `${ctx.self.name} keeps watch over the tile tonight.`);
    },
  };
}
const guardI: Hooks = {
  nightShieldFor: (target, ctx) =>
    guardedTonight(ctx) && target.tileId === ctx.self.tileId
      ? pctOf(atLv(ctx, GUARD, B.guardDog.shield))
      : 0,
};
/**
 * Guard Dog II and III shield at Guard Dog's learned level, not its last
 * (73-wise-and-the-night-reel.md, section 2; spec 58, section 11).
 */
const guardShield = (ctx: QueryContext) => pctOf(atLv(ctx, GUARD, B.guardDog.shield));
const guardII: Hooks = {
  nightShieldFor: (target, ctx) =>
    (stepLevelOf(ctx.self, GUARD_II) >= 3 || guardedTonight(ctx)) &&
    target.tileId === ctx.self.tileId
      ? guardShield(ctx)
      : 0,
};
const guardIII: Hooks = {
  nightShieldFor: (target, ctx) => {
    const level = stepLevelOf(ctx.self, GUARD_III);
    if (level >= 3) return guardShield(ctx);
    if (target.tileId === ctx.self.tileId) return guardShield(ctx);
    return nextTiles(ctx, atLv(ctx, GUARD_III, B.guardDogIII.tiles)).has(target.tileId)
      ? guardShield(ctx)
      : 0;
  },
};
const guardIIAppetite = (ctx: QueryContext): number | null => {
  const level = Math.max(1, stepLevelOf(ctx.self, GUARD_II));
  return level >= 3 ? null : atLv(ctx, GUARD_II, B.guardDogII.appetite);
};

const WISE = 'hershal-support-t1';
const WISE_II = 'hershal-support-t2';
const WISE_III = 'hershal-support-t3';
/** Wise: more XP for Hershal (Levels 1–3; 77-new-hikers-citro-tub-and-sounds.md, section 5.1). */
const wiseI: Hooks = {
  modifyXp: (_q, ctx) => ({ source: 'Wise', flat: atLv(ctx, WISE, B.wise.xp) }),
};
/**
 * Wise II gives Wise's own XP at Wise's learned level, with no doubling
 * (73-wise-and-the-night-reel.md, section 1; 77, section 5.1). `ctx.self` is
 * Hershal in all three hooks.
 */
const wiseBoost = (ctx: QueryContext) => ({
  source: 'Wise II',
  flat: atLv(ctx, WISE, B.wise.xp),
});
const wiseII: Hooks = {
  // Level 1: everyone on Hershal's tile, him too; level 2: every hiker (him once).
  modifyXp: (_q, ctx) => (stepLevelOf(ctx.self, WISE_II) >= 2 ? undefined : wiseBoost(ctx)),
  modifyTileXp: (_q, _target, ctx) =>
    stepLevelOf(ctx.self, WISE_II) >= 2 ? undefined : wiseBoost(ctx),
  modifyPartyXp: (_q, _target, ctx) =>
    stepLevelOf(ctx.self, WISE_II) >= 2 ? wiseBoost(ctx) : undefined,
};
/**
 * Wise III (77, section 5.1): XP doubled after Wise's +N, on top of Inspired
 * (×2 and ×2): Hershal's, then also a Dog's on his tile, then any hiker's
 * there (`BALANCE.trails.wiseIII.who` by level).
 */
const WISE_III_DOUBLED = { source: 'Wise III', times: 2 } as const;
const wiseIIIReach = (ctx: QueryContext): string => {
  const who = B.wiseIII.who;
  return who[Math.min(Math.max(1, stepLevelOf(ctx.self, WISE_III)), who.length) - 1] ?? 'hershal';
};
const wiseIII: Hooks = {
  modifyXp: () => WISE_III_DOUBLED,
  modifyTileXp: (_q, target, ctx) => {
    const reach = wiseIIIReach(ctx);
    if (reach === 'tile') return WISE_III_DOUBLED;
    return reach === 'dogs' && target.family === 'dog' ? WISE_III_DOUBLED : undefined;
  },
};

const PEACE = 'hershal-entertainer-t1';
const PEACE_II_ID = 'hershal-entertainer-t2';
const UPLIFT = 'hershal-entertainer-t3';
/** Peacekeeper: a Dog's Morale loss on his tile may not happen, while he has 10 Morale. */
const peaceFor = (target: Hiker, q: { stat: string; delta: number }, ctx: QueryContext) =>
  q.stat === 'morale' &&
  q.delta < 0 &&
  target.family === 'dog' &&
  ctx.self.stats.morale >= MAX_MORALE
    ? { blockChance: atLv(ctx, PEACE, B.peacekeeper.chance) }
    : undefined;
const peaceI: Hooks = {
  modifyStatChange: (q, ctx) => peaceFor(ctx.self, q, ctx),
  modifyTileStatChange: (q, ctx) => peaceFor(q.target, q, ctx),
};
/**
 * Peacekeeper II: Peacekeeper's chance (at its learned level) from 8 Morale,
 * then 5, then always; at level 4 any hiker's (44, section 13: "It works
 * while…"; 73, section 2: not Peacekeeper's last level).
 */
const peaceIIFor = (target: Hiker, q: { stat: string; delta: number }, ctx: QueryContext) => {
  if (q.stat !== 'morale' || q.delta >= 0) return undefined;
  const level = stepLevelOf(ctx.self, PEACE_II_ID);
  if (level < 4 && target.family !== 'dog') return undefined;
  if (ctx.self.stats.morale < atLv(ctx, PEACE_II_ID, B.peacekeeperII.atLeast)) return undefined;
  return { blockChance: atLv(ctx, PEACE, B.peacekeeper.chance) };
};
const peaceII: Hooks = {
  modifyStatChange: (q, ctx) => peaceIIFor(ctx.self, q, ctx),
  modifyTileStatChange: (q, ctx) => peaceIIFor(q.target, q, ctx),
};
const uplifting: Hooks = {
  onPhaseStart: (_e, ctx) => {
    if (ctx.self.stats.morale < MAX_MORALE || ctx.self.status !== 'active') return;
    const chance = atLv(ctx, UPLIFT, B.uplifting.chance);
    for (const h of ctx.hikersOnTile(ctx.self.tileId)) {
      if (h.status !== 'active' || h.stats.morale >= MAX_MORALE) continue;
      if (ctx.roll(chance)) ctx.changeStat(h, 'morale', 1, 'Uplifting');
    }
  },
};

// Sinjon: Fluff Armor (a failed challenge takes nothing), Doghouse (Luck by shelters), Pillow (sleep).
const FLUFF = 'sinjon-hardy-t1';
const FLUFF_II = 'sinjon-hardy-t2';
const FLUFF_III = 'sinjon-hardy-t3';
const fluffOn: Hooks = {
  waiveFailures: (e, ctx) => {
    const me = ctx.self.id;
    if (!e.failed.includes(me)) return [];
    const level = Math.max(1, stepLevelOf(ctx.self, FLUFF));
    const failed = new Set(e.failed);
    let covered: string[];
    if (level >= 4) {
      covered = ctx.state.hikers
        .filter((h) => failed.has(h.id) && ctx.distance(ctx.self.tileId, h.tileId) <= 1)
        .map((h) => h.id);
    } else if (level === 3) {
      covered = ctx.state.hikers
        .filter((h) => failed.has(h.id) && h.tileId === ctx.self.tileId)
        .map((h) => h.id);
    } else if (level === 2) {
      const next = e.order[e.order.indexOf(me) + 1];
      covered = [me, ...(next && failed.has(next) ? [next] : [])];
    } else {
      covered = [me];
    }
    // Used: off until the next biome (or, with II, a few days).
    ctx.switchOff(FLUFF);
    ctx.tally(ctx.self, 'fluffArmor', 1, 'biome');
    ctx.setMemo(ctx.self, 'fluffArmorDay', ctx.state.day);
    const names = covered
      .map((id) => ctx.state.hikers.find((h) => h.id === id)?.name)
      .filter(Boolean)
      .join(' and ');
    ctx.note(ctx.self, 'Fluff Armor', `Fluff Armor: the challenge takes nothing from ${names}.`);
    // Fluff Armor III: Fur, and at level 2 Motivated.
    const third = stepLevelOf(ctx.self, FLUFF_III);
    if (third >= 1) {
      ctx.gain(ctx.self, Array(B.fluffArmorIII.fur).fill('fur'), 'Fluff Armor III');
      if (third >= 2) ctx.addCondition(ctx.self, 'motivated', 1, 'phases', 'Fluff Armor III');
    }
    return covered;
  },
};
const fluffOff: Hooks = {
  holdsToggleOff: (stepId, ctx) => {
    if (stepId !== FLUFF && stepId !== FLUFF_II) return undefined;
    if (ctx.used(ctx.self, 'fluffArmor', 'biome') === 0) return undefined;
    const days = stepLevelOf(ctx.self, FLUFF_II) ? atLv(ctx, FLUFF_II, B.fluffArmorII.days) : 0;
    const used = ctx.memo(ctx.self, 'fluffArmorDay') ?? ctx.state.day;
    if (days && ctx.state.day - used >= days) return undefined;
    return days
      ? `Fluff Armor comes back on ${days} days after it’s used, or at the next biome.`
      : 'Fluff Armor comes back on at the next biome.';
  },
};

const DOGHOUSE = 'sinjon-naturalist-t1';
const DOGHOUSE_II = 'sinjon-naturalist-t2';
const DOGHOUSE_III = 'sinjon-naturalist-t3';
const shelterOnTile = (ctx: QueryContext, tileId: string) =>
  (ctx.state.section.tiles[tileId]?.shelters?.length ?? 0) > 0;
const doghouseLuck = (ctx: QueryContext) => {
  if (!shelterOnTile(ctx, ctx.self.tileId)) return undefined;
  const n = atLv(ctx, DOGHOUSE, B.doghouse.luck);
  return luckFrom('Doghouse', `Doghouse: +${n} Luck by a shelter`, n);
};
const doghouseI: Hooks = {
  modifyScavenge: (_q, ctx) => doghouseLuck(ctx),
  modifyCraft: (_q, ctx) => doghouseLuck(ctx),
};
/**
 * Doghouse II: Doghouse's Luck (at its learned level) for everyone on his tile
 * by a shelter; at level 2, anyone by any shelter. Doghouse III keeps Doghouse
 * II's level (73, section 2: never the step below's last level).
 */
const doghouseFor = (target: Hiker, ctx: QueryContext) => {
  if (!shelterOnTile(ctx, target.tileId)) return undefined;
  const everywhere = stepLevelOf(ctx.self, DOGHOUSE_II) >= 2;
  if (!everywhere && target.tileId !== ctx.self.tileId) return undefined;
  const n = atLv(ctx, DOGHOUSE, B.doghouse.luck);
  return luckFrom('Doghouse II', `Doghouse II: +${n} Luck by a shelter`, n);
};
const doghouseII: Hooks = {
  modifyPartyScavenge: (_q, target, ctx) => doghouseFor(target, ctx),
  modifyPartyCraft: (_q, target, ctx) => doghouseFor(target, ctx),
};
const doghouseIII: Hooks = {
  ...doghouseII,
  onTileShelter: (_e, ctx) => {
    if (ctx.used(ctx.self, 'doghouse', 'phase') > 0) return;
    ctx.tally(ctx.self, 'doghouse', 1, 'phase');
    ctx.addCondition(ctx.self, 'motivated', 1, 'phases', 'Doghouse III');
  },
};

const PILLOW = 'sinjon-support-t1';
const PILLOW_II_ID = 'sinjon-support-t2';
const PILLOW_III_ID = 'sinjon-support-t3';
/** A sleeper on Sinjon's tile (him too) may gain Energy, and with III a condition or two. */
function pillowFor(ctx: EffectContext, sleeper: Hiker): void {
  const second = stepLevelOf(ctx.self, PILLOW_II_ID);
  // Pillow II rolls at Pillow's learned level (73, section 2).
  const chance = atLv(ctx, PILLOW, B.pillow.chance);
  const energy = second ? atLv(ctx, PILLOW_II_ID, B.pillowII.energy) : 1;
  if (!ctx.roll(chance)) return;
  ctx.changeStat(sleeper, 'energy', energy, second ? 'Pillow II' : 'Pillow');
  const third = stepLevelOf(ctx.self, PILLOW_III_ID);
  if (third >= 1)
    ctx.addCondition(sleeper, 'energized', B.pillowIII.phases, 'phases', 'Pillow III');
  if (third >= 2)
    ctx.addCondition(sleeper, 'motivated', B.pillowIII.phases, 'phases', 'Pillow III');
}
const pillow: Hooks = {
  onSleep: (ctx) => pillowFor(ctx, ctx.self),
  onTileSleep: (e, ctx) => {
    const sleeper = ctx.state.hikers.find((h) => h.id === e.sleeperId);
    if (sleeper && sleeper.id !== ctx.self.id) pillowFor(ctx, sleeper);
  },
};

// Erin: the Architect Path, Artist (with Catie), Chatter and Instructor.
const ERIN_ARCHITECT = ['erin-architect-t1', 'erin-architect-t2', 'erin-architect-t3'];
const architect = craftPath('shelter', ERIN_ARCHITECT);
/** The Artist Path's three steps for one hiker: flips, then Quality, then a tier higher more often. */
function artist(ids: readonly [string, string, string]): [Hooks, Hooks, Hooks] {
  // II and III read Artist's flips and Artist II's Quality at their learned levels (73, section 2).
  const artistFlips = (ctx: QueryContext) => atLv(ctx, ids[0], B.artist.flips);
  const flips = (n: number, source: string) => ({
    source,
    label: `${source}: +${n} flip${n === 1 ? '' : 's'}`,
    tone: 'bonus' as const,
    cards: n,
  });
  const quality = (n: number, source: string) => ({
    source,
    label: `${source}: +${n} Quality`,
    tone: 'bonus' as const,
    quality: n,
  });
  return [
    { modifyCraft: (_q, ctx) => flips(atLv(ctx, ids[0], B.artist.flips), 'Artist') },
    {
      modifyCraft: (_q, ctx) => [
        flips(artistFlips(ctx), 'Artist II'),
        quality(atLv(ctx, ids[1], B.artistII.quality), 'Artist II'),
      ],
    },
    {
      modifyCraft: (_q, ctx) => [
        flips(artistFlips(ctx), 'Artist III'),
        quality(atLv(ctx, ids[1], B.artistII.quality), 'Artist III'),
        {
          source: 'Artist III',
          label: `Artist III: a tier higher ${pct(atLv(ctx, ids[2], B.artistIII.higher))} of the time`,
          tone: 'bonus' as const,
          higher: atLv(ctx, ids[2], B.artistIII.higher),
        },
      ],
    },
  ];
}
const erinArtist = artist(['erin-crafter-t1', 'erin-crafter-t2', 'erin-crafter-t3']);

// Erin's Support Path (58-hikers-unlocks-and-crafters.md, section 9): Recycler and Instructor.
const RECYCLER = 'erin-support-t1';
const RECYCLER_II = 'erin-support-t2';
const INSTRUCTOR = 'erin-support-t3';
/** The key and accent resources of the tools' Tier I general recipe (Recycler II, on). */
const toolRecipeResources = (): ResourceId[] => [
  ...new Set(generalRecipe('tool', 1).flatMap((part) => part.ids ?? [])),
];
/**
 * Recycler: each use of a tool gives her a random resource back, and one more
 * on its last use (level 2). Recycler II, on: only the Tier I recipe's
 * resources, and (its level 2) one more.
 */
function recycler(recipeOnly: boolean): Hooks {
  const label = recipeOnly ? 'Recycler II' : 'Recycler';
  return {
    onToolUse: (e, ctx) => {
      let n = B.recycler.resources;
      if (e.last && stepLevelOf(ctx.self, RECYCLER) >= 2) n += B.recycler.lastUse;
      if (recipeOnly && stepLevelOf(ctx.self, RECYCLER_II) >= 2) n += B.recycler.onMore;
      const from = recipeOnly ? toolRecipeResources() : RESOURCES.map((r) => r.id);
      if (!from.length || n <= 0) return;
      ctx.gain(
        ctx.self,
        Array.from({ length: n }, () => ctx.pick(from)),
        label,
      );
    },
  };
}
/** Instructor: once a day, for Morale, any other hiker who has had their turn gets another. */
const instructor: AbilityDef = {
  id: 'instructor',
  label: 'Instructor',
  limit: { per: 'day', uses: 1 },
  choicesFor: (ctx) =>
    ctx.state.hikers
      .filter((h) => h.id !== ctx.self.id && h.status === 'active')
      .map((h) => ({
        id: h.id,
        label: h.name,
        ...(h.acted ? {} : { reason: `${h.name} hasn’t had their turn yet.` }),
      })),
  validate: (ctx, choice) => {
    const morale = atLv(ctx, INSTRUCTOR, B.instructor.morale);
    if (ctx.self.stats.morale < morale) return `Needs ${morale} Morale.`;
    const who = ctx.state.hikers.find((h) => h.id === choice);
    if (choice !== undefined && (!who || who.id === ctx.self.id || who.status !== 'active')) {
      return 'Pick another hiker.';
    }
    if (who && !who.acted) return `${who.name} hasn’t had their turn yet.`;
    return undefined;
  },
  apply(ctx, choice) {
    const who = ctx.state.hikers.find((h) => h.id === choice);
    if (!who || who.id === ctx.self.id || who.status !== 'active' || !who.acted) return;
    ctx.changeStat(ctx.self, 'morale', -atLv(ctx, INSTRUCTOR, B.instructor.morale), 'Instructor');
    ctx.refundAction(who, 'Instructor');
  },
};

// Anni: the Chef Path (Gdog's), Wine Expert, Traveller and Plane Ticket.
const ANNI_CHEF = ['anni-chef-t1', 'anni-chef-t2', 'anni-chef-t3'];
const anniChef = craftPath('food', ANNI_CHEF);
const WINE = 'anni-crafter-t1';
const WINE_II = 'anni-crafter-t2';
const WINE_III = 'anni-crafter-t3';
/** Wine Expert's swap: its chance from step I's level, its bonus from III's. */
function wineSwap(ctx: QueryContext, from: 'food' | 'drink') {
  const third = stepLevelOf(ctx.self, WINE_III);
  return {
    from,
    chance: atLv(ctx, WINE, B.wineExpert.chance),
    quality: third ? atLv(ctx, WINE_III, B.wineExpertIII.quality) : 0,
    tiers: third ? atLv(ctx, WINE_III, B.wineExpertIII.tiers) : 0,
  };
}
const wineMod = (ctx: QueryContext, from: 'food' | 'drink', flips: number): CraftModifier[] => [
  {
    source: 'Wine Expert',
    label:
      from === 'food'
        ? 'Wine Expert: food cards may turn into drinks'
        : 'Wine Expert (off): drink cards may turn into food',
    tone: 'bonus',
    swap: wineSwap(ctx, from),
  },
  ...(flips
    ? [
        {
          source: 'Wine Expert II',
          label: `Wine Expert II: +${flips} flip${flips === 1 ? '' : 's'}`,
          tone: 'bonus' as const,
          cards: flips,
        },
      ]
    : []),
];
const wineI: Hooks = {
  modifyCraft: (q, ctx) => (q.type === 'food' ? wineMod(ctx, 'food', 0) : undefined),
};
const wineII = (from: 'food' | 'drink'): Hooks => ({
  modifyCraft: (q, ctx) =>
    q.type === 'food' ? wineMod(ctx, from, atLv(ctx, WINE_II, B.wineExpertII.flips)) : undefined,
});
const TRAVELLER = 'anni-trekker-t1';
const PLANE = 'anni-trekker-t3';
const travellerCost = (ctx: QueryContext) => atLv(ctx, TRAVELLER, B.traveller.energy);
const traveller: AbilityDef = {
  id: 'traveller',
  label: 'Traveller',
  limit: { per: 'phase', uses: 1 },
  validate: (ctx) => {
    const energy = travellerCost(ctx);
    return ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;
  },
  apply(ctx) {
    ctx.payEnergy(ctx.self, travellerCost(ctx), 'Traveller');
    ctx.tally(ctx.self, 'travellerReady', 1, 'phase');
    ctx.note(ctx.self, 'Traveller', `${ctx.self.name} can move again this phase.`);
  },
};
/** Traveller's move: after the ability, one move this phase that doesn't use her action. */
const travellerMove: Hooks = {
  freeMove: (_q, ctx) =>
    ctx.used(ctx.self, 'travellerReady', 'phase') > 0
      ? { key: 'traveller', per: 'phase' }
      : undefined,
};
/** Traveller II: what's on the tile she reaches waits while she can still move on. */
const travellerII: Hooks = {
  holdsArrival: (_e, ctx) =>
    ctx.state.phase !== 'night' &&
    ctx.used(ctx.self, 'travellerReady', 'phase') === 0 &&
    ctx.spendable(ctx.self) >= travellerCost(ctx),
};
const planeTicket: AbilityDef = {
  id: 'planeTicket',
  label: 'Plane Ticket',
  limit: { per: 'phase', uses: 1 },
  usesAction: true,
  tileChoices: true,
  choicesFor: (ctx) => {
    const tiles = new Set(
      ctx.state.hikers
        .filter(
          (h) => h.id !== ctx.self.id && h.status === 'active' && h.tileId !== ctx.self.tileId,
        )
        .map((h) => h.tileId),
    );
    return [...tiles].map((id) => ({
      id,
      label: ctx.state.hikers
        .filter((h) => h.tileId === id && h.status === 'active')
        .map((h) => h.name)
        .join(', '),
    }));
  },
  validate: (ctx, choice) => {
    const energy = atLv(ctx, PLANE, B.planeTicket.energy);
    if (ctx.spendable(ctx.self) < energy) return `Needs ${energy} Energy.`;
    if (
      choice &&
      !ctx.state.hikers.some(
        (h) => h.id !== ctx.self.id && h.tileId === choice && h.status === 'active',
      )
    ) {
      return 'Pick a tile with another hiker on it.';
    }
    return undefined;
  },
  apply(ctx, choice) {
    if (!choice) return;
    ctx.payEnergy(ctx.self, atLv(ctx, PLANE, B.planeTicket.energy), 'Plane Ticket');
    ctx.moveHiker(ctx.self, choice, 'Plane Ticket');
  },
};

// Catie: Nugget Puker, Artist (Erin's), Language Teacher and Family Gathering.
const NUGGET = 'catie-hardy-t1';
const NUGGET_II_ID = 'catie-hardy-t2';
const NUGGET_III_ID = 'catie-hardy-t3';
const nuggetPuker: Hooks = {
  onFoodFinished: (e, ctx) => {
    // Eating Puked Nuggets doesn't make more.
    if (e.itemId === 'pukedNuggets') return;
    const bites = atLv(ctx, NUGGET, B.nuggetPuker.bites);
    const made = ctx.makeInBag(
      ctx.self,
      'pukedNuggets',
      { bites, madeBy: ctx.self.id },
      'Nugget Puker',
    );
    if (!made) {
      ctx.note(ctx.self, 'Nugget Puker', `${ctx.self.name}’s bag is full: no Puked Nuggets.`);
    }
  },
};
const nuggetPukerII: Hooks = {
  onEat: (e, ctx) => {
    if (e.itemId !== 'pukedNuggets') return;
    ctx.changeStat(ctx.self, 'morale', B.nuggetPukerII.morale, 'Nugget Puker II');
    const energy = atLv(ctx, NUGGET_II_ID, B.nuggetPukerII.energy);
    if (energy) ctx.changeStat(ctx.self, 'energy', energy, 'Nugget Puker II');
  },
};
const nuggetPukerIII: Hooks = {
  freesMade: () => true,
  onMadeEaten: (e, ctx) => {
    // Every craft remembers its maker now (58, section 2): only his Puked Nuggets count.
    if (e.itemId !== 'pukedNuggets' || stepLevelOf(ctx.self, NUGGET_III_ID) >= 2) return;
    const eater = ctx.state.hikers.find((h) => h.id === e.eaterId);
    if (eater) ctx.addCondition(eater, 'foodPoisoning', 1, 'days', 'Puked Nuggets');
  },
};
const catieArtist = artist(['catie-crafter-t1', 'catie-crafter-t2', 'catie-crafter-t3']);
const TEACHER = 'catie-entertainer-t1';
const TEACHER_II = 'catie-entertainer-t2';
const languageTeacher: Hooks = {
  modifyTileXp: (q, target, ctx) =>
    q.source === 'fire' && ctx.self.byFire && target.byFire
      ? { source: 'Language Teacher', flat: atLv(ctx, TEACHER, B.languageTeacher.xp) }
      : undefined,
};
const languageTeacherII: Hooks = {
  onSitByFire: (ctx) => {
    const phases = atLv(ctx, TEACHER_II, B.languageTeacherII.phases);
    for (const h of ctx.hikersOnTile(ctx.self.tileId)) {
      if (h.status === 'active')
        ctx.addCondition(h, 'inspired', phases, 'phases', 'Language Teacher II');
    }
  },
};
/** Family Gathering: every active hiker by the fire on Catie's tile: all Motivated, once a phase. */
function gathering(ctx: EffectContext): void {
  const active = ctx.state.hikers.filter((h) => h.status === 'active');
  const all = active.every((h) => h.tileId === ctx.self.tileId && h.byFire);
  if (!all || active.length < 2 || ctx.used(ctx.self, 'familyGathering', 'phase') > 0) return;
  ctx.tally(ctx.self, 'familyGathering', 1, 'phase');
  for (const h of active) {
    ctx.addCondition(h, 'motivated', B.familyGathering.phases, 'phases', 'Family Gathering');
  }
}
const familyGathering: Hooks = {
  onSitByFire: (ctx) => gathering(ctx),
  onTileSitByFire: (_e, ctx) => gathering(ctx),
};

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
  // Agility Class II costs what Agility Class does at its learned level (73, section 2).
  [AGILITY_II]: {
    ability: agilityClass('Agility Class II', (ctx) => atLv(ctx, AGILITY, B.agilityClass.energy)),
    hooks: agilityLuck,
  },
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
  'wink-architect-t1': { hooks: winkArchitect[0]! },
  'wink-architect-t2': { hooks: merge(winkArchitect[0]!, winkArchitect[1]!) },
  'wink-architect-t3': { hooks: merge(winkArchitect[0]!, winkArchitect[1]!, winkArchitect[2]!) },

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

  // Phase 12g (44-phase-12g.md, section 13)
  // Hershal
  [GUARD]: {
    ability: guardDog('Guard Dog', () => B.guardDog.appetite),
    hooks: guardI,
  },
  [GUARD_II]: { ability: guardDog('Guard Dog II', guardIIAppetite), hooks: guardII },
  [GUARD_III]: { hooks: guardIII },
  [WISE]: { hooks: wiseI },
  [WISE_II]: { hooks: wiseII },
  [WISE_III]: { hooks: wiseIII },
  [PEACE]: { hooks: peaceI },
  [PEACE_II_ID]: { hooks: peaceII },
  [UPLIFT]: { hooks: uplifting },
  // Sinjon
  [FLUFF]: { toggle: { on: fluffOn, off: fluffOff } },
  [FLUFF_II]: { toggle: { on: fluffOn, off: fluffOff } },
  [FLUFF_III]: { hooks: {} },
  [DOGHOUSE]: { hooks: doghouseI },
  [DOGHOUSE_II]: { hooks: doghouseII },
  [DOGHOUSE_III]: { hooks: doghouseIII },
  [PILLOW]: { hooks: pillow },
  [PILLOW_II_ID]: { hooks: pillow },
  [PILLOW_III_ID]: { hooks: {} },
  // Erin
  'erin-architect-t1': { hooks: architect[0]! },
  'erin-architect-t2': { hooks: merge(architect[0]!, architect[1]!) },
  'erin-architect-t3': { hooks: merge(architect[0]!, architect[1]!, architect[2]!) },
  'erin-crafter-t1': { hooks: erinArtist[0] },
  'erin-crafter-t2': { hooks: erinArtist[1] },
  'erin-crafter-t3': { hooks: erinArtist[2] },
  [RECYCLER]: { hooks: recycler(false) },
  [RECYCLER_II]: { toggle: { on: recycler(true), off: recycler(false) } },
  [INSTRUCTOR]: { ability: instructor },
  // Anni
  'anni-chef-t1': { hooks: anniChef[0]! },
  'anni-chef-t2': { hooks: merge(anniChef[0]!, anniChef[1]!) },
  'anni-chef-t3': { hooks: merge(anniChef[0]!, anniChef[1]!, anniChef[2]!) },
  [WINE]: { hooks: wineI },
  [WINE_II]: { toggle: { on: wineII('food'), off: wineII('drink') } },
  [WINE_III]: { hooks: {} },
  [TRAVELLER]: { ability: traveller, hooks: travellerMove },
  'anni-trekker-t2': { hooks: travellerII },
  [PLANE]: { ability: planeTicket },
  // Catie
  [NUGGET]: { hooks: nuggetPuker },
  [NUGGET_II_ID]: { hooks: nuggetPukerII },
  [NUGGET_III_ID]: { hooks: nuggetPukerIII },
  'catie-crafter-t1': { hooks: catieArtist[0] },
  'catie-crafter-t2': { hooks: catieArtist[1] },
  'catie-crafter-t3': { hooks: catieArtist[2] },
  [TEACHER]: { hooks: languageTeacher },
  [TEACHER_II]: { hooks: languageTeacherII },
  'catie-entertainer-t3': { hooks: familyGathering },
};
