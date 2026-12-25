/** The turn timer's clock (87-online-co-op.md, section 5.4). */
import { describe, expect, it } from 'vitest';
import { leftIn, tick, type RoundClock } from './notices';

describe('the turn timer', () => {
  it('counts a round down to 0, and stays there', () => {
    let clock: RoundClock = { round: '1-morning-0', left: 2 };
    for (const left of [1, 0, 0]) {
      clock = tick(clock, '1-morning-0', 60);
      expect(clock.left).toBe(left);
    }
  });

  it('a new round has all its seconds at once, whatever was left of the last one', () => {
    const over: RoundClock = { round: '1-morning-0', left: 0 };
    expect(leftIn(over, '1-morning-1', 60)).toBe(60);
    // A tick of the old round that comes late leaves the new one alone.
    const late = tick(over, '1-morning-0', 60);
    expect(leftIn(late, '1-morning-1', 60)).toBe(60);
    expect(tick(late, '1-morning-1', 60)).toEqual({ round: '1-morning-1', left: 59 });
  });
});
