/**
 * The reel's STOP never does nothing (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 1.5): a roll waiting rolls; the free trinket's carrier still to pick
 * asks WHO CARRIES IT?; nothing waiting lands on nothing with CONTINUE.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { fixtureGame, hiker, run } from '../../engine/test/fixtures';
import { gainXp, xpForLevel } from '../../engine/xp';
import { dueBeforeCheckIn } from '../game/bigScreens';
import levelReelSource from './LevelReel.tsx?raw';
import { LevelReel } from './LevelReel';
import { stopOutcome } from './reel';

/** A party with a level waiting for its roll. */
function waiting() {
  const s = fixtureGame();
  gainXp(s, hiker(s, 'ash'), xpForLevel(1), 'checkpoint', 'test');
  return s;
}

/** The roll landed on the free trinket, and nobody's carrying it yet. */
const trinketWaiting = () =>
  run(
    waiting(),
    { type: 'debug', op: { kind: 'forceRoll', outcome: 'trinket' } },
    { type: 'rollLevel' },
  );

const reel = (state: ReturnType<typeof fixtureGame>) =>
  renderToStaticMarkup(
    createElement(LevelReel, {
      state,
      level: 1,
      reduced: false,
      onRoll: () => {},
      onGive: () => {},
      onLanded: () => {},
      onContinue: () => {},
    }),
  );

describe('what STOP does', () => {
  it('rolls when a level waits', () => {
    const out = stopOutcome(waiting());
    expect(out.kind).toBe('roll');
  });

  it('asks who carries the free trinket when it still waits', () => {
    const s = trinketWaiting();
    expect(s.party?.trinket).toBeDefined();
    // The level still waits too (a trinket rolls again), but it can't roll yet.
    expect(s.party?.rolls?.length).toBeGreaterThan(0);
    const out = stopOutcome(s);
    expect(out).toEqual({ kind: 'carrier', itemId: s.party!.trinket!.itemId });
  });

  it('lands on nothing when no level waits', () => {
    const out = stopOutcome(fixtureGame());
    expect(out.kind).toBe('none');
    if (out.kind === 'none') expect(out.reason).toBe('No level is waiting for a roll.');
  });

  it('after the carrier is picked, the same level rolls again', () => {
    const s = trinketWaiting();
    const given = run(s, { type: 'giveRollTrinket', hikerId: 'ash' });
    expect(given.party?.trinket).toBeUndefined();
    expect(stopOutcome(given).kind).toBe('roll');
  });
});

describe('the reel opening with a trinket waiting (a reload, or the recap again)', () => {
  it('asks WHO CARRIES IT? straight away, with no STOP to press', () => {
    const html = reel(trinketWaiting());
    expect(html).toContain('WHO CARRIES IT?');
    expect(html).not.toContain('STOP!');
  });

  it('a plain reel still spins with STOP', () => {
    const html = reel(waiting());
    expect(html).toContain('STOP!');
    expect(html).not.toContain('WHO CARRIES IT?');
  });

  it('checking in with a trinket waiting plays the recap, so it gets a carrier', () => {
    expect(dueBeforeCheckIn(trinketWaiting())).toBe('recap');
  });

  it('STOP has no silent return: every outcome has its own step', () => {
    expect(levelReelSource).not.toMatch(/if \(!e\) return;/);
    expect(levelReelSource).toContain("out.kind === 'carrier'");
    expect(levelReelSource).toContain("out.kind === 'none'");
    expect(levelReelSource).toContain("go('empty')");
  });
});
