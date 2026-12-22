/**
 * The booklet demos' own games (78-the-booklet.md, section 6): each demo's
 * small game, built from `demoState` and changed only with the engine's
 * `applyAction`. It never touches the app's game store, the pass or a save;
 * leaving the page throws it away. The drawn parts are in `DemoParts.tsx`.
 */
import { createContext, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { applyAction, type Action, type GameState } from '../../../engine';

export interface DemoGame {
  state: GameState;
  /** An action through the engine, as the game sends it. */
  dispatch(action: Action): void;
  /** Several in a row (a move, then the turn back). */
  dispatchAll(actions: readonly Action[]): void;
  /** Starts it over (RESET). */
  reset(): void;
  /** Another game in its place (the scavenge demo's other nodes). */
  start(state: GameState): void;
}

/** The demo's own game: `init` builds it, the engine changes it. */
export function useDemoGame(init: () => GameState): DemoGame {
  const [state, setState] = useState(init);
  const initRef = useRef(init);
  useLayoutEffect(() => {
    initRef.current = init;
  });
  const dispatch = useCallback((action: Action) => setState((s) => applyAction(s, action)), []);
  const dispatchAll = useCallback(
    (actions: readonly Action[]) => setState((s) => actions.reduce(applyAction, s)),
    [],
  );
  const reset = useCallback(() => setState(initRef.current()), []);
  return { state, dispatch, dispatchAll, reset, start: setState };
}

/** Where a demo's windows go: the booklet's window layer, on its stage. */
export const DemoWindowLayer = createContext<HTMLElement | null>(null);

/**
 * The page's own layer, over its words and its demo, for a demo that draws
 * across both (Meet the Hikers' callout lines). Null when the demo is on its
 * own (a phone's full screen).
 */
export const PageLayer = createContext<HTMLElement | null>(null);

/**
 * The page's numbered steps, for a demo that lights one (Starting a Hike,
 * 81, section 7, `pass`): the lit step's place in the list, and lighting one.
 */
export interface LitStep {
  step: number | null;
  light(step: number | null): void;
}
export const LitStepContext = createContext<LitStep>({ step: null, light: () => undefined });
