/**
 * The Perfection Tracker (56-custom-black-diamond-and-shop.md, section 2.7),
 * Custom's helper: what each score row needs for a perfect grade at the
 * summit, and where the party and each hiker are now. It reads the score's
 * own numbers (`scoreHike` and `scoreTargets`, at the summit of the whole
 * trail), so a P on the tracker is a P on the end board. Pure.
 */
import { BALANCE } from '../config/balance';
import { customHelper } from './custom';
import {
  rowName,
  scoreHike,
  scoreInputs,
  scoreOptions,
  scoreTargets,
  trailRowsOf,
  type Letter,
  type RowId,
} from './score';
import type { GameState, HikerId } from './types';

export interface TrackerRow {
  id: RowId;
  name: string;
  /** Where the party is ("12 PASSED OF 14 FACED · ×1.5", "18", "DAY 9"). */
  now: string;
  /** What a P needs, and a P+ ("×1.6", "25", "DAY 17"). */
  p: string;
  plus: string;
  /** The bar to the P mark, 0 to 1. */
  fill: number;
  /** At P or P+ if the summit came now (Days: not past the P day yet). */
  onTrack: boolean;
}

export interface TrackerHiker {
  id: HikerId;
  name: string;
  passed: number;
  faced: number;
  crafted: number;
  injuries: number;
}

export interface Tracker {
  rows: TrackerRow[];
  /** The day a P needs the summit by. */
  daysBy: number;
  hikers: TrackerHiker[];
}

/** Is the Perfection Tracker on for this hike? */
export const trackerOn = (state: GameState): boolean => customHelper(state, 'perfectionTracker');

const good = (letter: Letter | null) => letter === 'P' || letter === 'P+';
const x = (n: number) => `×${n.toFixed(1)}`;

/** The tracker's rows and hikers, as the hike stands. */
export function perfectionTracker(state: GameState): Tracker {
  const rows = trailRowsOf(state, true);
  const options = scoreOptions(state, rows, true);
  const inputs = scoreInputs(state);
  const card = scoreHike(inputs, options);
  const targets = scoreTargets(options);
  const letter = (id: RowId) => card.rows.find((r) => r.id === id)?.letter ?? null;
  const t = state.score;
  const ratio = (value: number, p: number) => Math.max(0, Math.min(1, value / Math.max(p, 1e-9)));

  // Challenges: the pass rate × how many were faced along the way, as the board scores it.
  const route = Math.max(1, options.challengeShare * rows);
  const z = Math.min(BALANCE.score.challenges.zCap, inputs.faced / route);
  const rate = inputs.attempts ? inputs.passes / inputs.attempts : 0;
  const days = targets.days;

  const out: TrackerRow[] = [
    {
      id: 'challenges',
      name: rowName('challenges', true),
      now: `${inputs.passes} PASSED OF ${inputs.attempts} FACED · ${x(rate * z)}`,
      p: x(targets.challenges.p),
      plus: x(targets.challenges.plus),
      fill: ratio(rate * z, targets.challenges.p),
      onTrack: good(letter('challenges')),
    },
    ...(['caps', 'crafted', 'level'] as const).map((id) => {
      const value =
        id === 'caps' ? inputs.capsGained : id === 'crafted' ? inputs.crafted : inputs.partyLevel;
      return {
        id,
        name: rowName(id, true),
        now: `${value}`,
        p: `${targets[id].p}`,
        plus: `${targets[id].plus}`,
        fill: ratio(value, targets[id].p),
        onTrack: good(letter(id)),
      };
    }),
    {
      id: 'days',
      name: rowName('days', true),
      now: `DAY ${inputs.days}`,
      p: `DAY ${days.p}`,
      plus: `DAY ${days.plus}`,
      // Fewer is better: the bar fills as the days go by, up to the P day.
      fill: ratio(inputs.days, days.p),
      onTrack: inputs.days <= days.p,
    },
    {
      id: 'injuries',
      name: rowName('injuries', true),
      now: `${inputs.injuries}`,
      p: `${targets.injuries.p}`,
      plus: `${targets.injuries.plus}`,
      fill: inputs.injuries <= targets.injuries.p ? 1 : ratio(targets.injuries.p, inputs.injuries),
      onTrack: good(letter('injuries')),
    },
    {
      id: 'abandoned',
      name: rowName('abandoned', true),
      now: `${inputs.abandoned}`,
      p: `${targets.abandoned.p}`,
      plus: `${targets.abandoned.plus}`,
      fill: inputs.abandoned ? 0 : 1,
      onTrack: good(letter('abandoned')),
    },
  ];

  const hikers = state.hikers.map((h) => ({
    id: h.id,
    name: h.name,
    passed: t?.passedBy?.[h.id] ?? 0,
    faced: t?.triedBy?.[h.id] ?? 0,
    crafted: t?.craftedBy?.[h.id] ?? 0,
    injuries: t?.by?.[h.id]?.injuries ?? 0,
  }));
  return { rows: out, daysBy: days.p, hikers };
}
