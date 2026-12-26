/**
 * Skill points in co-op (97-co-op-changes.md, section 7): each player's own
 * points, level-up rolls and free trinket, in `party.pointsBy`, `rollsBy` and
 * `trinketBy`. Single player keeps the party's (`points`, `rolls`, `trinket`).
 *
 * Every function here takes a player and leaves them out of it outside co-op,
 * so the rules read the same either way. A hiker the host is playing for
 * someone still counts for that player (`playerOf`), so their points are
 * waiting when they're back.
 */
import { isOnline, playerOf, viewerOf, type PlayerIndex } from './coop';
import type { GameState, HikerId, ItemInstance, PartyXp } from './types';

/** A player's hikers out of the party's, counting the ones still on the hike. */
export interface Share {
  n: number;
  of: number;
}
/** All of it: single player. */
export const WHOLE: Share = { n: 1, of: 1 };

const partyIn = (state: GameState): PartyXp => (state.party ??= { xp: 0, level: 0, points: 0 });

export function shareOf(state: Readonly<GameState>, p: PlayerIndex): Share {
  if (!state.coop) return WHOLE;
  const on = state.hikers.filter((h) => h.status !== 'abandoned');
  return { n: on.filter((h) => playerOf(state, h.id) === p).length, of: on.length };
}

/** This share of a number, rounded up: never 0 of something. */
export const shareUp = (n: number, s: Share): number => (s.of ? Math.ceil((n * s.n) / s.of) : 0);

/** The players with a hiker still on the hike, in order (outside co-op, just the one). */
export function playersOn(state: Readonly<GameState>): PlayerIndex[] {
  if (!state.coop) return [0];
  return state.coop.players.map((_, i) => i as PlayerIndex).filter((p) => shareOf(state, p).n > 0);
}

/** The points a player has to spend. */
export const pointsOf = (state: Readonly<GameState>, p: PlayerIndex): number =>
  (state.coop ? state.party?.pointsBy?.[p] : state.party?.points) ?? 0;

/** The points there are for this hiker's Skill Trails: their player's. */
export const pointsFor = (state: Readonly<GameState>, hikerId: HikerId): number =>
  pointsOf(state, playerOf(state, hikerId));

/** Gives a player points, or takes them (never below 0). */
export function addPoints(state: GameState, p: PlayerIndex, n: number): void {
  const party = partyIn(state);
  if (!state.coop) party.points = Math.max(0, party.points + n);
  else party.pointsBy = { ...party.pointsBy, [p]: Math.max(0, pointsOf(state, p) + n) };
}

/** The levels a player hasn't rolled for yet, oldest first. */
export const rollsOf = (state: Readonly<GameState>, p: PlayerIndex): readonly number[] =>
  (state.coop ? state.party?.rollsBy?.[p] : state.party?.rolls) ?? [];

export function setRolls(state: GameState, p: PlayerIndex, rolls: number[]): void {
  const party = partyIn(state);
  if (!state.coop) {
    if (rolls.length) party.rolls = rolls;
    else delete party.rolls;
    return;
  }
  const by = { ...party.rollsBy };
  if (rolls.length) by[p] = rolls;
  else delete by[p];
  if (Object.keys(by).length) party.rollsBy = by;
  else delete party.rollsBy;
}

/** The party reached a level: a roll for everyone with a hiker on the hike. */
export function addRoll(state: GameState, level: number): void {
  for (const p of playersOn(state)) setRolls(state, p, [...rollsOf(state, p), level]);
}

/** A player's free trinket, waiting for its carrier. */
export const trinketOf = (state: Readonly<GameState>, p: PlayerIndex): ItemInstance | undefined =>
  state.coop ? state.party?.trinketBy?.[p] : state.party?.trinket;

export function setTrinket(state: GameState, p: PlayerIndex, item?: ItemInstance): void {
  const party = partyIn(state);
  if (!state.coop) {
    if (item) party.trinket = item;
    else delete party.trinket;
    return;
  }
  const by = { ...party.trinketBy };
  if (item) by[p] = item;
  else delete by[p];
  if (Object.keys(by).length) party.trinketBy = by;
  else delete party.trinketBy;
}

/**
 * The players whose reels spin on this screen: in pass and play everyone's,
 * one after another; online this player's own, and on the host's, those of
 * the players who are away.
 */
export function rollersFor(state: Readonly<GameState>): PlayerIndex[] {
  const on = playersOn(state);
  if (!isOnline(state)) return on;
  const me = viewerOf(state);
  return on.filter((p) => p === me || (me === 0 && state.coop?.out?.includes(p)));
}

/** A player still has a level to roll for, or a free trinket to give. */
export const owedRoll = (state: Readonly<GameState>, p: PlayerIndex): boolean =>
  rollsOf(state, p).length > 0 || !!trinketOf(state, p);

/**
 * Whose reel is next, among these players: a trinket waiting for its carrier,
 * then the lowest level, then the players' order.
 */
export function nextRoller(
  state: Readonly<GameState>,
  among: readonly PlayerIndex[] = playersOn(state),
): PlayerIndex | undefined {
  const holding = among.find((p) => trinketOf(state, p));
  if (holding !== undefined) return holding;
  let best: PlayerIndex | undefined;
  for (const p of among) {
    const level = rollsOf(state, p)[0];
    if (level === undefined) continue;
    if (best === undefined || level < rollsOf(state, best)[0]!) best = p;
  }
  return best;
}

/**
 * The party's points, shared out as a hike becomes co-op's: the ones it
 * starts with (each player's share, rounded up), or an older save's (rounded
 * down, with the rest to player 1). Levels waiting for a roll wait for everyone.
 */
export function splitPoints(state: GameState, round: 'up' | 'down'): void {
  const { party } = state;
  if (!state.coop || !party) return;
  const total = party.points;
  const rolls = party.rolls ?? [];
  const trinket = party.trinket;
  const on = playersOn(state);
  party.points = 0;
  delete party.rolls;
  delete party.trinket;
  let left = total;
  for (const p of on) {
    const s = shareOf(state, p);
    const n = round === 'up' ? shareUp(total, s) : Math.floor((total * s.n) / s.of);
    if (n) addPoints(state, p, n);
    left -= n;
    if (rolls.length) setRolls(state, p, [...rolls]);
  }
  const first = on[0];
  if (first === undefined) return;
  if (left > 0) addPoints(state, first, left);
  if (trinket) setTrinket(state, first, trinket);
}

/** PLAY ON ALONE (87, section 7): everyone's points are the one player's. Call it before co-op ends. */
export function joinPoints(state: GameState): void {
  const { party, coop } = state;
  if (!party || !coop) return;
  const all = coop.players.map((_, i) => i as PlayerIndex);
  const points = all.reduce<number>((n, p) => n + pointsOf(state, p), 0);
  const rolls = [...new Set(all.flatMap((p) => rollsOf(state, p)))].sort((a, b) => a - b);
  const trinkets = all.flatMap((p) => trinketOf(state, p) ?? []);
  delete party.pointsBy;
  delete party.rollsBy;
  delete party.trinketBy;
  party.points = points;
  if (rolls.length) party.rolls = rolls;
  const [first, ...more] = trinkets;
  if (first) party.trinket = first;
  // Two at once: the others go in the first bags, as each was promised one.
  for (const item of more)
    state.hikers.find((h) => h.status !== 'abandoned')?.inventory.bag.push(item);
}
