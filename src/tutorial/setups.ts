/**
 * Each tutorial subsection's start, built from scratch
 * (49-tutorial-gallery-and-rewards.md, section 9.3), so skipping and
 * rewinding are always safe. Pure: a fixed seed, then direct edits. Nothing
 * here is ever saved.
 *
 * The tutorial party (Claude's call, section 9.3): Wyatt, Mom, Finn and
 * Ellie, in the Meadow, each on their first path.
 */
import { BALANCE } from '../config/balance';
import { createGame, type GameState, type HikerSetup } from '../engine';
import { TREES_BY_HIKER } from '../content/trails/trees';
import { startingParty, type Starts } from '../ui/select/selection';

/** The tutorial hike's seed: the same trail every time. */
export const TUT_SEED = 4242;

/** Mom first: Mom is picked when the hike opens, so Movement can ask for Wyatt. */
export const TUT_PARTY = ['mom', 'wyatt', 'finn', 'ellie'] as const;

/** What a subsection starts on. */
export type TutSetup =
  | { screen: 'menu' }
  | { screen: 'select' }
  | { screen: 'pack'; seed: number; hikers: readonly HikerSetup[] }
  | { screen: 'game'; state: GameState };

/** Each hiker on their first path. */
export function tutorialStarts(): Starts {
  const starts: Record<string, string> = {};
  for (const id of TUT_PARTY) {
    const first = TREES_BY_HIKER.get(id)?.trees[0]?.id;
    if (first) starts[id] = first;
  }
  return starts;
}

export const tutorialParty = (): HikerSetup[] => startingParty([...TUT_PARTY], tutorialStarts());

/** The tutorial hike as it starts: Day 1 Morning, everyone on the trailhead. */
export const baseGame = (): GameState =>
  createGame({ seed: TUT_SEED, hikers: tutorialParty(), biome: 'meadow' });

/** No cards and no special spaces: moving only moves (nothing opens mid-lesson). */
export function quietTrail(state: GameState): GameState {
  const s = structuredClone(state);
  for (const tile of Object.values(s.section.tiles)) {
    if (tile.id === s.section.trailheadId || tile.id === s.section.checkpointId) continue;
    tile.quiet = true;
    tile.special = null;
    delete tile.revealedCard;
    delete tile.opportunity;
  }
  return s;
}

/** Every setup, by name. */
export const SETUPS: Readonly<Record<string, () => TutSetup>> = {
  menu: () => ({ screen: 'menu' }),
  select: () => ({ screen: 'select' }),
  pack: () => ({ screen: 'pack', seed: TUT_SEED, hikers: tutorialParty() }),
  /** The hike as it starts, cards and all. */
  start: () => ({ screen: 'game', state: baseGame() }),
  /** The hike as it starts, with a quiet trail to move on. */
  quiet: () => ({ screen: 'game', state: quietTrail(baseGame()) }),
  /** Everyone has acted this phase: the gold button shows. */
  acted: () => {
    const s = quietTrail(baseGame());
    for (const h of s.hikers) h.acted = true;
    return { screen: 'game', state: s };
  },
};

/** Runs a setup by name. */
export function runSetup(name: string): TutSetup {
  const make = SETUPS[name];
  if (!make) throw new Error(`No tutorial setup "${name}".`);
  return make();
}

/** The stats a hiker starts the tutorial with (full). */
export const START_STATS = BALANCE.stats.start;
