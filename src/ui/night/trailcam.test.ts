/** The night event window as a trailcam (48-hikers-games-and-gallery.md, section 8). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import type { NightEventShown } from './NightEventWindow';
import { clockText, moonOf, temperatureOf, trailcamStamp } from './trailcamStamp';

const T = BALANCE.ui.trailcam;

function night(day = 4): { state: GameState; event: NightEventShown } {
  const state = fixtureGame({ seed: 7 });
  const event: NightEventShown = {
    id: 99,
    day,
    phase: 'night',
    kind: 'nightEvent',
    tier: 1,
    creatureId: 'raccoons',
    hits: [
      {
        hikerId: 'ash',
        outcomeId: 'x',
        text: 'The raccoons stole 3 caps from Ash.',
        chip: '−3 CAPS',
      },
      {
        hikerId: 'birch',
        outcomeId: 'x',
        text: 'The raccoons stole 1 cap from Birch.',
        chip: '−1 CAP',
      },
      { hikerId: 'cedar', outcomeId: 'x', text: 'They ate Cedar’s food.', chip: '−1 FOOD' },
    ],
    safe: [{ hikerId: 'dot', why: 'shelter' }],
    from: 1,
  };
  state.log.push(event);
  return { state, event };
}

describe('48 section 8: the trailcam stamp', () => {
  it('CAM 01–04 by the tile, the same every time', () => {
    const { state, event } = night();
    const a = trailcamStamp(state, event);
    expect(a.cam).toMatch(/^CAM 0[1-4]$/);
    expect(trailcamStamp(state, event)).toEqual(a);
    expect(a.day).toBe('DAY 4');
  });

  it('34°F in snow, 88°F in a heatwave, otherwise the biome’s night, a few degrees either way', () => {
    const { state } = night();
    state.weather.today = 'snow';
    expect(temperatureOf(state, 4)).toBe(T.snowF);
    state.weather.today = 'heatwave';
    expect(temperatureOf(state, 4)).toBe(T.heatwaveF);
    state.weather.today = 'clear';
    for (const biome of ['meadow', 'glacierFields', 'lavaLands'] as const) {
      state.section.biome = biome;
      for (let day = 1; day < 12; day++) {
        const t = temperatureOf(state, day);
        expect(Math.abs(t - T.biomeF[biome]!)).toBeLessThanOrEqual(T.jitterF);
      }
    }
  });

  it('a time between 11 PM and 4 AM, and the moon by the night', () => {
    expect(clockText(0)).toBe('11:00 PM');
    expect(clockText(72)).toBe('12:12 AM');
    expect(clockText(T.spanMinutes - 1)).toBe('03:59 AM');
    const { state, event } = night();
    expect(trailcamStamp(state, event).time).toMatch(/^(11:\d\d PM|0[0-3]:\d\d AM|12:\d\d AM)$/);
    expect(moonOf(0)).toBe(0);
    expect(moonOf(T.moonNights / 2)).toBe(1);
    expect(moonOf(T.moonNights)).toBe(0);
  });
});
