/**
 * Pass and play (72-pass-and-play.md, sections 3 and 5): two players on one
 * device. Each hiker belongs to a player; a phase is split into turns, and
 * only the hikers who are up can act. The engine checks this, so a save can't
 * get out of step, and online play can reuse it later.
 *
 * Single player has no `state.coop` and nothing here changes anything.
 */
import type { PlayerColorId } from '../content/playerColors';
import type { Action, GameState, Hiker, HikerId } from './types';

export type PlayerIndex = 0 | 1;
export type CoopOrder = 'normal' | 'serpentine';

export interface CoopPlayer {
  /** The player's trail pass (the hike saves in player 1's slots). */
  passId: string;
  name: string;
  /** Every one of their hikers wears it (72, section 2). */
  colorId: PlayerColorId;
}

export interface CoopState {
  players: [CoopPlayer, CoopPlayer];
  order: CoopOrder;
  /** Who plays each hiker. */
  owner: Record<HikerId, PlayerIndex>;
  /**
   * Whose turn it is (`player`), who went first this phase (`first`: Serpentine
   * flips it each phase), and the phase it's for (`at`: `day-phase`), so a
   * phase that starts another way (the debug panel, a new loop) still starts its turns.
   */
  turn: { player: PlayerIndex; first: PlayerIndex; at: string };
  /**
   * Who has the device. Only a look: the handoff shows when the player who's
   * up isn't holding it, and CONTINUE hands it over (`passDevice`).
   */
  holder: PlayerIndex;
}

/** A new pass and play hike's co-op state: player 1 goes first and holds the device. */
export function newCoop(
  players: [CoopPlayer, CoopPlayer],
  order: CoopOrder,
  owner: Record<HikerId, PlayerIndex>,
): CoopState {
  return { players, order, owner, turn: { player: 0, first: 0, at: '' }, holder: 0 };
}

const phaseKey = (state: GameState) => `${state.day}-${state.phase}`;

/** Who plays this hiker (player 1 when the hike isn't co-op or the hiker is unknown). */
export function ownerOf(state: GameState, hikerId: HikerId): PlayerIndex {
  return state.coop?.owner[hikerId] ?? 0;
}

/** A hiker who can still take part this phase (not passed out, checked in or gone). */
const able = (h: Hiker) => h.status === 'active';

/** The player's hikers who can act this phase. */
export function ableHikers(state: GameState, player: PlayerIndex): Hiker[] {
  return state.hikers.filter((h) => able(h) && ownerOf(state, h.id) === player);
}

/** The hikers who may act now: the player's whose turn it is (everyone's, outside co-op). */
export function upHikers(state: GameState): Hiker[] {
  const c = state.coop;
  if (!c) return state.hikers.filter(able);
  return ableHikers(state, c.turn.player);
}

/** Whether this hiker is up (always, outside co-op). */
export function isUp(state: GameState, hikerId: HikerId): boolean {
  if (!state.coop) return true;
  return upHikers(state).some((h) => h.id === hikerId);
}

/** What comes after this turn: the next player, or undefined at the last turn. */
export function nextTurn(state: GameState): { player: PlayerIndex } | undefined {
  const c = state.coop;
  if (!c) return undefined;
  if (c.turn.player !== c.turn.first) return undefined;
  const other = (1 - c.turn.player) as PlayerIndex;
  return ableHikers(state, other).length ? { player: other } : undefined;
}

/** This phase's last turn: END ends the phase, as in single player. */
export function isLastTurn(state: GameState): boolean {
  return !state.coop || !nextTurn(state);
}

/** The player whose turn it is (player 1 outside co-op). */
export function playerUp(state: GameState): PlayerIndex {
  return state.coop?.turn.player ?? 0;
}

/**
 * A phase starts its turns (72, section 3.2). Normal: player 1 first.
 * Serpentine: whoever went second goes first, across the night too. A player
 * with no hiker who can act has no turn. (Chosen is gone: 74, section 1.1.)
 */
export function startPhaseTurns(state: GameState): void {
  const c = state.coop;
  if (!c) return;
  const first: PlayerIndex =
    c.order === 'serpentine' && c.turn.at ? ((1 - c.turn.first) as PlayerIndex) : 0;
  c.turn = { player: first, first, at: phaseKey(state) };
  if (!ableHikers(state, first).length) c.turn.player = (1 - first) as PlayerIndex;
}

/** The turn passes on to the next player. */
function passTurn(state: GameState): boolean {
  const c = state.coop;
  const next = nextTurn(state);
  if (!c || !next) return false;
  c.turn.player = next.player;
  return true;
}

/** Something is open that the player who's up is still in (a scavenge, a craft, a challenge…). */
export function somethingOpen(state: GameState): boolean {
  return !!(
    state.scavenge ||
    state.crafting ||
    state.challenge ||
    state.challengeQueue?.length ||
    state.traitPick ||
    state.crates ||
    state.geoCache ||
    state.station ||
    state.presentPick ||
    state.summitChoice ||
    state.tacticalPicks?.length
  );
}

/**
 * After each action: a new phase starts its turns, and a turn whose hikers
 * have all acted passes on by itself once nothing is open (72, section 3.1).
 * The last turn stays: END ends the phase, as today.
 */
export function coopAfter(state: GameState): void {
  const c = state.coop;
  if (!c) return;
  if (c.turn.at !== phaseKey(state)) startPhaseTurns(state);
  if (somethingOpen(state)) return;
  // Pass on as many turns as are already done (a player whose hikers all acted early).
  for (let guard = 0; guard < 8; guard++) {
    const up = upHikers(state);
    if (up.some((h) => !h.acted) || !passTurn(state)) return;
  }
}

/** Every hiker an action is done by, or null when it isn't one hiker's (party-wide, a look, debug). */
type Actors = (state: GameState, action: Action) => HikerId[] | null;

const byHiker: Actors = (_s, a) =>
  'hikerId' in a && typeof a.hikerId === 'string' ? [a.hikerId] : null;
const party: Actors = () => null;

/**
 * Who does each action (72, section 3.4). Typed over every action, so a new
 * action has to be sorted here. Hiker actions and free actions are checked
 * against the turn; party-wide ones (stations, shops, challenges, crates, the
 * Infoboard), a window's own steps, per-hiker picks (Skill Trails, trait
 * picks, Tactical: the UI hands the device over for them) and looks are not.
 */
const ACTORS: Record<Action['type'], Actors> = {
  move: byHiker,
  // The mover's alone: the other player's hikers come only after their yes (74, section 1.2).
  moveAll: (_s, a) => (a.type === 'moveAll' ? [a.hikerId] : null),
  sleep: byHiker,
  sleepAll: party,
  keepWatch: byHiker,
  useAbility: byHiker,
  learnStep: party,
  toggleTrait: byHiker,
  scavenge: byHiker,
  scavengeFlip: party,
  scavengeCancel: party,
  scavengeTake: party,
  scavengeReroll: party,
  tend: byHiker,
  // Giving checks the giver; taking from a passed-out hiker, the one who takes.
  give: (s, a) => {
    if (a.type !== 'give') return null;
    const from = s.hikers.find((h) => h.id === a.fromId);
    return [from?.status === 'passedOut' ? a.toId : a.fromId];
  },
  returnToNature: byHiker,
  tactical: party,
  abandon: byHiker,
  submitToInjury: byHiker,
  pickUp: (_s, a) => (a.type === 'pickUp' ? [a.carrierId] : null),
  putDown: (_s, a) => (a.type === 'putDown' ? [a.carrierId] : null),
  putOn: byHiker,
  takeOff: (s, a) => {
    if (a.type !== 'takeOff') return null;
    const wearer = s.hikers.find((h) => h.id === a.hikerId);
    return [wearer?.status === 'passedOut' && a.toId ? a.toId : a.hikerId];
  },
  useItem: byHiker,
  eat: byHiker,
  setUpShelter: byHiker,
  packUpShelter: byHiker,
  craft: byHiker,
  craftTake: party,
  craftFlip: party,
  sitByFire: byHiker,
  wrapPresent: byHiker,
  openPresent: byHiker,
  presentTake: party,
  teach: byHiker,
  dropItem: byHiker,
  foundPlace: party,
  star: party,
  campRecap: party,
  stormNotice: party,
  smogNotice: party,
  keepGoing: party,
  endHike: party,
  rollLevel: party,
  giveRollTrinket: party,
  pickTrait: party,
  buy: party,
  sell: party,
  merchantBuy: party,
  restockPopup: party,
  rerollPopupCard: party,
  trade: party,
  restAndGo: party,
  endPhase: party,
  endTurn: party,
  passDevice: party,
  resolveChallenge: party,
  resolveMinigameChallenge: party,
  resolveMinigameOpportunity: party,
  closeOpportunity: party,
  // The Woods Monster's gift is the party's: whoever holds the device picks (84, section 4.1).
  takeMonsterGift: party,
  soak: party,
  infoboardPin: party,
  infoboardFind: party,
  chooseChallenge: party,
  acceptTrial: party,
  pressButton: party,
  accomplishWonder: party,
  pickCrate: party,
  claimCrates: party,
  // The Geocache (76, section 3.4): free, like the Merchant. Its opener's player picks
  // and gives, checked against who holds the device in geoCache.ts; either player CONTINUEs.
  openGeoCache: party,
  pickCapsule: party,
  giveCapsule: party,
  closeGeoCache: party,
  debug: party,
};

/** The hikers an action is done by, or null when it's the party's. */
export function actorsOf(state: GameState, action: Action): HikerId[] | null {
  return ACTORS[action.type](state, action);
}

/** `That’s Mom’s hiker.` (72-game-text.md). */
export function turnReason(state: GameState, action: Action): string | undefined {
  const c = state.coop;
  // A station visit is the party's, together (72, section 3.3).
  if (!c || state.station) return undefined;
  if (action.type === 'endPhase') {
    return isLastTurn(state) ? undefined : 'Every player takes their turn first.';
  }
  const actors = actorsOf(state, action);
  if (!actors) return undefined;
  const up = upHikers(state);
  for (const id of actors) {
    if (up.some((h) => h.id === id)) continue;
    if (!state.hikers.some((h) => h.id === id)) continue;
    return `That’s ${c.players[ownerOf(state, id)].name}’s hiker.`;
  }
  return undefined;
}

export function validateEndTurn(state: GameState): string | undefined {
  if (!state.coop) return 'Only in pass and play.';
  return undefined;
}

/**
 * The turn ends: the next turn, or the phase's end on the last (72, section
 * 3.4). Returns whether the phase should end, which the caller does.
 */
export function applyEndTurn(state: GameState): boolean {
  return !passTurn(state);
}

export function applyPassDevice(state: GameState, player: PlayerIndex): void {
  if (state.coop) state.coop.holder = player;
}
