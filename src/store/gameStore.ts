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
 */
import {
  applyAction,
  validateAction,
  type Action,
  type GameState,
  type LoadFailure,
} from '../engine';
import type { StorageLike } from './autosave';
import { readSlot, writeSlot, type SlotPlace } from './passes';

export type DispatchResult = { ok: true } | { ok: false; reason: string };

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
  dispatch(action: Action): DispatchResult;
  /**
   * Starts a new game in the open slot, replacing its save. With no slot
   * open, it plays without saving.
   */
  newGame(state: GameState): void;
  /**
   * The tutorial's sandbox (49-tutorial-gallery-and-rewards.md, section 9.3):
   * the open slot goes, and this game plays without saving or telling the
   * pass store. `open`, `newGame` and `close` end it.
   */
  play(state: GameState): void;
  /** Hears every action that changed the game (the tutorial waits on them). */
  listen(listener: ActionListener): () => void;
  subscribe(listener: () => void): () => void;
}

/** An action that changed the game: the action, and the game before and after it. */
export type ActionListener = (action: Action, before: GameState, after: GameState) => void;

export function createGameStore({
  storage,
  hooks = {},
}: {
  storage: StorageLike | undefined;
  hooks?: GameStoreHooks;
}): GameStore {
  let at: SlotRef | null = null;
  let state: GameState | null = null;
  let problem: LoadFailure | null = null;
  let saveFailed = false;
  /** The tutorial's sandbox: nothing saves. */
  let sandbox = false;
  const listeners = new Set<() => void>();
  const actionListeners = new Set<ActionListener>();
  const tell = () => {
    for (const listener of listeners) listener();
  };

  const save = (next: GameState) => {
    if (sandbox) return;
    saveFailed = !at || !writeSlot(storage, at.passId, at.slot, next);
  };

  return {
    getState: () => state,
    get loadProblem() {
      return problem;
    },
    lastSaveFailed: () => saveFailed,
    where: () => at,
    open(passId, slot) {
      sandbox = false;
      at = { passId, slot };
      const loaded = readSlot(storage, passId, slot);
      state = loaded.ok ? loaded.state : null;
      problem = !loaded.ok && loaded.reason !== 'empty' ? loaded.reason : null;
      saveFailed = false;
      hooks.opened?.(at, state);
      tell();
    },
    close() {
      sandbox = false;
      at = null;
      state = null;
      problem = null;
      saveFailed = false;
      tell();
    },
    dispatch(action) {
      if (!state) return { ok: false, reason: 'There’s no hike in progress.' };
      const reason = validateAction(state, action);
      if (reason) return { ok: false, reason };
      const before = state;
      state = applyAction(state, action);
      save(state);
      if (at) hooks.changed?.(at, state);
      tell();
      for (const l of actionListeners) l(action, before, state);
      return { ok: true };
    },
    newGame(next) {
      sandbox = false;
      state = next;
      problem = null;
      save(next);
      if (at) hooks.started?.(at, next);
      tell();
    },
    play(next) {
      sandbox = true;
      at = null;
      state = next;
      problem = null;
      saveFailed = false;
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
