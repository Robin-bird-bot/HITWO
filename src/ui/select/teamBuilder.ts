/**
 * The Team Builder (49-tutorial-gallery-and-rewards.md, section 4): a lineup
 * of four classes (a blank spot is any class) becomes a party. Pure, so the
 * picking is easy to test.
 *
 * - Each class spot takes an open hiker with that class on one of their
 *   paths, who isn't picked yet and isn't kept out by the no-cloning rule;
 *   they start on that class's path.
 * - It's solved as a matching (a shuffled backtrack), so when a full team
 *   exists one is found.
 * - A blank spot takes any open hiker, with a random start.
 * - A spot nobody can fill stays empty, and says so.
 */
import { BALANCE } from '../../config/balance';
import { CLASS_NAMES } from '../../content/classes';
import { blockedBy, ROSTER } from '../../content/roster';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import type { ClassId } from '../../engine/types';
import {
  anySpot,
  EMPTY_PARTY,
  randomStarts,
  SPOTS,
  type Fits,
  type IsOpen,
  type Party,
  type Starts,
} from './selection';

/** Four spots, each a class or blank (any class). */
export type Lineup = readonly (ClassId | null)[];

/** The four custom lineups a pass keeps (`record.teamBuilds`). */
export type TeamBuilds = readonly Lineup[];

export const LINEUPS = 4;

export const EMPTY_LINEUP: Lineup = Array.from({ length: SPOTS }, () => null);

export const EMPTY_BUILDS: TeamBuilds = Array.from({ length: LINEUPS }, () => EMPTY_LINEUP);

/** The pre-made lineups' names, in BALANCE.teamBuilder.premade's order. */
export const PREMADE_NAMES = ['Balanced', 'Explorers', 'Campers', 'Thrill-seekers'] as const;

export const CUSTOM_NAMES = ['Custom 1', 'Custom 2', 'Custom 3', 'Custom 4'] as const;

/** The pre-made lineups (section 4.4), fresh each time the window opens. */
export const premadeLineups = (): Lineup[] =>
  BALANCE.teamBuilder.premade.map((row) => [...row] as (ClassId | null)[]);

/** A class dropped on a lineup's spot (or blank: dragged off, or its ×). */
export function setSpot(lineup: Lineup, spot: number, cls: ClassId | null): Lineup {
  if (spot < 0 || spot >= SPOTS || lineup[spot] === cls) return lineup;
  const next = [...lineup];
  next[spot] = cls;
  return next;
}

/**
 * The window's lineups while it's open: the pre-made ones (a working copy
 * that goes back on close), the custom ones (kept on the pass), YOUR TEAM's
 * own pick, and the ringed lineup ("premade:1", "custom:0") the big spots
 * follow.
 */
export interface BuilderState {
  premade: Lineup[];
  custom: Lineup[];
  own: Lineup;
  ringed: string | null;
}

/** The window opening: the pre-made lineups fresh, the pass's custom ones, blank big spots. */
export const openBuilder = (builds: TeamBuilds): BuilderState => ({
  premade: premadeLineups(),
  custom: builds.map((row) => [...row]),
  own: EMPTY_LINEUP,
  ringed: null,
});

/** A lineup by its row key ("premade:1", "custom:0"). */
export function rowOf(s: BuilderState, key: string): Lineup {
  const [col, i] = key.split(':');
  return (col === 'premade' ? s.premade : s.custom)[Number(i)] ?? EMPTY_LINEUP;
}

/** The big spots: the ringed lineup, or their own pick. */
export const yoursOf = (s: BuilderState): Lineup => (s.ringed ? rowOf(s, s.ringed) : s.own);

/** Clicking a lineup rings it; the big spots copy it. */
export const ringRow = (s: BuilderState, key: string): BuilderState =>
  s.ringed === key ? s : { ...s, ringed: key };

/** A spot's key ("premade:1:3", "yours:2") → its row ("premade:1", "yours") and spot. */
export function spotKey(arg: string): { row: string; spot: number } {
  const at = arg.lastIndexOf(':');
  return { row: arg.slice(0, at), spot: Number(arg.slice(at + 1)) };
}

/**
 * Sets spots (a class, or blank), all in one change. A change to the big
 * spots changes this pick only: the ring comes off, and they keep what they
 * showed.
 */
export function editBuilder(
  s: BuilderState,
  changes: readonly (readonly [string, ClassId | null])[],
): BuilderState {
  let { premade, custom } = s;
  let own = yoursOf(s);
  let ownChanged = false;
  for (const [arg, cls] of changes) {
    const { row, spot } = spotKey(arg);
    if (row === 'yours') {
      own = setSpot(own, spot, cls);
      ownChanged = true;
      continue;
    }
    const [col, n] = row.split(':');
    const swap = (list: Lineup[]) =>
      list.map((line, r) => (r === Number(n) ? setSpot(line, spot, cls) : line));
    if (col === 'premade') premade = swap(premade);
    else if (col === 'custom') custom = swap(custom);
  }
  if (ownChanged) return { premade, custom, own, ringed: null };
  return premade === s.premade && custom === s.custom ? s : { ...s, premade, custom };
}

/**
 * A class card dropped on a spot: from the strip it fills the spot; from
 * another spot it moves there. Dropped off any spot (`to` null), a spot's
 * card leaves it empty.
 */
export function dropClass(
  s: BuilderState,
  cls: ClassId,
  from: string | undefined,
  to: string | null,
): BuilderState {
  if (to === null) return from ? editBuilder(s, [[from, null]]) : s;
  if (from === to) return s;
  return editBuilder(
    s,
    from
      ? [
          [from, null],
          [to, cls],
        ]
      : [[to, cls]],
  );
}

/** "a Smith", "an Academic". */
export const aClass = (cls: ClassId): string => {
  const name = CLASS_NAMES[cls];
  return `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
};

/** The note for a spot nobody could fill. */
export const noneFit = (cls: ClassId): string => `No open hiker is ${aClass(cls)} yet.`;

/** A hiker's first path of this class (their start when they fill its spot). */
export function pathOf(hikerId: string, cls: ClassId): string | undefined {
  return TREES_BY_HIKER.get(hikerId)?.trees.find((t) => t.cls === cls)?.id;
}

export interface TeamPick {
  party: Party;
  starts: Starts;
  /** The class spots nobody could fill, in spot order. */
  missing: { spot: number; cls: ClassId }[];
}

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * PICK MY TEAM: the party for this lineup, replacing the one in the spots.
 * `rand` gives 0 to 1 (the browser's random: it's the screen, not the run).
 */
export function pickTeam(
  lineup: Lineup,
  isOpen: IsOpen,
  rand: () => number,
  /** Pass and play (74, section 1.3): each spot from its player's hikers. */
  spotFits: Fits = anySpot,
): TeamPick {
  const open = shuffled(
    ROSTER.filter((h) => !h.wip && isOpen(h.id)).map((h) => h.id),
    rand,
  );
  const fits = (id: string, cls: ClassId) => pathOf(id, cls) !== undefined;
  // The class spots first, as a matching: try each candidate in a random
  // order, keeping the assignment that fills the most.
  const classSpots = lineup.flatMap((cls, spot) => (cls ? [{ spot, cls }] : []));
  const candidates = classSpots.map(({ spot, cls }) =>
    open.filter((id) => fits(id, cls) && spotFits(id, spot)),
  );
  const reachable = candidates.filter((c) => c.length > 0).length;
  let best: (string | null)[] = classSpots.map(() => null);
  let bestCount = 0;
  const chosen: (string | null)[] = [];
  const search = (i: number, filled: number): boolean => {
    if (filled + (classSpots.length - i) <= bestCount) return false;
    if (i === classSpots.length) {
      best = [...chosen];
      bestCount = filled;
      return bestCount === reachable;
    }
    const taken = chosen.filter((id): id is string => !!id);
    for (const id of candidates[i]!) {
      if (taken.includes(id) || blockedBy(taken, id)) continue;
      chosen.push(id);
      const done = search(i + 1, filled + 1);
      chosen.pop();
      if (done) return true;
    }
    chosen.push(null);
    const done = search(i + 1, filled);
    chosen.pop();
    return done;
  };
  search(0, 0);

  const party: (string | null)[] = [...EMPTY_PARTY];
  const starts: Record<string, string> = {};
  const missing: TeamPick['missing'] = [];
  classSpots.forEach(({ spot, cls }, i) => {
    const id = best[i];
    if (!id) {
      missing.push({ spot, cls });
      return;
    }
    party[spot] = id;
    starts[id] = pathOf(id, cls)!;
  });
  // Blank spots: anyone open who can still join, with a random start.
  const blanks: (string | null)[] = [...party];
  lineup.forEach((cls, spot) => {
    if (cls || spot >= SPOTS) return;
    const taken = blanks.filter((id): id is string => !!id);
    const id = open.find((h) => !taken.includes(h) && !blockedBy(taken, h) && spotFits(h, spot));
    if (id) blanks[spot] = id;
  });
  const anyStarts = randomStarts(
    blanks.map((id, spot) => (party[spot] ? null : id)),
    {},
    rand,
  );
  return { party: blanks, starts: { ...anyStarts, ...starts }, missing };
}
