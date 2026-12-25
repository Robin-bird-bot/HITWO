/**
 * The app's one game store and pass store: the game in the open hike slot,
 * autosaved to this browser after each action (CLAUDE.md rule 1), and the
 * trail passes that hold the slots (46-menu-and-trail-passes.md, section 3).
 */
import { useSyncExternalStore } from 'react';
import type { Action, GameState } from '../../engine';
import { browserStorage } from '../../store/autosave';
import { createGameStore } from '../../store/gameStore';
import { PASSES_KEY } from '../../store/passes';
import { createPassStore, type PassSnapshot } from '../../store/passStore';
import { debugEnabled } from '../debug/debugEnabled';

const storage = browserStorage();

export const passStore = createPassStore({
  storage,
  now: () => new Date().toISOString(),
  rand: Math.random,
});

// Another window of this browser (Play Together tried in two) saved the passes.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === PASSES_KEY) passStore.reload();
  });
}

export const gameStore = createGameStore({ storage, hooks: passStore.gameHooks });

/** The game in progress, re-rendering whenever it changes. */
export function useGame(): GameState | null {
  return useSyncExternalStore(gameStore.subscribe, gameStore.getState);
}

/**
 * The passes on this computer, re-rendering whenever they change. The same
 * snapshot serves a server render (the end screen's tests render its safe board).
 */
export function usePasses(): PassSnapshot {
  return useSyncExternalStore(passStore.subscribe, passStore.getSnapshot, passStore.getSnapshot);
}

/**
 * With the debug tools on, the store on `window.__hitw` for measuring scripts:
 * the audit reaches the hike's windows by the debug ops (71-phone-select-and-
 * audit.md, section 7). Nothing reads it in the game.
 */
if (typeof window !== 'undefined' && debugEnabled()) {
  (window as unknown as { __hitw?: unknown }).__hitw = {
    dispatch: (action: Action) => gameStore.dispatch(action),
    state: () => gameStore.getState(),
    passes: () => passStore.getSnapshot(),
  };
}
