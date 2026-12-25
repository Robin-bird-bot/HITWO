/**
 * What every injury leaves behind (95-injuries-and-cash-out.md, sections 1,
 * 2 and 4): the bad conditions all go, then every stat below the level's
 * number comes back up to it, never past its maximum.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { DIFFICULTY, DIFFICULTY_IDS, injuryRaiseTo } from '../config/difficulty';
import { CHALLENGES } from '../content/challenges';
import { STARTING_PARTY } from '../content/characters';
import { CONDITIONS } from '../content/conditions';
import { addCondition, addStacks, hasCondition, tickConditions } from './conditions';
import { customHardness, customReset, readCustomRules, type CustomRules } from './custom';
import { firePhaseEnd } from './effects';
import { createGame } from './newGame';
import { deserialize, serialize } from './save';
import { addInjury, statMax } from './stats';
import { fixtureGame, hiker } from './test/fixtures';
import type { GameState, Hiker } from './types';

const hurt = (s: GameState, h: Hiker) => addInjury(s, h, 'x', { source: { kind: 'other' } });

/** Every bad condition the game has. */
const BAD = Object.values(CONDITIONS)
  .filter((c) => c.kind === 'negative')
  .map((c) => c.id);

const customWith = (injuryRaiseTo: number): CustomRules => {
  const r = customReset();
  return { ...r, dials: { ...r.dials, injuryRaiseTo } };
};

describe('stats come back up by level (95, section 1)', () => {
  it('7 on Easy, 6 on Medium, 5 on Hard and Black Diamond', () => {
    expect(DIFFICULTY_IDS.map((id) => DIFFICULTY[id].injuryRaiseTo)).toEqual([7, 6, 5, 5]);
    for (const difficulty of DIFFICULTY_IDS) {
      const s = createGame({ seed: 3, hikers: STARTING_PARTY, difficulty });
      const h = s.hikers[0]!;
      h.stats = { energy: 1, appetite: 2, morale: 9 };
      hurt(s, h);
      const n = DIFFICULTY[difficulty].injuryRaiseTo;
      expect(h.stats).toEqual({ energy: n, appetite: n, morale: 9 });
    }
  });

  it('a Custom hike’s by its dial', () => {
    for (const n of [5, 6, 7]) {
      const s = createGame({ seed: 3, hikers: STARTING_PARTY, custom: customWith(n) });
      const h = s.hikers[0]!;
      h.stats.energy = 1;
      hurt(s, h);
      expect(h.stats.energy).toBe(n);
    }
    expect(customReset().dials.injuryRaiseTo).toBe(6);
  });

  it('the dial counts a little in a Custom hike’s hardness', () => {
    const at = (n: number) => customHardness(customWith(n));
    expect(at(5) - at(6)).toBeCloseTo(0.1);
    expect(at(7) - at(6)).toBeCloseTo(-0.1);
  });

  it('never past the stat’s maximum', () => {
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    // The Dog's bad day, held low by something an injury doesn't clear.
    h.maxBonus = { energy: -6 };
    h.stats.energy = 1;
    expect(statMax(s, h, 'energy')).toBe(4);
    hurt(s, h);
    expect(h.stats.energy).toBe(4);
  });
});

describe('an injury clears every bad condition (95, section 2)', () => {
  it('all 28, and keeps the good ones', () => {
    expect(BAD).toHaveLength(28);
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    h.conditions = BAD.map((id) =>
      CONDITIONS[id]!.stacking
        ? { id, remaining: 0, unit: 'weather', stacks: 2 }
        : { id, remaining: 3, unit: 'days' },
    );
    h.conditions.push({ id: 'lucky', remaining: 2, unit: 'days' });
    const from = s.nextEventId;
    hurt(s, h);
    expect(h.conditions.map((c) => c.id)).toEqual(['lucky']);
    const ended = s.log.flatMap((e) =>
      e.id >= from && e.kind === 'conditionEnded' ? [e.condition] : [],
    );
    expect([...ended].sort()).toEqual([...BAD].sort());
  });

  it('before the stats come up, so Dejected and Burning don’t hold them down', () => {
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    addCondition(s, h, 'dejected', 2, 'days', 'test');
    addStacks(s, h, 'burning', 4, 'test');
    addCondition(s, h, 'hangry', 2, 'days', 'test');
    h.stats = { energy: 2, appetite: 1, morale: 1 };
    hurt(s, h);
    expect(h.stats).toEqual({ energy: 6, appetite: 6, morale: 6 });
  });

  it('what a condition took comes back first (Sleepy’s Energy)', () => {
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    h.stats.energy = 8;
    addCondition(s, h, 'sleepy', 2, 'days', 'test');
    expect(h.stats.energy).toBe(6);
    hurt(s, h);
    expect(h.stats.energy).toBe(8);
  });

  it('a condition queued behind one goes with it', () => {
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    addCondition(s, h, 'hangry', 1, 'phases', 'test', {
      thisPhase: true,
      then: { id: 'nauseous', remaining: 2, unit: 'days' },
    });
    hurt(s, h);
    tickConditions(s, 'phases');
    expect(h.conditions).toEqual([]);
  });

  it('Sleepy taking the last Energy: one injury, and nothing of it left over', () => {
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    h.stats.energy = 1;
    addCondition(s, h, 'sleepy', 2, 'days', 'test');
    expect(h.injuries).toBe(1);
    expect(h.conditions).toEqual([]);
    expect(h.stats.energy).toBe(6);
  });
});

describe('an injury from inside a condition’s own turn (95, section 2)', () => {
  it('Bleeding runs out with others: one injury, and the cleared ones don’t run out too', () => {
    const s = fixtureGame();
    const h = hiker(s, 'ash');
    const now = { thisPhase: true } as const;
    addCondition(s, h, 'bleeding', 1, 'phases', 'test', now);
    addCondition(s, h, 'hangry', 1, 'phases', 'test', {
      ...now,
      then: { id: 'nauseous', remaining: 2, unit: 'days' },
    });
    addCondition(s, h, 'blind', 5, 'phases', 'test', now);
    addCondition(s, h, 'lucky', 5, 'phases', 'test', now);
    const from = s.nextEventId;
    tickConditions(s, 'phases');
    expect(h.injuries).toBe(1);
    expect(h.conditions.map((c) => [c.id, c.remaining])).toEqual([['lucky', 4]]);
    const ended = s.log.flatMap((e) =>
      e.id >= from && e.kind === 'conditionEnded' ? [e.condition] : [],
    );
    expect(ended).toEqual(['bleeding', 'hangry', 'blind']);
  });

  it('Shivering at 5 and Burning at 5: one injury, and both are gone', () => {
    for (const [id, other] of [
      ['shivering', 'burning'],
      ['burning', 'shivering'],
    ] as const) {
      const s = fixtureGame();
      const h = hiker(s, 'ash');
      addStacks(s, h, other, 2, 'test');
      addStacks(s, h, id, BALANCE.conditions[id].injuryAt, 'test');
      expect(h.injuries).toBe(1);
      expect(h.conditions).toEqual([]);
      expect(h.stats.energy).toBeGreaterThanOrEqual(injuryRaiseTo(s));
    }
  });

  it('one cleared in the middle of a phase’s end doesn’t get its turn', () => {
    // Ringing Ears takes the last Energy (a chance at night: a seed where it does).
    const nights = Array.from({ length: 40 }, (_, i) => {
      const s = fixtureGame({ seed: i + 1 });
      const h = hiker(s, 'ash');
      s.section.tiles[h.tileId]!.nodes = [{ type: 'forest', revealed: true }];
      h.stats = { energy: 1, appetite: 9, morale: 9 };
      addCondition(s, h, 'ringingEars', 5, 'phases', 'test');
      addCondition(s, h, 'allergies', 2, 'days', 'test', { node: 'forest' });
      firePhaseEnd(s, h, 'night');
      return h;
    });
    const injured = nights.filter((h) => h.injuries === 1);
    expect(injured.length).toBeGreaterThan(0);
    // Allergies, cleared by the injury, take no Morale; they do on the other nights.
    for (const h of injured) expect(h.stats.morale).toBe(9);
    for (const h of nights.filter((x) => !x.injuries)) expect(h.stats.morale).toBe(8);
  });
});

describe('Black Diamond’s party slot taking it (59, section 3)', () => {
  it('clears the conditions and raises to 5 all the same', () => {
    const s = createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });
    const h = s.hikers[0]!;
    addCondition(s, h, 'dejected', 2, 'days', 'test');
    h.stats.energy = 1;
    hurt(s, h);
    expect(h.injuries).toBe(0);
    expect(s.partyInjuries).toEqual({ filled: 1 });
    expect(hasCondition(h, 'dejected')).toBe(false);
    expect(h.stats.energy).toBe(5);
  });
});

describe('cards that injure and add a condition', () => {
  it('injure first, so the condition they promise stays', () => {
    for (const c of CHALLENGES) {
      const ops = (c.penalty ?? []).map((e) => e.op);
      const bad = (c.penalty ?? []).findIndex(
        (e) => e.op === 'condition' && CONDITIONS[e.id]?.kind === 'negative',
      );
      const injury = ops.lastIndexOf('injury');
      if (bad < 0 || injury < 0) continue;
      // Tiers I–II's Bleeding in place of Tier III's injury never meet.
      const split = (c.penalty![bad]!.upToTier ?? 9) < (c.penalty![injury]!.fromTier ?? 1);
      expect(split || injury < bad, c.name).toBe(true);
    }
  });
});

describe('older saves', () => {
  const older = (s: GameState, change: (v: Record<string, unknown>) => void): GameState => {
    const v = JSON.parse(serialize(s)) as Record<string, unknown>;
    v.saveVersion = 75;
    change(v);
    const read = deserialize(JSON.stringify(v));
    if (!read.ok) throw new Error('no save');
    return read.state;
  };
  const dropDial = (v: Record<string, unknown>) => {
    delete (v.custom as { dials: Record<string, unknown> }).dials.injuryRaiseTo;
  };

  it('a Custom hike from before keeps coming back up to 5', () => {
    const s = createGame({ seed: 3, hikers: STARTING_PARTY, custom: customReset() });
    const read = older(s, dropDial);
    expect(read.custom!.dials.injuryRaiseTo).toBe(5);
    expect(injuryRaiseTo(read)).toBe(5);
  });

  it('the four levels just read the new numbers', () => {
    const s = createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'easy' });
    expect(injuryRaiseTo(older(s, () => undefined))).toBe(7);
  });

  it('a preset from before is Medium’s 6', () => {
    const kept = JSON.parse(JSON.stringify(customReset())) as { dials: Record<string, unknown> };
    delete kept.dials.injuryRaiseTo;
    expect(readCustomRules(kept)!.dials.injuryRaiseTo).toBe(6);
  });
});
