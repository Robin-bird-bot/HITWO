import { describe, expect, it } from 'vitest';
import { hiker, run, toNight, trailGame } from '../../engine/test/fixtures';
import { gainXp, xpForLevel } from '../../engine/xp';
import { canOpenBigScreen, dueAfterStation, dueBeforeCheckIn } from './bigScreens';

/** A night with a level-up the recap hasn't shown. */
function levelUpAtNight() {
  const s = structuredClone(toNight(trailGame(['finn', 'mom'])));
  gainXp(s, hiker(s, 'finn'), 25, 'checkpoint', 'Reached the checkpoint');
  return s;
}

/** The debug panel's way to open a ranger station on the party's tile. */
const checkIn = (state: ReturnType<typeof levelUpAtNight>) =>
  run(state, { type: 'debug', op: { kind: 'openStation' } });

describe('the big screens and the station (36-phase-12b.md, section 13)', () => {
  it('open only on the map, with no change of screen or loading under way', () => {
    expect(canOpenBigScreen({ view: 'map', moving: false, loading: false })).toBe(true);
    expect(canOpenBigScreen({ view: 'station', moving: false, loading: false })).toBe(false);
    expect(canOpenBigScreen({ view: 'over', moving: false, loading: false })).toBe(false);
    expect(canOpenBigScreen({ view: 'map', moving: true, loading: false })).toBe(false);
    expect(canOpenBigScreen({ view: 'map', moving: false, loading: true })).toBe(false);
  });

  it('a level-up at night, then a check-in: the recap plays on the map first', () => {
    const s = checkIn(levelUpAtNight());
    expect(s.station).toBeTruthy();
    expect(dueBeforeCheckIn(s)).toBe('recap');
    // Shown, but its roll still waits: the recap again (it plays the reel).
    const shown = run(s, { type: 'campRecap' });
    expect(dueBeforeCheckIn(shown)).toBe('recap');
    // Rolled: points still to spend open the picker before going in.
    const seen = run(
      shown,
      { type: 'debug', op: { kind: 'forceRoll', outcome: 2 } },
      {
        type: 'rollLevel',
      },
    );
    expect(seen.party?.points).toBeGreaterThan(0);
    expect(dueBeforeCheckIn(seen)).toBe('picker');
    // Nothing to show or spend: straight in.
    const spent = structuredClone(seen);
    spent.party!.points = 0;
    expect(dueBeforeCheckIn(spent)).toBeNull();
  });

  it('a level-up that comes up inside the station waits for the map', () => {
    // Checked in, with everything shown and rolled so far.
    let inside = run(checkIn(trailGame(['finn', 'mom'])), { type: 'campRecap' });
    while (inside.party?.rolls?.length) inside = run(inside, { type: 'rollLevel' });
    expect(dueAfterStation(inside)).toBeNull();
    const s = structuredClone(inside);
    const party = s.party ?? { xp: 0, level: 0 };
    const toNext = xpForLevel(party.level + 1) - party.xp;
    gainXp(s, hiker(s, 'finn'), toNext, 'checkpoint', 'Reached the checkpoint');
    // While the station is up nothing big may open; after it, the recap is due.
    expect(canOpenBigScreen({ view: 'station', moving: false, loading: false })).toBe(false);
    expect(dueAfterStation(s)).toBe('recap');
  });
});
