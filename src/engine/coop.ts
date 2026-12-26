/**
 * Pass and play (72-pass-and-play.md, sections 3 and 5): two players on one
 * device. Each hiker belongs to a player; a phase is split into turns, and
 * only the hikers who are up can act. The engine checks this, so a save can't
 * get out of step.
 *
 * Online co-op (87-online-co-op.md) reuses it with `mode: 'online'`: 2 to 4
 * players on their own devices, with no turns. Every check on `turn`,
 * `holder` and `passDevice` is pass and play's alone.
 *
 * Single player has no `state.coop` and nothing here changes anything.
 */
import { BALANCE } from '../config/balance';
import type { PlayerColorId } from '../content/playerColors';
import { joinPoints } from './points';
import type { Action, GameState, Hiker, HikerId, StatAmounts, TileId } from './types';

/** A player, by their place in `players` (pass and play has two). */
export type PlayerIndex = 0 | 1 | 2 | 3;
/** One device passed around, or a device each (87). */
export type CoopMode = 'pass' | 'online';
export type CoopOrder = 'normal' | 'serpentine';

export interface CoopPlayer {
  /** The player's trail pass (the hike saves in player 1's slots). */
  passId: string;
  name: string;
  /** Every one of their hikers wears it (72, section 2). */
  colorId: PlayerColorId;
}

/** 2 players, or up to 4 online. */
export type CoopPlayers = [CoopPlayer, CoopPlayer, ...CoopPlayer[]];

export interface CoopState {
  /** Missing on hikes from before online co-op: pass and play. */
  mode?: CoopMode;
  players: CoopPlayers;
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

  // --- Online only (87, section 4), all made as they're needed. The rules that
  // fill them in are in `engine/online/`.

  /** Each player's own open windows, by player (section 4.2). */
  windows?: Partial<Record<PlayerIndex, PlayerWindows>>;
  /** The moves waiting for everyone's DONE (section 4.3), by hiker. */
  plans?: Record<HikerId, MovePlan>;
  /** Hikers asked to come along with another player's Move All (section 4.6), by hiker. */
  requests?: Record<HikerId, MoveRequest>;
  /** Who has pressed DONE this round, and END (they need no round after this one). */
  done?: PlayerIndex[];
  end?: PlayerIndex[];
  /** This phase's round: 0, then each extra one (section 4.5). */
  round?: number;
  /** Something was done this round (a move, an action used). */
  busy?: true;
  /**
   * `plan`: hikers' tiles wait to open. `open`: the moves are done (or a phase
   * is ending), and what they landed on opens, one at a time.
   */
  flow?: 'plan' | 'open';
  /** This round's moves have happened, and it isn't over until what they opened is. */
  ran?: true;
  /** Who has pressed CONTINUE on the party's window `readyFor` (section 4.7). */
  ready?: PlayerIndex[];
  readyFor?: string;
  /** The last window everyone continued from. */
  closed?: string;
  /**
   * The night is done (section 4.5): `open` while everyone reads its recap,
   * `seen` once they all have, and then the night ends.
   */
  camp?: 'open' | 'seen';
  /** The room's code, as it's shown (section 5.3): the hike reopens in the same one. */
  room?: string;
  /** Custom's TURN TIMER (section 5.4): seconds a round; none without it. */
  timer?: number;
  /** KEEP GOING, END THE HIKE or an abandon, waiting for everyone's yes. */
  vote?: PartyVote;
  /** The tome each player tapped (the Woods Monster's gift). */
  gifts?: Partial<Record<PlayerIndex, number>>;
  /**
   * Players who aren't here: the host plays their hikers (section 5.3), and
   * nothing waits for them. `left`: gone for good.
   */
  out?: PlayerIndex[];
  left?: PlayerIndex[];
  /** Whose the hikers the host is playing for someone are. */
  lent?: Record<HikerId, PlayerIndex>;
  /** Whose eyes this state is seen through. Only in a view or during an action, never saved. */
  as?: PlayerIndex;
}

/** A player's own windows (87, section 4.2): the same slots as `GameState`'s, theirs alone. */
export type PlayerWindows = Pick<
  GameState,
  'scavenge' | 'crafting' | 'traitPick' | 'crates' | 'geoCache' | 'tacticalPicks'
>;

/** A move waiting for everyone's DONE. */
export interface MovePlan {
  /** Where to, a tile at a time (one, today). */
  path: TileId[];
  /** What it costs this hiker, as things stood when it was planned. */
  cost: StatAmounts;
  /** Their Move All: who comes along. */
  bring?: HikerId[];
  /** They come along with this hiker's Move All. */
  with?: HikerId;
  /** A SLEIGH RIDE. */
  ride?: true;
  /** Stalker: the hiker they're moving to, wherever that hiker is by then. */
  follow?: HikerId;
}

export interface MoveRequest {
  /** The hiker whose Move All asks. */
  by: HikerId;
  path: TileId[];
}

export interface PartyVote {
  action: Extract<Action, { type: 'keepGoing' | 'endHike' | 'abandon' }>;
  by: PlayerIndex;
  yes: PlayerIndex[];
}

/** A new co-op hike's state: in pass and play, player 1 goes first and holds the device. */
export function newCoop(
  players: CoopPlayers,
  order: CoopOrder,
  owner: Record<HikerId, PlayerIndex>,
  mode: CoopMode = 'pass',
): CoopState {
  return { mode, players, order, owner, turn: { player: 0, first: 0, at: '' }, holder: 0 };
}

/** An online hike (87, section 4.1): a device each and no turns. */
export const isOnline = (state: Pick<GameState, 'coop'>): boolean => state.coop?.mode === 'online';

/** The player at this place (their own, always there: `owner` only names real players). */
export const playerAt = (c: Pick<CoopState, 'players'>, p: PlayerIndex): CoopPlayer =>
  c.players[p] ?? c.players[0];

/** `Ana`, `Ana and Bo`, `Ana, Bo and Cy`. */
export const andNames = (names: readonly string[]): string =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/**
 * PLAY ON ALONE (87, section 7): the host takes every hiker, and it's a
 * single-player hike from here on.
 */
export const validatePlayOnAlone = (state: GameState): string | undefined =>
  isOnline(state) ? undefined : 'Only on an online hike.';

export function applyPlayOnAlone(state: GameState): void {
  joinPoints(state);
  delete state.coop;
}

/** Pass and play's other player. */
const otherOf = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);

const phaseKey = (state: GameState) => `${state.day}-${state.phase}`;

/** Who plays this hiker (player 1 when the hike isn't co-op or the hiker is unknown). */
export function ownerOf(state: GameState, hikerId: HikerId): PlayerIndex {
  return state.coop?.owner[hikerId] ?? 0;
}

/** Who's looking: online, this device's player; in pass and play, whoever holds the device. */
export const viewerOf = (state: Pick<GameState, 'coop'>): PlayerIndex =>
  !state.coop ? 0 : isOnline(state) ? (state.coop.as ?? 0) : state.coop.holder;

/** Whose hiker this is, whoever's playing them: one the host has while their player is away is still theirs. */
export const playerOf = (state: Pick<GameState, 'coop'>, hikerId: HikerId): PlayerIndex =>
  state.coop?.lent?.[hikerId] ?? state.coop?.owner[hikerId] ?? 0;

/** A hiker who can still take part this phase (not passed out, checked in or gone). */
const able = (h: Hiker) => h.status === 'active';

/** The player's hikers who can act this phase. */
export function ableHikers(state: GameState, player: PlayerIndex): Hiker[] {
  return state.hikers.filter((h) => able(h) && ownerOf(state, h.id) === player);
}

/**
 * The hikers who may act now: the player's whose turn it is (everyone's,
 * outside co-op). Online there are no turns: everyone's, or in a player's own
 * view, theirs.
 */
export function upHikers(state: GameState): Hiker[] {
  const c = state.coop;
  if (!c) return state.hikers.filter(able);
  if (isOnline(state))
    return c.as === undefined ? state.hikers.filter(able) : ableHikers(state, c.as);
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
  if (!c || isOnline(state)) return undefined;
  if (c.turn.player !== c.turn.first) return undefined;
  const other = otherOf(c.turn.player);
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
  if (!c || isOnline(state)) return;
  const first: PlayerIndex = c.order === 'serpentine' && c.turn.at ? otherOf(c.turn.first) : 0;
  c.turn = { player: first, first, at: phaseKey(state) };
  if (!ableHikers(state, first).length) c.turn.player = otherOf(first);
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
    state.summitChoice ||
    state.tacticalPicks?.length
  );
}

/**
 * After each action: a new phase starts its turns, and a turn whose hikers
 * have all acted waits for its DONE (97, section 3.1; with
 * `BALANCE.coop.turnWaits` off it passes on by itself, as in 72, section
 * 3.1). One that just started with nobody left to act passes on. The last
 * turn stays: END ends the phase, as today. `ended`: the action was a DONE.
 */
export function coopAfter(state: GameState, ended = false): void {
  const c = state.coop;
  if (!c || isOnline(state)) return;
  const fresh = c.turn.at !== phaseKey(state);
  if (fresh) startPhaseTurns(state);
  if (somethingOpen(state)) return;
  const waits = BALANCE.coop.turnWaits && !ended && !fresh;
  // Pass on as many turns as are already done (a player whose hikers all acted early).
  for (let guard = 0; guard < 8; guard++) {
    const up = upHikers(state);
    if (up.some((h) => !h.acted) || (waits && up.length) || !passTurn(state)) return;
  }
}

/** Opens a player's own window: in front of them if this is their view, or among everyone's. */
export function setWindow<K extends keyof PlayerWindows>(
  state: GameState,
  p: PlayerIndex,
  key: K,
  value: NonNullable<PlayerWindows[K]>,
): void {
  const c = state.coop;
  if (!c || c.as === p) {
    (state as PlayerWindows)[key] = value;
    return;
  }
  const windows = (c.windows ??= {});
  windows[p] = { ...windows[p], [key]: value };
}

/** A player has a window of their own open (87, section 4.2). */
export function somethingOpenFor(state: GameState, p: PlayerIndex): boolean {
  const w = state.coop?.windows?.[p];
  return !!w && Object.keys(w).length > 0;
}

/** Anyone has a window of their own open. */
export function anyoneBusy(state: GameState): boolean {
  return !!state.coop?.windows && Object.keys(state.coop.windows).length > 0;
}

/**
 * What hikers land on waits (87, section 4.4): until everyone's moves are
 * done, and until everyone has closed their own windows (their crates).
 */
export function holdsArrivals(state: GameState): boolean {
  const flow = state.coop?.flow;
  return !!flow && (flow === 'plan' || anyoneBusy(state));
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
 * Infoboard), a window's own steps, per-hiker picks (trait picks, Tactical:
 * the UI hands the device over for them) and looks are not. Skill Trails are
 * their player's alone (97, section 7), checked against who holds the device.
 */
const ACTORS: Record<Action['type'], Actors> = {
  move: byHiker,
  // The mover's alone: the other player's hikers come only after their yes (74, section 1.2).
  moveAll: (_s, a) => (a.type === 'moveAll' ? [a.hikerId] : null),
  sleep: byHiker,
  sleepAll: party,
  keepWatch: byHiker,
  useAbility: byHiker,
  learnStep: byHiker,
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
  // A trade: whoever says yes to it (97, section 5).
  swap: byHiker,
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
  teach: byHiker,
  dropItem: byHiker,
  foundPlace: party,
  star: party,
  campRecap: party,
  stormNotice: party,
  smogNotice: party,
  keepGoing: party,
  endHike: party,
  cashOut: party,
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
  playOnAlone: party,
  // Online (87): checked in `engine/online/`.
  planMove: byHiker,
  cancelPlan: byHiker,
  done: party,
  undone: party,
  requestMove: party,
  answerRequest: byHiker,
  cancelRequest: party,
  partyContinue: party,
  vote: party,
  openLanded: party,
  playFor: party,
  handBack: party,
  leaveHike: party,
  resumeOnline: party,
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

/** `That’s Mom’s hiker.`, when one of these isn't this player's. */
export function ownerReason(
  state: GameState,
  hikerIds: readonly HikerId[],
  p: PlayerIndex,
): string | undefined {
  const c = state.coop;
  const other = hikerIds.find(
    (id) => state.hikers.some((h) => h.id === id) && ownerOf(state, id) !== p,
  );
  return c && other !== undefined
    ? `That’s ${playerAt(c, ownerOf(state, other)).name}’s hiker.`
    : undefined;
}

/** Windows picked from for every hiker in them, whoever plays each. */
const FOR_ANYONE = new Set<Action['type']>(['pickCapsule', 'requestMove']);

/**
 * Online, each player acts, soaks, plays and shops for their own hikers only
 * (87, sections 4.1 and 4.7): the hikers who do it, or the one it names.
 */
export function onlineOwnerReason(
  state: GameState,
  action: Action,
  p: PlayerIndex,
): string | undefined {
  if (FOR_ANYONE.has(action.type) || action.type === 'debug') return undefined;
  const named = 'hikerId' in action && action.hikerId ? [action.hikerId] : [];
  return ownerReason(state, actorsOf(state, action) ?? named, p);
}

/** `That’s Mom’s hiker.` (72-game-text.md). */
export function turnReason(state: GameState, action: Action): string | undefined {
  const c = state.coop;
  // Online there are no turns: only whose hiker it is counts (87, section 4.1),
  // at a station too.
  if (c && isOnline(state) && action.type !== 'endPhase') {
    return c.as === undefined ? undefined : onlineOwnerReason(state, action, c.as);
  }
  if (!c) return undefined;
  // A player spends their own points on their own hikers, wherever that is (97, section 7).
  if (action.type === 'learnStep') return ownerReason(state, [action.hikerId], c.holder);
  // A station visit is the party's, together (72, section 3.3).
  if (state.station) return undefined;
  if (action.type === 'endPhase') {
    return isLastTurn(state) ? undefined : 'Every player takes their turn first.';
  }
  const actors = actorsOf(state, action);
  if (!actors) return undefined;
  const up = upHikers(state);
  for (const id of actors) {
    if (up.some((h) => h.id === id)) continue;
    if (!state.hikers.some((h) => h.id === id)) continue;
    return `That’s ${playerAt(c, ownerOf(state, id)).name}’s hiker.`;
  }
  return undefined;
}

export function validateEndTurn(state: GameState): string | undefined {
  if (!state.coop || isOnline(state)) return 'Only in pass and play.';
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
