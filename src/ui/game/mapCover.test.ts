/** The map stops under full-screen screens (75-phone-memory-for-real.md, section 5). */
import { describe, expect, it } from 'vitest';
import { mapCover, type MapCoverInput } from './mapCover';

const OPEN: MapCoverInput = {
  injuryHold: false,
  station: false,
  minigame: false,
  minigamePlaying: false,
  recap: false,
};

describe('75 §5: what covers the map', () => {
  it('nothing over the map: it runs and shows', () => {
    expect(mapCover(OPEN)).toEqual({ paused: false, hidden: false });
  });

  it('the station: stopped and hidden', () => {
    expect(mapCover({ ...OPEN, station: true })).toEqual({ paused: true, hidden: true });
  });

  it('a minigame: stopped from its pop-up, hidden from PLAY until it turns back', () => {
    expect(mapCover({ ...OPEN, minigame: true })).toEqual({ paused: true, hidden: false });
    expect(mapCover({ ...OPEN, minigame: true, minigamePlaying: true })).toEqual({
      paused: true,
      hidden: true,
    });
    // A stale flag with no minigame up hides nothing.
    expect(mapCover({ ...OPEN, minigamePlaying: true })).toEqual({ paused: false, hidden: false });
  });

  it('the night recap and its level reel: stopped, but still showing, blurred behind it', () => {
    expect(mapCover({ ...OPEN, recap: true })).toEqual({ paused: true, hidden: false });
  });

  it('the Woods Monster’s screen: stopped and hidden, once it covers the map (84, section 2.4)', () => {
    expect(mapCover({ ...OPEN, monster: true })).toEqual({ paused: true, hidden: true });
    expect(mapCover({ ...OPEN, monster: false })).toEqual({ paused: false, hidden: false });
  });

  it('a window or a big screen (the injury hold): stopped, as before', () => {
    expect(mapCover({ ...OPEN, injuryHold: true })).toEqual({ paused: true, hidden: false });
  });
});
