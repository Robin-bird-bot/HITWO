/**
 * A hiker who leaves a Black Diamond hike keeps the area they left in
 * (59-injuries-slots-and-black-diamond.md, sections 12 and 21): `leftAtStage`,
 * set as they leave, kept through a save, and given to old saves (v65 → v66).
 */
import { describe, expect, it } from 'vitest';
import { STARTING_PARTY } from '../content/characters';
import { abandonHike } from './health';
import { createGame } from './newGame';
import { deserialize, SAVE_VERSION, serialize } from './save';
import type { GameState } from './types';

const blackDiamond = (): GameState =>
  createGame({ seed: 7, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });

describe('59 §21: hiker.leftAtStage', () => {
  it('a hiker who leaves on Black Diamond keeps the area they left in', () => {
    const s = blackDiamond();
    expect(s.stage).toBe(0);
    abandonHike(s, s.hikers[0]!, 'choice');
    expect(s.hikers[0]!.leftAtStage).toBe(0);
    s.stage = 2;
    abandonHike(s, s.hikers[1]!, 'countdown');
    expect(s.hikers[1]!.leftAtStage).toBe(2);
    // Leaving twice changes nothing; those still hiking have none.
    abandonHike(s, s.hikers[0]!, 'choice');
    expect(s.hikers[0]!.leftAtStage).toBe(0);
    expect(s.hikers[2]!.leftAtStage).toBeUndefined();
  });

  it('a hike with no areas gives none', () => {
    const s = createGame({ seed: 7, hikers: STARTING_PARTY, difficulty: 'medium' });
    expect(s.stage).toBeUndefined();
    abandonHike(s, s.hikers[0]!, 'choice');
    expect(s.hikers[0]!.status).toBe('abandoned');
    expect(s.hikers[0]!.leftAtStage).toBeUndefined();
  });

  it('round-trips through a save', () => {
    const s = blackDiamond();
    s.stage = 1;
    abandonHike(s, s.hikers[0]!, 'choice');
    const loaded = deserialize(serialize(s));
    expect(loaded).toEqual({ ok: true, state: s });
    if (loaded.ok) expect(loaded.state.hikers[0]!.leftAtStage).toBe(1);
  });

  it('a v65 save: hikers who already left get the area reached now; others and other levels none', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(65);
    const s = blackDiamond();
    s.stage = 1;
    abandonHike(s, s.hikers[0]!, 'choice');
    const old = JSON.parse(serialize(s)) as Record<string, unknown> & {
      hikers: Record<string, unknown>[];
    };
    delete old.hikers[0]!.leftAtStage;
    old.saveVersion = 65;
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.hikers[0]!.leftAtStage).toBe(1);
    expect(loaded.state.hikers[1]!.leftAtStage).toBeUndefined();

    const medium = createGame({ seed: 7, hikers: STARTING_PARTY, difficulty: 'medium' });
    abandonHike(medium, medium.hikers[0]!, 'choice');
    const v65 = { ...(JSON.parse(serialize(medium)) as object), saveVersion: 65 };
    const read = deserialize(JSON.stringify(v65));
    if (!read.ok) throw new Error(read.reason);
    expect(read.state.hikers[0]!.leftAtStage).toBeUndefined();
  });
});
