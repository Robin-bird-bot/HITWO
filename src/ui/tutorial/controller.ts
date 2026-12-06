/**
 * The tutorial's controller (49-tutorial-gallery-and-rewards.md, sections
 * 9.3 and 9.4): where the run is, and what each change does to the screens.
 *
 * - **A new subsection** builds its start from scratch (setups.ts): a game
 *   goes in the store's sandbox (`gameStore.play`: no slot, nothing saved,
 *   no pass hooks); the menu, Hiker Select and packing close any game.
 * - **A box that tries something again** (`fresh`) gives everyone their
 *   action back first.
 * - **A lesson finished** goes on the pass (`record.tutorials`), the only
 *   thing the tutorial keeps.
 * - **Waits:** game actions come from `gameStore.listen`, the rest from the
 *   screens' `emitTut`.
 *
 * Changes happen here, outside React's render, and the screens read the
 * result (`useSyncExternalStore`).
 */
import { LESSONS } from '../../content/tutorial';
import { boxAt, hear, startRun, subAt, type TutRun } from '../../tutorial/run';
import { runSetup, type TutSetup } from '../../tutorial/setups';
import { gameStore, passStore } from '../app/gameStore';
import { onTut } from './bus';

export interface TutorialSnapshot {
  run: TutRun;
  setup: TutSetup;
}

export interface Tutorial {
  get(): TutorialSnapshot;
  subscribe(listener: () => void): () => void;
  /** Moves the run (NEXT, BACK, a jump…). */
  update(change: (run: TutRun) => TutRun): void;
  /** Leaving: the sandbox game goes, and nothing listens any more. */
  stop(): void;
}

/** Builds a subsection's start and puts it on the screens. */
function build(run: TutRun): TutSetup {
  const setup = runSetup(subAt(LESSONS, run).setup);
  if (setup.screen === 'game') gameStore.play(setup.state);
  else gameStore.close();
  return setup;
}

/** Everyone has their action again (a box that tries something once more). */
function freshen(): void {
  const s = gameStore.getState();
  if (!s) return;
  const copy = structuredClone(s);
  for (const h of copy.hikers) if (h.status === 'active') h.acted = false;
  gameStore.play(copy);
}

const samePos = (a: TutRun, b: TutRun) =>
  a.pos.lesson === b.pos.lesson &&
  a.pos.sub === b.pos.sub &&
  a.pos.step === b.pos.step &&
  a.pos.box === b.pos.box;

export function startTutorial(passId: string, only: number | null): Tutorial {
  const first = startRun(only);
  let snap: TutorialSnapshot = { run: first, setup: build(first) };
  const listeners = new Set<() => void>();

  const update = (change: (run: TutRun) => TutRun) => {
    const before = snap.run;
    const run = change(before);
    if (run === before) return;
    const setup = run.setupKey !== before.setupKey ? build(run) : snap.setup;
    if (!run.end && !samePos(run, before) && boxAt(LESSONS, run).fresh) freshen();
    for (const id of run.finished) {
      if (!before.finished.includes(id)) passStore.finishLesson(passId, id);
    }
    snap = { run, setup };
    for (const l of listeners) l();
  };

  const offGame = gameStore.listen((action) => {
    const hiker = 'hikerId' in action ? action.hikerId : undefined;
    update((r) =>
      hear(LESSONS, r, { kind: 'action', action: action.type, ...(hiker ? { hiker } : {}) }),
    );
  });
  const offScreens = onTut(({ event, hiker }) =>
    update((r) => hear(LESSONS, r, { kind: 'event', event, ...(hiker ? { hiker } : {}) })),
  );

  return {
    get: () => snap,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update,
    stop() {
      offGame();
      offScreens();
      gameStore.close();
    },
  };
}
