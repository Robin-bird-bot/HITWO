import { describe, expect, it } from 'vitest';
import { fixtureGame, hiker, run, toNight } from '../../engine/test/fixtures';
import type { GameState } from '../../engine';
import { MOVE_ON_SETTING, movesOnNow, nextStep } from './nextStep';

const allActed = (s: GameState) => {
  const t = structuredClone(s);
  for (const h of t.hikers) h.acted = true;
  return t;
};

describe('the next-step button (36-phase-12b.md, section 7)', () => {
  it('shows when everyone who can act has acted, and not before', () => {
    const s = fixtureGame();
    expect(nextStep(s)).toBeNull();
    const most = structuredClone(s);
    for (const h of most.hikers.slice(1)) h.acted = true;
    expect(nextStep(most)).toBeNull();
    expect(nextStep(allActed(s))).toEqual({ label: 'ON TO THE AFTERNOON', icon: 'sun' });
    // A hiker who passed out can't act: they don't hold it up.
    const out = structuredClone(most);
    hiker(out, 'ash').status = 'passedOut';
    expect(nextStep(out)?.label).toBe('ON TO THE AFTERNOON');
  });

  it('says what comes next', () => {
    const afternoon = run(fixtureGame(), { type: 'endPhase' });
    expect(nextStep(allActed(afternoon))).toEqual({
      label: 'MAKE CAMP FOR THE NIGHT',
      icon: 'moon',
    });
    const night = toNight(fixtureGame());
    expect(nextStep(allActed(night))).toEqual({
      label: `START DAY ${night.day + 1}`,
      icon: 'sunrise',
    });
  });

  it('isn’t there at a station or once the hike is over', () => {
    const at = run(fixtureGame(), { type: 'debug', op: { kind: 'openStation' } });
    expect(nextStep(allActed(at))).toBeNull();
    const over = allActed(fixtureGame());
    for (const h of over.hikers) h.status = 'abandoned';
    expect(nextStep(over)).toBeNull();
  });

  it('with the setting on, moves on by itself, but not while a window is open', () => {
    const next = nextStep(allActed(fixtureGame()));
    expect(movesOnNow({ on: true, next, covered: false })).toBe(true);
    expect(movesOnNow({ on: true, next, covered: true })).toBe(false);
    expect(movesOnNow({ on: false, next, covered: false })).toBe(false);
    expect(movesOnNow({ on: true, next: null, covered: false })).toBe(false);
    // Off by default.
    expect(MOVE_ON_SETTING.get()).toBe('off');
  });
});
