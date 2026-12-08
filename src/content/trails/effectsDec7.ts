/**
 * What Pepper's and Goldie's steps do (55-medium-fixes-caps-and-the-shop.md,
 * sections 31 and 32). Their trees are in treesDec7.ts, their numbers in
 * BALANCE.trails.pepper and BALANCE.trails.goldie.
 *
 * - **Another turn** is another action this phase (`ctx.refundAction`), once
 *   a night, after the hiker's first turn there (like Coco's Nocturnal IV).
 * - **On Goldie's tile** means active hikers on the same tile, not checked in.
 * - An upgrade keeps what the step it upgrades does, at that step's level.
 */
import { BALANCE } from '../../config/balance';
import type {
  AbilityDef,
  CraftModifier,
  EffectContext,
  Hooks,
  QueryContext,
  ScavengeModifier,
} from '../../engine/effects';
import type { Hiker, ItemTypeName } from '../../engine/types';
import { atLv, luckFrom, tileLabel, type StepEffect } from './effects';
import { ROMAN, stepLevelOf, TYPE_WORDS } from './treeKit';

const PE = BALANCE.trails.pepper;
const GO = BALANCE.trails.goldie;

/** Another turn this phase, once a night, after the hiker's first turn there. */
function nightTurn(ctx: EffectContext, h: Hiker, cause: string): void {
  if (ctx.state.phase !== 'night' || !h.acted) return;
  if (ctx.used(h, 'alwaysAwake', 'phase') > 0) return;
  ctx.tally(h, 'alwaysAwake', 1, 'phase');
  ctx.refundAction(h, cause);
}

// ── Pepper: Trekker (Shifty, Hidden, Teleport) ──────────────────────────────

const SHIFTY = 'pepper-trekker-t1';
const SHIFTY_II = 'pepper-trekker-t2';
const HIDDEN = 'pepper-trekker-t3';
const TELEPORT = 'pepper-trekker-t4';

/**
 * Shifty: with no one else on his tile, Pepper moves by himself, as a normal
 * move (his turn, and Stuffing for the line). A challenge only he faced stays
 * on its tile. He never checks in by himself (the plush rule). Level 2: his
 * crossings pay no special line's extras. II: his Move reaches 2, 3 or 4
 * lines; it costs the first line's crossing, and the tiles on the way aren't
 * visited.
 */
function shifty(tier: 1 | 2): Hooks {
  const name = tier === 2 ? 'Shifty II' : 'Shifty';
  const hooks: Hooks = {
    workingNow: (ctx) => ctx.isAlone(ctx.self),
    // The plush rule asks whether they can move at all; the watching is checked below.
    movesAlone: () => true,
    canAct: (q, ctx) =>
      q.role === 'actor' && q.action.type === 'move' && !ctx.isAlone(ctx.self)
        ? `${ctx.self.name} only sneaks off when no one’s watching.`
        : undefined,
    keepsChallenge: (e, ctx) =>
      e.hikerIds.length === 1 && e.hikerIds[0] === ctx.self.id ? true : undefined,
    modifyCost: (q, ctx) => {
      if (q.subjectId !== ctx.self.id || !q.parts?.line || stepLevelOf(ctx.self, SHIFTY) < 2) {
        return undefined;
      }
      if (q.key !== 'move.appetite' && q.key !== 'move.energy' && q.key !== 'move.morale') {
        return undefined;
      }
      return { source: name, flat: -q.parts.line };
    },
  };
  if (tier < 2) return hooks;
  return { ...hooks, moveReach: (ctx) => atLv(ctx, SHIFTY_II, PE.shifty.range.slice(1)) };
}

/** Hidden, on: Pepper sits out every challenge; alone, it stays for whoever comes next. */
const hiddenOn: Hooks = {
  hidesFrom: (ctx) => `${ctx.self.name} is hiding. He sits this one out.`,
};
/** Hidden, off, from level 2: a challenge Pepper beats goes, even when he faced it alone. */
const hiddenOff: Hooks = {
  keepsChallenge: (e, ctx) =>
    stepLevelOf(ctx.self, HIDDEN) >= 2 && e.passedIds.includes(ctx.self.id) ? false : undefined,
};

const teleportCost = (ctx: QueryContext) => atLv(ctx, TELEPORT, PE.teleport.stuffing);
/**
 * Teleport: a free use, for Stuffing, to any tile in this biome but his own
 * and the checkpoint (the plush rule). Arriving opens the tile's card as a
 * move would, unless Hidden keeps him out of it. Once a day; level 3, once a
 * phase.
 */
const teleport: AbilityDef = {
  id: 'pepperTeleport',
  label: 'Teleport',
  limit: { per: 'day', uses: 1 },
  limitFor: (ctx) => {
    const per = PE.teleport.per;
    const at = Math.min(Math.max(1, stepLevelOf(ctx.self, TELEPORT)), per.length);
    return { per: per[at - 1] ?? 'day', uses: 1 };
  },
  tileChoices: true,
  choicesFor: (ctx) =>
    Object.values(ctx.state.section.tiles)
      .filter((t) => t.id !== ctx.self.tileId && t.id !== ctx.state.section.checkpointId)
      .map((t) => ({
        id: t.id,
        label: t.kind === 'trailhead' ? 'The trailhead' : tileLabel(ctx, t),
      })),
  validate: (ctx, choice) => {
    const n = teleportCost(ctx);
    if (ctx.self.stats.energy < n) return `Needs ${n} Stuffing.`;
    if (choice === ctx.state.section.checkpointId) {
      return `${ctx.self.name} can’t check in alone. Someone has to bring them.`;
    }
    if (choice && (choice === ctx.self.tileId || !ctx.state.section.tiles[choice])) {
      return 'Pick another tile in this biome.';
    }
    return undefined;
  },
  apply(ctx, choice) {
    if (!choice) return;
    ctx.changeStat(ctx.self, 'energy', -teleportCost(ctx), 'Teleport');
    ctx.arriveAt(ctx.self, choice, 'Teleport');
  },
};

// ── Pepper: Hardy (Troublemaker, Always Awake) ──────────────────────────────

const TROUBLE = 'pepper-hardy-t1';
const TROUBLE_II = 'pepper-hardy-t2';
const AWAKE = 'pepper-hardy-t3';

/**
 * Troublemaker: alone, Pepper's night chance ×0.5, and hikers on the tiles
 * next to his ×1.1 (level 2: alone, none at all for him). II: everyone on
 * his tile, him too, ×0.75, ×0.5 or ×0.25, alone or not. The chances
 * multiply, two Troublemakers too.
 * TODO(wyatt): 55 §31, Claude's reading: the ×1.1 next door is while he's alone, as his ×0.5 is.
 */
function troublemaker(tier: 1 | 2): Hooks {
  const T = PE.troublemaker;
  return {
    nightChanceFor: (target, ctx) => {
      const self = ctx.self;
      const alone = ctx.isAlone(self);
      let x = 1;
      if (target.id === self.id && alone) x *= T.alone;
      if (
        alone &&
        target.tileId !== self.tileId &&
        ctx.distance(target.tileId, self.tileId) === 1
      ) {
        x *= T.nextTo;
      }
      if (tier >= 2 && target.tileId === self.tileId) x *= atLv(ctx, TROUBLE_II, T.tile);
      return x === 1 ? undefined : x;
    },
    guardsNight: (target, ctx) =>
      target.id === ctx.self.id && ctx.isAlone(ctx.self) && stepLevelOf(ctx.self, TROUBLE) >= 2
        ? ['everything']
        : undefined,
  };
}

/** Always Awake: another turn at Night; level 2, +2 Luck at Night. II: each hiker on his tile too. */
function alwaysAwake(tier: 3 | 4): Hooks {
  const name = tier === 4 ? 'Always Awake II' : 'Always Awake';
  const luck = (ctx: QueryContext) =>
    ctx.state.phase === 'night' && stepLevelOf(ctx.self, AWAKE) >= 2
      ? luckFrom(name, `${name}: +${PE.alwaysAwake.luck} Luck at Night`, PE.alwaysAwake.luck)
      : undefined;
  const hooks: Hooks = {
    workingNow: (ctx) => ctx.state.phase === 'night',
    onAction: (_e, ctx) => nightTurn(ctx, ctx.self, name),
    modifyScavenge: (_q, ctx) => luck(ctx),
    modifyCraft: (_q, ctx) => luck(ctx),
  };
  if (tier < 4) return hooks;
  return {
    ...hooks,
    // Only those on his tile hear of it: for a move, the tile it set off from.
    onTileAction: (e, ctx) => {
      if (e.role !== 'actor' || ctx.self.status !== 'active') return;
      const h = ctx.state.hikers.find((x) => x.id === e.hikerId);
      if (h?.status === 'active') nightTurn(ctx, h, name);
    },
  };
}

// ── Goldie: Support (Golden Child, Golden Hand) ─────────────────────────────

const CHILD = 'goldie-support-t1';
const HAND = 'goldie-support-t2';
const CHILD_II = 'goldie-support-t3';
const HAND_II = 'goldie-support-t4';

/** On the same tile (the engine asks only hikers on it, or checked in there together). */
const together = (a: Hiker, b: Hiker) => a.tileId === b.tileId;

/**
 * Golden Child's Luck now: +1, or at levels 2 and 3, +2 while Goldie's Morale
 * is at least that level's number (10, then 8).
 */
function childLuck(ctx: QueryContext): number {
  const C = GO.goldenChild;
  const level = Math.min(Math.max(1, stepLevelOf(ctx.self, CHILD)), C.luck.length);
  for (let l = level; l >= 1; l--) {
    if (ctx.self.stats.morale >= (C.atMorale[l - 1] ?? 0)) return C.luck[l - 1] ?? 0;
  }
  return C.luck[0] ?? 0;
}

/**
 * Golden Child: +1 Luck for every hiker on Goldie's tile, him too (levels 2
 * and 3: +2 while his Morale is high). II: items crafted there get +1
 * Quality (level 2: +2), before any Quality limit.
 */
function goldenChild(tier: 1 | 3): Hooks {
  const name = tier === 3 ? 'Golden Child II' : 'Golden Child';
  const quality = (ctx: QueryContext) =>
    tier === 3 ? atLv(ctx, CHILD_II, GO.goldenChild.quality) : 0;
  const craft = (ctx: QueryContext, here: string): CraftModifier => {
    const n = childLuck(ctx);
    const q = quality(ctx);
    return {
      source: name,
      label: `${name}: +${n} Luck${q ? `, +${q} Quality` : ''}${here}`,
      tone: 'luck',
      luck: n,
      ...(q ? { quality: q } : {}),
    };
  };
  const scavenge = (ctx: QueryContext, here: string): ScavengeModifier =>
    luckFrom(name, `${name}: +${childLuck(ctx)} Luck${here}`, childLuck(ctx));
  const here = (ctx: QueryContext) => ` (${ctx.self.name} is here)`;
  return {
    modifyScavenge: (_q, ctx) => scavenge(ctx, ''),
    modifyCraft: (_q, ctx) => craft(ctx, ''),
    modifyTileScavenge: (_q, target, ctx) =>
      together(ctx.self, target) ? scavenge(ctx, here(ctx)) : undefined,
    modifyTileCraft: (_q, target, ctx) =>
      together(ctx.self, target) ? craft(ctx, here(ctx)) : undefined,
  };
}

/** Golden Hand at Goldie's level of it: more flips when crafting, more cards when scavenging. */
const handCraft = (ctx: QueryContext, label: string): CraftModifier => {
  const n = atLv(ctx, HAND, GO.goldenHand.flips);
  return {
    source: label,
    label: `${label}: ${n} more card${n === 1 ? '' : 's'}`,
    tone: 'bonus',
    cards: n,
  };
};
const handScavenge = (ctx: QueryContext, label: string): ScavengeModifier | undefined => {
  const n = atLv(ctx, HAND, GO.goldenHand.cards);
  return n > 0
    ? {
        source: label,
        label: `${label}: ${n} more card${n === 1 ? '' : 's'}`,
        tone: 'bonus',
        cards: n,
      }
    : undefined;
};

/**
 * Golden Hand: Goldie's crafts reveal 1 more card (level 3: 2), and from
 * level 2 his scavenges draw 1 more. II: hikers on his tile have it too, at
 * his level of it (level 2: and on the tiles next to his; level 3: everyone).
 */
function goldenHand(tier: 2 | 4): Hooks {
  const hooks: Hooks = {
    modifyCraft: (_q, ctx) => handCraft(ctx, 'Golden Hand'),
    modifyScavenge: (_q, ctx) => handScavenge(ctx, 'Golden Hand'),
  };
  if (tier < 4) return hooks;
  const reaches = (ctx: QueryContext, target: Hiker): boolean => {
    if (target.id === ctx.self.id || ctx.self.status === 'abandoned') return false;
    const level = stepLevelOf(ctx.self, HAND_II);
    if (level >= 3) return true;
    const d = ctx.distance(target.tileId, ctx.self.tileId);
    return d === 0 || (level >= 2 && d === 1);
  };
  const label = (ctx: QueryContext) => `Golden Hand (${ctx.self.name})`;
  return {
    ...hooks,
    modifyPartyCraft: (_q, target, ctx) =>
      reaches(ctx, target) ? handCraft(ctx, label(ctx)) : undefined,
    modifyPartyScavenge: (_q, target, ctx) =>
      reaches(ctx, target) ? handScavenge(ctx, label(ctx)) : undefined,
  };
}

// ── Goldie: Crafter (Golden Crafter, Super Golden Crafter) ──────────────────

const CRAFTER = 'goldie-crafter-t1';
const CRAFTER_II = 'goldie-crafter-t2';
const SUPER = 'goldie-crafter-t3';
const SUPER_II = 'goldie-crafter-t4';

/** The types Golden Crafter rolls from (55, section 32: not Trinkets). */
const ROLLED_TYPES: readonly ItemTypeName[] = ['tool', 'clothes', 'food', 'shelter'];
const rolledBy = (h: Hiker, stepId: string): readonly string[] => h.trails?.rolled?.[stepId] ?? [];

/** The types Goldie doesn't craft at this tier or higher yet: what the next roll picks from. */
function rollable(h: Hiker, tier: 2 | 3): ItemTypeName[] {
  return ROLLED_TYPES.filter((type) => {
    if (rolledBy(h, SUPER).includes(type)) return false;
    if (tier === 2 && rolledBy(h, CRAFTER).includes(type)) return false;
    return (h.craftTier?.[type] ?? 1) < tier;
  });
}

/** Rolls the next type for a Golden Crafter step, and says so (a pop-up in Skill Trails). */
function rollType(ctx: EffectContext, stepId: string, tier: 2 | 3): void {
  const left = rollable(ctx.self, tier);
  if (!left.length) return;
  const type = ctx.pick(left);
  const word = TYPE_WORDS[type] ?? type;
  ctx.keepRoll(ctx.self, stepId, type, {
    trait: 'Golden Crafter',
    text: `${ctx.self.name} crafts ${word} at Tier ${ROMAN[tier]}!`,
    bold: word,
  });
}

/**
 * Golden Crafter (tier 2) or Super Golden Crafter (tier 3): Goldie crafts
 * each type he rolled at that tier, at Quality 2 or less, then (the II
 * upgrade, by its level) 3 or less, then any. Learning the step and each of
 * its levels rolls a type he doesn't craft at that tier or higher yet.
 */
function goldenCrafter(stepId: string, tier: 2 | 3, upgrade?: string): Hooks {
  const limits = GO.crafter.qualityLimit;
  const hooks: Hooks = {
    craftTier: (type, ctx) => (rolledBy(ctx.self, stepId).includes(type) ? tier : undefined),
    craftQualityLimit: (q, ctx) => {
      if (q.tier !== tier || !rolledBy(ctx.self, stepId).includes(q.type)) return undefined;
      return upgrade ? atLv(ctx, upgrade, limits.slice(1)) : limits[0];
    },
  };
  if (upgrade) return hooks;
  return {
    ...hooks,
    onLearn: (ctx) => rollType(ctx, stepId, tier),
    onRaise: (ctx) => rollType(ctx, stepId, tier),
    learnBlock: (ctx) =>
      rollable(ctx.self, tier).length
        ? undefined
        : `${ctx.self.name} already crafts every type at Tier ${ROMAN[tier]}.`,
  };
}

export const STEP_EFFECTS_DEC7: Readonly<Record<string, StepEffect>> = {
  [SHIFTY]: { hooks: shifty(1) },
  [SHIFTY_II]: { hooks: shifty(2) },
  [HIDDEN]: { toggle: { on: hiddenOn, off: hiddenOff } },
  [TELEPORT]: { ability: teleport },
  [TROUBLE]: { hooks: troublemaker(1) },
  [TROUBLE_II]: { hooks: troublemaker(2) },
  [AWAKE]: { hooks: alwaysAwake(3) },
  'pepper-hardy-t4': { hooks: alwaysAwake(4) },
  [CHILD]: { hooks: goldenChild(1) },
  [HAND]: { hooks: goldenHand(2) },
  [CHILD_II]: { hooks: goldenChild(3) },
  [HAND_II]: { hooks: goldenHand(4) },
  [CRAFTER]: { hooks: goldenCrafter(CRAFTER, 2) },
  [CRAFTER_II]: { hooks: goldenCrafter(CRAFTER, 2, CRAFTER_II) },
  [SUPER]: { hooks: goldenCrafter(SUPER, 3) },
  [SUPER_II]: { hooks: goldenCrafter(SUPER, 3, SUPER_II) },
};
