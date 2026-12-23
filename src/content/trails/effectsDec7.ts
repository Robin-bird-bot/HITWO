/**
 * What the Dec 7 hikers' steps do (55-medium-fixes-caps-and-the-shop.md,
 * sections 28 to 32): Mindy, Wywee, Graduate Mom, Pepper and Goldie. Their
 * trees are in treesDec7.ts, their numbers in BALANCE.trails.
 *
 * - **Another turn** is another action this phase (`ctx.refundAction`), once
 *   a night, after the hiker's first turn there (like Coco's Nocturnal IV).
 * - **On Goldie's tile** means active hikers on the same tile, not checked in.
 * - An upgrade keeps what the step it upgrades does, at that step's level.
 * - **A special line's extras** (steep, muddy, rough) are waived once,
 *   however many steps waive them (`once: 'lineExtras'`).
 */
import { BALANCE } from '../../config/balance';
import type {
  AbilityDef,
  CostKey,
  CostQuery,
  CraftModifier,
  EffectContext,
  Hooks,
  Modifier,
  QueryContext,
  ScavengeModifier,
  StepRecipe,
} from '../../engine/effects';
import type {
  Hiker,
  HikerId,
  ItemTypeName,
  Line,
  LineKind,
  StatName,
  Tile,
} from '../../engine/types';
import { ownTier } from '../../engine/items/learnTier';
import { ITEMS } from '../items';
import { MEDICAL_TOOLS } from '../items/tools';
import { RESOURCES } from '../resources';
import { atLv, luckFrom, merge, tileLabel, type StepEffect } from './effects';
import { ROMAN, stepLevelOf, TYPE_WORDS } from './treeKit';
import { MINDY_RECIPES } from './treesDec7';

const MI = BALANCE.trails.mindy;
const WY = BALANCE.trails.wywee;
const GM = BALANCE.trails.graduateMom;
const PE = BALANCE.trails.pepper;
const GO = BALANCE.trails.goldie;

/** The hiker with this id, if they're in the party. */
const hikerOf = (ctx: QueryContext, id: HikerId | undefined): Hiker | undefined =>
  ctx.state.hikers.find((h) => h.id === id);

const MOVE_STAT: Partial<Record<CostKey, StatName>> = {
  'move.appetite': 'appetite',
  'move.energy': 'energy',
  'move.morale': 'morale',
};

/**
 * A special line's extra in this crossing's cost (steep's Energy, muddy's
 * Appetite, rough's Morale), waived. Counted once, however many steps or
 * gear waive it (Trooper, Trooper III, Best Friend II, Shifty and the Trooper
 * Mask together).
 */
function waiveExtras(q: CostQuery, source: string): Modifier | undefined {
  const stat = MOVE_STAT[q.key];
  const extra = stat && q.line ? (BALANCE.lines.extra[q.line.kind][stat] ?? 0) : 0;
  return extra > 0 ? { source, flat: -extra, once: 'lineExtras' } : undefined;
}

const STAT_WORDS: Readonly<Record<StatName, string>> = {
  morale: 'Morale',
  appetite: 'Appetite',
  energy: 'Energy',
};
/** A stat's name for this hiker: a plush's Appetite and Energy are Stuffing. */
const statWord = (h: Hiker, stat: StatName): string =>
  h.family === 'plush' && stat !== 'morale' ? 'Stuffing' : STAT_WORDS[stat];

// ── Mindy: Leader (Best Friend) ─────────────────────────────────────────────

const BF_I = 'mindy-leader-t1';
const BF_II = 'mindy-leader-t2';
const BF_III = 'mindy-leader-t3';
const BF = MI.bestFriend;

/** How many others Best Friend lets Mindy bring: 1, then Best Friend III's 2 or 3. */
const bfMax = (ctx: QueryContext): number =>
  stepLevelOf(ctx.self, BF_III) > 0
    ? atLv(ctx, BF_III, BF.maxBrought.slice(1))
    : (BF.maxBrought[0] ?? 1);

/** A Best Friend move: a Move All Mindy leads, with 1 other (Best Friend III: up to 2 or 3). */
function bfMove(ctx: QueryContext, leaderId: HikerId | undefined, size: number): boolean {
  const others = size - 1;
  return leaderId === ctx.self.id && others >= 1 && others <= bfMax(ctx);
}

const AGAIN_KEY = 'bestFriend';

/**
 * Best Friend (Mindy leads a Move All with few enough others): 1 less
 * Appetite; level 2, +1 Energy for her; level 3, no Appetite (hers and the
 * per-hiker share, not a special line's extras); level 4, +1 Energy for the
 * hikers she brings. II: their turns aren't used (level 2: no special
 * line's extras for anyone in it; level 3: Mindy gets another turn, and
 * can't move again this phase). III: up to 2 others, then 3.
 * TODO(wyatt): 55 §28, Claude's call: only when Mindy is the mover.
 */
function bestFriend(tier: 1 | 2 | 3): Hooks {
  const name = ['', 'Best Friend', 'Best Friend II', 'Best Friend III'][tier] ?? 'Best Friend';
  const level = (ctx: QueryContext) => stepLevelOf(ctx.self, BF_I);
  const hooks: Hooks = {
    modifyCost: (q, ctx) => {
      if (q.via !== 'moveAll' || !bfMove(ctx, q.actorId, q.group?.length ?? 0)) return undefined;
      if (level(ctx) < 3) {
        return q.key === 'moveAll.appetite' ? { source: name, flat: -BF.appetiteOff } : undefined;
      }
      if (q.key === 'moveAll.perHiker') return { source: name, percent: -100 };
      // Her own crossing: no Appetite but a special line's extra.
      if (q.key === 'move.appetite' && q.subjectId === ctx.self.id && q.parts) {
        return { source: name, flat: -(q.parts.base + q.parts.night) };
      }
      return undefined;
    },
    onMove: (e, ctx) => {
      if (e.role !== 'actor' || e.via !== 'moveAll' || !e.group) return;
      if (!bfMove(ctx, e.leaderId, e.group.length)) return;
      if (level(ctx) >= 2) ctx.changeStat(ctx.self, 'energy', BF.energy, name);
      if (level(ctx) >= 4) {
        for (const id of e.group) {
          const h = id === ctx.self.id ? undefined : hikerOf(ctx, id);
          if (h) ctx.changeStat(h, 'energy', BF.broughtEnergy, name);
        }
      }
      if (tier >= 2 && stepLevelOf(ctx.self, BF_II) >= 3) {
        ctx.tally(ctx.self, AGAIN_KEY, 1, 'phase');
        if (ctx.self.acted) ctx.refundAction(ctx.self, name);
      }
    },
  };
  if (tier < 2) return hooks;
  return {
    ...hooks,
    broughtWaive: (e, ctx) =>
      bfMove(ctx, ctx.self.id, e.count + 1) ? { keepAction: true } : undefined,
    // Level 2: nobody in a Best Friend move pays a special line's extras, her too.
    modifyPartyCost: (q, ctx) =>
      stepLevelOf(ctx.self, BF_II) >= 2 &&
      q.via === 'moveAll' &&
      q.group?.includes(q.subjectId) &&
      bfMove(ctx, q.actorId, q.group.length)
        ? waiveExtras(q, name)
        : undefined,
    // Level 3: after the move, no other move this phase, hers or with the group.
    // TODO(wyatt): 55 §28, Claude's reading: being brought counts as moving too.
    canAct: (q, ctx) =>
      stepLevelOf(ctx.self, BF_II) >= 3 &&
      (q.action.type === 'move' || q.action.type === 'moveAll') &&
      ctx.used(ctx.self, AGAIN_KEY, 'phase') > 0
        ? `${ctx.self.name} already moved with her best friend this phase.`
        : undefined,
  };
}

// ── Mindy: Smith (First Aid, Seen Some Things, Field Medic) ─────────────────

const FIRST_AID = 'mindy-smith-t1';
const SEEN = 'mindy-smith-t2';
const FIELD_MEDIC = 'mindy-smith-t3';
const MED = MI.medical;
const isMedical = (itemId: string) => MEDICAL_TOOLS.includes(itemId);

/**
 * A step recipe for one medical tool: that item, from its blueprint's
 * recipe, at its own tier, whatever Mindy's crafting tier. Not a blueprint:
 * she can't teach it (Claude's call, 55 §28).
 */
function medicalRecipe(itemId: string): StepRecipe[] {
  const def = ITEMS[itemId];
  if (!def?.recipe || def.type !== 'tool') return [];
  return [
    {
      id: `mindy-${itemId}`,
      name: def.name,
      type: 'tool',
      tier: def.tier,
      recipe: def.recipe,
      quality: 0,
      itemId,
    },
  ];
}

/** First Aid: the Bandaid's recipe, then one more at each level. */
const firstAid: Hooks = {
  stepRecipes: (ctx) =>
    MINDY_RECIPES.firstAid.slice(0, stepLevelOf(ctx.self, FIRST_AID)).flatMap(medicalRecipe),
};

/**
 * Seen Some Things: medical tools ×3 in her tool deals (level 3: ×6); level
 * 2, +1 Quality on the medical tools she crafts; level 4, 2 more cards.
 */
const seenSomeThings: Hooks = {
  modifyCraft: (q, ctx) => {
    if (q.type !== 'tool') return undefined;
    const level = stepLevelOf(ctx.self, SEEN);
    const weight = (level >= 3 ? MED.weight[1] : MED.weight[0]) ?? 1;
    const quality = level >= 2 ? MED.quality : 0;
    const cards = level >= 4 ? MED.flips : 0;
    const parts = [
      `medical tools ×${weight}`,
      ...(quality ? [`+${quality} Quality on them`] : []),
      ...(cards ? [`${cards} more cards`] : []),
    ];
    const each = (n: number) => Object.fromEntries(MEDICAL_TOOLS.map((id) => [id, n]));
    return {
      source: 'Seen Some Things',
      label: `Seen Some Things: ${parts.join(', ')}`,
      tone: 'bonus',
      weights: each(weight),
      ...(quality ? { itemQuality: each(quality) } : {}),
      ...(cards ? { cards } : {}),
    };
  },
};

/** Field Medic: +1 use on the medical tools she crafts; levels 2 and 3, two more recipes. */
const fieldMedic: Hooks = {
  stepRecipes: (ctx) =>
    MINDY_RECIPES.fieldMedic
      .slice(0, stepLevelOf(ctx.self, FIELD_MEDIC) - 1)
      .flatMap(medicalRecipe),
  onCraft: (e, ctx) => {
    if (!e.item || !isMedical(e.itemId) || e.item.usesLeft === undefined) return;
    e.item.usesLeft += MED.uses;
    ctx.note(
      ctx.self,
      'Field Medic',
      `The ${ITEMS[e.itemId]?.name ?? 'tool'} has +${MED.uses} use.`,
    );
  },
};

// ── Mindy: Support (Live Laugh Love) ────────────────────────────────────────

const LLL_I = 'mindy-support-t1';
const LLL_III = 'mindy-support-t3';
const LLL = MI.liveLaughLove;
const LLL_STATS: readonly StatName[] = ['morale', 'appetite', 'energy'];

/** +n of a random stat, with a heart over the hiker and a line in the log. */
function lllGive(ctx: EffectContext, h: Hiker, n: number): void {
  const stat = ctx.pick(LLL_STATS);
  const before = h.stats[stat];
  ctx.changeStat(h, stat, n, 'Live Laugh Love');
  const got = h.stats[stat] - before;
  if (got <= 0) return;
  ctx.note(h, 'Live Laugh Love', `${h.name} +${got} ${statWord(h, stat)}.`, { heart: true });
}

/**
 * Live Laugh Love: at the start of each phase (she's on the trail), a chance
 * that one random hiker on her tile, her too, gains 1 Morale, Appetite or
 * Energy. II: each of them rolls. III: 2, then 3.
 */
function liveLaughLove(tier: 1 | 2 | 3): Hooks {
  return {
    onPhaseStart: (_e, ctx) => {
      const chance = atLv(ctx, LLL_I, LLL.chance);
      const n = tier >= 3 ? atLv(ctx, LLL_III, LLL.amount.slice(1)) : (LLL.amount[0] ?? 1);
      const here = ctx.hikersOnTile(ctx.self.tileId).filter((h) => h.status === 'active');
      if (tier === 1) {
        if (here.length && ctx.roll(chance)) lllGive(ctx, ctx.pick(here), n);
        return;
      }
      for (const h of here) if (ctx.roll(chance)) lllGive(ctx, h, n);
    },
  };
}

// ── Wywee: Trekker (Trooper, Super Trooper) ─────────────────────────────────

const TROOPER_I = 'wywee-trekker-t1';
const TROOPER_II = 'wywee-trekker-t2';
const TROOPER_III = 'wywee-trekker-t3';
const SUPER_TROOPER = 'wywee-trekker-t4';
/** The lines Trooper's level 2 gives Morale for. */
const SPECIAL_LINES: readonly LineKind[] = ['steep', 'muddy', 'rough', 'paved'];
const BAD_LINES: readonly LineKind[] = ['steep', 'muddy', 'rough'];

/**
 * Trooper II, after Wywee crosses a line (the group has paid): at 10 or
 * more Morale (level 2: 8; Trooper III's level 2: any), a steep, muddy or
 * rough line turns normal; level 3, a normal one turns paved too; level 4,
 * any line turns paved. It costs no Morale.
 * TODO(wyatt): 55 §29, Claude's reading: his Morale as he crosses, before Trooper's +1.
 */
function trooperLine(ctx: EffectContext, line: Line, morale: number, anyMorale: boolean): void {
  const level = stepLevelOf(ctx.self, TROOPER_II);
  if (!anyMorale && morale < atLv(ctx, TROOPER_II, WY.trooperII.atMorale)) return;
  if (level < 3 && !BAD_LINES.includes(line.kind)) return;
  const now = ctx.paveLine(line.id, level >= 4);
  if (now) ctx.note(ctx.self, 'Trooper', `the line is ${now} now.`, { line: line.id });
}

/**
 * Trooper: Wywee pays no special line's extras (level 2: +1 Morale for each
 * special or paved line he crosses). II: the line changes after him. III: no
 * one in a Move All he's in pays them (level 2: II at any Morale).
 */
function trooper(tier: 1 | 2 | 3): Hooks {
  const hooks: Hooks = {
    modifyCost: (q, ctx) => (q.subjectId === ctx.self.id ? waiveExtras(q, 'Trooper') : undefined),
    onMove: (e, ctx) => {
      const kind = e.line.kind;
      const morale = ctx.self.stats.morale;
      if (stepLevelOf(ctx.self, TROOPER_I) >= 2 && SPECIAL_LINES.includes(kind)) {
        ctx.changeStat(ctx.self, 'morale', WY.trooper.morale, 'Trooper');
      }
      if (tier < 2) return;
      const anyMorale = tier >= 3 && stepLevelOf(ctx.self, TROOPER_III) >= 2;
      trooperLine(ctx, e.line, morale, anyMorale);
    },
  };
  if (tier < 3) return hooks;
  return {
    ...hooks,
    // TODO(wyatt): 55 §29, Claude's call: any Move All he's in, led or brought.
    modifyPartyCost: (q, ctx) =>
      q.via === 'moveAll' && q.group?.includes(ctx.self.id) && q.group.includes(q.subjectId)
        ? waiveExtras(q, 'Trooper III')
        : undefined,
  };
}

const ST_KEY = 'superTrooper';
const ST = WY.superTrooper.perPhase;
const pavedBetween = (ctx: QueryContext, from: string, to: string) =>
  ctx.lineBetween(from, to)?.kind === 'paved';
const stMove = { key: ST_KEY, per: 'phase', uses: ST, discount: 0 } as const;

/**
 * Super Trooper: a move across a paved line keeps Wywee's turn, up to 3 a
 * phase (Claude's call: a phase). Level 2: a Move All across one keeps
 * everyone's, and counts as 1 of them. Level 3: every hiker has it, each
 * with their own 3.
 */
const superTrooper: Hooks = {
  freeMove: (q, ctx) => (pavedBetween(ctx, q.fromTileId, q.toTileId) ? stMove : undefined),
  partyFreeMove: (q, _target, ctx) =>
    stepLevelOf(ctx.self, SUPER_TROOPER) >= 3 && pavedBetween(ctx, q.fromTileId, q.toTileId)
      ? stMove
      : undefined,
  moveAllTurns: (e, ctx) => {
    if (e.line.kind !== 'paved') return undefined;
    const level = stepLevelOf(ctx.self, SUPER_TROOPER);
    const troopers = (level >= 3 ? e.group : e.group.filter((id) => id === ctx.self.id))
      .map((id) => hikerOf(ctx, id))
      .filter((h): h is Hiker => !!h && ctx.used(h, ST_KEY, 'phase') < ST);
    if (!troopers.length) return undefined;
    if (level >= 2) {
      const who = troopers.find((h) => h.id === e.leaderId) ?? troopers[0]!;
      ctx.tally(who, ST_KEY, 1, 'phase');
      return e.group;
    }
    for (const h of troopers) ctx.tally(h, ST_KEY, 1, 'phase');
    return troopers.map((h) => h.id);
  },
};

// ── Wywee: Controller (Dictator, LAH!, Dictator II and III) ─────────────────

const DICTATOR = 'wywee-controller-t1';
const LAH = 'wywee-controller-t2';
const DICTATOR_II = 'wywee-controller-t3';
const DICTATOR_III = 'wywee-controller-t4';
const DI = WY.dictator;

/** Dictator II: both cost nothing; level 2, they reach anyone. */
const ordersFree = (ctx: QueryContext) => stepLevelOf(ctx.self, DICTATOR_II) > 0;
/** Who Wywee can order: another hiker on the trail on his tile (Dictator II's level 2: anywhere). */
const orderable = (ctx: QueryContext): Hiker[] =>
  ctx.state.hikers.filter(
    (h) =>
      h.id !== ctx.self.id &&
      h.status === 'active' &&
      (h.tileId === ctx.self.tileId || stepLevelOf(ctx.self, DICTATOR_II) >= 2),
  );
/** Dictator III: twice a phase each. */
const perPhase = (ctx: QueryContext, uses: readonly number[]): AbilityDef['limit'] => ({
  per: 'phase',
  uses: (stepLevelOf(ctx.self, DICTATOR_III) > 0 ? uses[1] : uses[0]) ?? 1,
});
const orderTarget = (ctx: QueryContext, choice: string | undefined) =>
  orderable(ctx).find((h) => h.id === choice);

const dictatorEnergy = (ctx: QueryContext) =>
  ordersFree(ctx) ? 0 : atLv(ctx, DICTATOR, DI.energy);
/** Tallies on the hiker ordered: orders given this phase, and used. */
const ORDERED = (ctx: QueryContext) => `ordered:${ctx.self.id}`;
const ORDER_USED = (ctx: QueryContext) => `orderUsed:${ctx.self.id}`;
const ordersLeft = (ctx: QueryContext, h: Hiker) =>
  ctx.used(h, ORDERED(ctx), 'phase') - ctx.used(h, ORDER_USED(ctx), 'phase');

/**
 * Dictator: for Energy, another hiker on Wywee's tile gets 2 more cards on
 * their next scavenge or craft this phase (Claude's call: the next one,
 * whichever it is); level 3, +1 Luck on their scavenges and crafts this phase.
 */
const dictator: AbilityDef = {
  id: 'wyweeDictator',
  label: 'Dictator',
  limit: { per: 'phase', uses: DI.uses[0] ?? 1 },
  limitFor: (ctx) => perPhase(ctx, DI.uses),
  choicesFor: (ctx) => orderable(ctx).map((h) => ({ id: h.id, label: h.name })),
  validate: (ctx, choice) => {
    const energy = dictatorEnergy(ctx);
    if (energy && ctx.spendable(ctx.self) < energy) return `Needs ${energy} Energy.`;
    return orderTarget(ctx, choice) ? undefined : 'Pick a hiker to order.';
  },
  apply(ctx, choice) {
    const target = orderTarget(ctx, choice);
    if (!target) return;
    const energy = dictatorEnergy(ctx);
    if (energy) ctx.payEnergy(ctx.self, energy, 'Dictator');
    ctx.tally(target, ORDERED(ctx), 1, 'phase');
    ctx.note(
      ctx.self,
      'Dictator',
      `${target.name}’s next scavenge draws ${DI.cards} more cards, or their next craft reveals ${DI.flips} more.`,
    );
  },
};

/** What an order does to the hiker's scavenge or craft. */
function ordered(ctx: QueryContext, target: Hiker, more: number) {
  if (target.id === ctx.self.id || !ctx.used(target, ORDERED(ctx), 'phase')) return undefined;
  const cards = ordersLeft(ctx, target) > 0 ? more : 0;
  const luck = stepLevelOf(ctx.self, DICTATOR) >= 3 ? DI.luck : 0;
  if (!cards && !luck) return undefined;
  const parts = [...(cards ? [`${cards} more cards`] : []), ...(luck ? [`+${luck} Luck`] : [])];
  return {
    source: 'Dictator',
    label: `Dictator: ${parts.join(', ')}`,
    tone: 'bonus' as const,
    ...(cards ? { cards } : {}),
    ...(luck ? { luck } : {}),
  };
}

const dictatorHooks: Hooks = {
  modifyPartyScavenge: (_q, target, ctx) => ordered(ctx, target, DI.cards),
  modifyPartyCraft: (_q, target, ctx) => ordered(ctx, target, DI.flips),
  // The order is used by their next scavenge or craft.
  onPartyAction: (e, ctx) => {
    if (e.kind !== 'scavenge' && e.kind !== 'craft') return;
    const h = hikerOf(ctx, e.hikerId);
    if (h && ordersLeft(ctx, h) > 0) ctx.tally(h, ORDER_USED(ctx), 1, 'phase');
  },
};

const lahAppetite = (ctx: QueryContext) => (ordersFree(ctx) ? 0 : atLv(ctx, LAH, WY.lah.appetite));

/** LAH!: for Appetite, another hiker on Wywee's tile who has had their turn gets another. */
const lah: AbilityDef = {
  id: 'wyweeLah',
  label: 'LAH!',
  limit: { per: 'phase', uses: WY.lah.uses[0] ?? 1 },
  limitFor: (ctx) => perPhase(ctx, WY.lah.uses),
  choicesFor: (ctx) =>
    orderable(ctx).map((h) => ({
      id: h.id,
      label: h.name,
      ...(h.acted ? {} : { reason: `${h.name} hasn’t had their turn yet.` }),
    })),
  validate: (ctx, choice) => {
    const appetite = lahAppetite(ctx);
    if (appetite && ctx.self.stats.appetite < appetite) return `Needs ${appetite} Appetite.`;
    return orderTarget(ctx, choice) ? undefined : 'Pick a hiker.';
  },
  apply(ctx, choice) {
    const target = orderTarget(ctx, choice);
    if (!target) return;
    const appetite = lahAppetite(ctx);
    if (appetite) ctx.changeStat(ctx.self, 'appetite', -appetite, 'LAH!');
    ctx.refundAction(target, 'LAH!');
  },
};

// ── Wywee: Scout (Hike and Seek, Seeker; 58, section 5) ──────────────────────

const HIDE = 'wywee-scout-t1';
const HIDE_II = 'wywee-scout-t2';
const SEEKER = 'wywee-scout-t3';
const SEEKER_II = 'wywee-scout-t4';

/** Wywee leaves a tile with other hikers on it for one with none. */
const slipsAway = (ctx: QueryContext, from: string | undefined, to: string | undefined) =>
  !!from &&
  !!to &&
  ctx.hikersOnTile(from).some((h) => h.id !== ctx.self.id) &&
  !ctx.hikersOnTile(to).some((h) => h.id !== ctx.self.id);

/**
 * Hike and Seek: his own move away from the others costs no Appetite; at
 * level 2 he gains Energy for it, at level 3 Appetite too.
 */
const hikeAndSeek: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'move.appetite' &&
    q.via === 'move' &&
    q.role === 'actor' &&
    q.subjectId === ctx.self.id &&
    slipsAway(ctx, q.fromTileId, q.toTileId)
      ? { source: 'Hike and Seek', percent: -100 }
      : undefined,
  onMove: (e, ctx) => {
    if (e.via !== 'move' || e.role !== 'actor') return;
    const level = stepLevelOf(ctx.self, HIDE);
    // After the move: the others are still on the tile he left, and none where he went.
    if (level < 2 || !slipsAway(ctx, e.from, e.to)) return;
    ctx.changeStat(ctx.self, 'energy', WY.hikeAndSeek.energy, 'Hike and Seek');
    if (level >= 3) ctx.changeStat(ctx.self, 'appetite', WY.hikeAndSeek.appetite, 'Hike and Seek');
  },
};

/** The Appetite a hiker pays to move (their own, carrying someone, a Move All's). */
const MOVE_APPETITE: ReadonlySet<CostKey> = new Set<CostKey>([
  'move.appetite',
  'move.carry',
  'moveAll.appetite',
  'moveAll.perHiker',
]);

/**
 * Hike and Seek II: anyone moving onto Wywee's tile while he's alone there
 * pays no Appetite (a Move All too); at level 2, even if others are there.
 */
const hikeAndSeekII: Hooks = merge(hikeAndSeek, {
  modifyPartyCost: (q, ctx) => {
    if (!MOVE_APPETITE.has(q.key) || q.subjectId === ctx.self.id) return undefined;
    if (ctx.self.status !== 'active' || q.toTileId !== ctx.self.tileId) return undefined;
    const alone = !ctx.hikersOnTile(ctx.self.tileId).some((h) => h.id !== ctx.self.id);
    return alone || stepLevelOf(ctx.self, HIDE_II) >= 2
      ? { source: 'Hike and Seek II', percent: -100 }
      : undefined;
  },
});

/** Seeker's level 2: the Tier too. */
const seeksTier = (ctx: QueryContext) => stepLevelOf(ctx.self, SEEKER) >= 2;

/**
 * The connected tiles Seeker can still learn about: not landed on, not the
 * trailhead or checkpoint, not a Mystery space (it stays "?"), its card not
 * shown, and not known already (a mark, a scouting tool's or his own).
 */
function seekable(ctx: QueryContext): Tile[] {
  const tier = seeksTier(ctx);
  return Object.values(ctx.state.section.tiles).filter((t) => {
    if (ctx.distance(ctx.self.tileId, t.id) !== 1) return false;
    if (t.visited || t.kind !== 'normal' || t.special === 'mystery') return false;
    if (t.revealedCard && !t.revealedCard.hidden) return false;
    const known = t.scan && (!t.scan.has || !tier || t.scan.tier !== undefined);
    return !known;
  });
}

/** Seeker learns a tile: its mark on the map, and a line in the log. */
function seek(ctx: EffectContext, tile: Tile, source: string): boolean {
  const where = tileLabel(ctx, tile);
  const found = ctx.seekTile(tile.id, seeksTier(ctx));
  if (!found) return false;
  const what = !found.challenge
    ? 'no challenge'
    : found.tier
      ? `a Tier ${ROMAN[found.tier] ?? found.tier} challenge`
      : 'a challenge';
  ctx.note(ctx.self, source, `${where} has ${what}.`);
  return found.challenge;
}

/**
 * A Seeker mark goes when the party leaves its tile behind: every hiker
 * still hiking is on a later row.
 */
const forgetLeftBehind = (ctx: EffectContext) => {
  const rows = ctx.state.hikers
    .filter((h) => h.status === 'active')
    .map((h) => ctx.state.section.tiles[h.tileId]?.row);
  if (!rows.length || rows.some((r) => r === undefined)) return;
  const lowest = Math.min(...(rows as number[]));
  for (const t of Object.values(ctx.state.section.tiles)) {
    if (t.scan?.seeker && t.row < lowest) ctx.clearSeek(t.id);
  }
};
const seekerMarks: Hooks = {
  onMove: (_e, ctx) => forgetLeftBehind(ctx),
  onPartyMove: (_e, ctx) => forgetLeftBehind(ctx),
};

/** Once a day, then (level 3) once a phase. Seeker II keeps Seeker's. */
const seekerLimit = (ctx: QueryContext): AbilityDef['limit'] => {
  const per = WY.seeker.per;
  return {
    per: per[Math.min(Math.max(1, stepLevelOf(ctx.self, SEEKER)), per.length) - 1] ?? 'day',
    uses: 1,
  };
};
const NOTHING_TO_SEEK = 'Every connected tile is known.';

/** Seeker: learn whether a connected tile has a challenge (and from level 2 its Tier). */
const seeker: AbilityDef = {
  id: 'wyweeSeeker',
  label: 'Seeker',
  limit: { per: 'day', uses: 1 },
  limitFor: seekerLimit,
  tileChoices: true,
  choicesFor: (ctx) => seekable(ctx).map((t) => ({ id: t.id, label: tileLabel(ctx, t) })),
  unavailable: (ctx) => (seekable(ctx).length ? undefined : NOTHING_TO_SEEK),
  apply(ctx, choice) {
    const tile = seekable(ctx).find((t) => t.id === choice);
    if (tile) seek(ctx, tile, 'Seeker');
  },
};

/** Seeker II: every connected tile at once; at level 2 its challenges are revealed. */
const seekerII: AbilityDef = {
  id: 'wyweeSeeker',
  label: 'Seeker II',
  limit: { per: 'day', uses: 1 },
  limitFor: seekerLimit,
  unavailable: (ctx) => (seekable(ctx).length ? undefined : NOTHING_TO_SEEK),
  apply(ctx) {
    const reveal = stepLevelOf(ctx.self, SEEKER_II) >= 2;
    for (const tile of seekable(ctx)) {
      if (!seek(ctx, tile, 'Seeker II') || !reveal) continue;
      ctx.showCard(tile.id, 'Seeker II');
      ctx.clearSeek(tile.id);
    }
  },
};

// ── Graduate Mom: Academic (Academic Weapon) ────────────────────────────────

const AW_I = 'graduateMom-academic-t1';
const AW_II = 'graduateMom-academic-t2';
const AW = GM.academicWeapon;
const AW_NAMES = ['', 'Academic Weapon', 'Academic Weapon II', 'Academic Weapon III'];

/**
 * Academic Weapon pays and inspires: 1 Energy (III: none), then Inspired for
 * her (level 2: and 1 other random hiker on her tile; level 3: everyone on
 * it; level 4: every hiker on the trail) for that phase (II: 2 phases, then
 * a day; III keeps II's level). With II or III it pays again only once her
 * Inspired has run out (Claude's call, 55 §30). Without the Energy, nothing
 * happens.
 */
function inspire(ctx: EffectContext, tier: 1 | 2 | 3): void {
  const name = AW_NAMES[tier] ?? 'Academic Weapon';
  if (tier >= 2 && ctx.condition(ctx.self, 'inspired')) return;
  const energy = tier >= 3 ? 0 : AW.energy;
  if (energy && ctx.spendable(ctx.self) < energy) return;
  if (energy) ctx.payEnergy(ctx.self, energy, name);
  const level = stepLevelOf(ctx.self, AW_I);
  const active = ctx.state.hikers.filter((h) => h.status === 'active');
  const others = active.filter((h) => h.id !== ctx.self.id && h.tileId === ctx.self.tileId);
  const who =
    level >= 4
      ? active
      : level >= 3
        ? [ctx.self, ...others]
        : level >= 2 && others.length
          ? [ctx.self, ctx.pick(others)]
          : [ctx.self];
  // II's level sets how long it lasts, and III keeps it.
  const lasts =
    tier === 1
      ? AW.lasts[0]
      : AW.lasts[Math.min(stepLevelOf(ctx.self, AW_II), AW.lasts.length - 1)];
  if (!lasts) return;
  for (const h of who) {
    ctx.addCondition(
      h,
      'inspired',
      lasts.n,
      lasts.unit,
      name,
      lasts.unit === 'phases' ? { thisPhase: true } : undefined,
    );
  }
}

const academicWeapon = (tier: 1 | 2 | 3): Hooks => ({
  onPhaseStart: (_e, ctx) => inspire(ctx, tier),
  onSwitchOn: (ctx) => inspire(ctx, tier),
});

// ── Graduate Mom: Moneymaker (Supply and Demand, Insider Trading) ───────────

const SD_I = 'graduateMom-moneymaker-t1';
const SD_II = 'graduateMom-moneymaker-t2';
const INSIDER = 'graduateMom-moneymaker-t3';
const SD = GM.supplyAndDemand;

/**
 * Supply and Demand: her own sales of resources the station wants (its ×2
 * list) pay 1 more cap each (level 2: 2). II: each station wants 1 more
 * resource while she's in the party (level 2: 2 more).
 * TODO(wyatt): 55 §30, Claude's call: her own sales.
 */
function supplyAndDemand(tier: 1 | 2): Hooks {
  const name = tier === 2 ? 'Supply and Demand II' : 'Supply and Demand';
  const hooks: Hooks = {
    modifyGain: (q, ctx) => {
      if (q.key !== 'sale.caps' || q.subjectId !== ctx.self.id || !q.resource || !q.count) {
        return undefined;
      }
      const wanted = ctx.state.station?.market.high.includes(q.resource);
      if (!wanted || ctx.self.status !== 'checkedIn') return undefined;
      return { source: name, flat: atLv(ctx, SD_I, SD.caps) * q.count };
    },
  };
  if (tier < 2) return hooks;
  return {
    ...hooks,
    modifyCapacity: (q, ctx) =>
      q.key === 'market.high'
        ? { source: name, flat: atLv(ctx, SD_II, SD.moreInDemand) }
        : undefined,
  };
}

const insiderEnergy = (ctx: QueryContext) => atLv(ctx, INSIDER, GM.insiderTrading.energy);
const resourceName = (id: string) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/**
 * Insider Trading: for Energy, one more of the next station's in-demand
 * resources is shown, until all are. No limit but that (Claude's call).
 */
const insiderTrading: AbilityDef = {
  id: 'graduateMomInsider',
  label: 'Insider Trading',
  limit: { per: 'phase', uses: Infinity },
  unavailable: (ctx) => {
    const next = ctx.nextDemand();
    if (!next) return 'There’s no ranger station ahead.';
    return next.known.length >= next.total
      ? 'You know everything the next station wants.'
      : undefined;
  },
  validate: (ctx) => {
    const energy = insiderEnergy(ctx);
    return ctx.spendable(ctx.self) < energy ? `Needs ${energy} Energy.` : undefined;
  },
  apply(ctx) {
    ctx.payEnergy(ctx.self, insiderEnergy(ctx), 'Insider Trading');
    const shown = ctx.showNextInDemand();
    if (shown) {
      ctx.note(ctx.self, 'Insider Trading', `The next station wants ${resourceName(shown)}.`);
    }
  },
};

// ── Graduate Mom: Packer (Surplus Seller, Long Distance Logistics) ──────────

const SS_I = 'graduateMom-packer-t1';
const SS_II = 'graduateMom-packer-t2';
const LOGISTICS = 'graduateMom-packer-t3';
const SS = GM.surplusSeller;

/**
 * Surplus Seller: resources Graduate Mom gains that don't fit pay 1 cap each,
 * up to 3 of them each time (levels 2–4: 4, 5, 6). II: 2 caps each (levels
 * 2 and 3: each a chance to pay 3).
 * TODO(wyatt): 55 §30, Claude's call: "each time" is each gain.
 */
function surplusSeller(tier: 1 | 2): Hooks {
  return {
    onNoRoom: (e, ctx) => {
      const n = Math.min(e.count, atLv(ctx, SS_I, SS.max));
      const each = (tier === 2 ? SS.caps[1] : SS.caps[0]) ?? 1;
      const chance = tier === 2 ? atLv(ctx, SS_II, SS.threeChance) : 0;
      let total = 0;
      for (let i = 0; i < n; i++) total += chance > 0 && ctx.roll(chance) ? SS.three : each;
      if (total > 0) {
        ctx.gainCaps(total, 'Surplus Seller', (got) => `+${got} caps for what didn’t fit.`);
      }
    },
  };
}

/**
 * Long Distance Logistics: an item Graduate Mom drops pays the party its
 * sell price, less 1 (level 2: all of it). Items only (Claude's call).
 */
const logistics: Hooks = {
  onDrop: (e, ctx) => {
    const def = ITEMS[e.item.itemId];
    if (!def || def.notBought || (def.type === 'present' && !BALANCE.presents.sellable)) return;
    const caps = Math.max(0, ctx.sellPrice(e.item) - atLv(ctx, LOGISTICS, GM.logistics.less));
    if (caps > 0) {
      ctx.gainCaps(caps, 'Long Distance Logistics', (got) => `+${got} caps for the ${def.name}.`);
    }
  },
};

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
      // Counted once with any other step or gear that waives them (Trooper Mask).
      return { source: name, flat: -q.parts.line, once: 'lineExtras' };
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
    // What crafting taught him counts too (58, section 12.2).
    return ownTier(h, type) < tier;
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
  [BF_I]: { hooks: bestFriend(1) },
  [BF_II]: { hooks: bestFriend(2) },
  [BF_III]: { hooks: bestFriend(3) },
  [FIRST_AID]: { hooks: firstAid },
  [SEEN]: { hooks: seenSomeThings },
  [FIELD_MEDIC]: { hooks: fieldMedic },
  [LLL_I]: { hooks: liveLaughLove(1) },
  'mindy-support-t2': { hooks: liveLaughLove(2) },
  [LLL_III]: { hooks: liveLaughLove(3) },
  [TROOPER_I]: { hooks: trooper(1) },
  [TROOPER_II]: { hooks: trooper(2) },
  [TROOPER_III]: { hooks: trooper(3) },
  [SUPER_TROOPER]: { hooks: superTrooper },
  [DICTATOR]: { ability: dictator, hooks: dictatorHooks },
  [LAH]: { ability: lah },
  // Dictator II and III change the two uses above (55, section 29).
  [DICTATOR_II]: { hooks: {} },
  [DICTATOR_III]: { hooks: {} },
  [HIDE]: { hooks: hikeAndSeek },
  [HIDE_II]: { hooks: hikeAndSeekII },
  [SEEKER]: { ability: seeker, hooks: seekerMarks },
  [SEEKER_II]: { ability: seekerII, hooks: seekerMarks },
  [AW_I]: { toggle: { on: academicWeapon(1), off: {} } },
  [AW_II]: { toggle: { on: academicWeapon(2), off: {} } },
  'graduateMom-academic-t3': { hooks: academicWeapon(3) },
  [SD_I]: { hooks: supplyAndDemand(1) },
  [SD_II]: { hooks: supplyAndDemand(2) },
  [INSIDER]: { ability: insiderTrading },
  [SS_I]: { hooks: surplusSeller(1) },
  [SS_II]: { hooks: surplusSeller(2) },
  [LOGISTICS]: { hooks: logistics },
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
