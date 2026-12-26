/**
 * Skill Trails (docs/design/09-hikers.md; Phase 10.7): learning steps with
 * party points.
 *
 * - Every designed hiker has 2 or 3 trees of 3 or 4 steps
 *   (src/content/trails/trees.ts; 48-hikers-games-and-gallery.md, section 2).
 *   They start with one Tier 1 step, picked on the selection screen, free.
 * - A step costs points: Tier 2 [2], Tier 3 [3], Tier 4 [4], another tree's
 *   Tier 1 [2], unless it has its own cost. Tier 2 needs party level [2],
 *   Tier 3 [4], Tier 4 [6], and a step needs the step below it in the same
 *   tree. A shared Tier 4 (Double Trouble) needs both paths' Tier 3.
 * - Points are spent only at night or at a ranger station.
 * - An upgrade replaces the trait it upgrades: the hiker keeps one badge.
 *   `hiker.slots` lists the traits held (type `trail`), so every hook point
 *   reads them as it reads any trait.
 * - A toggle (Leash Puller) starts on and is switched with a free action.
 *   One that says so starts off (Minigame Master).
 * - **Levels** (26-fixes-and-wyatt-trees.md, section 5.1): a learned step
 *   with levels is pressed again to raise it, for [1] point a level. A level
 *   needs the one before it, not a higher party level.
 */
import { BALANCE } from '../config/balance';
import { difficultyOf } from '../config/difficulty';
import { TRAITS } from '../content/traits';
import {
  hasStep,
  joinedThird,
  levelCount,
  stepLevelOf,
  STEPS,
  TREES_BY_HIKER,
  type HikerTrees,
  type TrailStep,
  type Tree,
} from '../content/trails/trees';
import { playerOf, type PlayerIndex } from './coop';
import { effectContext, fireSwitchOn, queryContext } from './effects';
import { pushEvent } from './log';
import { addPoints, pointsOf } from './points';
import type { GameState, Hiker } from './types';
import { partyOf } from './xp';

const B = BALANCE.trails;

/** A designed hiker's trees, or none for everyone else. */
export const treesOf = (h: Pick<Hiker, 'characterId'>): HikerTrees | undefined =>
  h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;

/** Has this hiker learned this step? */
export const hasLearned = (h: Hiker, stepId: string): boolean =>
  !!h.trails?.learned.includes(stepId);

/**
 * The highest Skill Trail tier a hiker has learned a step in: 1 with none
 * (the golden and prismatic cards' medallion: 55-medium-fixes-caps-and-the-
 * shop.md, section 15.3).
 */
export function tierReached(h: Pick<Hiker, 'trails'>): number {
  let best = 1;
  for (const id of h.trails?.learned ?? []) best = Math.max(best, STEPS.get(id)?.step.tier ?? 1);
  return best;
}

/** The step a trait chain started from (Leash Puller III → Leash Puller). Toggles are kept by it. */
export function rootStep(stepId: string): string {
  let id = stepId;
  for (let guard = 0; guard < 5; guard++) {
    const up = STEPS.get(id)?.step.upgrades;
    if (!up) return id;
    id = up;
  }
  return id;
}

/**
 * The traits a hiker holds from their trees, in tree order: each step learned,
 * with an upgrade in place of the trait it upgrades.
 */
export function heldTraits(h: Hiker): string[] {
  const trees = treesOf(h);
  if (!trees || !h.trails) return [];
  const held: string[] = [];
  for (const tree of trees.trees) {
    for (const step of tree.steps) {
      if (!hasLearned(h, step.id)) continue;
      const at = step.upgrades ? held.indexOf(step.upgrades) : -1;
      if (at >= 0) held[at] = step.id;
      else held.push(step.id);
    }
  }
  return held;
}

/** The hiker's fixed traits, without any a learned step has ended (Unshriveled Heart; 85, section 6.1). */
export function fixedTraits(h: Hiker): string[] {
  const trees = treesOf(h);
  if (!trees?.fixed) return [];
  const ended = new Set(h.trails?.learned.map((id) => STEPS.get(id)?.step.ends));
  return trees.fixed.filter((id) => !ended.has(id));
}

/** Keeps `slots` in step with the trails: the fixed traits, then one `trail` slot per trait held. */
export function syncTrailSlots(h: Hiker): void {
  if (!h.trails) return;
  h.slots = [
    ...fixedTraits(h).map((traitId) => ({ type: 'U' as const, traitId })),
    ...heldTraits(h).map((traitId) => ({ type: 'trail' as const, traitId })),
  ];
}

/** Is this toggle on? Every toggle starts on. */
export const toggleOn = (h: Hiker, traitId: string): boolean =>
  !h.trails?.off?.includes(rootStep(traitId));

/** The tree a step is in, and the step below it (none for Tier 1). */
function placeOf(stepId: string): { step: TrailStep; tree: Tree; below?: TrailStep } | undefined {
  const found = STEPS.get(stepId);
  if (!found) return undefined;
  const below = found.tree.steps[found.step.tier - 2];
  return { step: found.step, tree: found.tree, ...(below ? { below } : {}) };
}

/** What a step costs: its own cost, or its tier's (a Tier 1 opens another tree). */
export function stepCost(step: TrailStep): number {
  if (step.cost !== undefined) return step.cost;
  if (step.tier === 2) return B.cost.tier2;
  if (step.tier === 3) return B.cost.tier3;
  if (step.tier === 4) return B.cost.tier4;
  return B.cost.openTree;
}

/**
 * What going up from this level of a step costs: the level's own cost
 * (Goldie's crafter steps: 1, 2, 3), or its step's tier (Wyatt, Dec 21; 80,
 * section 3). Another path's Tier I costs 2 to
 * open, but 1 a level, like any Tier I.
 */
export function levelUpCost(step: Pick<TrailStep, 'tier' | 'levels'>, level: number): number {
  return step.levels?.[level - 1]?.cost ?? B.cost.levelByTier[step.tier];
}

/** What a learned step's next level costs, or undefined when it's at its last level. */
export function levelCost(h: Hiker, stepId: string): number | undefined {
  const step = STEPS.get(stepId)?.step;
  const level = stepLevelOf(h, stepId);
  if (!step || level < 1 || level >= levelCount(step)) return undefined;
  return levelUpCost(step, level);
}

/** The party level a step needs (Tier 1: any). */
export const unlockLevel = (step: TrailStep): number =>
  step.tier === 1 ? 0 : B.unlockLevel[step.tier];

/**
 * Points are spent only at night or at a ranger station, and on a hike that
 * starts with points (Black Diamond; 56-custom-black-diamond-and-shop.md,
 * section 12), before anyone's first action.
 */
export const canSpendNow = (state: Readonly<GameState>, p: PlayerIndex = 0): boolean =>
  state.phase === 'night' || !!state.station || beforeFirstAction(state, p);

/**
 * Day 1's morning, before any hiker has acted, on a hike that started with
 * points. In co-op, before any of this player's has (97, section 7).
 */
export function beforeFirstAction(state: Readonly<GameState>, p: PlayerIndex = 0): boolean {
  return (
    difficultyOf(state).startPoints > 0 &&
    state.day === 1 &&
    state.phase === 'morning' &&
    state.sectionIndex === 0 &&
    !state.hikers.some((h) => h.acted && playerOf(state, h.id) === p)
  );
}

export const SPEND_WHEN = 'Learn at night or at a ranger station.';

/**
 * Why this hiker can't learn this step now, or undefined if they can.
 * `anyTime` leaves out the night-or-station rule (the window's planning view).
 */
export function learnReason(
  state: Readonly<GameState>,
  h: Hiker,
  stepId: string,
  { anyTime = false }: { anyTime?: boolean } = {},
): string | undefined {
  const trees = treesOf(h);
  const place = placeOf(stepId);
  if (!trees || !place || !h.trails || !hasStep(trees, stepId)) {
    return `${h.name} can’t learn that.`;
  }
  if (h.status === 'abandoned') return `${h.name} has left the hike.`;
  const player = playerOf(state, h.id);
  const points = pointsOf(state, player);
  if (hasLearned(h, stepId)) {
    // Pressed again: its next level, if it has one.
    const next = levelCost(h, stepId);
    if (next === undefined) {
      return levelCount(place.step) > 1 ? 'At its last level.' : 'Already learned.';
    }
    const block = learnBlock(state, h, stepId);
    if (block) return block;
    if (points < next) return `Needs ${next} point${next === 1 ? '' : 's'}.`;
    if (!anyTime && !canSpendNow(state, player)) return SPEND_WHEN;
    return undefined;
  }
  if (place.below && !hasLearned(h, place.below.id)) return `Learn ${place.below.name} first.`;
  // A shared Tier 4 needs the other path's Tier 3 too.
  const other = joinedThird(trees, place.step);
  if (other && !hasLearned(h, other.id)) return `Learn ${other.name} first.`;
  const full = needsFullReason(h, place.step);
  if (full) return full;
  const level = unlockLevel(place.step);
  if (partyOf(state).level < level) return `Needs party level ${level}.`;
  const block = learnBlock(state, h, stepId);
  if (block) return block;
  const cost = stepCost(place.step);
  if (points < cost) return `Needs ${cost} point${cost === 1 ? '' : 's'}.`;
  if (!anyTime && !canSpendNow(state, player)) return SPEND_WHEN;
  return undefined;
}

/** "Needs Red Nose III at Level 3." until the step it waits for is at its last level (85, section 5.2). */
export function needsFullReason(h: Hiker, step: TrailStep): string | undefined {
  const needs = step.needsFull ? STEPS.get(step.needsFull)?.step : undefined;
  if (!needs || stepLevelOf(h, needs.id) >= levelCount(needs)) return undefined;
  return needsFullWords(step);
}

/** The words of that lock, for a step that has one. */
export function needsFullWords(step: TrailStep): string | undefined {
  const needs = step.needsFull ? STEPS.get(step.needsFull)?.step : undefined;
  return needs && `Needs ${needs.name} at Level ${levelCount(needs)}.`;
}

/** The step's own reason it can't be learned or raised now (Golden Crafter: no type left to roll). */
function learnBlock(state: Readonly<GameState>, h: Hiker, stepId: string): string | undefined {
  return TRAITS[stepId]?.hooks?.learnBlock?.(queryContext(state as GameState, h));
}

/**
 * Learns a step: its points are paid (none for the starting step), the
 * hiker's traits update, and a step that gives something gives it now.
 */
export function learnStep(
  state: GameState,
  h: Hiker,
  stepId: string,
  { start = false }: { start?: boolean } = {},
): void {
  const place = placeOf(stepId);
  if (!place) return;
  if (hasLearned(h, stepId)) {
    raiseLevel(state, h, stepId);
    return;
  }
  const cost = start ? 0 : stepCost(place.step);
  h.trails ??= { learned: [] };
  h.trails.learned.push(stepId);
  syncTrailSlots(h);
  // A toggle that starts off (Minigame Master).
  if (place.step.kind === 'toggle' && place.step.startsOff) {
    h.trails.off = [...new Set([...(h.trails.off ?? []), rootStep(stepId)])];
  }
  if (cost) addPoints(state, playerOf(state, h.id), -cost);
  pushEvent(state, { kind: 'learned', hikerId: h.id, stepId, cost, ...(start ? { start } : {}) });
  TRAITS[stepId]?.hooks?.onLearn?.(effectContext(state, h), { start });
}

/** A learned step's next level: its points are paid, and it's logged. */
function raiseLevel(state: GameState, h: Hiker, stepId: string): void {
  const cost = levelCost(h, stepId);
  if (cost === undefined || !h.trails) return;
  const level = stepLevelOf(h, stepId) + 1;
  h.trails.levels = { ...h.trails.levels, [stepId]: level };
  addPoints(state, playerOf(state, h.id), -cost);
  pushEvent(state, { kind: 'learned', hikerId: h.id, stepId, cost, level });
  // A gift step pressed again gives again (Wink's Tinkerer: another blueprint).
  if (STEPS.get(stepId)?.step.kind === 'grant') {
    TRAITS[stepId]?.hooks?.onLearn?.(effectContext(state, h), { start: false });
  }
  // A step that rolls something new at each level (Golden Crafter).
  TRAITS[stepId]?.hooks?.onRaise?.(effectContext(state, h), { level });
}

/** Gives a designed hiker their trees, starting with one tree's Tier 1 (the first by default). */
export function startTrails(state: GameState, h: Hiker, startTree?: string): void {
  const trees = treesOf(h);
  if (!trees) return;
  h.moraleType ??= trees.moraleType;
  h.trails = { learned: [] };
  h.slots = [];
  const tree = trees.trees.find((t) => t.id === startTree) ?? trees.trees[0]!;
  learnStep(state, h, tree.steps[0]!.id, { start: true });
}

/**
 * Every point a hiker's Skill Trails took: each step learned (not the free
 * starting one) and each level above the first.
 */
export function pointsSpentOn(h: Hiker): number {
  const learned = h.trails?.learned ?? [];
  let spent = 0;
  for (const [i, id] of learned.entries()) {
    const place = placeOf(id);
    if (!place) continue;
    if (i > 0) spent += stepCost(place.step);
    const level = h.trails?.levels?.[id] ?? 1;
    for (let l = 1; l < level; l++) spent += levelUpCost(place.step, l);
  }
  return spent;
}

/**
 * Resets a hiker's Skill Trails (the Mysterious Pen; 37-item-tiers.md):
 * everything learned goes, the points come back to the party (in co-op, to
 * their player), and they start again from the step they started with. Returns the points refunded.
 */
export function resetTrails(state: GameState, h: Hiker): number {
  const refund = pointsSpentOn(h);
  const first = h.trails?.learned[0];
  const startTree = first ? placeOf(first)?.tree.id : undefined;
  addPoints(state, playerOf(state, h.id), refund);
  startTrails(state, h, startTree);
  return refund;
}

/** Switches a toggle trait (by any step of its chain). */
export function switchToggle(state: GameState, h: Hiker, traitId: string): void {
  const root = rootStep(traitId);
  h.trails ??= { learned: [] };
  const off = new Set(h.trails.off ?? []);
  const on = off.has(root);
  if (on) off.delete(root);
  else off.add(root);
  if (off.size) h.trails.off = [...off];
  else delete h.trails.off;
  pushEvent(state, { kind: 'toggled', hikerId: h.id, traitId, on });
  // Switched on: the step hears of it (Academic Weapon pays and inspires now).
  if (on) {
    fireSwitchOn(state, h, (id) => id.startsWith('trait:') && rootStep(id.slice(6)) === root);
  }
}

/** A toggle trait this hiker holds (it must be held to be switched). */
export const holdsToggle = (h: Hiker, traitId: string): boolean =>
  heldTraits(h).includes(traitId) && STEPS.get(traitId)?.step.kind === 'toggle';
