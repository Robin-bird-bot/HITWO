/**
 * What the Dec 5 hikers' steps do (48-hikers-games-and-gallery.md, section
 * 4): Kai, Boss & Gracie and Loki. Their trees are in treesDec5a.ts.
 *
 * - **Another turn** is another action this phase, as Agility Class gives:
 *   the hiker's action comes back if they've used it.
 * - **Energized** comes in stacks (section 3).
 * - **"+1 Luck while…"** holds only while its condition does.
 */
import { BALANCE } from '../../config/balance';
import type {
  AbilityDef,
  EffectContext,
  Hooks,
  QueryContext,
  ScavengeModifier,
} from '../../engine/effects';
import { PHASES, type Hiker, type Phase, type ScavengeCardType } from '../../engine/types';
import { ITEMS } from '../items';
import { atLv, luckFrom, merge, tileLabel, type StepEffect } from './effects';
import { at, stepLevelOf } from './treeKit';

const T = BALANCE.trails;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Is a toggle on (by the step its chain started from)? Every toggle keeps its state there. */
const isOn = (h: Hiker, rootId: string) => !h.trails?.off?.includes(rootId);

/** The phase's place in the hike: Day 1 Morning is 0 (for "once every 2 phases"). */
const phaseNo = (s: { day: number; phase: Phase }) =>
  (s.day - 1) * PHASES.length + PHASES.indexOf(s.phase);

const find = (ctx: QueryContext, id: string | undefined) =>
  ctx.state.hikers.find((h) => h.id === id);

// ── Kai ────────────────────────────────────────────────────────────────────

const K = T.kai;
const HYPER = 'kai-support-t1';
const HYPER_II = 'kai-support-t2';
const CARRIER = 'kai-packer-t1';
const CARRIER_II = 'kai-packer-t2';
const CARRIER_III = 'kai-packer-t3';
const COMMANDER = 'kai-controller-t1';
const COMMANDER_II = 'kai-controller-t2';
const COMMANDER_III = 'kai-controller-t3';

/**
 * Hyper: for Appetite, a hiker on Kai's tile (Kai too) is Energized for a
 * day: 1 stack, or Hyper II's 2 or 3. Hyper III: they get another turn as
 * well (their action comes back, if they've used it).
 */
function hyper(label: string, tier: 1 | 2 | 3): AbilityDef {
  const cost = (ctx: QueryContext) => atLv(ctx, HYPER, K.hyper.appetite);
  return {
    id: 'hyper',
    label,
    limit: { per: 'phase', uses: 1 },
    choicesFor: (ctx) =>
      ctx.hikersOnTile(ctx.self.tileId).map((h) => ({ id: h.id, label: h.name })),
    validate: (ctx) => {
      const n = cost(ctx);
      return ctx.self.stats.appetite < n ? `Needs ${n} Appetite.` : undefined;
    },
    apply(ctx, choice) {
      const who = find(ctx, choice);
      if (!who) return;
      ctx.changeStat(ctx.self, 'appetite', -cost(ctx), label);
      const stacks = tier >= 2 ? atLv(ctx, HYPER_II, K.hyper.stacksII) : K.hyper.stacks;
      ctx.addCondition(who, 'energized', K.hyper.days, 'days', label, { stacks });
      if (tier === 3) ctx.refundAction(who, label);
    },
  };
}

/** Carrier Dog: room for more resources; II: more items. */
const carrier: Hooks = {
  modifyCapacity: (q, ctx) =>
    q.key === 'resources'
      ? { source: 'Carrier Dog', flat: atLv(ctx, CARRIER, K.carrierDog.resources) }
      : undefined,
};
const carrierII: Hooks = {
  modifyCapacity: (q, ctx) =>
    q.key === 'bag.slots'
      ? { source: 'Carrier Dog II', flat: atLv(ctx, CARRIER_II, K.carrierDog.itemsII) }
      : undefined,
};
/** Carrier Dog III: challenges and night events can't take from his pack (level 2: or wear it). */
const carrierIII: Hooks = {
  guardsPack: (what, ctx) => what === 'take' || stepLevelOf(ctx.self, CARRIER_III) >= 2,
};

/** Who Commander can move: Grandpa Sherman or Pearl, or (Commander II level 2) every hiker. */
const COMMANDED = ['grandpaSherman', 'pearl'];
function commanded(ctx: QueryContext, tier: 1 | 2 | 3): Hiker[] {
  const everyone = tier >= 2 && stepLevelOf(ctx.self, COMMANDER_II) >= 2;
  return ctx.state.hikers.filter(
    (h) =>
      h.id !== ctx.self.id &&
      h.status === 'active' &&
      (everyone || COMMANDED.includes(h.characterId ?? h.id)),
  );
}

/** The tiles a hiker could be moved to: along a line from theirs, where nothing stops them. */
function movesFor(ctx: QueryContext, who: Hiker): string[] {
  const next = ctx.state.section.lines.flatMap((l) =>
    l.a === who.tileId ? [l.b] : l.b === who.tileId ? [l.a] : [],
  );
  return [...new Set(next)].filter((t) => !ctx.moveForReason(who, t));
}

/** What Commander costs Kai for a move that costs them this much Appetite. */
function kaiPays(ctx: QueryContext, theirs: number): number {
  const l = stepLevelOf(ctx.self, COMMANDER);
  return l >= K.commander.freeAt ? 0 : theirs + atLv(ctx, COMMANDER, K.commander.extra);
}

/** Commander III at level 1: once every 2 phases. Why it's resting, if it is. */
function commanderRests(ctx: QueryContext, tier: 1 | 2 | 3): string | undefined {
  if (tier < 3) return undefined;
  const every = atLv(ctx, COMMANDER_III, K.commander.everyPhasesIII);
  const last = ctx.memo(ctx.self, 'commander');
  if (every <= 1 || last === undefined || phaseNo(ctx.state) - last >= every) return undefined;
  return 'Commander rests this phase. It’s ready again next phase.';
}

/**
 * Commander: Kai moves Grandpa Sherman or Pearl (anywhere on the map) to a
 * tile next to theirs. It doesn't use their turn. Kai pays the move's
 * Appetite and more (less at higher levels); they pay their usual cost too,
 * until Commander II.
 */
function commander(label: string, tier: 1 | 2 | 3): AbilityDef {
  return {
    id: 'commander',
    label,
    limit: { per: tier === 3 ? 'phase' : 'day', uses: 1 },
    choicesFor: (ctx) =>
      commanded(ctx, tier)
        .filter((h) => movesFor(ctx, h).length > 0)
        .map((h) => ({ id: h.id, label: h.name })),
    optionsFor: (ctx, hikerId) => {
      const who = find(ctx, hikerId);
      if (!who) return [];
      return movesFor(ctx, who).map((t) => {
        const kai = kaiPays(ctx, ctx.moveCostFor(who, t)?.appetite ?? 0);
        const tile = ctx.state.section.tiles[t]!;
        return { id: t, label: `${tileLabel(ctx, tile)} (Kai: ${kai} Appetite)` };
      });
    },
    validate: (ctx, choice) => {
      const rests = commanderRests(ctx, tier);
      if (rests) return rests;
      if (!choice) return undefined;
      const [hikerId, to] = choice.split('|');
      const who = commanded(ctx, tier).find((h) => h.id === hikerId);
      if (!who) return 'Pick a hiker Commander can move.';
      if (!to) return 'Pick where they go.';
      const why = ctx.moveForReason(who, to);
      if (why) return why;
      const kai = kaiPays(ctx, ctx.moveCostFor(who, to)?.appetite ?? 0);
      return ctx.self.stats.appetite < kai ? `Needs ${kai} Appetite.` : undefined;
    },
    apply(ctx, choice) {
      const [hikerId, to] = (choice ?? '').split('|');
      const who = find(ctx, hikerId);
      if (!who || !to) return;
      const kai = kaiPays(ctx, ctx.moveCostFor(who, to)?.appetite ?? 0);
      if (kai) ctx.changeStat(ctx.self, 'appetite', -kai, label);
      ctx.setMemo(ctx.self, 'commander', phaseNo(ctx.state));
      // Commander II: it costs them nothing (level 3: and they're Motivated).
      ctx.moveFor(who, to, tier < 2, label);
      if (tier >= 2 && stepLevelOf(ctx.self, COMMANDER_II) >= 3) {
        ctx.addCondition(who, 'motivated', K.commander.motivatedPhases, 'phases', label);
      }
    },
  };
}

// ── Boss & Gracie ──────────────────────────────────────────────────────────

const G = T.bossGracie;
const BOSS = 'bossgracie-boss-t1';
const BOSS_II = 'bossgracie-boss-t2';
const BOSS_III = 'bossgracie-boss-t3';
const GRACIE = 'bossgracie-gracie-t1';
const GRACIE_II = 'bossgracie-gracie-t2';
const GRACIE_III = 'bossgracie-gracie-t3';

/** Wild cards (the ? glyph) and Choice cards (the ! glyph). */
const WILD: readonly ScavengeCardType[] = [
  'wild',
  'wildX2',
  'varietyWild',
  'varietyPair',
  'varietyBundle',
];
const CHOICE: readonly ScavengeCardType[] = [
  'choice',
  'choiceX2',
  'pickOfTheWild',
  'pairOfTheWild',
  'bundleOfTheWild',
];
/** Item cards: the random finds and the face-up item cards. Choice item cards are apart. */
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
const CHOICE_ITEMS: readonly ScavengeCardType[] = [
  'choiceTool',
  'choiceFood',
  'choiceClothes',
  'choiceShelter',
  'choiceTrinket',
];
const weights = (types: readonly ScavengeCardType[], w: number) =>
  w === 1 ? {} : Object.fromEntries(types.map((t) => [t, w]));

/** Boss Mode, on: more cards, for more Energy (Boss Mode II: less, then none). */
const bossOn = (extra: (ctx: QueryContext) => number): Hooks => ({
  modifyScavenge: (_q, ctx) => {
    const n = atLv(ctx, BOSS, G.bossMode.cards);
    return {
      source: 'Boss Mode',
      label: `Boss Mode: ${plural(n, 'more card')}`,
      tone: 'bonus',
      cards: n,
    };
  },
  modifyCost: (q, ctx) => {
    const n = q.key === 'scavenge.energy' && q.actorId === ctx.self.id ? extra(ctx) : 0;
    return n ? { source: 'Boss Mode', flat: n } : undefined;
  },
});
const bossOnI = bossOn(() => G.bossMode.energy);
const bossOnII = bossOn((ctx) => atLv(ctx, BOSS_II, G.bossModeII.energy));
/** Boss Mode II, off: a chance scavenging costs no Energy. */
const bossOff: Hooks = {
  waiveEnergy: (e, ctx) =>
    e.cause === 'Scavenge' && ctx.roll(atLv(ctx, BOSS_II, G.bossModeII.freeChance)),
};
/** Boss Mode III, on: more flips when crafting (the same Energy). */
const bossFlips: Hooks = {
  modifyCraft: (_q, ctx) => {
    const n = atLv(ctx, BOSS_III, G.bossModeIII.flips);
    return {
      source: 'Boss Mode III',
      label: `Boss Mode III: ${plural(n, 'more flip')}`,
      tone: 'bonus',
      cards: n,
    };
  },
};

/** Gracie Mode, on: keep 1 more card; each scavenge costs Appetite (a chance of 1 less). */
const gracieOn: Hooks = {
  modifyScavenge: () => ({
    source: 'Gracie Mode',
    label: `Gracie Mode: keep ${plural(G.gracieMode.keep, 'more card')}`,
    tone: 'bonus',
    keep: G.gracieMode.keep,
  }),
  onScavenge: (_e, ctx) => {
    const cheaper = atLv(ctx, GRACIE, G.gracieMode.cheaper);
    const n = atLv(ctx, GRACIE, G.gracieMode.appetite) - (cheaper && ctx.roll(cheaper) ? 1 : 0);
    ctx.changeStat(ctx.self, 'appetite', -n, 'Gracie Mode');
  },
};
/** Gracie Mode II, off: Wild cards likelier, then Choice cards too. */
const gracieOff: Hooks = {
  modifyScavenge: (_q, ctx): ScavengeModifier => {
    const choice = atLv(ctx, GRACIE_II, G.gracieModeII.choice);
    return {
      source: 'Gracie Mode II',
      label:
        choice > 1
          ? 'Gracie Mode II: Wild and Choice cards are likelier'
          : 'Gracie Mode II: Wild cards are likelier',
      tone: 'bonus',
      typeWeight: {
        ...weights(WILD, atLv(ctx, GRACIE_II, G.gracieModeII.wild)),
        ...weights(CHOICE, choice),
      },
    };
  },
};
/** Gracie Mode III, on: item cards likelier, then Choice item cards too. */
const gracieItems: Hooks = {
  modifyScavenge: (_q, ctx) => ({
    source: 'Gracie Mode III',
    label: 'Gracie Mode III: item cards are likelier',
    tone: 'bonus',
    typeWeight: {
      ...weights(ITEM_CARDS, atLv(ctx, GRACIE_III, G.gracieModeIII.items)),
      ...weights(CHOICE_ITEMS, atLv(ctx, GRACIE_III, G.gracieModeIII.choiceItems)),
    },
  }),
};
/** Double Trouble: with both modes on, 1 more card, and keep 1 more. */
const doubleTrouble: Hooks = {
  modifyScavenge: (_q, ctx) =>
    isOn(ctx.self, BOSS) && isOn(ctx.self, GRACIE)
      ? {
          source: 'Double Trouble',
          label: `Double Trouble: ${plural(G.doubleTrouble.cards, 'more card')}, keep ${G.doubleTrouble.keep} more`,
          tone: 'bonus',
          cards: G.doubleTrouble.cards,
          keep: G.doubleTrouble.keep,
        }
      : undefined,
};

// ── Loki ───────────────────────────────────────────────────────────────────

const L = T.loki;
const BOSS_CAT = 'loki-leader-t1';
const THUNDER = 'loki-naturalist-t1';
const THUNDER_II = 'loki-naturalist-t2';
const THUNDER_III = 'loki-naturalist-t3';
const GARFIELD = 'loki-hardy-t1';
const GARFIELD_II = 'loki-hardy-t2';
const GARFIELD_III = 'loki-hardy-t3';

/**
 * Boss Cat: leading a Move All (with someone along), Loki gains Energy (a
 * chance of 1 more). II: the hikers she brings gain the same. III, off: it's
 * Appetite instead.
 */
const bossCat = (group: boolean, stat: 'energy' | 'appetite'): Hooks => ({
  onMove: (e, ctx) => {
    if (e.via !== 'moveAll' || e.role !== 'actor') return;
    const brought = (e.group ?? []).filter((id) => id !== ctx.self.id);
    if (!brought.length) return;
    const more = atLv(ctx, BOSS_CAT, L.bossCat.more);
    const n = atLv(ctx, BOSS_CAT, L.bossCat.energy) + (more && ctx.roll(more) ? 1 : 0);
    const who = [ctx.self, ...(group ? brought.flatMap((id) => find(ctx, id) ?? []) : [])];
    for (const h of who) ctx.changeStat(h, stat, n, 'Boss Cat');
  },
});

/** Thunder God holds in this weather, at her level of it. */
function thunderWeather(ctx: QueryContext): boolean {
  const l = Math.min(Math.max(1, stepLevelOf(ctx.self, THUNDER)), L.thunderGod.weather.length);
  return (L.thunderGod.weather[l - 1] ?? []).includes(ctx.state.weather.today);
}

/** Who Thunder God III reaches: her tile, the tiles 1 away, or everyone. */
function thunderReach(ctx: QueryContext): Hiker[] {
  const l = stepLevelOf(ctx.self, THUNDER_III);
  const active = ctx.state.hikers.filter((h) => h.status === 'active');
  if (l > L.thunderGod.reachIII.length) return active;
  const reach = at(L.thunderGod.reachIII, l);
  return active.filter((h) => ctx.distance(h.tileId, ctx.self.tileId) <= reach);
}

/**
 * Thunder God: in her weather, Energized until it changes (or its stacks are
 * used), once for each spell of weather. II: 2 stacks, then Luck while
 * Energized and Motivated the first day. III: the hikers she reaches get it too.
 */
function thunderGod(tier: 1 | 2 | 3): Hooks {
  const grant = (ctx: EffectContext) => {
    if (!thunderWeather(ctx)) return;
    const since = ctx.state.weather.since;
    const stacks = tier >= 2 ? L.thunderGod.stacksII : 1;
    const who = tier === 3 ? thunderReach(ctx) : [ctx.self];
    for (const h of who) {
      if (ctx.memo(h, 'thunderGod') === since) continue;
      ctx.setMemo(h, 'thunderGod', since);
      ctx.addCondition(h, 'energized', 0, 'weather', 'Thunder God', { stacks });
      if (
        h === ctx.self &&
        tier >= 2 &&
        stepLevelOf(ctx.self, THUNDER_II) >= L.thunderGod.motivatedFromII
      ) {
        ctx.addCondition(h, 'motivated', L.thunderGod.motivatedDays, 'days', 'Thunder God II');
      }
    }
  };
  const luck = (ctx: QueryContext) => {
    const n = tier >= 2 ? atLv(ctx, THUNDER_II, L.thunderGod.luckII) : 0;
    return n && ctx.condition(ctx.self, 'energized')
      ? luckFrom('Thunder God II', `Thunder God II: +${n} Luck while Energized`, n)
      : undefined;
  };
  return {
    onPhaseStart: (_e, ctx) => grant(ctx),
    onBiomeStart: grant,
    ...(tier >= 2
      ? { modifyScavenge: (_q, ctx) => luck(ctx), modifyCraft: (_q, ctx) => luck(ctx) }
      : {}),
  };
}

/**
 * Garfield: a chance of 1 more Appetite from food (not drinks). II: 1 more
 * Morale from it, then Luck at max Morale. III: more from a food's last bite.
 */
function garfield(tier: 1 | 2 | 3): Hooks {
  const luck = (ctx: QueryContext) =>
    stepLevelOf(ctx.self, GARFIELD_II) >= 2 && ctx.self.stats.morale >= BALANCE.stats.max
      ? luckFrom(
          'Garfield II',
          `Garfield II: +${L.garfield.luckII} Luck at max Morale`,
          L.garfield.luckII,
        )
      : undefined;
  return {
    onEat: (e, ctx) => {
      const def = ITEMS[e.itemId];
      if (def?.type !== 'food' || def.drink) return;
      const chance = atLv(ctx, GARFIELD, L.garfield.chance);
      if (chance >= 1 || ctx.roll(chance)) {
        ctx.changeStat(ctx.self, 'appetite', L.garfield.appetite, 'Garfield');
      }
      if (tier >= 2) ctx.changeStat(ctx.self, 'morale', L.garfield.moraleII, 'Garfield II');
    },
    ...(tier >= 2
      ? { modifyScavenge: (_q, ctx) => luck(ctx), modifyCraft: (_q, ctx) => luck(ctx) }
      : {}),
    ...(tier >= 3
      ? { lastBiteBonus: (ctx) => atLv(ctx, GARFIELD_III, L.garfield.lastBiteIII) }
      : {}),
  };
}

export const STEP_EFFECTS_DEC5_A: Readonly<Record<string, StepEffect>> = {
  // Kai
  [HYPER]: { ability: hyper('Hyper', 1) },
  [HYPER_II]: { ability: hyper('Hyper II', 2) },
  'kai-support-t3': { ability: hyper('Hyper III', 3) },
  [CARRIER]: { hooks: carrier },
  [CARRIER_II]: { hooks: merge(carrier, carrierII) },
  [CARRIER_III]: { hooks: merge(carrier, carrierII, carrierIII) },
  [COMMANDER]: { ability: commander('Commander', 1) },
  [COMMANDER_II]: { ability: commander('Commander II', 2) },
  [COMMANDER_III]: { ability: commander('Commander III', 3) },
  // Boss & Gracie
  [BOSS]: { toggle: { on: bossOnI, off: {} } },
  [BOSS_II]: { toggle: { on: bossOnII, off: bossOff } },
  [BOSS_III]: { toggle: { on: merge(bossOnII, bossFlips), off: bossOff } },
  'bossgracie-double-t4': { hooks: doubleTrouble },
  [GRACIE]: { toggle: { on: gracieOn, off: {} } },
  [GRACIE_II]: { toggle: { on: gracieOn, off: gracieOff } },
  [GRACIE_III]: { toggle: { on: merge(gracieOn, gracieItems), off: gracieOff } },
  // Loki
  [BOSS_CAT]: { hooks: bossCat(false, 'energy') },
  'loki-leader-t2': { hooks: bossCat(true, 'energy') },
  'loki-leader-t3': {
    toggle: { on: bossCat(true, 'energy'), off: bossCat(true, 'appetite') },
  },
  [THUNDER]: { hooks: thunderGod(1) },
  [THUNDER_II]: { hooks: thunderGod(2) },
  [THUNDER_III]: { hooks: thunderGod(3) },
  [GARFIELD]: { hooks: garfield(1) },
  [GARFIELD_II]: { hooks: garfield(2) },
  [GARFIELD_III]: { hooks: garfield(3) },
};
