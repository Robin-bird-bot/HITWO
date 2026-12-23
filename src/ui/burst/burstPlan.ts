/**
 * The burst into nature (84-woods-monster-entrance-gift-and-song.md, section
 * 3.3): after the Woods Monster's Dodge, each hiker who failed bursts into
 * leaves, petals and sprouts that fly to the Abundance bar, which rises, and
 * then forms again where they stood. Pure: `NatureBurst.tsx` draws it.
 */
import { BALANCE } from '../../config/balance';
import type { GameEvent, HikerId } from '../../engine/types';

const B = BALANCE.woodsMonster.burst;

export type MonsterTook = Extract<GameEvent, { kind: 'monsterTook' }>;

/** One hiker's turn, in seconds from the start. */
export interface BurstTurn {
  hikerId: HikerId;
  /** What they gave (0 once the bar is full). */
  gave: number;
  at: number;
  /** Their bits reach the bar, and it steps up to `level`. */
  lands: number;
  level: number;
  /** They're back. */
  done: number;
}

/** Everyone's turns, one after another. */
export function burstPlan(took: Pick<MonsterTook, 'failed' | 'from'>): BurstTurn[] {
  let level = took.from;
  return took.failed.map((f, i) => {
    level += f.abundance;
    const at = B.startSec + i * B.everySec;
    return {
      hikerId: f.hikerId,
      gave: f.abundance,
      at,
      lands: at + B.outSec + B.flySec,
      level,
      done: at + B.backSec + B.formSec,
    };
  });
}

/** When it's all over (s). */
export const burstEnds = (plan: readonly BurstTurn[]): number =>
  Math.max(0, ...plan.map((p) => Math.max(p.done, p.lands + 0.4)));

/** The level the bar shows at time `t`. */
export function burstLevel(plan: readonly BurstTurn[], from: number, t: number): number {
  return plan.reduce((level, p) => (t >= p.lands ? p.level : level), from);
}

export type BitKind = 'leaf' | 'petal' | 'sprout';

/** The bits of one burst: mostly leaves, a few petals and sprouts. */
export function bitKinds(count: number): BitKind[] {
  return Array.from({ length: count }, (_, i) =>
    i % 5 === 1 ? 'petal' : i % 5 === 3 ? 'sprout' : 'leaf',
  );
}
