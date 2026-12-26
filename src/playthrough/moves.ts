/**
 * What the bot could try next (91-final-clean-up.md, section 7): every move
 * it can think of for the hikers it plays, or an answer to the window that's
 * open. Most aren't allowed at any moment: `validateAction` says which are,
 * and the bot takes the first allowed one in a weighted random order.
 */
import { CARDS, CONDITIONS, ITEMS, RESOURCES } from '../content';
import {
  CRAFT_TYPES,
  abilitiesFor,
  abilityOptions,
  adjacentTileIds,
  autoPay,
  challengeSections,
  choiceOfUse,
  clothesOf,
  copyChoices,
  craftRecipe,
  craftTier,
  farMoveTargets,
  heldTraits,
  mapTargets,
  negativeConditions,
  nodeChoices,
  offTrailTargets,
  onLoop,
  pickOptions,
  replaceableSlots,
  resourceChoices,
  rideTargets,
  rollersFor,
  rollsOf,
  stepRecipesFor,
  thresholdStates,
  tradeable,
  treesOf,
  trinketOf,
  unrevealedTiles,
  WEATHER_CHOICES,
} from '../engine';
import { TRAITS } from '../content/traits';
import type { ButtonDef } from '../engine/challenges/types';
import { isOnline, ownerOf } from '../engine/coop';
import { tollShort } from '../engine/daily';
import { int, pick, roll, shuffle } from '../engine/rng';
import {
  NODE_TYPES,
  PRESENT_COLORS,
  PRESENT_TYPES,
  type Action,
  type GameState,
  type Hiker,
  type ItemInstance,
  type ResourceId,
  type RngState,
  type TileId,
  type TradeSide,
} from '../engine/types';

/** A move to try, and how much the bot wants it. */
export interface Try {
  a: Action;
  w: number;
}

const STATS = ['energy', 'appetite', 'morale'] as const;
const EQUIP = ['body', 'feet', 'gear'] as const;
const ids = (r: Partial<Record<ResourceId, number>>): ResourceId[] =>
  (Object.keys(r) as ResourceId[]).filter((id) => (r[id] ?? 0) > 0);

/** How far each tile is from the end of the section, along the trail lines. */
export function toCheckpoint(state: GameState): Map<TileId, number> {
  const { section } = state;
  const far = new Map<TileId, number>([[section.checkpointId, 0]]);
  for (const queue = [section.checkpointId]; queue.length;) {
    const at = queue.shift()!;
    for (const id of adjacentTileIds(section, at)) {
      if (far.has(id)) continue;
      far.set(id, far.get(at)! + 1);
      queue.push(id);
    }
  }
  return far;
}

/** Pass and play: hand the device to whoever has to answer. */
function passes(state: GameState, add: (a: Action, w?: number) => void): void {
  for (const player of [0, 1] as const) {
    if (state.coop && player !== state.coop.holder) add({ type: 'passDevice', player }, 0.01);
  }
}

// ── Windows ────────────────────────────────────────────────────────────────

/** The answers to the window that's open, or null when nothing waits for one. */
export function answers(state: GameState, dice: RngState): Try[] | null {
  const out: Try[] = [];
  const add = (a: Action, w = 1) => out.push({ a, w });
  if (state.summitChoice) {
    add({ type: 'keepGoing' }, 3);
    add({ type: 'endHike' });
    return out;
  }
  const trait = state.traitPick;
  if (trait) {
    const h = state.hikers.find((x) => x.id === trait.hikerId);
    trait.options.forEach((o, option) => {
      add({ type: 'pickTrait', option }, 3);
      const def = o.kind === 'slot' ? undefined : TRAITS[o.traitId];
      if (h && def) {
        for (const replaceSlot of replaceableSlots(h, def)) {
          add({ type: 'pickTrait', option, replaceSlot }, 3);
        }
      }
    });
    add({ type: 'pickTrait', option: 0, keep: true });
    return out;
  }
  const crates = state.crates;
  if (crates) {
    for (const hikerId of crates.pickers) {
      crates.crates.forEach((_, index) => add({ type: 'pickCrate', hikerId, index }));
    }
    add({ type: 'claimCrates' });
    return out;
  }
  const geo = state.geoCache;
  if (geo) {
    geo.capsules.forEach((_, index) => {
      for (const hikerId of geo.openers) add({ type: 'pickCapsule', hikerId, index });
      for (const h of state.hikers) add({ type: 'giveCapsule', index, to: h.id });
      add({ type: 'giveCapsule', index, to: 'lost' }, 0.01);
    });
    add({ type: 'closeGeoCache' }, 0.5);
    passes(state, add);
    return out;
  }
  const scavenge = state.scavenge;
  if (scavenge) {
    const down = scavenge.cards.flatMap((c, i) => (c.flipped || c.tired ? [] : [i]));
    for (const i of down) add({ type: 'scavengeFlip', cards: [i] });
    if (down.length > 1) add({ type: 'scavengeFlip', cards: down }, 3);
    scavenge.cards.forEach((c, card) => {
      if (!c.flipped) return;
      const from = c.pick ? pickOptions(c.pick.from) : [];
      add(
        {
          type: 'scavengeTake',
          card,
          ...(c.pick
            ? { picks: Array.from({ length: c.pick.count }, () => pick(dice, from)) }
            : {}),
          ...(c.items?.length ? { item: pick(dice, c.items) } : {}),
          ...(scavenge.bonusOffers?.length && roll(dice, 0.7)
            ? { bonus: int(dice, 0, scavenge.bonusOffers.length - 1) }
            : {}),
        },
        2,
      );
      add({ type: 'scavengeReroll', card }, 0.3);
    });
    add({ type: 'scavengeCancel' }, 0.5);
    return out;
  }
  const crafting = state.crafting;
  if (crafting) {
    crafting.options.forEach((_, index) => {
      add({ type: 'craftFlip', index }, 2);
      add({ type: 'craftTake', index, node: pick(dice, NODE_TYPES) });
    });
    return out;
  }
  if (state.challenge) return challengeAnswers(state, dice);
  return null;
}

function challengeAnswers(state: GameState, dice: RngState): Try[] {
  const open = state.challenge!;
  const out: Try[] = [];
  const add = (a: Action, w = 1) => out.push({ a, w });
  if (open.gifts) {
    open.gifts.forEach((_, i) => add({ type: 'takeMonsterGift', pick: i }));
    return out;
  }
  if (open.alternative) {
    add({ type: 'chooseChallenge', cardId: open.cardId });
    add({ type: 'chooseChallenge', cardId: open.alternative.cardId });
    return out;
  }
  const card = CARDS[open.cardId];
  const here = open.hikerIds;
  add({ type: 'acceptTrial' });
  // A minigame passes or fails each hiker at random, as auto-pass answers for everyone.
  const passed = here.filter(() => roll(dice, 0.55));
  const failed = here.filter((id) => !passed.includes(id));
  add({
    type: 'resolveMinigameChallenge',
    outcome: {
      passed,
      ...(failed.length && roll(dice, 0.2) ? { fell: [pick(dice, failed)] } : {}),
      ...(passed.length && roll(dice, 0.1)
        ? { found: { [pick(dice, passed)]: [pick(dice, RESOURCES).id] } }
        : {}),
      ...(roll(dice, 0.2)
        ? {
            pays: {
              [pick(dice, here)]: pick(dice, [
                { energy: 2 },
                { appetite: 1 },
                { morale: 2 },
                { resources: 2 },
                { flies: 2 },
              ]),
            },
          }
        : {}),
      ...(roll(dice, 0.05) ? { skipped: true } : {}),
      ...(roll(dice, 0.2) ? { clean: true } : {}),
    },
    spent: [],
  });
  add({
    type: 'resolveMinigameOpportunity',
    wins: Object.fromEntries(
      here.flatMap((id) =>
        roll(dice, 0.3)
          ? []
          : [
              [
                id,
                pick(dice, [
                  { resources: [pick(dice, RESOURCES).id, pick(dice, RESOURCES).id] },
                  { energy: 3 },
                  { morale: 3, xp: 2 },
                  { caps: 3 },
                  { items: ['ofTier' as const], itemQuality: 3 },
                  { items: ['any' as const] },
                  { items: ['tierUp' as const], itemTier: 3 },
                  { conditions: [{ id: 'inspired', length: 2, unit: 'phases' as const }] },
                ]),
              ],
            ],
      ),
    ),
    order: shuffle(dice, here),
  });
  if (card && card.kind !== 'trial') {
    for (const b of card.buttons ?? []) out.push(...presses(state, b));
    // A cost card: paid or not, with nothing handed in (the ones that need gifts refuse it).
    const sections = challengeSections(state, open).map((s) => ({
      ...s,
      pay: card.scope !== 'one' && roll(dice, 0.5),
      gifts: [],
    }));
    add({ type: 'resolveChallenge', sections });
    add({
      type: 'resolveChallenge',
      sections: sections.map((s) => ({ ...s, pay: false })),
    });
  }
  add({ type: 'closeOpportunity' }, 0.6);
  return out;
}

/** A card's button, for each hiker who could press it. */
function presses(state: GameState, b: ButtonDef): Try[] {
  const who = b.per === 'hiker' ? state.challenge!.hikerIds : [undefined];
  const choices =
    b.kind === 'slots'
      ? b.pay.map((_, i) => String(i))
      : b.kind === 'revealConnected'
        ? unrevealedTiles(state).map((t) => t.id)
        : [undefined];
  return who.flatMap((hikerId) =>
    choices.map((choice) => ({
      a: {
        type: 'pressButton' as const,
        button: b.id,
        ...(hikerId ? { hikerId } : {}),
        ...(choice === undefined ? {} : { choice }),
      },
      w: 1,
    })),
  );
}

// ── The hikers ─────────────────────────────────────────────────────────────

/** What a pick for this item could be. */
function picksFor(state: GameState, user: Hiker, item: ItemInstance, target: Hiker): string[] {
  const use = ITEMS[item.itemId]?.use;
  if (!use) return [];
  switch (choiceOfUse(use)) {
    case 'tile':
      return use.map ? mapTargets(state, user, use.map) : [];
    case 'slotType':
      return [...(use.addSlot ?? [])];
    case 'traitSlot':
      return target.slots.map((_, i) => String(i));
    case 'copy':
      return copyChoices(state, target);
    case 'stat':
      return [...STATS];
    case 'weather':
      return [...WEATHER_CHOICES];
    case 'node':
      return nodeChoices(state, user);
    case 'resource':
      return resourceChoices(state, user);
    case 'clothes':
      return clothesOf(target).map((i) => i.uid);
    default:
      return [];
  }
}

/** Everything this hiker could try: their action, their moves and what's free. */
export function hikerTries(
  state: GameState,
  h: Hiker,
  dice: RngState,
  far: ReadonlyMap<TileId, number>,
  hurry: number,
): Try[] {
  const out: Try[] = [];
  const add = (a: Action, w: number) => out.push({ a, w });
  const id = h.id;
  const hikerId = id;
  const here = state.hikers.filter((x) => x.id !== id && x.tileId === h.tileId);
  const tile = state.section.tiles[h.tileId];
  const some = <T>(list: readonly T[]): T | undefined =>
    list.length ? pick(dice, list) : undefined;

  if (state.tacticalPicks?.includes(id)) {
    add({ type: 'tactical', hikerId }, 1);
    for (const t of unrevealedTiles(state).slice(0, 4)) {
      add({ type: 'tactical', hikerId, tileId: t.id }, 3);
    }
  }

  // Moving: mostly on, sometimes sideways or back.
  const at = far.get(h.tileId) ?? 99;
  for (const to of new Set([
    ...adjacentTileIds(state.section, h.tileId),
    ...farMoveTargets(state, h),
    ...offTrailTargets(state, h, 'move'),
  ])) {
    const ahead = at - (far.get(to) ?? 99);
    const w = ahead > 0 ? 4 * hurry : ahead === 0 ? 0.5 : 0.15 / hurry;
    add({ type: 'move', hikerId, toTileId: to }, w);
    const bring = here.filter((x) => x.status === 'active').map((x) => x.id);
    if (bring.length) {
      add({ type: 'moveAll', hikerId, toTileId: to, bring }, w * 1.5);
      const few = bring.filter(() => roll(dice, 0.5));
      add({ type: 'moveAll', hikerId, toTileId: to, bring: few }, w * 0.5);
    }
  }
  for (const to of rideTargets(state.section, h.tileId)) {
    add({ type: 'moveAll', hikerId, toTileId: to, bring: here.map((x) => x.id), ride: true }, 1);
  }

  add({ type: 'scavenge', hikerId }, 5 / hurry);
  add({ type: 'tend', hikerId }, 0.6 / hurry);
  add({ type: 'soak', hikerId }, 1);
  const night = state.phase === 'night';
  add({ type: 'sleep', hikerId }, night ? 8 : h.stats.energy < 4 ? 4 : 0.2);
  add({ type: 'sitByFire', hikerId }, 0.8);
  add({ type: 'keepWatch', hikerId }, night ? 0.8 : 0.1);

  for (const ab of abilitiesFor(state, h)) {
    const abilityId = ab.ability.id;
    const choices = ab.choices ?? [];
    if (!choices.length) add({ type: 'useAbility', hikerId, abilityId }, 0.6);
    for (const c of shuffle(dice, choices).slice(0, 3)) {
      const options = abilityOptions(state, h, abilityId, c.id);
      const o = some(options);
      add({ type: 'useAbility', hikerId, abilityId, choice: o ? `${c.id}|${o.id}` : c.id }, 0.6);
    }
  }
  for (const traitId of heldTraits(h)) add({ type: 'toggleTrait', hikerId, traitId }, 0.05);

  // Skill points.
  const steps = treesOf(h)?.trees.flatMap((t) => t.steps) ?? [];
  for (const s of shuffle(dice, steps).slice(0, 5)) {
    add({ type: 'learnStep', hikerId, stepId: s.id }, 1.5);
  }

  // The pack.
  const hungry = h.stats.appetite < 6;
  for (const item of h.inventory.bag) {
    const def = ITEMS[item.itemId];
    const itemUid = item.uid;
    if (def?.bites) add({ type: 'eat', hikerId, itemUid }, hungry ? 6 : 0.4);
    if (def?.type === 'shelter') add({ type: 'setUpShelter', hikerId, itemUid }, night ? 5 : 0.5);
    if (def?.type === 'clothes') add({ type: 'putOn', hikerId, itemUid }, 1);
    if (def?.type === 'present') add({ type: 'openPresent', hikerId, itemUid }, 1);
    if (def && 'use' in def && def.use) {
      const target = some([h, ...here])!;
      const choice = some(picksFor(state, h, item, target));
      const conditionId = some(negativeConditions(target).filter((c) => CONDITIONS[c.id]))?.id;
      add(
        {
          type: 'useItem',
          hikerId,
          itemUid,
          targetId: target.id,
          ...(choice === undefined ? {} : { choice }),
        },
        0.7,
      );
      if (conditionId) {
        add({ type: 'useItem', hikerId, itemUid, targetId: target.id, conditionId }, 0.7);
      }
    }
    const to = some(here);
    if (to) add({ type: 'give', fromId: hikerId, toId: to.id, itemUid }, 0.15);
    add({ type: 'dropItem', hikerId, itemUid }, 0.02);
  }
  for (const other of here) {
    // A camp meal from someone else's pack.
    const meal = other.inventory.bag.find((i) => ITEMS[i.itemId]?.bites);
    if (meal) {
      add({ type: 'eat', hikerId, itemUid: meal.uid, fromHikerId: other.id }, hungry ? 4 : 0.1);
    }
    add({ type: 'pickUp', carrierId: hikerId, hikerId: other.id }, 2);
  }
  add({ type: 'putDown', carrierId: hikerId }, 0.05);
  for (const slot of EQUIP) add({ type: 'takeOff', hikerId, slot }, 0.03);
  add({ type: 'packUpShelter', hikerId }, 0.2);
  const res = some(ids(h.inventory.resources));
  if (res) {
    const count = int(dice, 1, h.inventory.resources[res] ?? 1);
    const to = some(here);
    if (to) add({ type: 'give', fromId: hikerId, toId: to.id, resource: res, count }, 0.3);
    add({ type: 'returnToNature', hikerId, resource: res, count }, 0.1);
  }
  // A trade with another player's hiker: something for something, or nothing back.
  const theirs = some(here.filter((x) => ownerOf(state, x.id) !== ownerOf(state, id)));
  if (state.coop && theirs) {
    const side = (x: Hiker): TradeSide => {
      const r = some(ids(x.inventory.resources));
      return {
        items: x.inventory.bag.filter(() => roll(dice, 0.3)).map((i) => i.uid),
        resources: r && roll(dice, 0.6) ? { [r]: int(dice, 1, x.inventory.resources[r] ?? 1) } : {},
      };
    };
    add({ type: 'swap', hikerId, withId: theirs.id, gives: side(h), gets: side(theirs) }, 0.6);
  }
  out.push(...makes(state, h, dice, 1.5));
  if (h.injuries > 0) add({ type: 'submitToInjury', hikerId }, 0.01);
  // Leaving someone behind: a last resort for a hiker who can't go on.
  const down = thresholdStates(h);
  const spent =
    h.status === 'passedOut' ||
    down.some((d) => d === 'exhausted' || d === 'famished' || d === 'veryLowStuffing');
  if (spent) add({ type: 'abandon', hikerId }, hurry > 5 ? hurry : 0.002);

  // What's on the tile.
  if (tile?.special === 'geoCache') add({ type: 'openGeoCache', tileId: tile.id }, 3);
  if (tile?.kind === 'trailhead') {
    add({ type: 'infoboardPin' }, 0.1);
    const up = some(state.section.infoboard?.faceUp ?? []);
    if (up) add({ type: 'infoboardFind', cardId: up }, 0.2);
  }
  const shop = tile?.shop;
  if (shop?.kind === 'merchant') {
    for (const o of shop.offers) {
      add({ type: 'merchantBuy', hikerId, offerId: o.id }, 0.5);
      add({ type: 'rerollPopupCard', tileId: h.tileId, offerId: o.id }, 0.05);
    }
    add({ type: 'restockPopup', tileId: h.tileId }, 0.1);
    out.push(...sales(h, dice, 0.4));
  }
  if (shop?.kind === 'trader') {
    shop.trades.forEach((_, tradeIndex) => {
      const item = some(tradeable(state, h, tradeIndex));
      if (item) add({ type: 'trade', hikerId, itemUid: item.uid, tradeIndex }, 1.5);
    });
  }
  if (tile?.wonder) {
    add({ type: 'accomplishWonder', tileId: tile.id, picks: {} }, 1);
  }
  return out;
}

/** Crafting and wrapping: every type, at a tier they can, paid the way AUTO pays. */
function makes(state: GameState, h: Hiker, dice: RngState, w: number): Try[] {
  const out: Try[] = [];
  const hikerId = h.id;
  const itemType = pick(dice, CRAFT_TYPES);
  const tier = int(dice, 1, Math.max(1, craftTier(state, h, itemType)));
  const plain = craftRecipe(state, h, itemType, undefined, tier);
  const pay = (recipe: typeof plain) => {
    const slots = recipe ? autoPay(state, h, recipe) : [];
    return slots.length && slots.every((s) => s) ? slots.map((s) => s!) : undefined;
  };
  const slots = pay(plain);
  if (slots) out.push({ a: { type: 'craft', hikerId, itemType, tier, slots }, w });
  const known = h.blueprints ?? [];
  if (known.length) {
    const blueprint = pick(dice, known);
    const type = ITEMS[blueprint]?.type;
    if (type && type !== 'present') {
      const own = pay(craftRecipe(state, h, type, blueprint));
      const node = pick(dice, NODE_TYPES);
      if (own) {
        out.push({
          a: { type: 'craft', hikerId, itemType: type, blueprint, slots: own, node },
          w: w * 2,
        });
      }
    }
    const to = state.hikers.find((x) => x.id !== h.id && x.tileId === h.tileId);
    if (to) out.push({ a: { type: 'teach', hikerId, toId: to.id, itemId: blueprint }, w: 0.2 });
  }
  for (const r of stepRecipesFor(state, h)) {
    const own = pay(craftRecipe(state, h, r.type, undefined, undefined, r.id));
    if (own) {
      out.push({
        a: { type: 'craft', hikerId, itemType: r.type, stepRecipe: r.id, slots: own },
        w,
      });
    }
  }
  const present = h.inventory.bag.find((i) => ITEMS[i.itemId]?.type === 'present');
  out.push({
    a: {
      type: 'wrapPresent',
      hikerId,
      color: pick(dice, PRESENT_COLORS),
      tier: pick(dice, [1, 2, 3] as const),
      ...(roll(dice, 0.5) ? { itemType: pick(dice, PRESENT_TYPES) } : {}),
      ...(present ? { presentUid: present.uid } : {}),
    },
    w: 0.5,
  });
  return out;
}

function sales(h: Hiker, dice: RngState, w: number): Try[] {
  const out: Try[] = [];
  const item = h.inventory.bag.length ? pick(dice, h.inventory.bag) : undefined;
  if (item) out.push({ a: { type: 'sell', hikerId: h.id, itemUid: item.uid }, w: w * 0.5 });
  const have = ids(h.inventory.resources);
  if (have.length) {
    const resource = pick(dice, have);
    out.push({
      a: {
        type: 'sell',
        hikerId: h.id,
        resource,
        count: int(dice, 1, h.inventory.resources[resource] ?? 1),
      },
      w,
    });
  }
  return out;
}

/** At a ranger station: a little shopping, then REST & GO. */
export function stationTries(state: GameState, dice: RngState): Try[] {
  const station = state.station!;
  const out: Try[] = [{ a: { type: 'restAndGo' }, w: 6 }];
  const here = state.hikers.filter((h) => h.status === 'checkedIn' || h.status === 'active');
  for (const h of here) {
    const hikerId = h.id;
    const tileIds = shuffle(
      dice,
      Object.values(station.next.tiles).filter((t) => t.kind === 'normal'),
    )
      .slice(0, 2)
      .map((t) => t.id);
    for (const o of [
      ...station.items,
      ...station.blueprints,
      ...station.bundles,
      ...(station.special ? [station.special] : []),
    ]) {
      const special = o.kind === 'special';
      out.push({
        a: { type: 'buy', offerId: o.id, hikerId, ...(special ? { pick: { tileIds } } : {}) },
        w: 1,
      });
    }
    out.push(...sales(h, dice, 1), ...makes(state, h, dice, 1));
    const steps = treesOf(h)?.trees.flatMap((t) => t.steps) ?? [];
    for (const s of shuffle(dice, steps).slice(0, 5)) {
      out.push({ a: { type: 'learnStep', hikerId, stepId: s.id }, w: 1 });
    }
    const to = here.find((x) => x.id !== h.id);
    const item = h.inventory.bag[0];
    if (to && item) {
      out.push({ a: { type: 'give', fromId: hikerId, toId: to.id, itemUid: item.uid }, w: 0.3 });
    }
  }
  return out;
}

/**
 * A helping hand, with the debug panel's tools: everyone rested and fed, an
 * item each (any item in the game), skill points, and now and then a condition.
 */
export function help(state: GameState, dice: RngState): Action[] {
  const out: Action[] = [{ type: 'debug', op: { kind: 'partyPoints', points: 2 } }];
  const items = Object.values(ITEMS);
  const conditions = Object.values(CONDITIONS);
  for (const h of state.hikers) {
    if (h.status !== 'active' && h.status !== 'passedOut') continue;
    const hikerId = h.id;
    const stats = { energy: 9, appetite: 9, morale: int(dice, 4, 9) };
    out.push({ type: 'debug', op: { kind: 'setStats', hikerId, stats, injuries: 0 } });
    if (h.inventory.bag.length < 4) {
      const itemId = pick(dice, items).id;
      out.push({ type: 'debug', op: { kind: 'giveItem', hikerId, itemId } });
    }
    if (roll(dice, 0.2)) {
      const conditionId = pick(dice, conditions).id;
      out.push({
        type: 'debug',
        op: { kind: 'addCondition', hikerId, conditionId, remaining: 2, unit: 'days' },
      });
    }
  }
  // The bot doesn't save up, so Cap Toll's daily could wait at the checkpoint for good.
  const toll = tollShort(state, state.section.checkpointId);
  if (toll) out.push({ type: 'debug', op: { kind: 'giveCaps', caps: toll.short } });
  return out;
}

/** The party's own: notices, the level-up reel, sleeping together. */
export function partyTries(state: GameState): Try[] {
  const out: Try[] = [];
  // In co-op, each player whose reel spins here (97, section 7).
  for (const player of rollersFor(state)) {
    if (trinketOf(state, player)) {
      for (const h of state.hikers)
        out.push({ a: { type: 'giveRollTrinket', hikerId: h.id }, w: 9 });
    }
    if (rollsOf(state, player).length)
      out.push({ a: { type: 'rollLevel', ...(state.coop ? { player } : {}) }, w: 30 });
  }
  // Pass and play: the other player has the device a while, to spend their own points.
  if (state.coop && !isOnline(state) && state.phase === 'night')
    out.push({ a: { type: 'passDevice', player: state.coop.holder ? 0 : 1 }, w: 0.3 });
  for (const type of ['campRecap', 'stormNotice', 'smogNotice'] as const) {
    out.push({ a: { type }, w: 0.05 });
  }
  out.push({ a: { type: 'star', what: 'resource', id: 'wood', on: true }, w: 0.02 });
  if (state.phase === 'night') out.push({ a: { type: 'sleepAll' }, w: onLoop(state) ? 3 : 2 });
  return out;
}
