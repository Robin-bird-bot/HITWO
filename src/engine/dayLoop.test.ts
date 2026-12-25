import { BALANCE } from '../config/balance';
import { describe, expect, it } from 'vitest';
import { validateAction } from './applyAction';
import { hikersWhoHaventActed } from './dayLoop';
import { END, fixtureGame, hiker, place, run, toNight } from './test/fixtures';

describe('the day loop', () => {
  it('runs Morning → Afternoon → Night → the next Morning', () => {
    let s = fixtureGame();
    expect([s.day, s.phase]).toEqual([1, 'morning']);
    s = run(s, END);
    expect([s.day, s.phase]).toEqual([1, 'afternoon']);
    s = run(s, END);
    expect([s.day, s.phase]).toEqual([1, 'night']);
    s = run(s, END);
    expect([s.day, s.phase]).toEqual([2, 'morning']);
  });

  it('gives every hiker their action back each phase', () => {
    let s = run(fixtureGame(), { type: 'move', hikerId: 'ash', toTileId: 'L' });
    expect(hikersWhoHaventActed(s).map((h) => h.id)).toEqual(['birch', 'cedar', 'dot']);
    s = run(s, END);
    expect(hikersWhoHaventActed(s)).toHaveLength(4);
  });

  it('drains 2 Energy for a night without sleep, and no Appetite (Nov 14 update)', () => {
    const s = run(toNight(fixtureGame()), { type: 'sleep', hikerId: 'ash' }, END);
    // Ash slept (+2 capped at 10), so nothing is lost.
    expect(hiker(s, 'ash').stats).toEqual({ energy: 10, appetite: 10, morale: 10 });
    // Birch didn't sleep.
    expect(hiker(s, 'birch').stats).toEqual({ energy: 8, appetite: 10, morale: 10 });
  });

  it('sleep in the open gives no Energy, +4 in a shelter; no sleep costs 2 (36, section 16)', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L', { energy: 5 });
    place(s, 'birch', 'R', { energy: 5 }); // R is a campsite
    place(s, 'cedar', 'L', { energy: 5 });
    const night = run(
      toNight(s),
      { type: 'sleep', hikerId: 'ash' },
      { type: 'sleep', hikerId: 'birch' },
    );
    // A campsite sleeps at its own number (Phase 12c: shelters have their own).
    expect(BALANCE.sleep).toMatchObject({ energy: 0, campsiteEnergy: 4 });
    expect(hiker(night, 'ash').stats.energy).toBe(5);
    expect(hiker(night, 'birch').stats.energy).toBe(9);
    // Cedar stays up: the night costs 2 Energy at camp.
    const morning = run(night, { type: 'endPhase' });
    expect(BALANCE.night.noSleepEnergy).toBe(2);
    expect(hiker(morning, 'cedar').stats.energy).toBe(3);
    expect(hiker(morning, 'ash').stats.energy).toBe(5);
  });

  it('only lets hikers sleep at night', () => {
    expect(validateAction(fixtureGame(), { type: 'sleep', hikerId: 'ash' })).toBe(
      'Hikers sleep at night.',
    );
  });

  it('can injure at camp, resolving one drain at a time', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 2, appetite: 1 });
    const next = run(toNight(s), END);
    const h = hiker(next, 'ash');
    // No sleep: Energy 2 → 0, injury, Energy and Appetite raised to Medium's 6. No Appetite drain after.
    expect(h.injuries).toBe(1);
    expect(h.stats.energy).toBe(6);
    expect(h.stats.appetite).toBe(6);
  });

  it('skips camp drains for passed-out hikers (TODO(wyatt) in balance.ts)', () => {
    const s = fixtureGame();
    hiker(s, 'ash').status = 'passedOut';
    const next = run(toNight(s), END);
    expect(hiker(next, 'ash').stats).toEqual({ energy: 10, appetite: 10, morale: 10 });
  });

  it('logs each new phase', () => {
    const s = run(fixtureGame(), END, END, END);
    expect(s.log.filter((e) => e.kind === 'phase').map((e) => [e.day, e.phase])).toEqual([
      [1, 'afternoon'],
      [1, 'night'],
      [2, 'morning'],
    ]);
  });
});
