/**
 * Holds the current game, applies actions and autosaves after each one.
 * The UI reads state and dispatches actions through this (CLAUDE.md rule 1);
 * Phase 3 connects it to React with useSyncExternalStore.
 *
 * It opens one hike slot at a time (46-menu-and-trail-passes.md, section
 * 3.2): `open(passId, slot)` loads that slot's save, `newGame` writes to the
 * open slot, every action autosaves to it, and `close()` lets it go. The pass
 * store keeps each pass's record through the hooks, so this file doesn't
 * need to know about passes.
 *
 * An online hike (87-online-co-op.md, section 5.2): the store keeps the whole
 * hike, and `getState()` is this device's player's look at it (`viewFor`).
 * With a room's `port`, taps go to the host, and what the host says happened
 * comes back through `online.apply`. A joiner has the hike with no slot open,
 * so only the host's is saved.
 */
import {
  applyAction,
  validateAction,
  type Action,
  type GameState,
  type LoadFailure,
} from '../engine';
import { isOnline, type PlayerIndex } from '../engine/coop';
import { applyAs, validateAs, viewFor } from '../engine/online';
import type { StorageLike } from './autosave';
import { readSlot, writeSlot, type SlotPlace } from './passes';

/** `later`: a joiner's tap, on its way to the host. */
export type DispatchResult = { ok: true; later?: true } | { ok: false; reason: string };

/** The hike as this device showed it before and after an action. */
export type Then = (before: GameState, after: GameState) => void;

/** An online hike's room, as the store sees it. */
export interface OnlinePort {
  /** This device's player. */
  me: PlayerIndex;
  /** A tap: why it can't be done, or null. `then` runs once it has happened here. */
  act(action: Action, then?: Then): string | null;
}

/** What the room does to this device's copy of the hike. */
export interface OnlineCopy {
  get(): GameState | null;
  check(action: Action, by: PlayerIndex): string | null;
  apply(action: Action, by: PlayerIndex): { before: GameState; after: GameState };
  /** The host's copy in place of this one (or a joiner's first). */
  replace(state: GameState): void;
}

/** Which pass's slot is open. */
export interface SlotRef {
  passId: string;
  /** One of the pass's 3 slots, or its daily slot (74, section 4.6). */
  slot: SlotPlace;
}

/** What the pass store hears about. */
export interface GameStoreHooks {
  /** A slot was opened: its game, or null when it holds none or can't be read. */
  opened?(at: SlotRef, state: GameState | null): void;
  /** A new hike started in the open slot. */
  started?(at: SlotRef, state: GameState): void;
  /** An action changed the open slot's game. */
  changed?(at: SlotRef, state: GameState): void;
}

export interface GameStore {
  /** The open slot's game, or null (no slot open, an empty slot, or one that can't be read). */
  getState(): GameState | null;
  /** An online hike's room, or null to leave it (a joiner's copy goes with it). */
  setPort(port: OnlinePort | null): void;
  readonly online: OnlineCopy;
  /** Why the open slot's save couldn't be loaded, if it held one that couldn't. */
  readonly loadProblem: LoadFailure | null;
  /** True when the browser refused the most recent save. */
  lastSaveFailed(): boolean;
  /** The open slot, or null. */
  where(): SlotRef | null;
  /** Opens a slot: its save is loaded, and every change saves to it. */
  open(passId: string, slot: SlotPlace): void;
  /** Lets the open slot go. */
  close(): void;
  /** `then`: once it has happened (at once, but for a joiner's tap in an online hike). */
  dispatch(action: Action, then?: Then): DispatchResult;
  /**
   * Starts a new game in the open slot, replacing its save. With no slot
   * open, it plays without saving.
   */
  newGame(state: GameState): void;
  /** Hears every action that changed the game (the breadcrumbs note them). */
  listen(listener: ActionListener): () => void;
  subscribe(listener: () => void): () => void;
}

/**
 * An action that changed the game: the action, the game before and after it,
 * and in an online hike whose it was.
 */
export type ActionListener = (
  action: Action,
  before: GameState,
  after: GameState,
  by: PlayerIndex,
) => void;

const NO_HIKE = 'There’s no hike in progress.';
const IN_A_ROOM = 'Close the room first, then cash out from your trail slots.';

export function createGameStore({
  storage,
  hooks = {},
}: {
  storage: StorageLike | undefined;
  hooks?: GameStoreHooks;
}): GameStore {
  let at: SlotRef | null = null;
  /** The whole hike, everyone's windows in their places; and this device's look at it. */
  let state: GameState | null = null;
  let view: GameState | null = null;
  let port: OnlinePort | null = null;
  let problem: LoadFailure | null = null;
  let saveFailed = false;
  const listeners = new Set<() => void>();
  const actionListeners = new Set<ActionListener>();
  const tell = () => {
    for (const listener of listeners) listener();
  };

  const see = (next: GameState | null) => {
    state = next;
    view = next && isOnline(next) ? viewFor(next, port?.me ?? 0) : next;
  };

  const save = (next: GameState) => {
    saveFailed = !at || !writeSlot(storage, at.passId, at.slot, next);
  };

  /** An action that's allowed, on this copy: it's saved, and everyone here hears of it. */
  const apply = (action: Action, by: PlayerIndex) => {
    const before = view!;
    see(isOnline(state!) ? applyAs(state!, action, by) : applyAction(state!, action));
    const after = view!;
    if (at) {
      save(state!);
      hooks.changed?.(at, state!);
    }
    tell();
    for (const l of actionListeners) l(action, before, after, by);
    return { before, after };
  };

  return {
    getState: () => view,
    setPort(next) {
      port = next;
      // A joiner's hike is the host's: nothing of it stays here.
      if (!next && !at && state && isOnline(state)) state = null;
      see(state);
      tell();
    },
    online: {
      get: () => state,
      check: (action, by) => (state ? validateAs(state, action, by) : NO_HIKE),
      apply,
      replace(next) {
        see(next);
        problem = null;
        if (at) save(next);
        tell();
      },
    },
    get loadProblem() {
      return problem;
    },
    lastSaveFailed: () => saveFailed,
    where: () => at,
    open(passId, slot) {
      at = { passId, slot };
      const loaded = readSlot(storage, passId, slot);
      port = null;
      see(loaded.ok ? loaded.state : null);
      problem = !loaded.ok && loaded.reason !== 'empty' ? loaded.reason : null;
      saveFailed = false;
      hooks.opened?.(at, state);
      tell();
    },
    close() {
      at = null;
      port = null;
      see(null);
      problem = null;
      saveFailed = false;
      tell();
    },
    dispatch(action, then) {
      if (!state) return { ok: false, reason: NO_HIKE };
      // It would end the hike for everyone in the room (95, section 3.1).
      if (port && action.type === 'cashOut') return { ok: false, reason: IN_A_ROOM };
      if (port) {
        let now = false;
        const reason = port.act(action, (before, after) => {
          now = true;
          then?.(before, after);
        });
        if (reason) return { ok: false, reason };
        return now ? { ok: true } : { ok: true, later: true };
      }
      const reason = isOnline(state) ? validateAs(state, action, 0) : validateAction(state, action);
      if (reason) return { ok: false, reason };
      const { before, after } = apply(action, 0);
      then?.(before, after);
      return { ok: true };
    },
    newGame(next) {
      port = null;
      see(next);
      problem = null;
      save(next);
      if (at) hooks.started?.(at, next);
      tell();
    },
    listen(listener) {
      actionListeners.add(listener);
      return () => actionListeners.delete(listener);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
