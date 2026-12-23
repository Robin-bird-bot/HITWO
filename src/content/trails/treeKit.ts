/**
 * The Skill Trails' types and the helpers their data is written with
 * (trees.ts and the Dec 5 hikers' files). Kept apart from trees.ts so the
 * hikers' files can use them while trees.ts gathers every hiker.
 */
import { BALANCE } from '../../config/balance';
import type { ClassId, MoraleTypeId } from '../../engine/types';
import { treeName } from '../classes';

export const B = BALANCE.trails;
export const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Always on, a button with limited uses, a switch, or a gift when learned. */
export type StepKind = 'passive' | 'usable' | 'toggle' | 'grant';

/** A step's tier: 4 is the long path's last stop (48-hikers-games-and-gallery.md, section 2). */
export type StepTier = 1 | 2 | 3 | 4;

/**
 * The levels a hiker has learned, by step id, as a step's words read them
 * (58-hikers-unlocks-and-crafters.md, section 11): a step not learned counts
 * as Level 1.
 */
export type LevelOf = (stepId: string) => number;

/**
 * A step's words (58, section 11): written out, or built from the levels the
 * hiker has learned, so an upgrade never assumes the step below is at its top
 * level. A function is called with the hiker's levels; with no hiker (a
 * hiker's card before a hike, a generic list) every step counts as Level 1.
 */
export type Words = string | ((lv: LevelOf) => string);

export interface TrailStep {
  id: string;
  tier: StepTier;
  name: string;
  step: 'new' | 'upgrade';
  kind: StepKind;
  /** An upgrade: the step whose trait it replaces. */
  upgrades?: string;
  /** What it does (every kind but toggles). */
  text?: Words;
  /** A toggle: what it does when on, and when off. */
  on?: Words;
  off?: Words;
  /**
   * Parts of the text that changed from the tier before (exact substrings of
   * text, on or off), read with the same levels as the words.
   */
  changed?: readonly Words[];
  /** A gift picked at the start of a run reads like this. */
  startText?: string;
  /** "1 per day", for a usable step. */
  uses?: string;
  /** Its own cost in points, when it isn't the tier's (Wyatt wants per-step costs later). */
  cost?: number;
  /**
   * Levels past the first (26-fixes-and-wyatt-trees.md, section 5.1): once
   * learned, pressing the step again raises it to the next one.
   */
  levels?: readonly StepLevel[];
  /** A toggle that starts off (Minigame Master); every other toggle starts on. */
  startsOff?: true;
  /**
   * A step that rolls something for the hiker as it's learned and raised
   * (Golden Crafter's item types; 55, section 32): the tier the types are
   * at, and the step whose rolls an upgrade shows (its own when left out).
   * Skill Trails lists what the hiker rolled ("Tier II: Food, Tools").
   */
  rolls?: { tier: string; from?: string };
  /**
   * A Tier 4 shared by two paths (Boss & Gracie's Double Trouble): the other
   * path's id. It sits at the end of both, where they meet, and needs both
   * paths' Tier 3.
   */
  joins?: string;
  /**
   * The step that has to be at its last level before this one can be learned
   * (Red Nose IV: Red Nose III at Level 3; 85, section 5.2).
   */
  needsFull?: string;
  /** Learning this ends one of the hiker's fixed traits (Unshriveled Heart; 85, section 6.1). */
  ends?: string;
}

/** A step's next level: what it does then, the words that changed, and its cost. */
export interface StepLevel {
  text?: Words;
  /** A toggle: what it does when on (and off, if that changes too). */
  on?: Words;
  off?: Words;
  /** Parts of this level's text that changed from the level before. */
  changed?: readonly Words[];
  /** Its own cost in points, when it isn't its step's tier (BALANCE.trails.cost.levelByTier). */
  cost?: number;
}

/** How many levels a step has (1 for a step without levels). */
export const levelCount = (step: Pick<TrailStep, 'levels'>): number =>
  1 + (step.levels?.length ?? 0);

/** The level a hiker has a step at: 0 when not learned, 1 when learned, more when pressed again. */
export function stepLevelOf(
  h: { trails?: { learned: readonly string[]; levels?: Partial<Record<string, number>> } },
  stepId: string,
): number {
  if (!h.trails?.learned.includes(stepId)) return 0;
  return h.trails.levels?.[stepId] ?? 1;
}

/**
 * A repeatable step with nothing left to give (Follows the Instructions: every
 * blueprint of its tier known; 58, section 4): its `learnBlock`, which the
 * Skill Trails button shows as its label, greyed.
 */
export const ALL_KNOWN = 'ALL KNOWN';

/** No hiker known (a hiker's card before a hike, a generic list): every step at Level 1. */
export const LEVEL_ONE: LevelOf = () => 1;

/** A hiker's learned levels, as their steps' words read them (a step not learned is Level 1). */
export function levelsOf(h?: {
  trails?: { learned: readonly string[]; levels?: Partial<Record<string, number>> };
}): LevelOf {
  return h ? (stepId) => Math.max(1, stepLevelOf(h, stepId)) : LEVEL_ONE;
}

/**
 * Words that read another step's learned level (58, section 11), for a tree
 * file: `fromLevel('madeline-academic-t1', (l) => psychXp(l))`.
 */
export const fromLevel =
  (stepId: string, words: (level: number) => string) =>
  (lv: LevelOf): string =>
    words(lv(stepId));

/** A step's words for one hiker at one level: plain strings, ready to show. */
export interface StepWords {
  text?: string;
  on?: string;
  off?: string;
  /** What changed from the tier or level before, as exact substrings of the words. */
  changed?: readonly string[];
}

/** One piece of words, read with a hiker's levels. */
export const wordsOf = (w: Words | undefined, lv: LevelOf): string | undefined =>
  typeof w === 'function' ? w(lv) : w;

const changedOf = (c: readonly Words[] | undefined, lv: LevelOf): readonly string[] | undefined =>
  c?.map((w) => wordsOf(w, lv) ?? '');

/**
 * A step's words at a level (1 is the step itself), read with the hiker's
 * learned levels (58, section 11; Level 1 for every step when no hiker is
 * known). Every screen that shows a step's words reads them through here.
 */
export function atLevel(
  step: Pick<TrailStep, 'text' | 'on' | 'off' | 'changed' | 'levels'>,
  level: number,
  lv: LevelOf = LEVEL_ONE,
): StepWords {
  const extra = level > 1 ? step.levels?.[level - 2] : undefined;
  const text = wordsOf(extra?.text ?? step.text, lv);
  const on = wordsOf(extra?.on ?? step.on, lv);
  const off = wordsOf(extra?.off ?? step.off, lv);
  const changed = changedOf(extra ? extra.changed : step.changed, lv);
  return {
    ...(text ? { text } : {}),
    ...(on ? { on } : {}),
    ...(off ? { off } : {}),
    ...(changed ? { changed } : {}),
  };
}

/** A step with its words resolved for a hiker and level, as a screen holds it. */
export type WordedStep = Omit<TrailStep, keyof StepWords> & StepWords;

/**
 * A step with its words at a level for a hiker. A level with no highlights of
 * its own keeps the step's (as the Skill Trails window always has).
 */
export function worded(step: TrailStep, level: number, lv: LevelOf = LEVEL_ONE): WordedStep {
  const words = atLevel(step, level, lv);
  const changed = words.changed ?? changedOf(step.changed, lv);
  return {
    ...step,
    text: words.text,
    on: words.on,
    off: words.off,
    changed,
  };
}

export interface Tree {
  id: string;
  cls: ClassId;
  /** "Leader Trail". */
  name: string;
  /** 3 steps, or 4 with a Tier 4 (a shared Tier 4 sits in the first of its two paths). */
  steps: readonly TrailStep[];
}

export interface HikerTrees {
  /** The roster id. */
  hikerId: string;
  moraleType: MoraleTypeId;
  /** 2 or 3 paths. A path can be shared with another hiker (Nose for Trouble). */
  trees: readonly Tree[];
  /**
   * Traits built into the hiker, always on, not steps: their ids, shown at the
   * top of their Skill Trails (Two Sizes Too Small; 85, section 6.1).
   */
  fixed?: readonly string[];
}

/**
 * A path, named for its class. Where a hiker has two or three of one class,
 * each is named for its first step instead (Feaster Path; 85, section 1).
 */
export const tree = (
  id: string,
  cls: ClassId,
  steps: readonly TrailStep[],
  name: string = treeName(cls),
): Tree => ({
  id,
  cls,
  name,
  steps,
});

/** A step, its id from the tree's and its tier. */
export const step =
  (treeId: string) =>
  (tier: StepTier, name: string, rest: Omit<TrailStep, 'id' | 'tier' | 'name'>): TrailStep => ({
    id: `${treeId}-t${tier}`,
    tier,
    name,
    ...rest,
  });

/** A level's words, with the part that changed highlighted. */
export const lv = (text: Words, changed?: Words): StepLevel => ({
  text,
  ...(changed ? { changed: [changed] } : {}),
});
/** A toggle's level: its on and off words. */
export const lvt = (on: Words, off: Words, changed?: Words): StepLevel => ({
  on,
  off,
  ...(changed ? { changed: [changed] } : {}),
});
/** The words for a value at a step's level, from a BALANCE array. */
export const at = (values: readonly number[], level: number): number =>
  values[Math.min(level, values.length) - 1] ?? 0;

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

/** An item type as a rolled step names it (Golden Crafter: "Goldie crafts Food at Tier II!"). */
export const TYPE_WORDS: Readonly<Record<string, string>> = {
  tool: 'Tools',
  clothes: 'Clothes',
  food: 'Food',
  shelter: 'Shelter',
};

/**
 * What a rolling step rolled for this hiker, as Skill Trails lists it ("Tier
 * II: Food, Tools"), or nothing before the first roll.
 */
export function rolledNote(
  h: { trails?: { rolled?: Partial<Record<string, readonly string[]>> } },
  step: Pick<TrailStep, 'id' | 'rolls'>,
): string | undefined {
  if (!step.rolls) return undefined;
  const values = h.trails?.rolled?.[step.rolls.from ?? step.id] ?? [];
  if (!values.length) return undefined;
  return `Tier ${step.rolls.tier}: ${values.map((v) => TYPE_WORDS[v] ?? v).join(', ')}`;
}

/**
 * Chef, Smith and Architect Paths (Gdog, Wink, Erin, Anni, Ben): a tier of a type, from Quality 2 or
 * less, then 3 or less, then any Quality (37-item-tiers.md, section 3).
 */
export function crafts(
  at3: ReturnType<typeof step>,
  who: string,
  what: string,
  names: readonly [string, string, string],
): [TrailStep, TrailStep, TrailStep] {
  const QL = B.qualityLimit;
  const limit = (q: number) => (q >= 5 ? 'any Quality' : `Quality ${q} or less`);
  // An upgrade is written out (42-phase-12e.md, section 11): the tier below at the level the
  // hiker has learned it (58, section 11), then the new one.
  const one = (tier: number, roman: string, name: string, upgrades?: string): TrailStep => {
    const words = (q: number): Words =>
      upgrades
        ? (lv) =>
            `${who} can craft Tier ${ROMAN[tier]} ${what} at ${limit(at(QL, lv(upgrades)))}, and Tier ${roman} ${what} at ${limit(q)}.`
        : `${who} can craft Tier ${roman} ${what} at ${limit(q)}.`;
    // The new tier's part, so a highlight never lands on the tier below's same words.
    const mark = (q: number) => (upgrades ? `Tier ${roman} ${what} at ${limit(q)}` : limit(q));
    return at3(tier as 1 | 2 | 3, name, {
      step: upgrades ? 'upgrade' : 'new',
      kind: 'passive',
      ...(upgrades ? { upgrades, changed: [mark(QL[0]!)] } : {}),
      text: words(QL[0]!),
      levels: [lv(words(QL[1]!), mark(QL[1]!)), lv(words(QL[2]!), mark(QL[2]!))],
    });
  };
  const a = one(1, 'II', names[0]);
  const b = one(2, 'III', names[1], a.id);
  const c = one(3, 'IV', names[2], b.id);
  return [a, b, c];
}
