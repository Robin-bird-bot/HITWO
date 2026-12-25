/**
 * What each game gives the challenge pop-up (docs/design/20-challenge-popup.md,
 * section 6): How to play, Controls, chips, the bars, per-hiker values,
 * Prepare rows, and its random version pinned before the pop-up opens.
 */
import type { Option } from '../prepare';
import type { MinigameSettings } from '../types';

/** How to play, in pieces: the red one is what costs you. */
export interface Phrase {
  text: string;
  red?: true;
}

/** One input in a Controls row: a keycap, a mouse or a finger with a word, or "or". */
export type Input = { key: string } | { mouse: string } | { finger: string } | 'or';

export interface ControlRow {
  /** In the pixel font: MOVE, TAP, PICK. */
  action: string;
  inputs: readonly Input[];
  /** Only in some versions of the game (Build-a-Tent's flashlight, in the dark). */
  onlyIf?(settings: MinigameSettings): boolean;
}

/** A game's control rows for this version of it. */
export const rowsFor = (
  rows: readonly ControlRow[],
  settings?: MinigameSettings,
): readonly ControlRow[] => rows.filter((r) => !r.onlyIf || !settings || r.onlyIf(settings));

/**
 * One input in a Controls row in Phone mode (60-phone-controls.md, section
 * 7): a stick, a button, a swipe or a gesture (each drawn with its icon), a
 * finger with its words, or "or".
 */
export type TouchInput =
  | { stick: 'LEFT' | 'RIGHT' }
  | { button: string }
  | { swipe: string }
  | { gesture: string }
  | { finger: string }
  | 'or';

/** A Controls row in Phone mode: shown instead of the computer's rows, never with them. */
export interface PhoneRow {
  action: string;
  inputs: readonly TouchInput[];
  /** Only with this pick of the pop-up's switch. */
  when?: string;
  /** Only in some versions of the game (Find the Object's dark modes, Safari at night). */
  onlyIf?(settings: MinigameSettings): boolean;
}

/** A game's phone rows for the switch's pick and this version of the game (all versions without settings). */
export function phoneRowsFor(
  rows: readonly PhoneRow[],
  choice: string,
  settings?: MinigameSettings,
): PhoneRow[] {
  return rows.filter(
    (r) => (!r.when || r.when === choice) && (!r.onlyIf || !settings || r.onlyIf(settings)),
  );
}

/**
 * The pop-up's switch in Phone mode (section 7): a pill on its Controls row
 * (STICK / DRAG), with a line saying what the lit pick does. The first pick
 * is the default; the pick is remembered per game (`hitwo.controls.<id>`).
 */
export interface PhoneSwitch {
  /** The row it sits on: MOVE, LIGHT. */
  action: string;
  picks: readonly { id: string; word: string; line: string }[];
}

export type BarKind = 'level' | 'count' | 'time';

/** A bar (section 3): the value from the tier and settings, and after Prepare. */
export interface Bar {
  id: string;
  label: string;
  kind: BarKind;
  base: number;
  value: number;
  /** Segments in all (a level: 10; a count: the most it can be; time: one per `per` seconds). */
  max: number;
  /** Time: seconds a segment. */
  per?: number;
  /** How the value reads, when it isn't just the number ("5×5"). */
  display?(v: number): string;
  /**
   * A line instead of a bar: what it lists, in words, in place of the track
   * and the value (Rafting's THINGS: "ROCKS · RAPIDS · LOGS").
   */
  list?: string;
}

/** A rule line under How to play (section 1.1): only lines that apply, with a tier tag when the tier is why. */
export interface RuleLine {
  text: readonly Phrase[];
  /** "FROM TIER II", "TIER III AND UP". */
  when?: string;
}

/** Per-hiker values (LIVES, BAR): hearts or pips per hiker, and the per-hiker effect that adds to them. */
export interface PerHiker {
  label: string;
  kind: 'hearts' | 'pips';
  /** Each hiker's value before Prepare. */
  base: number;
  /** The per-hiker effect's setting (it lists the hikers who got it), and how much each adds. */
  param: string;
  step: number;
  /** Pips: how a value reads ("2.5 S"). */
  format?(v: number): string;
}

/** What failing costs, for a test challenge (a real one brings its own). */
export interface IfFail {
  who: 'each' | 'everyone';
  label: string;
  value: string;
}

export interface GamePopup {
  /** The main text (section 1.1), with this run's numbers after Prepare. */
  howToPlay(settings: MinigameSettings): Phrase[];
  /** The rule lines that apply to this run, at most [4]. */
  rules(settings: MinigameSettings): RuleLine[];
  controls: readonly ControlRow[];
  /** Phone mode's Controls rows (60, section 7); the computer's show until a game has them. */
  phoneControls?: readonly PhoneRow[];
  /** Phone mode's switch (the flashlight games and Dodge). */
  phoneSwitch?: PhoneSwitch;
  /**
   * Phone mode's How to play and rule lines, for a game whose own name keys
   * (60, sections 8.4 and 8.5); the computer's show when left out.
   */
  phoneHowToPlay?(settings: MinigameSettings): Phrase[];
  phoneRules?(settings: MinigameSettings): RuleLine[];
  /** After the game's own chip and its category: how long, how hikers take part, the version. */
  chips(settings: MinigameSettings): string[];
  ifFail: readonly IfFail[];
  /** The bars, from the settings with Prepare applied (a Prepare setting missing means none). */
  bars(settings: MinigameSettings): Bar[];
  perHiker?(settings: MinigameSettings): PerHiker | null;
  /** Every Prepare option it could offer (`onlyIf` says which apply this run); the pop-up groups them into cost cards. */
  options(settings: MinigameSettings): Option[];
  /**
   * Pins a random version (night, fog) from the run's seed, so the pop-up,
   * the demo and the game all agree. Returns settings to merge in.
   */
  version?(settings: MinigameSettings, seed: number): MinigameSettings;
}
