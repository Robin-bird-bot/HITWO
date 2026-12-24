/**
 * Level-ups roll for skill points (44-phase-12g.md, section 14). Each party
 * level waits in `party.rolls` until the night recap's reel rolls it:
 *
 * - **Points** by the level just reached (the bands in
 *   BALANCE.trails.levelRoll), at least the level reached up to 5 (58, section
 *   12.1), with Wise III's on top. That level's roll is done.
 * - **Bonus XP + roll again:** a share of what the next level needs goes on
 *   the bar (another level it reaches waits after this one).
 * - **Free trinket + roll again:** a random trinket, its tier by the
 *   trinket odds (section 7.3), waits in `party.trinket` for its carrier
 *   (giveRollTrinket). With every bag full it's caps instead (Claude's call).
 *
 * The roll uses the state's RNG, so the same seed and actions land the same.
 */
import { BALANCE } from '../config/balance';
import { craftableItems, type ItemsView } from '../content/items';
import { gainCaps, levelRollBonus } from './effects';
import { bagSlots } from './inventory';
import { trinketTier } from './items/craft';
import { makeItem } from './items/make';
import type { Quality } from './items/quality';
import { pushEvent } from './log';
import { nextFloat, pick } from './rng';
import type {
  GameState,
  Hiker,
  HikerId,
  ItemId,
  LevelRollForce,
  LevelRollKind,
  GameEvent,
  RngState,
} from './types';
import { addPartyXp, partyOf, xpForLevel } from './xp';

const R = BALANCE.trails.levelRoll;

/** One thing a roll can land on, and its chance (0–1). */
export interface RollOutcome {
  kind: LevelRollKind;
  /** Points: how many. */
  points?: number;
  chance: number;
}

/**
 * What a roll for this level can land on, points first (fewest first), then
 * the two specials. Each points outcome is what it really gives: a band's
 * value below the level's least gives the least, so it joins it and their
 * chances add (73-wise-and-the-night-reel.md, section 3). The joined values
 * are the lowest, so the list's order, and where a seed lands, is unchanged.
 */
export function rollOutcomes(level: number): RollOutcome[] {
  const band = R.bands.find((b) => level <= b.upTo) ?? R.bands[R.bands.length - 1];
  const entries = Object.entries(band?.points ?? { 1: 1 })
    .map(([n, w]) => ({ n: Number(n), w }))
    .sort((a, b) => a.n - b.n);
  const total = entries.reduce((a, e) => a + e.w, 0) || 1;
  const rest = 1 - R.bonusXp - R.trinket;
  const least = leastPoints(level);
  const points: RollOutcome[] = [];
  for (const e of entries) {
    const n = Math.max(e.n, least);
    const chance = (e.w / total) * rest;
    const same = points.find((o) => o.points === n);
    if (same) same.chance += chance;
    else points.push({ kind: 'points', points: n, chance });
  }
  return [...points, { kind: 'xp', chance: R.bonusXp }, { kind: 'trinket', chance: R.trinket }];
}

/**
 * The least a points roll gives at this level (58-hikers-unlocks-and-crafters.md,
 * section 12.1): the level reached, up to 5. A roll that lands lower gives this.
 */
export const leastPoints = (level: number): number =>
  Math.max(0, Math.min(level * R.least.perLevel, R.least.upTo));

/** Bonus XP at this level: the share of what the next level needs. */
export const bonusXpFor = (level: number): number =>
  Math.round((xpForLevel(level + 1) - xpForLevel(level)) * R.bonusShare);

/** The level whose roll is next, if any. */
export const waitingRoll = (state: Readonly<GameState>): number | undefined =>
  partyOf(state).rolls?.[0];

/** The last roll's event (0 with none), so a player's STOP says which roll they had seen (87, section 4.7). */
export const lastRoll = (state: Readonly<GameState>): number =>
  state.log.findLast((e) => e.kind === 'levelRoll')?.id ?? 0;

/** Why the party can't roll now, or undefined when it can. */
export function rollReason(state: Readonly<GameState>): string | undefined {
  if (waitingRoll(state) === undefined) return 'No level is waiting for a roll.';
  if (partyOf(state).trinket) return 'Pick who carries the free trinket first.';
  return undefined;
}

/** Room in this hiker's bag for one more item. */
export const hasBagRoom = (state: GameState, h: Hiker): boolean =>
  h.status !== 'abandoned' && h.inventory.bag.length < bagSlots(state, h).total;

/** The outcome a forced roll asks for, or the nearest points in the list. */
function forced(list: readonly RollOutcome[], force: LevelRollForce): RollOutcome {
  if (force === 'xp' || force === 'trinket') return list.find((o) => o.kind === force)!;
  const points = list.filter((o) => o.kind === 'points');
  return (
    points.find((o) => o.points === force) ??
    [...points].sort(
      (a, b) => Math.abs((a.points ?? 0) - force) - Math.abs((b.points ?? 0) - force),
    )[0]!
  );
}

/** Lands on an outcome by its chance. */
function landOn(rng: RngState, list: readonly RollOutcome[]): RollOutcome {
  let r = nextFloat(rng) * list.reduce((a, o) => a + o.chance, 0);
  for (const o of list) {
    if (r < o.chance) return o;
    r -= o.chance;
  }
  return list[0]!;
}

/** A random trinket, its tier by the trinket odds (falling back a tier when there's none). */
function rollTrinketId(rng: RngState, state?: ItemsView): ItemId | undefined {
  const tier = trinketTier(rng);
  for (let t = tier; t >= 1; t--) {
    // A Custom hike's trinkets switched off never come (56, section 9.6).
    const all = craftableItems('trinket', t, state);
    if (all.length) return pick(rng, all).id;
  }
  return undefined;
}

/** What a roll logs: where it landed. */
export type LevelRollEvent = Extract<GameEvent, { kind: 'levelRoll' }>;

/**
 * What the next roll will land on, read without rolling: the reel aims for
 * it at STOP, then the roll itself (the same state and seed) lands the same.
 */
export function peekLevelRoll(state: Readonly<GameState>): LevelRollEvent | null {
  if (rollReason(state)) return null;
  const copy = structuredClone(state) as GameState;
  applyRollLevel(copy);
  const e = copy.log[copy.log.length - 1];
  return e?.kind === 'levelRoll' ? e : null;
}

/** The `rollLevel` action: the first waiting level's roll. */
export function applyRollLevel(state: GameState): void {
  const party = (state.party ??= { xp: 0, level: 0, points: 0 });
  const level = party.rolls?.[0];
  if (level === undefined) return;
  const list = rollOutcomes(level);
  const force = state.forceRoll;
  delete state.forceRoll;
  // A forced roll still draws once, so what follows is the same either way.
  const drawn = landOn(state.rng, list);
  const outcome = force !== undefined ? forced(list, force) : drawn;

  if (outcome.kind === 'points') {
    // The outcomes already give at least the level's least (rollOutcomes).
    const points = Math.max(outcome.points ?? 1, leastPoints(level));
    const wise = levelRollBonus(state);
    party.points += points + wise;
    party.rolls = party.rolls?.slice(1);
    if (!party.rolls?.length) delete party.rolls;
    pushEvent(state, {
      kind: 'levelRoll',
      level,
      outcome: 'points',
      points,
      ...(wise ? { wise } : {}),
    });
    return;
  }
  if (outcome.kind === 'xp') {
    const xp = bonusXpFor(level);
    pushEvent(state, { kind: 'levelRoll', level, outcome: 'xp', xp });
    // On the bar: a level it reaches waits after this one.
    addPartyXp(state, xp);
    return;
  }
  const itemId = rollTrinketId(state.rng, state);
  const room = state.hikers.some((h) => hasBagRoom(state, h));
  if (!itemId || !room) {
    const caps = gainCaps(state, R.fullBagCaps);
    pushEvent(state, {
      kind: 'levelRoll',
      level,
      outcome: 'trinket',
      caps,
      ...(itemId ? { itemId } : {}),
    });
    return;
  }
  party.trinket = makeItem(state, itemId, {
    quality: R.trinketQuality as Quality,
    prefix: 'roll',
  });
  pushEvent(state, { kind: 'levelRoll', level, outcome: 'trinket', itemId });
}

/** Why this hiker can't take the free trinket, or undefined when they can. */
export function giveRollTrinketReason(state: GameState, hikerId: HikerId): string | undefined {
  if (!partyOf(state).trinket) return 'There’s no free trinket to give.';
  const h = state.hikers.find((x) => x.id === hikerId);
  if (!h || h.status === 'abandoned') return 'Pick a hiker on the hike.';
  if (!hasBagRoom(state, h)) return `${h.name}’s bag is full.`;
  return undefined;
}

/** The `giveRollTrinket` action: the free trinket goes in this hiker's bag. */
export function applyGiveRollTrinket(state: GameState, hikerId: HikerId): void {
  const party = state.party;
  const item = party?.trinket;
  const h = state.hikers.find((x) => x.id === hikerId);
  if (!party || !item || !h) return;
  h.inventory.bag.push(item);
  delete party.trinket;
  pushEvent(state, { kind: 'rollTrinket', hikerId, itemId: item.itemId });
}
