import { describe, expect, it } from 'vitest';
import { bedFor, layersFor, oneShotsFor } from '../../audio/ambience';
import { piecesFor } from '../../audio/music';
import { topClaim } from '../../audio/useMusic';
import { BALANCE } from '../../config/balance';
import { titleAmbience, titleNight } from './titleAmbience';

describe('the title’s wildlife (41-phase-12d.md, section 7), under the menu song (45)', () => {
  it('is night from dusk to dawn: the scene time from [0.56] to [0.92]', () => {
    expect(BALANCE.ui.overhaul.pixelTitle.night).toEqual([0.56, 0.92]);
    expect(titleNight(0.08)).toBe(false);
    expect(titleNight(0.55)).toBe(false);
    expect(titleNight(0.56)).toBe(true);
    expect(titleNight(0.8)).toBe(true);
    expect(titleNight(0.92)).toBe(false);
  });

  it('by day: the Meadow’s day bed, with birds, a woodpecker and twigs', () => {
    const scene = titleAmbience(false, 'clear');
    expect(bedFor(scene)).toBe('amb.meadow.day');
    expect(layersFor(scene)).toEqual([]);
    expect(oneShotsFor(scene).flatMap((r) => r.ids)).toEqual([
      'amb.bird',
      'amb.woodpecker',
      'amb.twig',
    ]);
  });

  it('at night: the Meadow’s night bed, with owls and frogs', () => {
    const scene = titleAmbience(true, 'clear');
    expect(bedFor(scene)).toBe('amb.meadow.night');
    const ids = oneShotsFor(scene).flatMap((r) => r.ids);
    expect(ids).toContain('amb.owl');
    expect(ids).toContain('amb.frog');
  });

  it('the weather spells add rain, snow or wind on top', () => {
    expect(layersFor(titleAmbience(false, 'rain'))).toEqual(['amb.rain']);
    expect(layersFor(titleAmbience(true, 'snow'))).toEqual(['amb.snow']);
    expect(layersFor(titleAmbience(false, 'wind'))).toEqual(['amb.wind']);
  });

  it('the trail itself is unchanged: no woodpecker or frogs in the Meadow', () => {
    const ids = [false, true].flatMap((night) =>
      oneShotsFor({ place: 'trail', biome: 'meadow', night }).flatMap((r) => r.ids),
    );
    expect(ids).not.toContain('amb.woodpecker');
    expect(ids).not.toContain('amb.frog');
  });

  it('with no screen claiming music, none plays', () => {
    expect(topClaim([])).toEqual({ place: 'none' });
    expect(piecesFor(topClaim([]))).toEqual([]);
  });
});
