/**
 * The app's one game store and pass store: the game in the open hike slot,
 * autosaved to this browser after each action (CLAUDE.md rule 1), and the
 * trail passes that hold the slots (46-menu-and-trail-passes.md, section 3).
 */
import { useSyncExternalStore } from 'react';
import type { GameState } from '../../engine';
import { browserStorage } from '../../store/autosave';
import { createGameStore } from '../../store/gameStore';
import { createPassStore, type PassSnapshot } from '../../store/passStore';

const storage = browserStorage();

export const passStore = createPassStore({
  storage,
  now: () => new Date().toISOString(),
  rand: Math.random,
});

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
