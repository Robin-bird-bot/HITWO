import { describe, expect, it } from 'vitest';
import { hiker, run, toNight, trailGame } from '../../engine/test/fixtures';
import { gainXp, xpForLevel } from '../../engine/xp';
import {
  canOpenBigScreen,
  dueAfterStation,
  dueBeforeCheckIn,
  screenChange,
  weatherCanShow,
} from './bigScreens';
import gameScreenSource from './GameScreen.tsx?raw';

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

describe('changing the screen (35-ui-overhaul.md, section 10)', () => {
  const at = (s: Partial<Parameters<typeof screenChange>[0]>) =>
    screenChange({
      target: 'map',
      view: 'map',
      newSection: false,
      changing: false,
      holdCheckIn: false,
      ...s,
    });

  it('Rest & Go, checking in, and the rest', () => {
    expect(at({})).toBeNull();
    expect(at({ newSection: true })).toBe('section');
    expect(at({ target: 'station' })).toBe('station');
    expect(at({ target: 'map', view: 'station' })).toBe('screen');
    expect(at({ target: 'over' })).toBe('screen');
    expect(at({ target: 'over', view: 'station' })).toBe('screen');
  });

  it('a check-in waits for what it found; nothing starts while a spotlight runs', () => {
    expect(at({ target: 'station', holdCheckIn: true })).toBeNull();
    expect(at({ target: 'over', changing: true })).toBeNull();
    expect(at({ newSection: true, changing: true })).toBeNull();
  });

  it('a hike that ends during a spotlight gets its end screen once it’s done', () => {
    // Rest & Go's spotlight is running when everyone leaves the hike.
    expect(at({ target: 'over', newSection: true, changing: true })).toBeNull();
    // It ends on the new biome's map; asked again, the end screen is next.
    expect(at({ target: 'over', view: 'map', changing: false })).toBe('screen');
    // The screen asks again when a spotlight ends: its end is state, not only a ref.
    const effect = gameScreenSource.slice(gameScreenSource.indexOf('screenChange({'));
    const done = effect.slice(effect.indexOf('const done'), effect.indexOf('};'));
    expect(done).toMatch(/changing\.current = false;/);
    expect(done).toMatch(/setSettled\(/);
    const deps = effect.slice(effect.indexOf('}, ['), effect.indexOf(']);'));
    expect(deps).toMatch(/\bsettled\b/);
    // And the next biome's loading screen and the new day's weather go, so
    // they aren't left under the end (or the loading screen's music over it).
    const toEnd = effect.slice(effect.indexOf("if (target === 'over') {"), effect.indexOf('}, ['));
    expect(toEnd).toMatch(/setLoadingBiome\(null\);/);
    expect(toEnd).toMatch(/setWeatherShown\(null\);/);
  });
});

describe('the new day’s weather after Rest & Go (53-dec-7, section 1.4)', () => {
  const big = (view: 'map' | 'station', moving: boolean, loading: boolean) =>
    canOpenBigScreen({ view, moving, loading });

  it('waits for the station, the spotlight and the loading screen, in that order', () => {
    const ask = (bigOk: boolean) => weatherCanShow({ pending: true, bigOk, camp: false });
    // Rest & Go: the new day's weather arrives while the station is still up.
    expect(ask(big('station', false, false))).toBe(false);
    // The spotlight to the next biome.
    expect(ask(big('station', true, false))).toBe(false);
    expect(ask(big('map', true, true))).toBe(false);
    // The loading screen.
    expect(ask(big('map', false, true))).toBe(false);
    // READY: the map, and only now the weather.
    expect(ask(big('map', false, false))).toBe(true);
  });

  it('waits for a recap that’s up first, and shows nothing with no change', () => {
    expect(weatherCanShow({ pending: true, bigOk: true, camp: true })).toBe(false);
    expect(weatherCanShow({ pending: false, bigOk: true, camp: false })).toBe(false);
  });

  it('the screen uses the rule', () => {
    const at = gameScreenSource.indexOf('<WeatherScreen');
    const gate = gameScreenSource.slice(gameScreenSource.lastIndexOf('{weatherShown', at), at);
    expect(gate).toMatch(/weatherCanShow\(\{ pending: true, bigOk, camp: !!camp \}\)/);
  });
});
