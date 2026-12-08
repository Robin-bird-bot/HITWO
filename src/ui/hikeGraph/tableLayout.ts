/**
 * How the Hike Went's results table and turn by turn
 * (55-medium-fixes-caps-and-the-shop.md, section 7; mock-ups
 * docs/mockups/dec7c/results-table.png and turn-by-turn.png), pure so they
 * can be tested.
 *
 * - **The results table:** a row a hiker, a column a stat, each hiker's
 *   numbers from their last row in the history (where they left, for one
 *   who left the hike).
 * - **Crowns:** the most in each column (the fewest for Injuries); ties all
 *   get one; none when everyone has 0.
 * - **Turn by turn:** a row a phase; each hiker's change that phase and
 *   their running total.
 * - **Old snapshots** (before spec 55) keep only challenges passed and items
 *   crafted: the rest show `—`.
 */
import type { HikerId, PhaseSnap, PhaseSnapHiker } from '../../engine/types';
import { presence } from './graphLayout';
import { phaseTitle, type StatId } from './graphWords';

/** The columns whose crown goes to the fewest. */
export const FEWEST: ReadonlySet<StatId> = new Set<StatId>(['injuries']);

/** A hiker's running total for a stat in one snapshot, or null when it didn't keep it. */
export function statValue(row: PhaseSnapHiker | undefined, stat: StatId): number | null {
  if (!row) return null;
  if (stat === 'passed') return row.passed;
  if (stat === 'crafted') return row.crafted;
  return row.totals ? row.totals[stat] : null;
}

/** A hiker's last row in the history. */
export function lastRow(history: readonly PhaseSnap[], id: HikerId): PhaseSnapHiker | undefined {
  for (let i = history.length - 1; i >= 0; i--) {
    const row = history[i]?.hikers[id];
    if (row) return row;
  }
  return undefined;
}

/** Each hiker's numbers for these stats, at the end of the hike. */
export function resultsOf(
  history: readonly PhaseSnap[],
  ids: readonly HikerId[],
  stats: readonly StatId[],
): Record<StatId, (number | null)[]> {
  const rows = ids.map((id) => lastRow(history, id));
  return Object.fromEntries(stats.map((s) => [s, rows.map((r) => statValue(r, s))])) as Record<
    StatId,
    (number | null)[]
  >;
}

/**
 * Which numbers get a crown: the most (or the fewest), every one that ties,
 * and none when every known number is 0.
 */
export function crownsOf(values: readonly (number | null)[], fewest = false): boolean[] {
  const known = values.filter((v): v is number => v !== null);
  if (!known.length || known.every((v) => v === 0)) return values.map(() => false);
  const best = fewest ? Math.min(...known) : Math.max(...known);
  return values.map((v) => v === best);
}

/** A cell in turn by turn: that phase's change and the running total (both null: `—`). */
export interface TurnCell {
  change: number | null;
  total: number | null;
}

export interface TurnRow {
  key: string;
  /** `DAY 1 · MORNING`. */
  title: string;
  night: boolean;
  /** One a hiker; null where the hiker had left. */
  cells: (TurnCell | null)[];
  /** The clicked hiker's notes for the phase. */
  notes: string[];
}

/**
 * A stat turn by turn: a row a phase, each hiker's change and total, and the
 * clicked hiker's notes. The first known total counts from 0 (an older hike
 * starts counting when it was loaded).
 */
export function turnByTurn(
  history: readonly PhaseSnap[],
  stat: StatId,
  ids: readonly HikerId[],
  clicked: HikerId,
): TurnRow[] {
  const here = new Map(ids.map((id) => [id, presence(history, id)]));
  const before = new Map<HikerId, number>();
  return history.map((snap, i) => ({
    key: `${snap.day}-${snap.phase}-${i}`,
    title: phaseTitle(snap.day, snap.phase),
    night: snap.phase === 'night',
    cells: ids.map((id) => {
      if (!here.get(id)?.[i]) return null;
      const total = statValue(snap.hikers[id], stat);
      if (total === null) return { change: null, total: null };
      const change = total - (before.get(id) ?? 0);
      before.set(id, total);
      return { change, total };
    }),
    notes: snap.hikers[clicked]?.notes ?? [],
  }));
}

/** A change as turn by turn shows it: `+3`, `−1`, or `·` for none. */
export const changeText = (n: number): string => (n === 0 ? '·' : n > 0 ? `+${n}` : `−${-n}`);
