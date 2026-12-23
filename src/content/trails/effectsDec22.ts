/**
 * What the four holiday hikers' steps do (85-holiday-hikers-skill-trails.md,
 * sections 3 to 6). Their words are in treesDec22.ts, their numbers in
 * BALANCE.trails.grammyClause, .lelf, .redolf and .grinch. An upgrade
 * replaces the step below in the hiker's traits, so each one merges in what
 * the steps under it do, at their own levels.
 */
import { BALANCE } from '../../config/balance';
import type {
  EffectContext,
  GiveKind,
  Hooks,
  PresentRecipe,
  QueryContext,
  ScavengeModifier,
} from '../../engine/effects';
import type {
  ChocolateInside,
  Hiker,
  ItemInstance,
  PresentInside,
  PresentKept,
  TileId,
} from '../../engine/types';
import { CONDITIONS, NEGATIVE_CONDITIONS, POSITIVE_CONDITIONS } from '../conditions';
import { ITEMS } from '../items';
import { ADVENT_CHOCOLATE } from '../items/adventChocolate';
import { insideOf, presentName, PRESENT_ID } from '../items/presents';
import { RESOURCES } from '../resources';
import { toggleOn } from '../../engine/trails';
import { atLv, merge, others, type StepEffect } from './effects';
import { stepLevelOf } from './treeKit';
import { DEC22, noseIIReach, noseReach } from './treesDec22';

const G = BALANCE.trails.grammyClause;
const L = BALANCE.trails.lelf;
const R = BALANCE.trails.redolf;
const N = BALANCE.trails.grinch;
const P = BALANCE.presents;
const S = DEC22;

/** A value at a step's level from a list of anything (`atLv` is for numbers). */
const atLvOf = <T>(ctx: QueryContext, stepId: string, values: readonly T[]): T =>
  values[Math.min(Math.max(1, stepLevelOf(ctx.self, stepId)), values.length) - 1]!;

const learned = (ctx: QueryContext, stepId: string) => stepLevelOf(ctx.self, stepId) > 0;

// ── Grammy Clause: the Red, Yellow and Purple Presents (section 3) ──────────

/**
 * Red Presents: resources of one node. II and III teach the next tiers, each
 * at its own cost and highest Quality; Red Present's Quality counts on every
 * tier; IV turns the deal's outer rows into another type.
 */
const redPresents: Hooks = {
  presentRecipes: (ctx) => {
    const kept: PresentKept = learned(ctx, S.redIV)
      ? { rows: atLvOf(ctx, S.redIV, G.redIV.rows) as 1 | 2 }
      : {};
    const base = {
      color: 'red' as const,
      quality: atLv(ctx, S.red, G.red.quality),
      ...(learned(ctx, S.redIV) ? { kept } : {}),
    };
    const out: PresentRecipe[] = [
      {
        ...base,
        source: 'Red Present',
        tier: 1,
        cost: { kind: 'oneNode', n: atLv(ctx, S.red, G.red.cost) },
        limit: 5,
      },
    ];
    if (learned(ctx, S.redII)) {
      out.push({
        ...base,
        source: 'Red Present II',
        tier: 2,
        cost: { kind: 'oneNode', n: atLv(ctx, S.redII, G.redII.cost) },
        limit: atLv(ctx, S.redII, G.redII.limit),
      });
    }
    if (learned(ctx, S.redIII)) {
      out.push({
        ...base,
        source: 'Red Present III',
        tier: 3,
        cost: { kind: 'oneNode', n: atLv(ctx, S.redIII, G.redIII.cost) },
        limit: atLv(ctx, S.redIII, G.redIII.limit),
      });
    }
    return out;
  },
};

/** Yellow Presents: 3 of the same, then pairs; always Quality 5; what the opener's Morale adds. */
const yellowPresents: Hooks = {
  presentRecipes: (ctx) => {
    const chance = atLv(ctx, S.yellow, G.yellow.higherChance);
    const extras = [
      ...(learned(ctx, S.yellowII) ? [atLv(ctx, S.yellowII, G.yellowII.atMorale)] : []),
      ...(learned(ctx, S.yellowIII) ? [atLv(ctx, S.yellowIII, G.yellowIII.atMorale)] : []),
    ];
    const kept: PresentKept = {
      ...(chance > 0 ? { higher: { chance, morale: atLv(ctx, S.yellow, G.yellow.atMorale) } } : {}),
      ...(extras.length ? { extras } : {}),
      ...(learned(ctx, S.yellowIV)
        ? { grid: atLvOf(ctx, S.yellowIV, G.yellowIV.grid) as 'one' | 'rows' }
        : {}),
    };
    const base = {
      color: 'yellow' as const,
      quality: 0,
      limit: 5,
      fixedQuality: 5 as const,
      ...(Object.keys(kept).length ? { kept } : {}),
    };
    const out: PresentRecipe[] = [
      {
        ...base,
        source: 'Yellow Present',
        tier: 1,
        cost: { kind: 'same', n: G.yellow.same, groups: 1 },
      },
    ];
    if (learned(ctx, S.yellowII)) {
      out.push({
        ...base,
        source: 'Yellow Present II',
        tier: 2,
        cost: { kind: 'same', n: 2, groups: G.yellowII.pairs },
      });
    }
    if (learned(ctx, S.yellowIII)) {
      out.push({
        ...base,
        source: 'Yellow Present III',
        tier: 3,
        cost: { kind: 'same', n: 2, groups: G.yellowIII.pairs },
      });
    }
    return out;
  },
};

/** Purple Presents: all different resources; which flips keep their Quality; the opener's good condition. */
const purplePresents: Hooks = {
  presentRecipes: (ctx) => {
    const steady = [
      ...(atLvOf(ctx, S.purple, G.purple.keep2nd) ? [2] : []),
      ...(atLvOf(ctx, S.purple, G.purple.keep3rd) ? [3] : []),
    ];
    const kept: PresentKept = {
      ...(steady.length ? { steady } : {}),
      ...(learned(ctx, S.purpleIV)
        ? { good: { ...(atLvOf(ctx, S.purpleIV, G.purpleIV.last) as Lasts) } }
        : {}),
    };
    const base = {
      color: 'purple' as const,
      quality: atLv(ctx, S.purple, G.purple.quality),
      ...(Object.keys(kept).length ? { kept } : {}),
    };
    const out: PresentRecipe[] = [
      {
        ...base,
        source: 'Purple Present',
        tier: 1,
        cost: { kind: 'different', n: atLv(ctx, S.purple, G.purple.cost) },
        limit: 5,
      },
    ];
    if (learned(ctx, S.purpleII)) {
      out.push({
        ...base,
        source: 'Purple Present II',
        tier: 2,
        cost: { kind: 'different', n: atLv(ctx, S.purpleII, G.purpleII.cost) },
        limit: atLv(ctx, S.purpleII, G.purpleII.limit),
      });
    }
    if (learned(ctx, S.purpleIII)) {
      out.push({
        ...base,
        source: 'Purple Present III',
        tier: 3,
        cost: { kind: 'different', n: atLv(ctx, S.purpleIII, G.purpleIII.cost) },
        limit: atLv(ctx, S.purpleIII, G.purpleIII.limit),
      });
    }
    return out;
  },
};

interface Lasts {
  n: number;
  unit: 'phases' | 'days';
}

// ── Lelf: Present Peeker (section 4.1) ──────────────────────────────────────

/**
 * Present Peeker at its tier: the Energy an opening costs her, her Morale and
 * her tile's; II's XP; III's flips; IV's card more from a Red or Purple one.
 */
function peeker(tier: 1 | 2 | 3 | 4): Hooks {
  return {
    opensPresent: ({ present }, ctx) => ({
      energy: atLv(ctx, S.peeker, L.peeker.energy),
      ...(tier >= 3 ? { flips: atLv(ctx, S.peekerIII, L.peekerIII.flips) } : {}),
      ...(tier >= 4 && (present.color === 'red' || present.color === 'purple')
        ? { keeps: L.peekerIV.keeps }
        : {}),
    }),
    onPresentOpened: (_e, ctx) => {
      const own = atLv(ctx, S.peeker, L.peeker.morale);
      const tile = atLv(ctx, S.peeker, L.peeker.tile);
      if (own) ctx.changeStat(ctx.self, 'morale', own, 'Present Peeker');
      if (tile) {
        for (const h of others(ctx)) {
          if (h.status === 'active') ctx.changeStat(h, 'morale', tile, 'Present Peeker');
        }
      }
      if (tier >= 2) ctx.gainXp(ctx.self, atLv(ctx, S.peekerII, L.peekerII.xp), 'Present Peeker');
    },
  };
}

// ── Lelf: Little Labourer (section 4.2) ─────────────────────────────────────

/** Everything on this path works only while she carries a Present. */
const carriesPresent = (ctx: QueryContext) =>
  ctx.self.inventory.bag.some((i) => ITEMS[i.itemId]?.type === 'present');

/** Little Labourer II switched off: the resource she picks comes doubled instead. */
const doubling = (ctx: QueryContext) =>
  learned(ctx, S.labourerII) && !toggleOn(ctx.self, S.labourerII);

/** Little Labourer: Choice cards likelier, and Picks of the Wild at Level 3. */
const labourer: Hooks = {
  modifyScavenge: (_q, ctx): ScavengeModifier | undefined => {
    if (!carriesPresent(ctx) || doubling(ctx)) return undefined;
    const w = atLv(ctx, S.labourer, L.labourer.choiceWeight);
    return {
      source: 'Little Labourer',
      label: 'Little Labourer: more Choice cards',
      tone: 'bonus',
      typeWeight: { choice: w, choiceX2: w },
      ...(atLvOf(ctx, S.labourer, L.labourer.pickOfTheWild) ? { choiceWild: true as const } : {}),
    };
  },
};

/** Little Labourer II, off: what she picks from a Choice card or a Pick of the Wild comes ×2, or ×3. */
const labourerOff: Hooks = {
  modifyScavenge: (_q, ctx): ScavengeModifier | undefined =>
    carriesPresent(ctx)
      ? {
          source: 'Little Labourer',
          label: `Little Labourer: what you pick comes ×${L.labourerII.times}`,
          tone: 'bonus',
          pickTimes: {
            times: L.labourerII.times,
            more: atLv(ctx, S.labourerII, L.labourerII.tripleChance),
          },
        }
      : undefined,
};

/** Little Labourer III: opening a Present gives her random resources. */
const labourerGift: Hooks = {
  onPresentOpened: (_e, ctx) => {
    const n = atLv(ctx, S.labourerIII, L.labourerIII.resources);
    const got = Array.from({ length: n }, () => ctx.pick(RESOURCES).id);
    if (got.length) ctx.gain(ctx.self, got, 'Little Labourer');
  },
};

/** Wittle Workshop: the Green Present, made from another. */
const workshop: Hooks = {
  presentRecipes: (ctx) => [
    {
      source: 'Wittle Workshop',
      color: 'green',
      tier: null,
      cost: { kind: 'green', less: atLv(ctx, S.workshop, L.workshop.lessCost) },
      quality: 0,
      limit: 5,
      drop: atLv(ctx, S.workshop, L.workshop.qualityDrop),
    },
  ],
};

// ── Lelf: Advent Calendar (sections 4.4 and 4.5) ────────────────────────────

/** Conditions a chocolate can give: the game's lists, never one that stacks. */
const steadyOnly = (ids: readonly string[]) =>
  ids.filter((id) => !CONDITIONS[id]?.stacking && !CONDITIONS[id]?.paysEnergy);
const BAD = steadyOnly(NEGATIVE_CONDITIONS);
const GOOD = steadyOnly(POSITIVE_CONDITIONS);

/** A new Advent Chocolate, with Lelf's levels now baked into it. */
function newChocolate(
  ctx: EffectContext,
): Pick<ItemInstance, 'quality' | 'chocolate' | 'colorway'> {
  // Every Quality is as likely, whatever anyone's Luck.
  const quality = ctx.int(1, 5) as 1 | 2 | 3 | 4 | 5;
  const appetite =
    quality === 1
      ? atLv(ctx, S.advent, L.advent.q1)
      : quality === 2
        ? atLv(ctx, S.advent, L.advent.q2)
        : quality === 5
          ? atLv(ctx, S.advent, L.advent.q5)
          : (P.chocolate.appetite[quality - 1] ?? 0);
  const condition = quality <= 2 ? ctx.pick(BAD) : quality >= 4 ? ctx.pick(GOOD) : undefined;
  const two = learned(ctx, S.adventII);
  const last: Lasts = two
    ? (atLvOf(ctx, S.adventII, L.adventII.last) as Lasts)
    : { n: P.chocolate.phases, unit: 'phases' };
  const chocolate: ChocolateInside = {
    appetite,
    ...(condition ? { condition } : {}),
    n: last.n,
    unit: last.unit,
    bites: P.chocolate.bites + (two ? L.adventII.bites : 0),
  };
  return { quality, chocolate, colorway: ctx.int(1, P.chocolate.wrappers) };
}

/** Advent Calendar: a chocolate for Lelf each morning, and for the others at IV. */
function advent(tier: 1 | 2 | 3 | 4): Hooks {
  return {
    onStartOfDay: (ctx) => {
      const who: Hiker[] = [ctx.self];
      if (tier >= 4) {
        const party = atLvOf(ctx, S.adventIV, L.adventIV.who) === 'party';
        const rest = party
          ? ctx.state.hikers.filter((h) => h.id !== ctx.self.id && h.status !== 'abandoned')
          : others(ctx);
        who.push(...rest);
      }
      for (const h of who) {
        const { quality, chocolate, colorway } = newChocolate(ctx);
        ctx.hand(
          h,
          ADVENT_CHOCOLATE,
          { quality, chocolate, colorway, bitesLeft: chocolate!.bites },
          'Advent Calendar',
        );
      }
    },
    ...(tier >= 3
      ? {
          // Asked as it's eaten, with Lelf's level then (Claude's call).
          sparesBadChocolate: (eater, ctx) => {
            const reach = atLvOf(ctx, S.adventIII, L.adventIII.who);
            return (
              eater.id === ctx.self.id ||
              reach === 'party' ||
              (reach === 'tile' && eater.tileId === ctx.self.tileId)
            );
          },
        }
      : {}),
  };
}

// ── Redolph: Sleigh Puller (section 5.1) ────────────────────────────────────

/** Counts of the moves again he's earned this phase, and used. */
const EARNED = 'sleighEarned';
const AGAIN = 'sleighAgain';
/** Sleigh Puller IV's uses, this biome or day. */
export const SLEIGH_RIDE = 'sleighRide';

const againLeft = (ctx: QueryContext) =>
  ctx.used(ctx.self, EARNED, 'phase') - ctx.used(ctx.self, AGAIN, 'phase');

const sleighI: Hooks = {
  modifyCost: (q, ctx) =>
    q.key === 'moveAll.appetite' &&
    q.actorId === ctx.self.id &&
    (q.group?.length ?? 1) - 1 >= R.sleigh.with
      ? { source: 'Sleigh Puller', flat: -atLv(ctx, S.sleigh, R.sleigh.less) }
      : undefined,
};
/** II: move all beside him with no line between, at a plain line's cost. */
const sleighII: Hooks = { crossesOffTrail: (via) => (via === 'moveAll' ? 0 : undefined) };
/** III: MOVE AGAIN, alone, after he moves all. */
const sleighIII: Hooks = {
  onMove: (e, ctx) => {
    if (e.via === 'moveAll' && e.role === 'actor') ctx.tally(ctx.self, EARNED, 1, 'phase');
  },
  freeMove: (_q, ctx) => {
    const uses = ctx.used(ctx.self, EARNED, 'phase');
    if (!uses) return undefined;
    return {
      label: 'MOVE AGAIN',
      key: AGAIN,
      per: 'phase',
      uses,
      ...(atLvOf(ctx, S.sleighIII, R.sleighIII.free) ? { discount: 'all' as const } : {}),
    };
  },
  moveReach: (ctx) =>
    ctx.self.acted && againLeft(ctx) > 0 ? atLv(ctx, S.sleighIII, R.sleighIII.reach) : 1,
};
/** IV: SLEIGH RIDE, a Move All of 2 lines, once per biome (then per day). */
const sleighIV: Hooks = {
  movesAllFar: (ctx) => ({
    key: SLEIGH_RIDE,
    per: atLvOf(ctx, S.sleighIV, R.sleighIV.per) as 'biome' | 'day',
    reach: R.sleighIV.reach,
  }),
};

// ── Redolph: Red Nose (section 5.2) ─────────────────────────────────────────

/**
 * The tiles Red Nose smells, 0 to 3 steps out: the ones joined to his in the
 * row ahead, that row, the tiles beside him, and the row beyond. Only ones
 * still to be reached; a Mystery space keeps its secret (Claude's call).
 */
function smelled(ctx: QueryContext, reach: number): TileId[] {
  const { tiles } = ctx.state.section;
  const here = tiles[ctx.self.tileId];
  if (!here) return [];
  const beside = new Set(reach >= 2 ? ctx.beside(here.id) : []);
  return Object.values(tiles)
    .filter((t) => {
      if (t.visited || t.kind !== 'normal' || t.special === 'mystery') return false;
      if (t.row === here.row + 1) return reach >= 1 || !!ctx.lineBetween(here.id, t.id);
      return beside.has(t.id) || (reach >= 3 && t.row === here.row + 2);
    })
    .map((t) => t.id);
}

const faceUp = (ctx: QueryContext, id: TileId) => {
  const card = ctx.state.section.tiles[id]?.revealedCard;
  return !!card && !card.hidden;
};

function redNose(tier: 1 | 2 | 3 | 4): Hooks {
  return {
    onPhaseStart: (_e, ctx) => {
      const { tiles } = ctx.state.section;
      // Red Nose II first: the red !s from before may show their challenge.
      if (tier >= 2) {
        const reach = noseIIReach(tier >= 3 ? Math.max(1, stepLevelOf(ctx.self, S.redNoseIII)) : 0);
        const chance = atLv(ctx, S.redNoseII, R.noseIIChance);
        for (const id of smelled(ctx, reach)) {
          if (!tiles[id]?.challengeSensed || faceUp(ctx, id) || !ctx.roll(chance)) continue;
          ctx.revealAhead(id, 'Red Nose');
        }
      }
      const chance = atLv(ctx, S.redNose, R.noseChance);
      let found = 0;
      for (const id of smelled(ctx, noseReach(Math.max(1, stepLevelOf(ctx.self, S.redNose))))) {
        const t = tiles[id];
        // Nothing left to smell: its mark and every node show.
        const marked = t?.challengeSensed || t?.scan?.has === false || faceUp(ctx, id);
        if (!t || (marked && t.nodes.every((n) => n.revealed))) continue;
        if (!ctx.roll(chance)) continue;
        const known = !!t.challengeSensed;
        if (!ctx.senseTile(id) || known) continue;
        found++;
        if (tier >= 4) ctx.revealAhead(id, 'Red Nose');
      }
      if (found) {
        ctx.note(
          ctx.self,
          'Red Nose',
          found === 1
            ? `${ctx.self.name}’s nose glows: a challenge ahead.`
            : `${ctx.self.name}’s nose glows: ${found} challenges ahead.`,
        );
      }
    },
  };
}

// ── Redolph: Express Delivery and Stuffed Stocking (section 5.3) ────────────

const KINDS: readonly GiveKind[] = ['present', 'item', 'resource'];
const covers = (level: number, what: GiveKind) => KINDS.indexOf(what) < level;

/** Express Delivery: to him (I), from him (II), and how far (III). */
function express(tier: 1 | 2 | 3): Hooks {
  return {
    giveTag: 'EXPRESS',
    giveReach: ({ what, role }, ctx) => {
      const step = role === 'receiver' ? S.express : S.expressII;
      if (role === 'sender' && tier < 2) return 0;
      if (!covers(Math.max(1, stepLevelOf(ctx.self, step)), what)) return 0;
      return tier >= 3 ? atLv(ctx, S.expressIII, R.expressReach) : R.express;
    },
  };
}

const stocking: Hooks = {
  modifyCapacity: (q, ctx) => {
    const n =
      q.key === 'bag.slots'
        ? atLv(ctx, S.stocking, R.stocking.items)
        : q.key === 'resources'
          ? atLv(ctx, S.stocking, R.stocking.resources)
          : 0;
    return n ? { source: 'Stuffed Stocking', flat: n } : undefined;
  },
};

// ── The Grinch: Feaster (section 6.3) ───────────────────────────────────────

const presentsOf = (h: Hiker) => h.inventory.bag.filter((i) => ITEMS[i.itemId]?.type === 'present');

const feaster: StepEffect = {
  ability: {
    id: 'feaster',
    label: 'Eat a Present',
    limit: { per: 'phase', uses: Infinity },
    choicesFor: (ctx) =>
      presentsOf(ctx.self).map((i) => ({ id: i.uid, label: presentName(insideOf(i)) })),
    unavailable: (ctx) =>
      presentsOf(ctx.self).length ? undefined : `${ctx.self.name} has no Present to eat.`,
    validate: (ctx, choice) =>
      presentsOf(ctx.self).some((i) => i.uid === choice) ? undefined : 'Pick a Present to eat.',
    apply: (ctx, choice) => {
      if (!choice) return;
      ctx.eatPresent(ctx.self, choice, 'Feaster');
      ctx.changeStat(ctx.self, 'appetite', N.feaster.appetite, 'Feaster');
      const energy = atLv(ctx, S.feaster, N.feaster.energy);
      if (energy) ctx.changeStat(ctx.self, 'energy', energy, 'Feaster');
    },
  },
};

/** Whether Feaster II counts for this food, at III's highest Quality. */
const feasts = (ctx: QueryContext, item: ItemInstance | undefined): boolean => {
  if (!item) return false;
  const upTo = learned(ctx, S.feasterIII)
    ? atLv(ctx, S.feasterIII, N.feasterIII.upTo)
    : N.feasterII.upTo;
  return (ITEMS[item.itemId]?.fixedQuality ?? item.quality ?? 3) <= upTo;
};

/** Feaster II to IV: more from plain food; IV's better Quality after each bite, and kept bites. */
function feasterFood(tier: 2 | 3 | 4): Hooks {
  return {
    eatBonus: (ctx, item) => (feasts(ctx, item) ? atLv(ctx, S.feasterII, N.feasterII.appetite) : 0),
    onEat: (e, ctx) => {
      if (!feasts(ctx, e.item)) return;
      const energy = atLv(ctx, S.feasterII, N.feasterII.energy);
      if (energy) ctx.changeStat(ctx.self, 'energy', energy, 'Feaster');
      if (tier >= 4) ctx.raiseQuality(e.item, N.feasterIV.quality);
    },
    ...(tier >= 4
      ? {
          keepsBite: ({ item }, ctx) =>
            feasts(ctx, item) && ctx.roll(atLv(ctx, S.feasterIV, N.feasterIV.keepBite)),
        }
      : {}),
  };
}

// ── The Grinch: Slop Lover, II and the Black Present (section 6.4) ──────────

const slop: Hooks = {
  opensPresent: ({ present }, ctx) =>
    present.quality === 1
      ? { quality: atLv(ctx, S.slop, N.slop.quality) as PresentInside['quality'] }
      : undefined,
};
const slopII: Hooks = {
  onPresentOpened: ({ present }, ctx) => {
    if (present.quality !== 1) return;
    ctx.changeStat(ctx.self, 'morale', atLv(ctx, S.slopII, N.slopII.morale), 'Slop Lover');
  },
};

/** Why the Grinch can't open a Black Present (her fixed trait and her step both say so). */
export const blackBlocked = (name: string) => `${name} can’t open a Black Present.`;

const black: Hooks = {
  opensPresent: ({ present }, ctx) =>
    present.color === 'black' ? { blocked: blackBlocked(ctx.self.name) } : undefined,
  onPresentOpened: ({ present }, ctx) => {
    if (present.quality <= 1) return;
    ctx.hand(
      ctx.self,
      PRESENT_ID,
      {
        present: {
          color: 'black',
          tier: present.tier,
          quality: atLv(ctx, S.black, N.black.quality) as PresentInside['quality'],
        },
      },
      'Black Present',
    );
  },
};

// ── The Grinch: Grouch, Rotten, Pheromones (section 6.5) ────────────────────

/**
 * Grouch: no night event reaches her at her Morale lines. Every one is bad
 * (none gives anything), so it's all of them.
 */
function grouch(tier: 1 | 2): Hooks {
  return {
    guardsNight: (target, ctx) => {
      if (target.id !== ctx.self.id) return undefined;
      const m = ctx.self.stats.morale;
      const safe =
        m >= atLv(ctx, S.grouch, N.grouch.atLeast) ||
        (tier >= 2 && m <= atLv(ctx, S.grouchII, N.grouchII.atMost));
      return safe ? ['everything'] : undefined;
    },
  };
}

/** Rotten: Morale's Luck turned around, a straight line from 0 Morale to 10. */
const rotten: Hooks = {
  bendsMoraleLuck: (morale, ctx) => {
    const zero = atLv(ctx, S.rotten, N.rotten.atZero);
    const ten = atLv(ctx, S.rotten, N.rotten.atTen);
    const luck = Math.round((zero + ((ten - zero) * morale) / 10) * 10) / 10;
    // Level 4: high Morale never costs her Luck.
    return atLvOf(ctx, S.rotten, N.rotten.floorFromFive) ? Math.max(0, luck) : luck;
  },
};

const pheromones: Hooks = {
  sweetensStink: (ctx) => ({
    morale: atLv(ctx, S.pheromones, N.pheromones.morale),
    energy: atLv(ctx, S.pheromones, N.pheromones.energy),
  }),
};

export const STEP_EFFECTS_DEC22: Readonly<Record<string, StepEffect>> = {
  [S.red]: { hooks: redPresents },
  [S.redII]: { hooks: redPresents },
  [S.redIII]: { hooks: redPresents },
  [S.redIV]: { hooks: redPresents },
  [S.yellow]: { hooks: yellowPresents },
  [S.yellowII]: { hooks: yellowPresents },
  [S.yellowIII]: { hooks: yellowPresents },
  [S.yellowIV]: { hooks: yellowPresents },
  [S.purple]: { hooks: purplePresents },
  [S.purpleII]: { hooks: purplePresents },
  [S.purpleIII]: { hooks: purplePresents },
  [S.purpleIV]: { hooks: purplePresents },
  [S.peeker]: { hooks: peeker(1) },
  [S.peekerII]: { hooks: peeker(2) },
  [S.peekerIII]: { hooks: peeker(3) },
  [S.peekerIV]: { hooks: peeker(4) },
  [S.labourer]: { hooks: labourer },
  [S.labourerII]: { toggle: { on: {}, off: labourerOff } },
  [S.workshop]: { hooks: workshop },
  [S.labourerIII]: { hooks: merge(labourer, labourerGift) },
  [S.advent]: { hooks: advent(1) },
  [S.adventII]: { hooks: advent(2) },
  [S.adventIII]: { hooks: advent(3) },
  [S.adventIV]: { hooks: advent(4) },
  [S.sleigh]: { hooks: sleighI },
  [S.sleighII]: { hooks: merge(sleighI, sleighII) },
  [S.sleighIII]: { hooks: merge(sleighI, sleighII, sleighIII) },
  [S.sleighIV]: { hooks: merge(sleighI, sleighII, sleighIII, sleighIV) },
  [S.redNose]: { hooks: redNose(1) },
  [S.redNoseII]: { hooks: redNose(2) },
  [S.redNoseIII]: { hooks: redNose(3) },
  [S.redNoseIV]: { hooks: redNose(4) },
  [S.express]: { hooks: express(1) },
  [S.stocking]: { hooks: stocking },
  [S.expressII]: { hooks: express(2) },
  [S.expressIII]: { hooks: express(3) },
  [S.feaster]: feaster,
  [S.feasterII]: { hooks: feasterFood(2) },
  [S.feasterIII]: { hooks: feasterFood(3) },
  [S.feasterIV]: { hooks: feasterFood(4) },
  [S.slop]: { hooks: slop },
  [S.slopII]: { hooks: slopII },
  [S.black]: { hooks: black },
  // Unshriveled Heart only ends her fixed trait (`ends` in treesDec22.ts).
  [S.heart]: {},
  [S.grouch]: { hooks: grouch(1) },
  [S.rotten]: { hooks: rotten },
  [S.grouchII]: { hooks: grouch(2) },
  [S.pheromones]: { toggle: { on: pheromones, off: {} } },
};
