/** Cracked Pots with everyone moving shards at once (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { crackedPotsSeatBot } from './bot';
import {
  CRACKED_POTS_RULES as RULES,
  drop,
  handOf,
  newCrackedPots,
  result,
  type CrackedPotsState,
} from './logic';

const SEATS = { ana: 0, bo: 1, cy: 2 };
const ORDER = ['ana', 'bo', 'cy'];
const game = (seed = 3, tier: Tier = 1) => newCrackedPots({ tier, seats: SEATS }, ORDER, seed);
const shardOf = (s: CrackedPotsState, id: number) => s.shards.find((x) => x.id === id)!;
const AWAY = { x: 150, y: 20 };

describe('Cracked Pots together', () => {
  it('a shard in each hand, moving on every device, and anyone can fill any pot', () => {
    const t = sharedTable(game(), RULES, [0, 3, 6]);
    t.run(2);
    const s0 = t.sims[0]!.now();
    // Player 2 (their hiker's in the next pair) puts in a piece of Ana's pot.
    const [a, b] = [s0.shards.find((x) => x.pot === 0)!, s0.shards.find((x) => x.pot === 1)!];
    t.act(2, { k: 'grab', id: a.id, at: a.at });
    t.act(0, { k: 'grab', id: b.id, at: b.at });
    t.act(0, { k: 'move', id: b.id, at: AWAY });
    t.run(14);
    for (const sim of t.sims) {
      expect(handOf(sim.now(), 2)).toEqual({ id: a.id, at: a.at });
      expect(handOf(sim.now(), 0)).toEqual({ id: b.id, at: AWAY });
    }
    t.act(2, { k: 'drop', id: a.id, at: a.home });
    t.act(0, { k: 'drop', id: b.id, at: AWAY });
    t.run(14);
    for (const sim of t.sims) {
      const s = sim.now();
      expect(shardOf(s, a.id).placed).toBe(true);
      expect(shardOf(s, b.id)).toMatchObject({ placed: false, at: b.spot });
      expect(s.online!.hands).toEqual({});
      expect(s).toEqual(t.sims[0]!.now());
    }
  });

  it('two grab the same shard: the first has it, and the other does nothing with it', () => {
    const t = sharedTable(game(), RULES, [0, 8]);
    t.run(2);
    const a = t.sims[0]!.now().shards[0]!;
    t.act(1, { k: 'grab', id: a.id, at: a.at });
    t.run(3);
    t.act(0, { k: 'grab', id: a.id, at: a.at });
    t.act(0, { k: 'drop', id: a.id, at: a.home });
    t.run(20);
    for (const sim of t.sims) {
      const s = sim.now();
      expect(shardOf(s, a.id).placed).toBe(false);
      expect([handOf(s, 0), handOf(s, 1)?.id]).toEqual([null, a.id]);
      for (const k of ['grab', 'move', 'drop'] as const)
        expect(RULES.act(s, { k, id: a.id, at: a.home }, 0)).toBe(s);
    }
  });

  it('someone looking on can’t take one, and a round that ends empties every hand', () => {
    const s = game();
    const a = s.shards[0]!;
    expect(RULES.act(s, { k: 'grab', id: a.id, at: a.at }, 3)).toBe(s);
    const held = RULES.act(s, { k: 'grab', id: a.id, at: a.at }, 1);
    const ended = RULES.step({ ...held, timeLeft: 0.01 }, 0.02);
    expect(ended.phase).toBe('between');
    expect(ended.online!.hands).toEqual({});
    const next = RULES.step(ended, BALANCE.minigames.crackedPots.breakSec + 0.1);
    expect([next.phase, next.round]).toEqual(['play', 1]);
  });

  it('one device only drops, as before', () => {
    const s = newCrackedPots({ tier: 1 }, ORDER, 3);
    const a = s.shards[0]!;
    expect('online' in s).toBe(false);
    expect(RULES.act(s, { k: 'grab', id: a.id, at: a.at }, 0)).toBe(s);
    expect(RULES.act(s, { k: 'drop', id: a.id, at: a.home }, 0)).toEqual(drop(s, a.id, a.home));
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const tier of [1, 3, 5] as const) {
      const ends = playShared(game(tier, tier), RULES, crackedPotsSeatBot, {
        sec: 300,
        seed: tier,
      });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(result(ends[0]!).safe.length).toBeGreaterThan(0);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
