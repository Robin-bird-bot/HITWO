/** A night mix-up's before and after (39-phase-12c.md, #20). */
import { describe, expect, it } from 'vitest';
import type { GameEvent, GameState } from '../../engine';
import { swapsOf } from './nightLines';

const at = { day: 2, phase: 'night' as const };
const log: GameEvent[] = [
  { id: 1, ...at, kind: 'lost', hikerId: 'ash', resources: ['moss'], items: [], cause: 'x' },
  {
    id: 5,
    ...at,
    kind: 'lost',
    hikerId: 'ash',
    resources: ['wood', 'fish'],
    items: [],
    cause: 'x',
  },
  {
    id: 6,
    ...at,
    kind: 'gained',
    hikerId: 'ash',
    resources: ['stone', 'fur'],
    items: [],
    cause: 'x',
  },
  { id: 7, ...at, kind: 'lost', hikerId: 'birch', resources: ['salt'], items: [], cause: 'x' },
  {
    id: 8,
    ...at,
    kind: 'nightEvent',
    tier: 1,
    creatureId: 'opossums',
    hits: [],
    safe: [],
    from: 5,
  },
];
const state = { log } as unknown as GameState;
const event = log[4] as Extract<GameEvent, { kind: 'nightEvent' }>;

describe('a night mix-up, before and after', () => {
  it('shows what the event took and put back, only from its own events', () => {
    expect(swapsOf(state, event, 'ash')).toEqual({
      before: ['wood', 'fish'],
      after: ['stone', 'fur'],
    });
  });

  it('nothing for a hiker who only lost things', () => {
    expect(swapsOf(state, event, 'birch')).toBeNull();
  });
});
