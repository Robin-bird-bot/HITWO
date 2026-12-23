/**
 * What the Skill Trails window shows for one hiker (Phase 10.7,
 * docs/mockups/skill-trails/): their 3 trees, each step's state, its cost or
 * the party level it needs, and why Learn is greyed out. Pure, so it's easy
 * to test.
 *
 * - **Learned:** solid, glowing trail; bright badge.
 * - **Can learn now** (`open`): the step below is learned and the party level
 *   is high enough. Moving dashes, a pulsing badge, and its cost.
 * - **Not yet:** dark dashes, a dim badge, and the party level it needs.
 * - **Levels** (26-fixes-and-wyatt-trees.md, section 5.1): a learned step
 *   with levels shows pips (●○○) and can be pressed again for the next one.
 */
import { CLASS_COLORS } from '../../content/classes';
import { rolledNote } from '../../content/trails/treeKit';
import {
  atLevel,
  LEVEL_ONE,
  levelCount,
  levelsOf,
  stepLevelOf,
  TREES_BY_HIKER,
  worded,
  type LevelOf,
  type StepWords,
  type TrailStep,
  type Tree,
  type WordedStep,
} from '../../content/trails/trees';
import {
  hasLearned,
  learnReason,
  levelCost,
  partyOf,
  stepCost,
  treesOf,
  unlockLevel,
  type GameState,
  type Hiker,
} from '../../engine';
import { fixedTraits, levelUpCost, needsFullReason, needsFullWords } from '../../engine/trails';
import { TRAITS } from '../../content/traits';
import { stepLook, type StepLook } from './stepLook';

export type StepState = 'learned' | 'open' | 'notYet';

export interface StepView {
  /** The step with its words at the hiker's level, read with their learned levels (58, section 11). */
  step: WordedStep;
  /** The step as written (its words at level 1, and every level after). */
  base: TrailStep;
  /** The hiker's learned levels, as the step's words read them (Level 1 for all, with no hiker). */
  lvOf: LevelOf;
  look: StepLook;
  state: StepState;
  cost: number;
  /** The party level it needs, when the party isn't there yet. */
  needLevel?: number;
  /** The step it waits for, at its last level: "Needs Red Nose III at Level 3." (85, section 5.2). */
  needs?: string;
  /** Why Learn (or the next level) is greyed out right now, if it is. */
  reason?: string;
  /** Its levels: the hiker's (0 before it's learned) and how many it has. */
  level: number;
  levels: number;
  /** A learned step's next level: its words and its cost. */
  next?: { step: WordedStep; cost: number };
  /** What a rolling step rolled for the hiker (Golden Crafter): "Tier II: Food, Tools". */
  note?: string;
}

export interface TreeView {
  tree: Tree;
  color: string;
  steps: StepView[];
}

/** A trait built into a hiker, shown as a line over their trails (85, section 6.1). */
export interface FixedLine {
  id: string;
  name: string;
  text: string;
  /** The step that ended it (Unshriveled Heart), when it's off. */
  endedBy?: string;
}

/** The traits built into this hiker; with a hiker on a hike, whether a step has ended one. */
export function fixedLines(hikerId: string, hiker?: Hiker): FixedLine[] {
  const trees = TREES_BY_HIKER.get(hikerId);
  const on = hiker ? fixedTraits(hiker) : (trees?.fixed ?? []);
  return (trees?.fixed ?? []).flatMap((id): FixedLine[] => {
    const t = TRAITS[id];
    if (!t) return [];
    const ender = on.includes(id)
      ? undefined
      : trees?.trees.flatMap((tree) => tree.steps).find((s) => s.ends === id);
    return [{ id, name: t.name, text: t.text, ...(ender ? { endedBy: ender.name } : {}) }];
  });
}

export function trailsView(state: GameState, hiker: Hiker): TreeView[] {
  const trees = treesOf(hiker);
  if (!trees) return [];
  const party = partyOf(state);
  const lvOf = levelsOf(hiker);
  return trees.trees.map((tree) => ({
    tree,
    color: CLASS_COLORS[tree.cls],
    steps: tree.steps.map((base, i): StepView => {
      const look = stepLook(base.id)!;
      const levels = levelCount(base);
      const level = stepLevelOf(hiker, base.id);
      const step = worded(base, Math.max(1, level), lvOf);
      const note = rolledNote(hiker, base);
      if (hasLearned(hiker, base.id)) {
        const nextCost = levelCost(hiker, base.id);
        const reason = nextCost === undefined ? undefined : learnReason(state, hiker, base.id);
        return {
          step,
          base,
          lvOf,
          look,
          state: 'learned',
          cost: stepCost(base),
          level,
          levels,
          ...(nextCost !== undefined
            ? { next: { step: worded(base, level + 1, lvOf), cost: nextCost } }
            : {}),
          ...(reason ? { reason } : {}),
          ...(note ? { note } : {}),
        };
      }
      const cost = stepCost(base);
      const below = tree.steps[i - 1];
      const need = unlockLevel(step);
      const needs = needsFullReason(hiker, base);
      const open = (!below || hasLearned(hiker, below.id)) && party.level >= need && !needs;
      const reason = learnReason(state, hiker, step.id);
      return {
        step,
        base,
        lvOf,
        look,
        state: open ? 'open' : 'notYet',
        cost,
        level,
        levels,
        ...(party.level < need ? { needLevel: need } : {}),
        ...(needs ? { needs } : {}),
        ...(reason ? { reason } : {}),
        ...(note ? { note } : {}),
      };
    }),
  }));
}

/**
 * A hiker's trails before any hike (41-phase-12d.md, section 2): the select
 * screen's Paths window, look only. Nothing is learned; each Tier I is open
 * (a starting trait), and each step past it waits behind its party level's gate.
 */
export function previewView(hikerId: string): TreeView[] {
  const trees = TREES_BY_HIKER.get(hikerId);
  if (!trees) return [];
  return trees.trees.map((tree) => ({
    tree,
    color: CLASS_COLORS[tree.cls],
    steps: tree.steps.map((base, i): StepView => {
      const step = worded(base, 1);
      const need = unlockLevel(step);
      const needs = needsFullWords(base);
      return {
        step,
        base,
        lvOf: LEVEL_ONE,
        look: stepLook(base.id)!,
        state: i === 0 ? 'open' : 'notYet',
        cost: stepCost(base),
        level: 0,
        levels: levelCount(base),
        ...(need > 0 ? { needLevel: need } : {}),
        ...(needs ? { needs } : {}),
      };
    }),
  }));
}

/**
 * How many steps (or next levels) this hiker could learn with the party's
 * points: the picker's "2 STEPS TO LEARN". `anyTime` counts by day too.
 */
export function stepsToLearn(state: GameState, hiker: Hiker, anyTime = false): number {
  const trees = treesOf(hiker);
  if (!trees) return 0;
  return trees.trees
    .flatMap((t) => t.steps)
    .filter((step) => !learnReason(state, hiker, step.id, { anyTime })).length;
}

/** The step to show first: the first one that can be learned now, else the first learned. */
export function firstStep(view: readonly TreeView[]): string | undefined {
  const all = view.flatMap((t) => t.steps);
  return (
    all.find((s) => s.state === 'open' && !s.reason)?.step.id ??
    all.find((s) => s.state === 'open')?.step.id ??
    all.find((s) => s.state === 'learned')?.step.id ??
    all[0]?.step.id
  );
}

/**
 * A level box's look (47-opportunities-and-new-challenges.md, section 15.2):
 * learned (greyed out), the next one to learn (highlighted gold), or later
 * (dashed, with a lock).
 */
export type LevelState = 'learned' | 'next' | 'later';

/** One of a step's levels, as the sidebar lists them (42-phase-12e.md, section 11). */
export interface LevelCard {
  n: number;
  /** Its words at this level, with what's new marked. */
  words: StepWords & Pick<TrailStep, 'kind'>;
  /** ✓ LEARNED, NEXT · 1 POINT, or just its cost ("1 POINT"); none on the look-only window. */
  chip?: string;
  /**
   * Every level up to the hiker's is learned; the first one past it (level 1
   * for a step not learned) is next; the rest are later.
   */
  state: LevelState;
}

const points = (n: number) => `${n} POINT${n === 1 ? '' : 'S'}`;

/** Every level of a step, for the sidebar: its words, what's new, and where the hiker is. */
export function levelCards(view: StepView, lookOnly = false): LevelCard[] {
  const { base, level, levels } = view;
  return Array.from({ length: levels }, (_, i): LevelCard => {
    const n = i + 1;
    const cost = n === 1 ? view.cost : levelUpCost(base, n - 1);
    const state: LevelState = n <= level ? 'learned' : n === level + 1 ? 'next' : 'later';
    const chip = lookOnly
      ? undefined
      : state === 'learned'
        ? '✓ LEARNED'
        : state === 'next'
          ? `NEXT · ${points(cost)}`
          : points(cost);
    return {
      n,
      words: { kind: base.kind, ...atLevel(base, n, view.lvOf) },
      ...(chip ? { chip } : {}),
      state,
    };
  });
}

/** A step's text in parts, with the parts that changed from the tier before marked (shown in yellow). */
export function marked(
  text: string,
  changed: readonly string[] = [],
): { text: string; changed: boolean }[] {
  const parts: { text: string; changed: boolean }[] = [];
  let rest = text;
  while (rest) {
    let at = -1;
    let hit = '';
    for (const c of changed) {
      const i = rest.indexOf(c);
      if (i >= 0 && (at < 0 || i < at || (i === at && c.length > hit.length))) {
        at = i;
        hit = c;
      }
    }
    if (at < 0 || !hit) {
      parts.push({ text: rest, changed: false });
      break;
    }
    if (at > 0) parts.push({ text: rest.slice(0, at), changed: false });
    parts.push({ text: hit, changed: true });
    rest = rest.slice(at + hit.length);
  }
  return parts;
}
