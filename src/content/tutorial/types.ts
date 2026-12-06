/**
 * The tutorial's script as data (49-tutorial-gallery-and-rewards.md, section
 * 9): lessons, their subsections, and each subsection's steps of text boxes.
 *
 * - A **subsection** runs on one screen and starts from its `setup`, which
 *   builds what it needs from scratch, so jumping and rewinding are safe.
 * - A **step** is one or more boxes, shown one after another with ← BACK /
 *   NEXT and dots.
 * - A **box** can highlight targets (`data-tut` ids on the UI), bounce an
 *   arrow at the first one, and wait: for NEXT, a game action, or something
 *   done on a screen (flipping a card, placing a hiker…).
 * - Numbers in the text are `{tokens}`, filled from balance.ts (numbers.ts),
 *   so they always match the game.
 */
import type { Action } from '../../engine';

/** The screen a subsection runs on. */
export type TutScreen = 'menu' | 'select' | 'pack' | 'game';

/** Something done on a screen that isn't a game action. */
export type TutEvent =
  | 'flipCard'
  | 'cardOpen'
  | 'placeHiker'
  | 'pickTeam'
  | 'teamOpen'
  | 'unlock'
  | 'pack'
  | 'selectHiker'
  | 'prepare'
  | 'pickCrate'
  | 'claimCrates'
  | 'scavengeTake'
  | 'levelUp'
  | 'learnStep'
  | 'nightDone'
  | 'challengeDone'
  | 'opportunityDone';

/** What a box waits for before the tutorial moves on. */
export type TutWait =
  /** NEXT (or Enter). */
  | { kind: 'next' }
  /**
   * A game action, by one hiker or any. A list takes any of them (Rest: Sleep
   * or SLEEP ALL; an opportunity: played or closed).
   */
  | { kind: 'action'; action: Action['type'] | readonly Action['type'][]; hiker?: string }
  /** Something done on a screen (by one hiker, for some). */
  | { kind: 'event'; event: TutEvent; hiker?: string };

export interface TutBox {
  /** Plain instructions; `{tokens}` are numbers from balance.ts. */
  text: string;
  /** `data-tut` ids to highlight (cut out of the dim, with a glow ring). */
  targets?: readonly string[];
  /** A bouncing arrow at the first target. */
  arrow?: true;
  /** NEXT unless set. */
  wait?: TutWait;
  /** The screen takes every click (playing a minigame, a pop-up's own buttons). */
  free?: true;
  /** On the menu: Pick a Trail Slot shows. */
  view?: 'slots';
  /** Before this box, every hiker has their action again (to try something once more). */
  fresh?: true;
}

export type TutStep = readonly TutBox[];

export interface TutSubsection {
  /** "4.2". */
  id: string;
  title: string;
  screen: TutScreen;
  /** The setup that builds this subsection's start (tutorial/setups.ts). */
  setup: string;
  /**
   * Coming from the subsection before (not a jump), keep the screen as it is
   * instead of building the setup again: what was just done stays (the
   * picked hiker, the moves made). A jump still builds the setup.
   */
  carry?: true;
  steps: readonly TutStep[];
}

export interface TutLesson {
  /** 1 to 10. */
  n: number;
  /** "movement": kept on the pass when finished (`record.tutorials`). */
  id: string;
  name: string;
  /** The Tutorials window's line. */
  line: string;
  subsections: readonly TutSubsection[];
}
