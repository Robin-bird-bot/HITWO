/**
 * A player's own windows (87-online-co-op.md, section 4.2). Between actions
 * every player's scavenge, craft, trait pick, crates, Geocache and Tactical
 * picks wait in `coop.windows`, so two players never share a slot.
 *
 * `viewFor` puts one player's back where single player has them, so every rule
 * and every window works on them as it always has; `putBack` returns them.
 */
import {
  isOnline,
  ownerOf,
  setWindow,
  type CoopState,
  type PlayerIndex,
  type PlayerWindows,
} from '../coop';
import type { GameState } from '../types';

const KEYS = [
  'scavenge',
  'crafting',
  'traitPick',
  'crates',
  'geoCache',
  'tacticalPicks',
] as const satisfies readonly (keyof PlayerWindows)[];

/** Whose windows this player has in front of them: theirs, or (the host) a missing player's. */
function windowsFrom(c: CoopState, p: PlayerIndex): PlayerIndex {
  if (p !== 0 || c.windows?.[0]) return p;
  return c.out?.find((q) => c.windows?.[q]) ?? p;
}

/**
 * The hike as one player has it: their own windows open, nobody else's, and
 * only their hikers up. Single player and pass and play are as they are.
 */
export function viewFor(state: GameState, p: PlayerIndex): GameState {
  if (!isOnline(state) || !state.coop || state.coop.as !== undefined) return state;
  const s = startOnline(state);
  const c = s.coop!;
  const from = windowsFrom(c, p);
  const windows = { ...c.windows };
  const own = windows[from];
  delete windows[from];
  return {
    ...s,
    ...own,
    coop: { ...c, windows, as: p, holder: p, turn: { ...c.turn, player: p } },
  };
}

/** One of a player's own windows: theirs online, today's slot otherwise. */
export function windowOf<K extends keyof PlayerWindows>(
  state: GameState,
  p: PlayerIndex,
  key: K,
): PlayerWindows[K] {
  return isOnline(state) ? viewFor(state, p)[key] : state[key];
}
export const scavengeOf = (s: GameState, p: PlayerIndex) => windowOf(s, p, 'scavenge');
export const craftingOf = (s: GameState, p: PlayerIndex) => windowOf(s, p, 'crafting');
export const traitPickOf = (s: GameState, p: PlayerIndex) => windowOf(s, p, 'traitPick');
export const cratesOf = (s: GameState, p: PlayerIndex) => windowOf(s, p, 'crates');
export const geoCacheOf = (s: GameState, p: PlayerIndex) => windowOf(s, p, 'geoCache');
export const tacticalPicksOf = (s: GameState, p: PlayerIndex) => windowOf(s, p, 'tacticalPicks');

/**
 * After an action: whatever is open goes to its player. A hiker's window goes
 * to whoever plays them, and what's opened for several (Tactical) is shared
 * out. `p`: the player the action was seen by. Changes the state it's given.
 */
export function putBack(state: GameState, p: PlayerIndex = 0): void {
  const c = state.coop;
  if (!c) return;
  delete c.as;
  c.holder = 0;
  c.turn.player = 0;
  const { scavenge, crafting, traitPick, crates, geoCache, tacticalPicks } = state;
  for (const key of KEYS) delete state[key];
  /** Nobody loses a window they have open: a second level-up opens after their first. */
  const free = (q: PlayerIndex, key: keyof PlayerWindows) => !c.windows?.[q]?.[key];
  const theirs = (id: string) => ownerOf(state, id);
  if (scavenge && free(theirs(scavenge.hikerId), 'scavenge'))
    setWindow(state, theirs(scavenge.hikerId), 'scavenge', scavenge);
  if (crafting && free(theirs(crafting.hikerId), 'crafting'))
    setWindow(state, theirs(crafting.hikerId), 'crafting', crafting);
  if (traitPick && free(theirs(traitPick.hikerId), 'traitPick'))
    setWindow(state, theirs(traitPick.hikerId), 'traitPick', traitPick);
  if (crates) setWindow(state, p, 'crates', crates);
  if (geoCache) setWindow(state, p, 'geoCache', geoCache);
  for (const id of tacticalPicks ?? []) {
    const q = theirs(id);
    const had = c.windows?.[q]?.tacticalPicks ?? [];
    if (!had.includes(id)) setWindow(state, q, 'tacticalPicks', [...had, id]);
  }
  tidy(c);
}

/** Only players with something open are in `windows`, and it's gone when nobody has. */
function tidy(c: CoopState): void {
  if (!c.windows) return;
  for (const key of Object.keys(c.windows)) {
    const q = Number(key) as PlayerIndex;
    if (!Object.keys(c.windows[q] ?? {}).length) delete c.windows[q];
  }
  if (!Object.keys(c.windows).length) delete c.windows;
}

/** Windows of hikers someone else plays now go over to them (a player is back). */
export function handOver(state: GameState): void {
  const c = state.coop;
  if (!c?.windows) return;
  const all = Object.entries(c.windows);
  for (const [key, w] of all) {
    const from = Number(key) as PlayerIndex;
    for (const slot of ['scavenge', 'crafting', 'traitPick'] as const) {
      const open = w[slot];
      if (!open) continue;
      const to = ownerOf(state, open.hikerId);
      if (to === from || c.windows[to]?.[slot]) continue;
      delete w[slot];
      setWindow(state, to, slot, open as never);
    }
    // Crates go with the hikers who pick from them.
    const picker = w.crates?.pickers[0];
    const to = picker ? ownerOf(state, picker) : from;
    if (w.crates && to !== from && !c.windows[to]?.crates) {
      setWindow(state, to, 'crates', w.crates);
      delete w.crates;
    }
  }
  tidy(c);
}

/**
 * An online hike's first look: nobody has pressed anything, and hikers' tiles
 * wait for everyone's moves. The state it's given stays as it is.
 */
export function startOnline(state: GameState): GameState {
  if (!isOnline(state) || !state.coop || state.coop.flow) return state;
  const s = structuredClone(state);
  // Something already open (a hike from before players had windows of their own).
  putBack(s);
  s.coop!.flow = 'plan';
  s.coop!.turn = { player: 0, first: 0, at: `${s.day}-${s.phase}` };
  return s;
}
